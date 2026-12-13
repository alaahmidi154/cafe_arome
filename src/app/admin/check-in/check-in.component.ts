import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ReservationRow } from '../../core/models';
import { slotLabel, todayIso } from '../../core/slots';
import { ReceiptComponent } from '../../shared/receipt/receipt.component';
import { AdminStore } from '../admin-store.service';

type Verdict = { kind: 'valid' | 'warn' | 'invalid'; title: string; text: string };

@Component({
  selector: 'app-check-in',
  standalone: true,
  imports: [CommonModule, FormsModule, ReceiptComponent],
  templateUrl: './check-in.component.html',
  styleUrls: ['./check-in.component.scss']
})
export class CheckInComponent implements OnInit {
  store = inject(AdminStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  input = '';
  searched = signal('');

  match = computed<ReservationRow | null>(() => {
    const code = this.searched();
    if (!code) return null;
    return this.store.reservations().find(r => (r.code ?? '').toUpperCase() === code) ?? null;
  });

  receipt = computed(() => (this.match() ? this.store.toReceipt(this.match()!) : null));

  verdict = computed<Verdict | null>(() => {
    const r = this.match();
    if (!r) return null;
    const date = this.store.dateOf(r);
    const today = todayIso();
    const when = `${slotLabel(this.store.slotOf(r))}`;
    if (r.status === 'Cancelled') return { kind: 'invalid', title: 'Cancelled reservation', text: 'This reservation was cancelled: the table is not held.' };
    if (r.status === 'Pending') return { kind: 'warn', title: 'Not confirmed yet', text: 'This request was never confirmed. Confirm it below if the table is free.' };
    if (date < today) return { kind: 'invalid', title: 'Expired', text: `This reservation was for ${new Date(date + 'T12:00').toDateString()}.` };
    if (date > today) return { kind: 'warn', title: 'Wrong day', text: `Valid reservation, but for ${new Date(date + 'T12:00').toDateString()} (${when}).` };
    return { kind: 'valid', title: 'Valid for today', text: `Table ${this.store.tableLabel(r)} · ${r.guests} ${r.guests === 1 ? 'guest' : 'guests'} · ${when}` };
  });

  todaysConfirmed = computed(() =>
    this.store.todayReservations().filter(r => r.status === 'Confirmed')
      .sort((a, b) => this.store.slotOf(a).localeCompare(this.store.slotOf(b))));

  ngOnInit() {
    this.route.queryParamMap.subscribe(q => {
      const code = (q.get('code') ?? '').toUpperCase();
      this.input = code;
      this.searched.set(code);
    });
  }

  check() {
    const code = this.input.trim().toUpperCase();
    this.router.navigate([], { queryParams: { code: code || null }, replaceUrl: true });
  }

  pick(r: ReservationRow) {
    this.input = r.code ?? '';
    this.check();
  }

  confirm(r: ReservationRow) {
    this.store.setStatus(r, 'Confirmed');
  }
}
