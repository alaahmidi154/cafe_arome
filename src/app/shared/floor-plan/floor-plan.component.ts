import { CommonModule } from '@angular/common';
import {
  Component, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, ViewChild
} from '@angular/core';
import { CafeTable } from '../../core/models';

export type FloorPlanMode = 'pick' | 'view' | 'edit';
export type TableState = 'free' | 'taken' | 'small' | 'selected' | 'pending' | 'confirmed' | 'inactive';

interface Chair { x: number; y: number; rotate: number; }

@Component({
  selector: 'app-floor-plan',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './floor-plan.component.html',
  styleUrls: ['./floor-plan.component.scss']
})
export class FloorPlanComponent implements OnChanges {
  @Input() tables: CafeTable[] = [];
  @Input() mode: FloorPlanMode = 'pick';
  /** pick mode: tables already booked for the chosen slot */
  @Input() takenIds: string[] = [];
  /** pick mode: tables with fewer seats than this are disabled */
  @Input() guests = 1;
  @Input() selectedId: string | null = null;
  /** view mode: reservation status per table id */
  @Input() occupancy: Record<string, 'Pending' | 'Confirmed'> = {};
  /** view mode: small caption under a table (e.g. guest name) */
  @Input() captions: Record<string, string> = {};
  @Input() zone: string | null = null;

  @Output() tableClick = new EventEmitter<CafeTable>();
  @Output() tableMoved = new EventEmitter<{ id: string; pos_x: number; pos_y: number }>();
  @Output() zoneChange = new EventEmitter<string>();

  @ViewChild('room', { static: false }) room?: ElementRef<HTMLDivElement>;

  zones: string[] = [];
  activeZone = '';
  dragging: { id: string; x: number; y: number } | null = null;
  private moved = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tables'] || changes['zone']) {
      const found = Array.from(new Set(this.tables.map(t => t.zone)));
      this.zones = found.sort((a, b) => (a === 'Indoor' ? -1 : b === 'Indoor' ? 1 : a.localeCompare(b)));
      if (this.zone && this.zones.includes(this.zone)) this.activeZone = this.zone;
      else if (!this.zones.includes(this.activeZone)) this.activeZone = this.zones[0] ?? '';
    }
  }

  get visibleTables(): CafeTable[] {
    return this.tables.filter(t => t.zone === this.activeZone);
  }

  selectZone(z: string) {
    this.activeZone = z;
    this.zoneChange.emit(z);
  }

  freeCount(z: string): number {
    return this.tables.filter(t => t.zone === z && this.state(t) === 'free').length;
  }

  state(t: CafeTable): TableState {
    if (this.mode === 'edit') return t.active ? (t.id === this.selectedId ? 'selected' : 'free') : 'inactive';
    if (this.mode === 'view') {
      if (!t.active) return 'inactive';
      return this.occupancy[t.id] === 'Confirmed' ? 'confirmed' : this.occupancy[t.id] === 'Pending' ? 'pending' : 'free';
    }
    if (this.takenIds.includes(t.id)) return 'taken';
    if (t.seats < this.guests) return 'small';
    if (t.id === this.selectedId) return 'selected';
    return 'free';
  }

  clickable(t: CafeTable): boolean {
    const s = this.state(t);
    return this.mode !== 'pick' || s === 'free' || s === 'selected';
  }

  tooltip(t: CafeTable): string {
    const s = this.state(t);
    const base = `Table ${t.label} · ${t.seats} seats`;
    if (s === 'taken') return `${base} · already booked for this time`;
    if (s === 'small') return `${base} · too small for ${this.guests} guests`;
    if (s === 'inactive') return `${base} · hidden from visitors`;
    return base;
  }

  // ---- geometry ----------------------------------------------------------
  size(t: CafeTable): { w: number; h: number } {
    if (t.shape === 'rect') return { w: 64 + t.seats * 11, h: 64 };
    const s = 50 + t.seats * 5;
    return { w: s, h: s };
  }

  pos(t: CafeTable): { x: number; y: number } {
    return this.dragging?.id === t.id ? { x: this.dragging.x, y: this.dragging.y } : { x: t.pos_x, y: t.pos_y };
  }

  chairs(t: CafeTable): Chair[] {
    const { w, h } = this.size(t);
    const rx = w / 2 + 11, ry = h / 2 + 11;
    const list: Chair[] = [];
    if (t.shape === 'round') {
      for (let i = 0; i < t.seats; i++) {
        const a = (2 * Math.PI * i) / t.seats - Math.PI / 2;
        list.push({ x: w / 2 + rx * Math.cos(a), y: h / 2 + ry * Math.sin(a), rotate: (a * 180) / Math.PI + 90 });
      }
      return list;
    }
    // square / rect: spread chairs along the long sides first, one at each end if odd/large
    const ends = t.shape === 'rect' && t.seats >= 6 ? 2 : t.seats >= 4 && t.shape === 'square' ? 2 : 0;
    const sides = t.seats - ends;
    const top = Math.ceil(sides / 2), bottom = sides - top;
    for (let i = 0; i < top; i++) list.push({ x: (w * (i + 1)) / (top + 1), y: -11, rotate: 0 });
    for (let i = 0; i < bottom; i++) list.push({ x: (w * (i + 1)) / (bottom + 1), y: h + 11, rotate: 180 });
    if (ends >= 1) list.push({ x: -11, y: h / 2, rotate: 270 });
    if (ends >= 2) list.push({ x: w + 11, y: h / 2, rotate: 90 });
    return list;
  }

  // ---- interaction ---------------------------------------------------------
  onClick(t: CafeTable) {
    if (this.moved) { this.moved = false; return; }
    if (this.clickable(t)) this.tableClick.emit(t);
  }

  onPointerDown(ev: PointerEvent, t: CafeTable) {
    if (this.mode !== 'edit') return;
    (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
    this.dragging = { id: t.id, x: t.pos_x, y: t.pos_y };
    this.moved = false;
  }

  onPointerMove(ev: PointerEvent) {
    if (!this.dragging || !this.room) return;
    const r = this.room.nativeElement.getBoundingClientRect();
    const x = Math.min(95, Math.max(5, ((ev.clientX - r.left) / r.width) * 100));
    const y = Math.min(92, Math.max(8, ((ev.clientY - r.top) / r.height) * 100));
    if (Math.abs(x - this.dragging.x) + Math.abs(y - this.dragging.y) > 0.3) this.moved = true;
    this.dragging = { ...this.dragging, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }

  onPointerUp() {
    if (!this.dragging) return;
    const d = this.dragging;
    this.dragging = null;
    if (this.moved) this.tableMoved.emit({ id: d.id, pos_x: d.x, pos_y: d.y });
  }

  trackById(_: number, t: CafeTable) { return t.id; }
}
