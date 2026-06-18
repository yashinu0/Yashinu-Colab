package com.codeplatform.execution;

import com.github.dockerjava.api.DockerClient;
import com.github.dockerjava.api.command.CreateContainerResponse;
import com.github.dockerjava.api.model.Bind;
import com.github.dockerjava.api.model.HostConfig;
import com.github.dockerjava.api.model.Volume;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.UUID;

@Service
@ConditionalOnProperty(name = "execution.backend", havingValue = "docker")
@RequiredArgsConstructor
@Slf4j
public class DockerExecutionService implements ExecutionService {

    private final DockerClient dockerClient;

    // We can use a local Windows directory to store source files before mounting them to Docker.
    private static final String HOST_WORKDIR = "C:/docker-certs/execution-workdir";

    // Reusing standard base images or custom ones. For now, let's use node/python/gcc images directly or custom configurations.
    private static final String PYTHON_IMAGE = "python:3.12-alpine";
    private static final String NODE_IMAGE   = "node:20-alpine";
    private static final String C_IMAGE      = "gcc:13";

    @Override
    public ExecutionResult runPython(String code) {
        return runInContainer(PYTHON_IMAGE, "python", "-c", code);
    }

    @Override
    public ExecutionResult runNode(String code) {
        return runInContainer(NODE_IMAGE, "node", "-e", code);
    }

    @Override
    public ExecutionResult runC(String source, String compileCmd, String runCmd) {
        // For C, we can generate a command that writes main.c, compiles, and runs it.
        // sh -c "echo 'base64_src' | base64 -d > main.c && gcc main.c -o app && ./app"
        String encodedSource = java.util.Base64.getEncoder().encodeToString(source.getBytes(StandardCharsets.UTF_8));
        String command = String.format("echo '%s' | base64 -d > main.c && %s && %s", encodedSource, compileCmd, runCmd);
        return runInContainer(C_IMAGE, "sh", "-c", command);
    }

    private ExecutionResult runInContainer(String image, String... entrypointAndArgs) {
        try {
            HostConfig hostConfig = HostConfig.newHostConfig()
                    .withMemory(256 * 1024 * 1024L) // 256MB
                    .withCpuCount(1L);

            log.info("Creating container with image: {}", image);
            CreateContainerResponse container = dockerClient.createContainerCmd(image)
                    .withHostConfig(hostConfig)
                    .withAttachStdout(true)
                    .withAttachStderr(true)
                    .withTty(false)
                    .withCmd(entrypointAndArgs)
                    .exec();

            String containerId = container.getId();
            log.info("Starting container: {}", containerId);
            
            Instant start = Instant.now();
            dockerClient.startContainerCmd(containerId).exec();

            // Wait for completion (with timeout)
            int exitCode = -1;
            try {
                exitCode = dockerClient.waitContainerCmd(containerId)
                        .start()
                        .awaitStatusCode();
            } catch (Exception e) {
                log.warn("Timeout or error waiting for container: {}", containerId, e);
            }

            Instant end = Instant.now();
            long duration = Duration.between(start, end).toMillis();

            // Retrieve logs
            StringBuilder stdoutBuilder = new StringBuilder();
            StringBuilder stderrBuilder = new StringBuilder();

            dockerClient.logContainerCmd(containerId)
                    .withStdOut(true)
                    .withStdErr(true)
                    .exec(new com.github.dockerjava.api.async.ResultCallback.Adapter<com.github.dockerjava.api.model.Frame>() {
                        @Override
                        public void onNext(com.github.dockerjava.api.model.Frame frame) {
                            String output = new String(frame.getPayload(), StandardCharsets.UTF_8);
                            if (frame.getStreamType() == com.github.dockerjava.api.model.StreamType.STDERR) {
                                stderrBuilder.append(output);
                            } else {
                                stdoutBuilder.append(output);
                            }
                        }
                    }).awaitCompletion();

            // Clean up container
            try {
                dockerClient.removeContainerCmd(containerId).withForce(true).exec();
            } catch (Exception e) {
                log.warn("Could not remove container: {}", containerId, e);
            }

            return new ExecutionResult(
                    exitCode,
                    stdoutBuilder.toString(),
                    stderrBuilder.toString(),
                    duration
            );

        } catch (Exception e) {
            log.error("Container execution failed", e);
            return new ExecutionResult(-1, "", e.getMessage(), 0);
        }
    }
}
