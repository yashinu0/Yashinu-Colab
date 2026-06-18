package com.codeplatform.execution;

import io.fabric8.kubernetes.api.model.Pod;
import io.fabric8.kubernetes.api.model.DeletionPropagation;
import io.fabric8.kubernetes.api.model.batch.v1.Job;
import io.fabric8.kubernetes.api.model.batch.v1.JobBuilder;
import io.fabric8.kubernetes.client.KubernetesClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * ExecutionService implementation that runs code inside ephemeral Kubernetes Jobs
 * managed by k3s on the Ubuntu VM.
 *
 * Flow per execution:
 *   1. Create a k8s Job with the appropriate language image
 *   2. Wait for the Pod to complete (with timeout)
 *   3. Read stdout/stderr from Pod logs
 *   4. Delete the Job
 *   5. Return ExecutionResult
 */
@Service
@ConditionalOnProperty(name = "execution.backend", havingValue = "kubernetes")
@RequiredArgsConstructor
@Slf4j
public class KubernetesExecutionService implements ExecutionService {

    private final KubernetesClient kubernetesClient;

    private static final String NAMESPACE = "yashinu";
    private static final String JOB_PREFIX = "exec-";

    // Same images as the Docker-based service
    private static final String PYTHON_IMAGE = "python:3.12-alpine";
    private static final String NODE_IMAGE = "node:20-alpine";
    private static final String C_IMAGE = "gcc:13";

    // Limits
    private static final int TIMEOUT_SECONDS = 30;
    private static final String MEMORY_LIMIT = "256Mi";
    private static final String CPU_LIMIT = "1";

    @Override
    public ExecutionResult runPython(String code) {
        return runInJob(PYTHON_IMAGE, "python", List.of("python", "-c", code));
    }

    @Override
    public ExecutionResult runNode(String code) {
        return runInJob(NODE_IMAGE, "node", List.of("node", "-e", code));
    }

    @Override
    public ExecutionResult runC(String source, String compileCmd, String runCmd) {
        String encodedSource = Base64.getEncoder().encodeToString(source.getBytes(StandardCharsets.UTF_8));
        String command = String.format(
                "echo '%s' | base64 -d > main.c && %s && %s",
                encodedSource, compileCmd, runCmd
        );
        return runInJob(C_IMAGE, "c", List.of("sh", "-c", command));
    }

    private ExecutionResult runInJob(String image, String language, List<String> command) {
        String jobName = JOB_PREFIX + language + "-" + UUID.randomUUID().toString().substring(0, 8);

        try {
            // 1. Build the Job manifest
            Job job = new JobBuilder()
                    .withNewMetadata()
                        .withName(jobName)
                        .withNamespace(NAMESPACE)
                        .withLabels(Map.of(
                                "app", "code-executor",
                                "language", language
                        ))
                    .endMetadata()
                    .withNewSpec()
                        // Don't retry failed executions — user code failure is expected
                        .withBackoffLimit(0)
                        // Auto-delete completed Jobs after 60 seconds
                        .withTtlSecondsAfterFinished(60)
                        // Hard timeout for the entire Job
                        .withActiveDeadlineSeconds((long) TIMEOUT_SECONDS)
                        .withNewTemplate()
                            .withNewSpec()
                                .withRestartPolicy("Never")
                                // Use the code-executor ServiceAccount for RBAC
                                .withServiceAccountName("code-executor")
                                .addNewContainer()
                                    .withName("executor")
                                    .withImage(image)
                                    .withCommand(command)
                                    .withNewResources()
                                        .addToLimits("memory", io.fabric8.kubernetes.api.model.Quantity.parse(MEMORY_LIMIT))
                                        .addToLimits("cpu", io.fabric8.kubernetes.api.model.Quantity.parse(CPU_LIMIT))
                                        .addToRequests("memory", io.fabric8.kubernetes.api.model.Quantity.parse("64Mi"))
                                        .addToRequests("cpu", io.fabric8.kubernetes.api.model.Quantity.parse("100m"))
                                    .endResources()
                                    // Security: run as non-root when possible, no privilege escalation
                                    .withNewSecurityContext()
                                        .withAllowPrivilegeEscalation(false)
                                        .withReadOnlyRootFilesystem(false)
                                    .endSecurityContext()
                                .endContainer()
                            .endSpec()
                        .endTemplate()
                    .endSpec()
                    .build();

            log.info("Creating k8s Job: {} (image: {})", jobName, image);
            Instant start = Instant.now();

            // 2. Create the Job in k3s
            kubernetesClient.batch().v1().jobs()
                    .inNamespace(NAMESPACE)
                    .resource(job)
                    .create();

            // 3. Wait for the Job to complete
            kubernetesClient.batch().v1().jobs()
                    .inNamespace(NAMESPACE)
                    .withName(jobName)
                    .waitUntilCondition(
                            j -> j != null && j.getStatus() != null &&
                                    (j.getStatus().getSucceeded() != null || j.getStatus().getFailed() != null),
                            TIMEOUT_SECONDS + 10,  // Give a bit more than activeDeadlineSeconds
                            TimeUnit.SECONDS
                    );

            Instant end = Instant.now();
            long duration = Duration.between(start, end).toMillis();

            // 4. Find the Pod created by the Job and read logs
            List<Pod> pods = kubernetesClient.pods()
                    .inNamespace(NAMESPACE)
                    .withLabel("job-name", jobName)
                    .list()
                    .getItems();

            String stdout = "";
            String stderr = "";
            int exitCode = -1;

            if (!pods.isEmpty()) {
                Pod pod = pods.get(0);
                String podName = pod.getMetadata().getName();

                // Read stdout
                try {
                    stdout = kubernetesClient.pods()
                            .inNamespace(NAMESPACE)
                            .withName(podName)
                            .getLog();
                } catch (Exception e) {
                    log.warn("Could not read stdout from pod {}: {}", podName, e.getMessage());
                }

                // Determine exit code from container status
                try {
                    var containerStatuses = pod.getStatus().getContainerStatuses();
                    if (containerStatuses != null && !containerStatuses.isEmpty()) {
                        var terminated = containerStatuses.get(0).getState().getTerminated();
                        if (terminated != null) {
                            exitCode = terminated.getExitCode();
                            // If there's a reason for failure, add it to stderr
                            if (terminated.getReason() != null && !"Completed".equals(terminated.getReason())) {
                                stderr = "Container terminated: " + terminated.getReason();
                                if (terminated.getMessage() != null) {
                                    stderr += " — " + terminated.getMessage();
                                }
                            }
                        }
                    }
                } catch (Exception e) {
                    log.warn("Could not determine exit code for pod {}: {}", podName, e.getMessage());
                }

                // For k8s, stdout logs include both streams by default.
                // If exit code != 0, the log output likely contains error messages.
                if (exitCode != 0 && stderr.isEmpty()) {
                    stderr = stdout;
                    stdout = "";
                }
            }

            log.info("Job {} completed: exitCode={}, duration={}ms", jobName, exitCode, duration);

            // 5. Cleanup — delete the Job immediately (don't wait for TTL)
            try {
                kubernetesClient.batch().v1().jobs()
                        .inNamespace(NAMESPACE)
                        .withName(jobName)
                        .withPropagationPolicy(DeletionPropagation.BACKGROUND)
                        .delete();
            } catch (Exception e) {
                log.warn("Could not delete Job {}: {}", jobName, e.getMessage());
            }

            return new ExecutionResult(exitCode, stdout, stderr, duration);

        } catch (Exception e) {
            log.error("Kubernetes Job execution failed for {}", jobName, e);

            // Best-effort cleanup
            try {
                kubernetesClient.batch().v1().jobs()
                        .inNamespace(NAMESPACE)
                        .withName(jobName)
                        .withPropagationPolicy(DeletionPropagation.BACKGROUND)
                        .delete();
            } catch (Exception cleanupEx) {
                log.warn("Cleanup failed for Job {}: {}", jobName, cleanupEx.getMessage());
            }

            return new ExecutionResult(-1, "", "Kubernetes execution error: " + e.getMessage(), 0);
        }
    }
}
