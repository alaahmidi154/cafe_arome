import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';

@Component({
  selector: 'app-login-admin',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink],
  templateUrl: './login-admin.component.html',
  styleUrls: ['./login-admin.component.scss']
})
export class LoginAdminComponent implements OnInit {
  email = '';
  password = '';
  showPassword = false;
  errorMessage = '';
  loading = false;

  constructor(private supabaseService: SupabaseService, private router: Router) {}

  async ngOnInit() {
    if (await this.supabaseService.isLoggedIn()) this.router.navigate(['/admin']);
  }

  async signIn() {
    if (!this.email.trim() || !this.password) {
      this.errorMessage = 'Please enter your e-mail and password.';
      return;
    }
    this.errorMessage = '';
    this.loading = true;
    const { error } = await this.supabaseService.signIn(this.email.trim(), this.password);
    this.loading = false;

    if (error) {
      this.errorMessage = error.message?.toLowerCase().includes('fetch')
        ? 'Cannot reach the server. Check your connection.'
        : 'Invalid e-mail or password.';
      return;
    }
    const redirect = new URLSearchParams(window.location.search).get('redirect');
    this.router.navigateByUrl(redirect && redirect.startsWith('/admin') ? redirect : '/admin');
  }
}
