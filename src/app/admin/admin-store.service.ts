import { Injectable, computed, inject, signal } from '@angular/core';
import {
  CafeTable, CafeTableInput, Product, ProductInput, ReservationReceipt, ReservationRow, ReservationStatus
} from '../core/models';
import { todayIso } from '../core/slots';
import { SupabaseService } from '../services/supabase.service';

export interface Toast { id: number; text: string; kind: 'success' | 'error' | 'info'; }

/** Shared state for every dashboard page (loaded once, kept in sync after each change). */
@Injectable({ providedIn: 'root' })
export class AdminStore {
  private db = inject(SupabaseService);

  reservations = signal<ReservationRow[]>([]);
  tables = signal<CafeTable[]>([]);
  products = signal<Product[]>([]);
  loading = signal(false);
  loaded = signal(false);
  toasts = signal<Toast[]>([]);

  pendingCount = computed(() => this.reservations().filter(r => r.status === 'Pending').length);
  todayReservations = computed(() =>
    this.reservations().filter(r => this.dateOf(r) === todayIso() && r.status !== 'Cancelled'));

  async loadAll(force = false) {
    if (this.loading() || (this.loaded() && !force)) return;
    this.loading.set(true);
    try {
      const [reservations, tables, products] = await Promise.all([
        this.db.getReservations(), this.db.getTables(true), this.db.getProducts()
      ]);
      this.reservations.set(reservations);
      this.tables.set(tables);
      this.products.set(products);
      this.loaded.set(true);
    } catch (e: any) {
      this.toast('Could not load the data: ' + (e?.message ?? 'unknown error'), 'error');
    } finally {
      this.loading.set(false);
    }
  }

  // ---- helpers ---------------------------------------------------------------
  dateOf(r: ReservationRow): string {
    return String(r.date).slice(0, 10);
  }

  slotOf(r: ReservationRow): string {
    return r.slot ?? String(r.time ?? '').slice(0, 5);
  }

  tableLabel(r: ReservationRow): string {
    return r.cafe_tables?.label ?? this.tables().find(t => t.id === r.table_id)?.label ?? '—';
  }

  toReceipt(r: ReservationRow): ReservationReceipt {
    const t = this.tables().find(x => x.id === r.table_id);
    return {
      code: r.code ?? '—', name: r.name, date: this.dateOf(r), slot: this.slotOf(r), guests: r.guests,
      status: r.status, notes: r.notes, table_label: r.cafe_tables?.label ?? t?.label ?? null,
      zone: r.cafe_tables?.zone ?? t?.zone ?? null, created_at: r.created_at, confirmed_at: r.confirmed_at
    };
  }

  toast(text: string, kind: Toast['kind'] = 'success') {
    const id = Date.now() + Math.random();
    this.toasts.update(list => [...list, { id, text, kind }]);
    setTimeout(() => this.toasts.update(list => list.filter(t => t.id !== id)), 4000);
  }

  // ---- reservations ----------------------------------------------------------
  async setStatus(r: ReservationRow, status: ReservationStatus) {
    try {
      const updated = await this.db.updateReservationStatus(r.id, status);
      this.reservations.update(list => list.map(x => (x.id === r.id ? updated : x)));
      this.toast(`${r.name}'s reservation is now ${status.toLowerCase()}.`);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      this.toast(msg.includes('duplicate') || e?.code === '23505'
        ? 'This table is already booked by someone else for that time.'
        : 'Update failed: ' + msg, 'error');
    }
  }

  async deleteReservation(r: ReservationRow) {
    try {
      await this.db.deleteReservation(r.id);
      this.reservations.update(list => list.filter(x => x.id !== r.id));
      this.toast('Reservation deleted.');
    } catch (e: any) {
      this.toast('Delete failed: ' + (e?.message ?? ''), 'error');
    }
  }

  // ---- products --------------------------------------------------------------
  async saveProduct(input: ProductInput, id?: string): Promise<boolean> {
    try {
      if (id) {
        const p = await this.db.updateProduct(id, input);
        this.products.update(list => list.map(x => (x.id === id ? p : x)));
        this.toast(`“${p.name}” updated.`);
      } else {
        const p = await this.db.createProduct(input);
        this.products.update(list => [...list, p]);
        this.toast(`“${p.name}” added to the menu.`);
      }
      return true;
    } catch (e: any) {
      this.toast('Could not save the product: ' + (e?.message ?? ''), 'error');
      return false;
    }
  }

  async patchProduct(p: Product, patch: Partial<ProductInput>) {
    const before = p;
    this.products.update(list => list.map(x => (x.id === p.id ? { ...x, ...patch } : x)));
    try {
      await this.db.updateProduct(p.id, patch);
    } catch (e: any) {
      this.products.update(list => list.map(x => (x.id === p.id ? before : x)));
      this.toast('Update failed: ' + (e?.message ?? ''), 'error');
    }
  }

  async deleteProduct(p: Product) {
    try {
      await this.db.deleteProduct(p.id);
      this.products.update(list => list.filter(x => x.id !== p.id));
      this.toast(`“${p.name}” removed from the menu.`);
    } catch (e: any) {
      this.toast('Delete failed: ' + (e?.message ?? ''), 'error');
    }
  }

  uploadImage(file: File) {
    return this.db.uploadProductImage(file);
  }

  // ---- tables ----------------------------------------------------------------
  async addTable(input: CafeTableInput): Promise<CafeTable | null> {
    try {
      const t = await this.db.createTable(input);
      this.tables.update(list => [...list, t]);
      this.toast(`Table ${t.label} added.`);
      return t;
    } catch (e: any) {
      this.toast(String(e?.message).includes('duplicate') ? 'A table with this name already exists.' : 'Could not add the table.', 'error');
      return null;
    }
  }

  async updateTable(id: string, patch: Partial<CafeTableInput>, silent = false): Promise<boolean> {
    const before = this.tables().find(t => t.id === id);
    this.tables.update(list => list.map(t => (t.id === id ? { ...t, ...patch } : t)));
    try {
      await this.db.updateTable(id, patch);
      if (!silent) this.toast('Table saved.');
      return true;
    } catch (e: any) {
      if (before) this.tables.update(list => list.map(t => (t.id === id ? before : t)));
      this.toast(String(e?.message).includes('duplicate') ? 'A table with this name already exists.' : 'Could not save the table.', 'error');
      return false;
    }
  }

  async deleteTable(t: CafeTable) {
    try {
      await this.db.deleteTable(t.id);
      this.tables.update(list => list.filter(x => x.id !== t.id));
      this.toast(`Table ${t.label} deleted.`);
    } catch (e: any) {
      this.toast('Could not delete the table: ' + (e?.message ?? ''), 'error');
    }
  }
}
