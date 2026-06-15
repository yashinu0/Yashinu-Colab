import { Component, inject, signal, OnInit, AfterViewInit, NgZone } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MonacoEditorModule } from 'ngx-monaco-editor-v2';
import { ExecutionService, ExecutionResult, ExecutionHistoryItem } from './execution.service';
import { AuthService, AuthResponse } from './auth.service';
import { environment } from '../environments/environment';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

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
  private sanitizer = inject(DomSanitizer);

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

  // File Import/Export State
  isFilePanelOpen = signal<boolean>(false);
  isDragOver = false;
  importedFileName = '';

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

  getLanguageSvg(lang: string): SafeHtml {
    const icons: Record<string, string> = {
      python: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><path d="M12 2C6.48 2 5 4.48 5 7v1h7v1H4a2 2 0 0 0-2 2v4c0 2.52 1.48 4 5 4h1v-2c0-1.1.9-2 2-2h4a2 2 0 0 0 2-2V9c0-2.52-1.48-4-5-4zm-1 2.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2z"/><path d="M12 22c5.52 0 7-2.48 7-5v-1h-7v-1h8a2 2 0 0 0 2-2v-4c0-2.52-1.48-4-5-4h-1v2a2 2 0 0 1-2 2H10a2 2 0 0 0-2 2v4c0 2.52 1.48 4 5 4zm1-2.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>`,
      node: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/><line x1="12" y1="22" x2="12" y2="15.5"/><polyline points="22 8.5 12 15.5 2 8.5"/></svg>`,
      c: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="14" height="14"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`
    };
    const svg = icons[lang] || `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="14" height="14"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
    return this.sanitizer.bypassSecurityTrustHtml(svg);
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleString();
  }

  // File Panel
  toggleFilePanel() {
    this.isFilePanelOpen.set(!this.isFilePanelOpen());
  }

  // Drag & Drop handlers
  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = true;
  }

  onDragLeave() {
    this.isDragOver = false;
  }

  onFileDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.readFile(files[0]);
    }
  }

  onFileInputChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.readFile(input.files[0]);
      input.value = ''; // reset so same file can be re-selected
    }
  }

  private readFile(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      this.ngZone.run(() => {
        this.code.set(content);
        this.importedFileName = file.name;
        // Auto-detect language from extension
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (ext === 'py') {
          this.selectedLanguage.set('python');
          this.editorOptions = { ...this.editorOptions, language: 'python' };
        } else if (ext === 'js' || ext === 'ts') {
          this.selectedLanguage.set('node');
          this.editorOptions = { ...this.editorOptions, language: 'javascript' };
        } else if (ext === 'c' || ext === 'h' || ext === 'cpp') {
          this.selectedLanguage.set('c');
          this.editorOptions = { ...this.editorOptions, language: 'cpp' };
        }
      });
    };
    reader.readAsText(file);
  }

  // Export current code as a file
  exportFile() {
    const filename = this.getExportFilename();
    const blob = new Blob([this.code()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  getExportFilename(): string {
    const lang = this.selectedLanguage();
    const extensions: Record<string, string> = {
      python: 'main.py',
      node: 'main.js',
      c: 'main.c'
    };
    return extensions[lang] || 'code.txt';
  }
}
