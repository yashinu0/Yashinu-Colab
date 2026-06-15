package com.codeplatform.execution;

public interface ExecutionService {
    ExecutionResult runPython(String code);
    ExecutionResult runNode(String code);
    ExecutionResult runC(String source, String compileCmd, String runCmd);
}
