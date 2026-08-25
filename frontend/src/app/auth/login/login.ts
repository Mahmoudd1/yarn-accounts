import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { apiErrorMessage } from '../../core/api-error';
import { AppLanguage, LanguageService } from '../../core/language.service';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, TranslatePipe],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly language = inject(LanguageService);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  private redirectTo = '/';

  ngOnInit(): void {
    this.redirectTo = this.route.snapshot.queryParamMap.get('redirectTo') ?? '/';

    // Someone who still has a valid session should not be asked to log in again.
    this.authService.restoreSession().subscribe((user) => {
      if (user) {
        this.router.navigateByUrl(this.redirectTo);
      }
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.redirectTo),
      error: (error) => {
        this.errorMessage.set(apiErrorMessage(error, 'login.failed'));
        this.submitting.set(false);
        this.form.controls.password.reset();
      },
    });
  }

  protected switchLanguage(event: Event): void {
    this.language.use((event.target as HTMLSelectElement).value as AppLanguage);
  }
}
