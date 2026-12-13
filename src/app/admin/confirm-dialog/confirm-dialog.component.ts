import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

/** Small in-page confirmation dialog (no blocking browser pop-ups). */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="backdrop" *ngIf="open" (click)="cancel.emit()">
      <div class="dialog" role="alertdialog" aria-modal="true" [attr.aria-label]="title" (click)="$event.stopPropagation()">
        <div class="icon" [class.danger]="danger"><i class="bi" [ngClass]="danger ? 'bi-trash3' : 'bi-question-lg'"></i></div>
        <h3>{{ title }}</h3>
        <p>{{ message }}</p>
        <div class="actions">
          <button type="button" class="btn-ghost" (click)="cancel.emit()">Cancel</button>
          <button type="button" [ngClass]="danger ? 'btn-danger-solid' : 'btn-dark-brown'" (click)="confirm.emit()">{{ confirmLabel }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .backdrop { position: fixed; inset: 0; background: rgba(29, 18, 5, .45); display: grid; place-items: center; z-index: 2000; padding: 20px; animation: fade .15s; }
    .dialog { background: #fff; border-radius: 18px; padding: 28px; max-width: 400px; width: 100%; text-align: center; box-shadow: 0 30px 60px rgba(0,0,0,.25); animation: pop .2s; }
    .icon { width: 54px; height: 54px; border-radius: 50%; background: var(--cream); color: var(--brown); display: grid; place-items: center; margin: 0 auto 12px; font-size: 1.4rem; }
    .icon.danger { background: #fbe9e7; color: var(--danger); }
    h3 { font-size: 1.2rem; font-weight: 600; margin: 0 0 6px; }
    p { color: var(--muted); margin: 0 0 22px; font-size: .92rem; }
    .actions { display: flex; gap: 10px; justify-content: center; }
    .btn-danger-solid { background: var(--danger); color: #fff; border: 2px solid var(--danger); border-radius: 8px; padding: 10px 22px; font-weight: 600; }
    .btn-danger-solid:hover { filter: brightness(1.1); }
    @keyframes fade { from { opacity: 0; } }
    @keyframes pop { from { transform: scale(.95); opacity: 0; } }
  `]
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Are you sure?';
  @Input() message = '';
  @Input() confirmLabel = 'Confirm';
  @Input() danger = false;
  @Output() confirm = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEsc() {
    if (this.open) this.cancel.emit();
  }
}
