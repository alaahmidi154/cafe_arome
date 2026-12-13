import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CafeTable, TableShape } from '../../core/models';
import { addDays, slotLabel, slotsFor, todayIso } from '../../core/slots';
import { FloorPlanComponent } from '../../shared/floor-plan/floor-plan.component';
import { AdminStore } from '../admin-store.service';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';

interface TableDraft { label: string; seats: number; shape: TableShape; zone: string; active: boolean; }

@Component({
  selector: 'app-floor-plan-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, FloorPlanComponent, ConfirmDialogComponent],
  templateUrl: './floor-plan-editor.component.html',
  styleUrls: ['./floor-plan-editor.component.scss']
})
export class FloorPlanEditorComponent {
  store = inject(AdminStore);
  slotLabel = slotLabel;

  mode = signal<'live' | 'edit'>('live');

  // ---- live view -----------------------------------------------------------
  date = signal(todayIso());
  slot = signal<string>(this.defaultSlot(todayIso()));
  slots = computed(() => slotsFor(this.date()));

  private active = computed(() => this.store.reservations().filter(r =>
    r.table_id && r.status !== 'Cancelled' && this.store.dateOf(r) === this.date() && this.store.slotOf(r) === this.slot()));

  occupancy = computed(() => {
    const map: Record<string, 'Pending' | 'Confirmed'> = {};
    for (const r of this.active()) map[r.table_id!] = r.status as 'Pending' | 'Confirmed';
    return map;
  });

  captions = computed(() => {
    const map: Record<string, string> = {};
    for (const r of this.active()) map[r.table_id!] = `${r.name.split(' ')[0]} · ${r.guests}p`;
    return map;
  });

  liveTables = computed(() => this.store.tables().filter(t => t.active));
  bookedCount = computed(() => this.active().length);
  guestsCount = computed(() => this.active().reduce((s, r) => s + r.guests, 0));

  // ---- layout editor ---------------------------------------------------------
  zone = signal<string | null>(null);
  selectedId = signal<string | null>(null);
  draft: TableDraft | null = null;
  newZone = '';
  confirmDelete = signal(false);

  zones = computed(() => {
    const z = Array.from(new Set(this.store.tables().map(t => t.zone)));
    return z.length ? z : ['Indoor'];
  });

  selected = computed(() => this.store.tables().find(t => t.id === this.selectedId()) ?? null);

  upcomingForSelected = computed(() => {
    const id = this.selectedId();
    return this.store.reservations().filter(r => r.table_id === id && r.status !== 'Cancelled' && this.store.dateOf(r) >= todayIso()).length;
  });

  // ---- live actions ---------------------------------------------------------
  setDate(d: string) {
    if (!d) return;
    this.date.set(d);
    if (!slotsFor(d).includes(this.slot())) this.slot.set(this.defaultSlot(d));
  }

  shiftDate(n: number) {
    this.setDate(addDays(this.date(), n));
  }

  private defaultSlot(d: string): string {
    const slots = slotsFor(d);
    if (d !== todayIso()) return slots[0];
    const now = new Date().getHours() * 60 + new Date().getMinutes();
    return slots.find(s => { const [h, m] = s.split(':').map(Number); return h * 60 + m + 120 > now; }) ?? slots[slots.length - 1];
  }

  // ---- editor actions -------------------------------------------------------
  select(t: CafeTable) {
    this.selectedId.set(t.id);
    this.draft = { label: t.label, seats: t.seats, shape: t.shape, zone: t.zone, active: t.active };
    this.newZone = '';
  }

  closeEditor() {
    this.selectedId.set(null);
    this.draft = null;
  }

  moved(e: { id: string; pos_x: number; pos_y: number }) {
    this.store.updateTable(e.id, { pos_x: e.pos_x, pos_y: e.pos_y }, true);
  }

  async save() {
    const t = this.selected();
    if (!t || !this.draft) return;
    const zone = this.draft.zone === '__new' ? this.newZone.trim() : this.draft.zone;
    if (!this.draft.label.trim() || !zone) return;
    const ok = await this.store.updateTable(t.id, {
      label: this.draft.label.trim().toUpperCase(),
      seats: Math.min(12, Math.max(1, Number(this.draft.seats) || 1)),
      shape: this.draft.shape,
      zone,
      active: this.draft.active
    });
    if (ok) { this.zone.set(zone); this.draft.zone = zone; }
  }

  async addTable() {
    const zone = this.zone() ?? this.zones()[0];
    const prefix = zone === 'Indoor' ? 'T' : zone === 'Terrace' ? 'P' : zone.charAt(0).toUpperCase();
    const used = this.store.tables().map(t => t.label);
    let n = 1;
    while (used.includes(prefix + n)) n++;
    const t = await this.store.addTable({ label: prefix + n, seats: 4, shape: 'square', zone, pos_x: 50, pos_y: 50, active: true });
    if (t) { this.zone.set(zone); this.select(t); }
  }

  async remove() {
    const t = this.selected();
    this.confirmDelete.set(false);
    if (!t) return;
    await this.store.deleteTable(t);
    this.closeEditor();
  }
}
