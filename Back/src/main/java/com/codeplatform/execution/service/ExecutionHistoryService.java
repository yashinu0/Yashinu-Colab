package com.codeplatform.execution.service;

import com.codeplatform.execution.ExecutionResult;
import com.codeplatform.execution.dto.ExecutionHistoryDto;
import com.codeplatform.execution.model.Execution;
import com.codeplatform.execution.model.ExecutionResultEntity;
import com.codeplatform.execution.repository.ExecutionRepository;
import com.codeplatform.user.model.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ExecutionHistoryService {

    private final ExecutionRepository executionRepository;

    @Transactional
    public void saveExecution(User user, String language, String sourceCode, ExecutionResult result) {
        Execution execution = Execution.builder()
                .user(user)
                .language(language)
                .sourceCode(sourceCode)
                .status(result.getExitCode() == 0 ? "SUCCESS" : "FAILED")
                .executionTimeMs((int) result.getDurationMs())
                .completedAt(Instant.now())
                .build();

        ExecutionResultEntity resultEntity = ExecutionResultEntity.builder()
                .execution(execution)
                .stdout(result.getStdout())
                .stderr(result.getStderr())
                .exitCode(result.getExitCode())
                .build();

        execution.setResult(resultEntity);
        executionRepository.save(execution);
        log.info("Saved execution history for user={} language={} exitCode={}", user.getUsername(), language, result.getExitCode());
    }

    public List<ExecutionHistoryDto> getHistory(Long userId) {
        return executionRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public boolean deleteExecution(Long executionId, Long userId) {
        if (executionRepository.existsByIdAndUserId(executionId, userId)) {
            executionRepository.deleteByIdAndUserId(executionId, userId);
            return true;
        }
        return false;
    }

    private ExecutionHistoryDto toDto(Execution exec) {
        ExecutionHistoryDto.ExecutionHistoryDtoBuilder builder = ExecutionHistoryDto.builder()
                .id(exec.getId())
                .language(exec.getLanguage())
                .sourceCode(exec.getSourceCode())
                .durationMs(exec.getExecutionTimeMs())
                .status(exec.getStatus())
                .createdAt(exec.getCreatedAt());

        if (exec.getResult() != null) {
            builder.stdout(exec.getResult().getStdout())
                   .stderr(exec.getResult().getStderr())
                   .exitCode(exec.getResult().getExitCode());
        }

        return builder.build();
    }
}
