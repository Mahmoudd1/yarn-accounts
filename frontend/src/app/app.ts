import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AppLanguage, LanguageService } from './core/language.service';
import { AuthService } from './auth/auth.service';
import { environment } from '../environments/environment';

interface HealthResponse {
  status: string;
}

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly language = inject(LanguageService);
  protected readonly auth = inject(AuthService);

  protected readonly healthStatus = signal<string | null>(null);
  protected readonly healthError = signal(false);

  ngOnInit(): void {
    this.http.get<HealthResponse>(`${environment.apiUrl}/api/health`).subscribe({
      next: (response) => this.healthStatus.set(response.status),
      error: () => this.healthError.set(true),
    });
  }

  protected signOut(): void {
    // Clear locally even if the call fails, so the UI never claims a session the
    // server has already dropped.
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => {
        this.auth.clear();
        this.router.navigate(['/login']);
      },
    });
  }

  protected switchLanguage(event: Event): void {
    this.language.use((event.target as HTMLSelectElement).value as AppLanguage);
  }
}
