/**
 * 2-hour seatings, matching the opening hours (and the SQL function reservation_slots):
 * Mon–Sat 08:00–20:00 · Sun 09:00–17:00 (last Sunday seating ends 1 h before closing)
 */
export const MAX_DAYS_AHEAD = 60;

export function slotsFor(dateIso: string): string[] {
  if (!dateIso) return [];
  const day = new Date(dateIso + 'T12:00:00').getDay(); // 0 = Sunday
  return day === 0
    ? ['09:00', '11:00', '13:00', '15:00']
    : ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'];
}

export function slotLabel(slot: string): string {
  const [h, m] = slot.split(':').map(Number);
  const end = `${String(h + 2).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return `${slot} – ${end}`;
}

export function todayIso(): string {
  return toIso(new Date());
}

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(dateIso: string, days: number): string {
  const d = new Date(dateIso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return toIso(d);
}

/** A slot today that has already started can no longer be booked. */
export function isSlotPast(dateIso: string, slot: string): boolean {
  if (dateIso !== todayIso()) return dateIso < todayIso();
  const [h, m] = slot.split(':').map(Number);
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
}

/** Server error codes raised by create_reservation() → friendly messages. */
export function reservationErrorMessage(raw: string | undefined): string {
  const code = (raw || '').toUpperCase();
  if (code.includes('TABLE_TAKEN')) return 'Sorry, someone just booked this table. Please choose another one.';
  if (code.includes('TOO_MANY_GUESTS')) return 'This table is too small for your group. Please choose a bigger one.';
  if (code.includes('SLOT_PASSED')) return 'This time slot has already started. Please pick a later one.';
  if (code.includes('INVALID_SLOT')) return 'This time slot is not available on that day.';
  if (code.includes('INVALID_DATE')) return `Reservations are open from today up to ${MAX_DAYS_AHEAD} days ahead.`;
  if (code.includes('INVALID_EMAIL')) return 'Please enter a valid e-mail address.';
  if (code.includes('INVALID_NAME')) return 'Please enter your name.';
  if (code.includes('INVALID_TABLE')) return 'This table is no longer available.';
  return 'Something went wrong. Please try again in a moment.';
}
