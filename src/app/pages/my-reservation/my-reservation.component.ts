import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ReservationReceipt } from '../../core/models';
import { SupabaseService } from '../../services/supabase.service';
import { ReceiptComponent } from '../../shared/receipt/receipt.component';
import { LAST_RESERVATION_KEY } from '../reserve-page/reserve-page.component';

@Component({
  selector: 'app-my-reservation',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ReceiptComponent],
  templateUrl: './my-reservation.component.html',
  styleUrls: ['./my-reservation.component.scss']
})
export class MyReservationComponent implements OnInit {
  private db = inject(SupabaseService);
  private route = inject(ActivatedRoute);

  code = '';
  email = '';
  loading = signal(false);
  notFound = signal(false);
  error = signal('');
  receipt = signal<ReservationReceipt | null>(null);

  ngOnInit() {
    let saved: { code?: string; email?: string } = {};
    try { saved = JSON.parse(localStorage.getItem(LAST_RESERVATION_KEY) || '{}'); } catch { /* ignore */ }

    const fromUrl = this.route.snapshot.queryParamMap.get('code');
    this.code = (fromUrl || saved.code || '').toUpperCase();
    if (saved.email && (!fromUrl || fromUrl.toUpperCase() === saved.code?.toUpperCase())) this.email = saved.email;
    if (this.code && this.email) this.lookup();
  }

  async lookup() {
    const code = this.code.trim().toUpperCase();
    const email = this.email.trim();
    if (!code || !email) return;
    this.loading.set(true);
    this.notFound.set(false);
    this.error.set('');
    try {
      const r = await this.db.getReservationReceipt(code, email);
      this.receipt.set(r);
      this.notFound.set(!r);
      if (r) {
        try { localStorage.setItem(LAST_RESERVATION_KEY, JSON.stringify({ code, email })); } catch { /* ignore */ }
      }
    } catch {
      this.error.set('We could not reach our server. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  clear() {
    this.receipt.set(null);
    this.code = '';
    this.email = '';
  }
}
