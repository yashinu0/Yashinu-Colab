import { Component, inject, signal, OnInit, AfterViewInit, NgZone } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MonacoEditorModule } from 'ngx-monaco-editor-v2';
import { ExecutionService, ExecutionResult, ExecutionHistoryItem } from './execution.service';
import { AuthService, AuthResponse } from './auth.service';
import { environment } from '../environments/environment';

declare const google: any;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, MonacoEditorModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit, AfterViewInit {
  private execService = inject(ExecutionService);
  private authService = inject(AuthService);
  private ngZone = inject(NgZone);

  private readonly GOOGLE_CLIENT_ID = environment.googleClientId;
  private googleInitialized = false;

  // Editor configurations
  editorOptions = {
    theme: 'vs-dark',
    language: 'python',
    fontSize: 14,
    minimap: { enabled: false },
    automaticLayout: true,
    readOnly: false
  };

  // State Management
  selectedLanguage = signal<string>('python');
  code = signal<string>('print("Hello, World!")');
  isRunning = signal<boolean>(false);
  output = signal<string>('');
  executionTime = signal<number | null>(null);
  exitCode = signal<number | null>(null);

  // Auth State
  currentUser = signal<AuthResponse | null>(null);
  isAuthModalOpen = signal<boolean>(false);
  isRegisterMode = signal<boolean>(false);

  // History State
  history = signal<ExecutionHistoryItem[]>([]);
  isHistoryPanelOpen = signal<boolean>(false);
  isLoadingHistory = signal<boolean>(false);

  // Auth Form Fields
  authUsername = '';
  authEmail = '';
  authPassword = '';
  authError = '';
  authSuccessMessage = '';

  // Default code snippets
  private snippets: Record<string, string> = {
    python: 'print("Hello from Python VM!")\n# Example function\ndef fib(n):\n    return n if n < 2 else fib(n-1) + fib(n-2)\nprint("Fibonacci(10):", fib(10))',
    node: 'console.log("Hello from Node.js VM!");\nconsole.log("Process version:", process.version);\nconsole.log("Current time:", new Date().toLocaleTimeString());',
    c: '#include <stdio.h>\n\nint main() {\n    printf("Hello from compiled C on VM!\\n");\n    for (int i = 0; i < 5; i++) {\n        printf("Index: %d\\n", i);\n    }\n    return 0;\n}'
  };

  ngOnInit() {
    // Load existing session if present
    const user = this.authService.getCurrentUser();
    if (user) {
      this.currentUser.set(user);
      this.loadHistory();
    }
  }

  ngAfterViewInit() {
    this.initGoogleSignIn();
  }

  private initGoogleSignIn() {
    if (typeof google !== 'undefined' && google.accounts) {
      google.accounts.id.initialize({
        client_id: this.GOOGLE_CLIENT_ID,
        callback: (response: any) => this.handleGoogleCredentialResponse(response),
        auto_select: false,
        cancel_on_tap_outside: true,
      });
      this.googleInitialized = true;
    } else {
      // GIS script hasn't loaded yet — retry
      setTimeout(() => this.initGoogleSignIn(), 500);
    }
  }

  private handleGoogleCredentialResponse(response: any) {
    this.ngZone.run(() => {
      const idToken = response.credential;
      this.authService.loginWithGoogle(idToken).subscribe({
        next: (res) => {
          this.currentUser.set(res);
          this.closeAuthModal();
          this.clearAuthForm();
          this.loadHistory();
        },
        error: (err) => {
          this.authError = 'Google authentication failed: ' + (err.error || 'Server error');
        }
      });
    });
  }

  isLoggedIn(): boolean {
    return this.currentUser() !== null;
  }

  onLanguageChange(lang: string) {
    this.selectedLanguage.set(lang);
    this.code.set(this.snippets[lang] || '');
    this.editorOptions = { ...this.editorOptions, language: lang === 'c' ? 'cpp' : lang };
  }

  runCode() {
    this.isRunning.set(true);
    this.output.set('');
    this.executionTime.set(null);
    this.exitCode.set(null);

    const lang = this.selectedLanguage();
    const currentCode = this.code();

    if (lang === 'python') {
      this.execService.runPython(currentCode).subscribe({
        next: (res) => this.handleResult(res),
        error: (err) => this.handleError(err)
      });
    } else if (lang === 'node') {
      this.execService.runNode(currentCode).subscribe({
        next: (res) => this.handleResult(res),
        error: (err) => this.handleError(err)
      });
    } else if (lang === 'c') {
      this.execService.runC({
        source: currentCode,
        compileCmd: 'gcc main.c -o app',
        runCmd: './app'
      }).subscribe({
        next: (res) => this.handleResult(res),
        error: (err) => this.handleError(err)
      });
    }
  }

  private handleResult(res: ExecutionResult) {
    this.isRunning.set(false);
    this.exitCode.set(res.exitCode);
    this.executionTime.set(res.durationMs);

    if (res.exitCode === 0) {
      this.output.set(res.stdout || 'Execution complete (no output).');
    } else {
      this.output.set(res.stderr || res.stdout || `Error: Process exited with code ${res.exitCode}`);
    }

    // Refresh history if logged in
    if (this.isLoggedIn()) {
      this.loadHistory();
    }
  }

  private handleError(err: any) {
    this.isRunning.set(false);
    this.exitCode.set(-1);
    this.output.set(`Backend error: ${err.message || 'Unable to connect to the execution backend.'}`);
  }

  // Auth Operations
  openAuthModal() {
    this.authError = '';
    this.authSuccessMessage = '';
    this.isAuthModalOpen.set(true);
    // Render Google button after DOM updates
    setTimeout(() => this.renderGoogleButton(), 100);
  }

  closeAuthModal() {
    this.isAuthModalOpen.set(false);
  }

  toggleAuthMode() {
    this.isRegisterMode.set(!this.isRegisterMode());
    this.authError = '';
    this.authSuccessMessage = '';
  }

  handleAuthSubmit() {
    this.authError = '';
    this.authSuccessMessage = '';

    if (this.isRegisterMode()) {
      // Register Flow
      this.authService.register(this.authUsername, this.authEmail, this.authPassword).subscribe({
        next: () => {
          this.authSuccessMessage = 'Registration successful! Please login.';
          this.isRegisterMode.set(false);
          this.authPassword = '';
        },
        error: (err) => {
          this.authError = err.error || 'Registration failed. Check your input.';
        }
      });
    } else {
      // Login Flow
      this.authService.login(this.authUsername, this.authPassword).subscribe({
        next: (res) => {
          this.currentUser.set(res);
          this.closeAuthModal();
          this.clearAuthForm();
          this.loadHistory();
        },
        error: (err) => {
          this.authError = 'Invalid credentials. Please try again.';
        }
      });
    }
  }

  logout() {
    this.authService.logout();
    this.currentUser.set(null);
    this.history.set([]);
    this.isHistoryPanelOpen.set(false);
  }

  private clearAuthForm() {
    this.authUsername = '';
    this.authEmail = '';
    this.authPassword = '';
    this.authError = '';
    this.authSuccessMessage = '';
  }

  // Render Google's official Sign-In button into the modal container
  private renderGoogleButton() {
    if (!this.googleInitialized) {
      setTimeout(() => this.renderGoogleButton(), 300);
      return;
    }

    const container = document.getElementById('google-btn-container');
    if (container) {
      container.innerHTML = ''; // Clear previous render
      google.accounts.id.renderButton(container, {
        type: 'standard',
        theme: 'filled_blue',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: 320,
      });
    }
  }

  // History Operations
  toggleHistoryPanel() {
    const isOpen = !this.isHistoryPanelOpen();
    this.isHistoryPanelOpen.set(isOpen);
    if (isOpen && this.isLoggedIn()) {
      this.loadHistory();
    }
  }

  loadHistory() {
    this.isLoadingHistory.set(true);
    this.execService.getHistory().subscribe({
      next: (items) => {
        this.history.set(items);
        this.isLoadingHistory.set(false);
      },
      error: () => {
        this.isLoadingHistory.set(false);
      }
    });
  }

  deleteHistoryItem(id: number, event: Event) {
    event.stopPropagation();
    this.execService.deleteHistoryItem(id).subscribe({
      next: () => {
        this.history.set(this.history().filter(item => item.id !== id));
      }
    });
  }

  loadFromHistory(item: ExecutionHistoryItem) {
    this.selectedLanguage.set(item.language);
    this.code.set(item.sourceCode);
    this.editorOptions = { ...this.editorOptions, language: item.language === 'c' ? 'cpp' : item.language };
    this.output.set(item.exitCode === 0 ? (item.stdout || '') : (item.stderr || item.stdout || ''));
    this.exitCode.set(item.exitCode);
    this.executionTime.set(item.durationMs);
    this.isHistoryPanelOpen.set(false);
  }

  getLanguageEmoji(lang: string): string {
    const emojis: Record<string, string> = { python: '🐍', node: '🟢', c: '🔵' };
    return emojis[lang] || '📄';
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleString();
  }
}
