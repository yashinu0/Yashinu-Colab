package com.codeplatform.execution;

import com.codeplatform.execution.service.ExecutionHistoryService;
import com.codeplatform.user.model.User;
import com.codeplatform.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/exec")
@RequiredArgsConstructor
public class ExecutionController {

    private final ExecutionService executionService;
    private final ExecutionHistoryService historyService;
    private final UserRepository userRepository;

    @PostMapping("/python")
    public ExecutionResult runPython(@RequestBody String code) {
        ExecutionResult result = executionService.runPython(code);
        saveIfAuthenticated("python", code, result);
        return result;
    }

    @PostMapping("/node")
    public ExecutionResult runNode(@RequestBody String code) {
        ExecutionResult result = executionService.runNode(code);
        saveIfAuthenticated("node", code, result);
        return result;
    }

    @PostMapping("/c")
    public ExecutionResult runC(@RequestBody CRequest request) {
        ExecutionResult result = executionService.runC(request.getSource(), request.getCompileCmd(), request.getRunCmd());
        saveIfAuthenticated("c", request.getSource(), result);
        return result;
    }

    /**
     * If the user is authenticated, save the execution to their history.
     * If not (anonymous execution), just skip saving.
     */
    private void saveIfAuthenticated(String language, String sourceCode, ExecutionResult result) {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
                String username = auth.getName();
                User user = userRepository.findByUsername(username).orElse(null);
                if (user != null) {
                    historyService.saveExecution(user, language, sourceCode, result);
                }
            }
        } catch (Exception e) {
            // Don't let history-saving failures break the execution response
            // The user still gets their result even if history fails
        }
    }
}
