import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CafeTable } from '../../core/models';
import {
  MAX_DAYS_AHEAD, addDays, isSlotPast, reservationErrorMessage, slotLabel, slotsFor, todayIso
} from '../../core/slots';
import { SupabaseService } from '../../services/supabase.service';
import { FloorPlanComponent } from '../../shared/floor-plan/floor-plan.component';

export const LAST_RESERVATION_KEY = 'arome_last_reservation';

@Component({
  selector: 'app-reserve-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, FloorPlanComponent],
  templateUrl: './reserve-page.component.html',
  styleUrls: ['./reserve-page.component.scss']
})
export class ReservePageComponent implements OnInit {
  private db = inject(SupabaseService);

  readonly minDate = todayIso();
  readonly maxDate = addDays(todayIso(), MAX_DAYS_AHEAD);
  readonly maxGuests = 12;
  slotLabel = slotLabel;

  step = signal<1 | 2 | 3>(1);
  date = signal(todayIso());
  slot = signal<string | null>(null);
  guests = signal(2);

  tables = signal<CafeTable[]>([]);
  takenIds = signal<string[]>([]);
  tableId = signal<string | null>(null);
  loadingTables = signal(true);
  loadingTaken = signal(false);

  name = '';
  email = '';
  notes = '';

  submitting = signal(false);
  error = signal('');
  code = signal<string | null>(null);

  slots = computed(() => slotsFor(this.date()).map(s => ({ value: s, label: slotLabel(s), past: isSlotPast(this.date(), s) })));
  selectedTable = computed(() => this.tables().find(t => t.id === this.tableId()) ?? null);
  biggestTable = computed(() => Math.max(0, ...this.tables().map(t => t.seats)));
  freeTables = computed(() => this.tables().filter(t => !this.takenIds().includes(t.id) && t.seats >= this.guests()).length);

  async ngOnInit() {
    // If every slot of today is over, start on tomorrow.
    if (slotsFor(this.date()).every(s => isSlotPast(this.date(), s))) this.date.set(addDays(this.date(), 1));
    try {
      this.tables.set(await this.db.getTables());
    } catch {
      this.error.set('The floor plan could not be loaded. Please refresh the page.');
    } finally {
      this.loadingTables.set(false);
    }
  }

  // ---- step 1 ------------------------------------------------------------
  setDate(value: string) {
    if (!value || value < this.minDate || value > this.maxDate) return;
    this.date.set(value);
    if (this.slot() && (!slotsFor(value).includes(this.slot()!) || isSlotPast(value, this.slot()!))) this.slot.set(null);
    this.tableId.set(null);
  }

  shiftDate(days: number) {
    this.setDate(addDays(this.date(), days));
  }

  setGuests(n: number) {
    this.guests.set(Math.min(this.maxGuests, Math.max(1, n)));
    const t = this.selectedTable();
    if (t && t.seats < this.guests()) this.tableId.set(null);
  }

  pickSlot(s: string) {
    this.slot.set(s);
    this.tableId.set(null);
  }

  async goToTables() {
    if (!this.slot()) return;
    this.error.set('');
    this.step.set(2);
    await this.refreshTaken();
  }

  // ---- step 2 ------------------------------------------------------------
  async refreshTaken() {
    if (!this.slot()) return;
    this.loadingTaken.set(true);
    try {
      this.takenIds.set(await this.db.getTakenTableIds(this.date(), this.slot()!));
      if (this.tableId() && this.takenIds().includes(this.tableId()!)) this.tableId.set(null);
    } catch {
      this.error.set('We could not check which tables are free. Please try again.');
    } finally {
      this.loadingTaken.set(false);
    }
  }

  chooseTable(t: CafeTable) {
    this.tableId.set(this.tableId() === t.id ? null : t.id);
  }

  // ---- step 3 ------------------------------------------------------------
  get emailValid(): boolean {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email.trim());
  }

  async submit() {
    if (!this.tableId() || !this.slot() || !this.name.trim() || !this.emailValid) return;
    this.submitting.set(true);
    this.error.set('');
    try {
      const code = await this.db.createReservation({
        name: this.name.trim(),
        email: this.email.trim(),
        date: this.date(),
        slot: this.slot()!,
        guests: this.guests(),
        tableId: this.tableId()!,
        notes: this.notes.trim()
      });
      this.code.set(code);
      try {
        localStorage.setItem(LAST_RESERVATION_KEY, JSON.stringify({ code, email: this.email.trim() }));
      } catch { /* private mode: not a problem */ }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      this.error.set(reservationErrorMessage(e?.message));
      if (String(e?.message).includes('TABLE_TAKEN')) {
        this.tableId.set(null);
        this.step.set(2);
        await this.refreshTaken();
      }
    } finally {
      this.submitting.set(false);
    }
  }

  startOver() {
    this.code.set(null);
    this.step.set(1);
    this.slot.set(null);
    this.tableId.set(null);
    this.notes = '';
  }
}
