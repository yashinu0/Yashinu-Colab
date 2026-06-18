package com.codeplatform.config;

import io.fabric8.kubernetes.client.Config;
import io.fabric8.kubernetes.client.ConfigBuilder;
import io.fabric8.kubernetes.client.KubernetesClient;
import io.fabric8.kubernetes.client.KubernetesClientBuilder;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;

@Configuration
@ConditionalOnProperty(name = "execution.backend", havingValue = "kubernetes")
@Slf4j
public class KubernetesConfig {

    @Value("${kubernetes.kubeconfig:}")
    private String kubeconfigPath;

    @Value("${kubernetes.namespace:yashinu}")
    private String namespace;

    @Bean
    public KubernetesClient kubernetesClient() throws IOException {
        Config config;

        if (kubeconfigPath != null && !kubeconfigPath.isBlank()) {
            File kubeconfigFile = new File(kubeconfigPath);
            if (!kubeconfigFile.exists()) {
                throw new IllegalStateException(
                        "Kubeconfig file not found at: " + kubeconfigPath +
                        ". Copy it from the VM with: scp user@VM_IP:/etc/rancher/k3s/k3s.yaml " + kubeconfigPath
                );
            }
            String kubeconfigContent = Files.readString(kubeconfigFile.toPath());
            config = Config.fromKubeconfig(kubeconfigContent);
            log.info("Kubernetes client configured from kubeconfig: {}", kubeconfigPath);
        } else {
            // Fall back to default config (in-cluster or ~/.kube/config)
            config = new ConfigBuilder().build();
            log.info("Kubernetes client configured from default kubeconfig");
        }

        config.setNamespace(namespace);

        return new KubernetesClientBuilder()
                .withConfig(config)
                .build();
    }
}
