import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ReservationRow } from '../../core/models';
import { addDays, slotLabel, slotsFor, todayIso } from '../../core/slots';
import { AdminStore } from '../admin-store.service';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './overview.component.html',
  styleUrls: ['./overview.component.scss']
})
export class OverviewComponent {
  store = inject(AdminStore);
  private router = inject(Router);
  slotLabel = slotLabel;
  today = todayIso();
  slotsToday = slotsFor(todayIso()).length;
  checkCode = '';

  greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  })();

  kpis = computed(() => {
    const today = this.store.todayReservations();
    const activeTables = this.store.tables().filter(t => t.active).length;
    const seatings = activeTables * slotsFor(this.today).length;
    const products = this.store.products();
    return {
      pending: this.store.pendingCount(),
      todayCount: today.length,
      todayGuests: today.reduce((s, r) => s + r.guests, 0),
      occupancy: seatings ? Math.round((today.length / seatings) * 100) : 0,
      activeTables,
      productsAvailable: products.filter(p => p.available).length,
      productsTotal: products.length
    };
  });

  /** Bookings for the next 7 days (not cancelled), for the bar chart. */
  week = computed(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(this.today, i));
    const counts = days.map(d => this.store.reservations().filter(r => this.store.dateOf(r) === d && r.status !== 'Cancelled'));
    const max = Math.max(1, ...counts.map(c => c.length));
    return days.map((d, i) => ({
      date: d,
      count: counts[i].length,
      confirmed: counts[i].filter(r => r.status === 'Confirmed').length,
      height: Math.max(4, (counts[i].length / max) * 100),
      isToday: i === 0
    }));
  });

  weekTotal = computed(() => this.week().reduce((s, d) => s + d.count, 0));

  schedule = computed(() => {
    const today = this.store.todayReservations();
    return slotsFor(this.today)
      .map(slot => ({ slot, items: today.filter(r => this.store.slotOf(r) === slot) }))
      .filter(g => g.items.length);
  });

  latestPending = computed(() => this.store.reservations().filter(r => r.status === 'Pending').slice(0, 5));

  checkReceipt() {
    const code = this.checkCode.trim().toUpperCase();
    if (code) this.router.navigate(['/admin/check-in'], { queryParams: { code } });
  }

  confirm(r: ReservationRow) { this.store.setStatus(r, 'Confirmed'); }
  cancel(r: ReservationRow) { this.store.setStatus(r, 'Cancelled'); }
}
