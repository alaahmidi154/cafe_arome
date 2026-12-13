import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { ReservationReceipt } from '../../core/models';
import { slotLabel } from '../../core/slots';

@Component({
  selector: 'app-receipt',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './receipt.component.html',
  styleUrls: ['./receipt.component.scss']
})
export class ReceiptComponent implements OnChanges {
  @Input({ required: true }) receipt!: ReservationReceipt;
  /** Show the print button (hidden in the manager's check-in view). */
  @Input() printable = true;

  qr = '';
  slotLabel = slotLabel;
  private qrFor = '';

  async ngOnChanges() {
    const key = `${this.receipt?.code}|${this.receipt?.status}`;
    if (key === this.qrFor) return;
    this.qrFor = key;
    this.qr = '';
    if (this.receipt?.status !== 'Confirmed') return;
    // Staff scan this QR at the door: it opens the check-in screen of the dashboard.
    const url = new URL(`admin/check-in?code=${encodeURIComponent(this.receipt.code)}`, document.baseURI).href;
    const QRCode = await import('qrcode');
    const data = await QRCode.toDataURL(url, {
      margin: 1,
      width: 320,
      errorCorrectionLevel: 'M',
      color: { dark: '#2A1A05', light: '#ffffff' }
    });
    if (key === this.qrFor) this.qr = data;
  }

  print() {
    window.print();
  }
}
