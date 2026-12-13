import { Component } from '@angular/core';

/** Homepage teaser for the reservation flow (the booking itself happens on /reserve). */
@Component({
  selector: 'app-reservation',
  templateUrl: './reservation.component.html',
  styleUrls: ['./reservation.component.scss']
})
export class ReservationComponent {
  steps = [
    { icon: 'bi-calendar3', title: 'Pick a time', text: 'Choose your day and a 2-hour slot.' },
    { icon: 'bi-grid-3x3-gap', title: 'Choose your table', text: 'See our floor plan and pick your favourite spot.' },
    { icon: 'bi-qr-code', title: 'Get your receipt', text: 'Once confirmed, show your QR code at the door.' }
  ];
}
