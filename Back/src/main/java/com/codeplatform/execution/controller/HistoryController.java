package com.codeplatform.execution.controller;

import com.codeplatform.execution.dto.ExecutionHistoryDto;
import com.codeplatform.execution.service.ExecutionHistoryService;
import com.codeplatform.user.model.User;
import com.codeplatform.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/history")
@RequiredArgsConstructor
public class HistoryController {

    private final ExecutionHistoryService historyService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<List<ExecutionHistoryDto>> getHistory(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(historyService.getHistory(user.getId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteExecution(@PathVariable Long id, @AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        boolean deleted = historyService.deleteExecution(id, user.getId());
        if (deleted) {
            return ResponseEntity.ok().body("Execution deleted");
        }
        return ResponseEntity.notFound().build();
    }
}
