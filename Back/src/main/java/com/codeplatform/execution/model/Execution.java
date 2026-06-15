package com.codeplatform.execution.model;

import com.codeplatform.user.model.User;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "executions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Execution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 20)
    private String language;

    @Column(name = "source_code", nullable = false, columnDefinition = "TEXT")
    private String sourceCode;

    @Column(columnDefinition = "TEXT")
    private String stdin;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "PENDING";

    @Column(name = "execution_time_ms")
    private Integer executionTimeMs;

    @Column(name = "k8s_job_name")
    private String k8sJobName;

    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @OneToOne(mappedBy = "execution", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private ExecutionResultEntity result;

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
    }
}
