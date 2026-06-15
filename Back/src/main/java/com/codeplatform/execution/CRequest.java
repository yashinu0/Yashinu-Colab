package com.codeplatform.execution;

import lombok.Data;

@Data
public class CRequest {
    private String source;
    private String compileCmd;
    private String runCmd;
}
