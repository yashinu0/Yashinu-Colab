package com.codeplatform.execution;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ExecutionResult {
    private int exitCode;
    private String stdout;
    private String stderr;
    private long durationMs;
}
