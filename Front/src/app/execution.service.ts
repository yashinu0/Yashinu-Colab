import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface ExecutionResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs: number;
}

export interface CRequest {
  source: string;
  compileCmd: string;
  runCmd: string;
}

export interface ExecutionHistoryItem {
  id: number;
  language: string;
  sourceCode: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  status: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ExecutionService {
  private http = inject(HttpClient);
  private execUrl = `${environment.apiBaseUrl}/api/exec`;
  private historyUrl = `${environment.apiBaseUrl}/api/v1/history`;

  private getAuthHeaders(): HttpHeaders {
    const userData = localStorage.getItem('yashinu_user');
    if (userData) {
      const user = JSON.parse(userData);
      return new HttpHeaders({
        'Authorization': `Bearer ${user.token}`
      });
    }
    return new HttpHeaders();
  }

  runPython(code: string): Observable<ExecutionResult> {
    return this.http.post<ExecutionResult>(`${this.execUrl}/python`, code, {
      headers: this.getAuthHeaders().set('Content-Type', 'text/plain')
    });
  }

  runNode(code: string): Observable<ExecutionResult> {
    return this.http.post<ExecutionResult>(`${this.execUrl}/node`, code, {
      headers: this.getAuthHeaders().set('Content-Type', 'text/plain')
    });
  }

  runC(request: CRequest): Observable<ExecutionResult> {
    return this.http.post<ExecutionResult>(`${this.execUrl}/c`, request, {
      headers: this.getAuthHeaders()
    });
  }

  // History API
  getHistory(): Observable<ExecutionHistoryItem[]> {
    return this.http.get<ExecutionHistoryItem[]>(this.historyUrl, {
      headers: this.getAuthHeaders()
    });
  }

  deleteHistoryItem(id: number): Observable<any> {
    return this.http.delete(`${this.historyUrl}/${id}`, {
      headers: this.getAuthHeaders(),
      responseType: 'text'
    });
  }
}
