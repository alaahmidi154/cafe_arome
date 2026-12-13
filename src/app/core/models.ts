export type ReservationStatus = 'Pending' | 'Confirmed' | 'Cancelled';
export type TableShape = 'round' | 'square' | 'rect';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image_url: string | null;
  available: boolean;
  featured: boolean;
  created_at?: string;
}

export type ProductInput = Omit<Product, 'id' | 'created_at'>;

export interface CafeTable {
  id: string;
  label: string;
  seats: number;
  zone: string;
  shape: TableShape;
  pos_x: number;
  pos_y: number;
  active: boolean;
}

export type CafeTableInput = Omit<CafeTable, 'id'>;

export interface ReservationRow {
  id: string;
  created_at: string;
  name: string;
  email: string;
  date: string;
  time: string;
  slot: string | null;
  guests: number;
  status: ReservationStatus;
  code: string | null;
  notes: string | null;
  table_id: string | null;
  confirmed_at: string | null;
  cafe_tables?: { label: string; zone: string } | null;
}

export interface NewReservation {
  name: string;
  email: string;
  date: string;
  slot: string;
  guests: number;
  tableId: string;
  notes?: string;
}

/** What a visitor can see about their own booking (returned by get_reservation). */
export interface ReservationReceipt {
  code: string;
  name: string;
  date: string;
  slot: string;
  guests: number;
  status: ReservationStatus;
  notes: string | null;
  table_label: string | null;
  zone: string | null;
  created_at: string;
  confirmed_at: string | null;
}
