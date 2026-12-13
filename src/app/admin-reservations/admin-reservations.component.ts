import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ReservationRow, ReservationStatus } from '../core/models';
import { slotLabel, todayIso } from '../core/slots';
import { AdminStore } from '../admin/admin-store.service';
import { ConfirmDialogComponent } from '../admin/confirm-dialog/confirm-dialog.component';
import { ReceiptComponent } from '../shared/receipt/receipt.component';

type When = 'upcoming' | 'today' | 'past' | 'all';
type StatusFilter = 'All' | ReservationStatus;

@Component({
  selector: 'app-admin-reservations',
  standalone: true,
  imports: [CommonModule, FormsModule, ReceiptComponent, ConfirmDialogComponent],
  templateUrl: './admin-reservations.component.html',
  styleUrls: ['./admin-reservations.component.scss']
})
export class AdminReservationsComponent implements OnInit {
  store = inject(AdminStore);
  private route = inject(ActivatedRoute);
  slotLabel = slotLabel;

  search = signal('');
  status = signal<StatusFilter>('All');
  when = signal<When>('upcoming');
  receiptOf = signal<ReservationRow | null>(null);
  receipt = computed(() => (this.receiptOf() ? this.store.toReceipt(this.receiptOf()!) : null));
  toDelete = signal<ReservationRow | null>(null);

  statuses: StatusFilter[] = ['All', 'Pending', 'Confirmed', 'Cancelled'];
  whens: { value: When; label: string }[] = [
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'today', label: 'Today' },
    { value: 'past', label: 'Past' },
    { value: 'all', label: 'All dates' }
  ];

  private byDate = computed(() => {
    const today = todayIso();
    return this.store.reservations().filter(r => {
      const d = this.store.dateOf(r);
      switch (this.when()) {
        case 'upcoming': return d >= today;
        case 'today': return d === today;
        case 'past': return d < today;
        default: return true;
      }
    });
  });

  filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    const list = this.byDate().filter(r =>
      (this.status() === 'All' || r.status === this.status()) &&
      (!q || [r.name, r.email, r.code ?? '', this.store.tableLabel(r)].some(v => v.toLowerCase().includes(q)))
    );
    // upcoming: soonest first · otherwise newest first
    return [...list].sort((a, b) => {
      const ka = this.store.dateOf(a) + this.store.slotOf(a), kb = this.store.dateOf(b) + this.store.slotOf(b);
      return this.when() === 'upcoming' || this.when() === 'today' ? ka.localeCompare(kb) : kb.localeCompare(ka);
    });
  });

  ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    const s = q.get('status') as StatusFilter | null;
    if (s && this.statuses.includes(s)) this.status.set(s);
    const w = q.get('when') as When | null;
    if (w && this.whens.some(x => x.value === w)) this.when.set(w);
  }

  count(s: StatusFilter): number {
    return s === 'All' ? this.byDate().length : this.byDate().filter(r => r.status === s).length;
  }

  setStatus(r: ReservationRow, s: ReservationStatus) {
    this.store.setStatus(r, s);
  }

  async confirmDelete() {
    const r = this.toDelete();
    this.toDelete.set(null);
    if (r) await this.store.deleteReservation(r);
  }
}
