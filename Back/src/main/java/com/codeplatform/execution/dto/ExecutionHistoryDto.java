package com.codeplatform.execution.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExecutionHistoryDto {
    private Long id;
    private String language;
    private String sourceCode;
    private String stdout;
    private String stderr;
    private int exitCode;
    private Integer durationMs;
    private String status;
    private Instant createdAt;
}
