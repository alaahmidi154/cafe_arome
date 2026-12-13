import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

import { environment } from '../../environments/environment';
import {
  CafeTable, CafeTableInput, NewReservation, Product, ProductInput,
  ReservationReceipt, ReservationRow, ReservationStatus
} from '../core/models';

const PRODUCT_BUCKET = 'product-images';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabasePublishableKey);
  }

  // ---------------------------------------------------------------- auth
  signIn(email: string, password: string) {
    return this.supabase.auth.signInWithPassword({ email, password });
  }

  signOut() {
    return this.supabase.auth.signOut();
  }

  async isLoggedIn(): Promise<boolean> {
    const { data } = await this.supabase.auth.getSession();
    return !!data.session;
  }

  async currentUserEmail(): Promise<string | null> {
    const { data } = await this.supabase.auth.getSession();
    return data.session?.user?.email ?? null;
  }

  resetPassword(email: string) {
    return this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname.replace(/login\/?$/, '') + 'login'
    });
  }

  // ---------------------------------------------------------------- products (public read)
  async getProducts(): Promise<Product[]> {
    const { data, error } = await this.supabase
      .from('products')
      .select('*')
      .order('category')
      .order('name');
    if (error) throw error;
    return (data || []).map(p => ({ ...p, price: Number(p.price) }));
  }

  async createProduct(input: ProductInput): Promise<Product> {
    const { data, error } = await this.supabase.from('products').insert(input).select().single();
    if (error) throw error;
    return { ...data, price: Number(data.price) };
  }

  async updateProduct(id: string, input: Partial<ProductInput>): Promise<Product> {
    const { data, error } = await this.supabase.from('products').update(input).eq('id', id).select().single();
    if (error) throw error;
    return { ...data, price: Number(data.price) };
  }

  async deleteProduct(id: string): Promise<void> {
    const { error } = await this.supabase.from('products').delete().eq('id', id);
    if (error) throw error;
  }

  /** Uploads a picture to Supabase Storage and returns its public URL. */
  async uploadProductImage(file: File): Promise<string> {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await this.supabase.storage.from(PRODUCT_BUCKET).upload(path, file, {
      cacheControl: '31536000',
      contentType: file.type
    });
    if (error) throw error;
    return this.supabase.storage.from(PRODUCT_BUCKET).getPublicUrl(path).data.publicUrl;
  }

  // ---------------------------------------------------------------- floor plan
  async getTables(includeInactive = false): Promise<CafeTable[]> {
    let query = this.supabase.from('cafe_tables').select('*').order('label');
    if (!includeInactive) query = query.eq('active', true);
    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(t => ({ ...t, pos_x: Number(t.pos_x), pos_y: Number(t.pos_y) }));
  }

  async createTable(input: CafeTableInput): Promise<CafeTable> {
    const { data, error } = await this.supabase.from('cafe_tables').insert(input).select().single();
    if (error) throw error;
    return { ...data, pos_x: Number(data.pos_x), pos_y: Number(data.pos_y) };
  }

  async updateTable(id: string, input: Partial<CafeTableInput>): Promise<void> {
    const { error } = await this.supabase.from('cafe_tables').update(input).eq('id', id);
    if (error) throw error;
  }

  async deleteTable(id: string): Promise<void> {
    const { error } = await this.supabase.from('cafe_tables').delete().eq('id', id);
    if (error) throw error;
  }

  // ---------------------------------------------------------------- reservations (visitors, via secure functions)
  async getTakenTableIds(date: string, slot: string): Promise<string[]> {
    const { data, error } = await this.supabase.rpc('get_taken_tables', { p_date: date, p_slot: slot });
    if (error) throw error;
    return (data as string[] | null) ?? [];
  }

  /** Returns the reservation code, e.g. "AR-7KQ2XM". */
  async createReservation(r: NewReservation): Promise<string> {
    const { data, error } = await this.supabase.rpc('create_reservation', {
      p_name: r.name,
      p_email: r.email,
      p_date: r.date,
      p_slot: r.slot,
      p_guests: r.guests,
      p_table_id: r.tableId,
      p_notes: r.notes || null
    });
    if (error) throw error;
    return data as string;
  }

  async getReservationReceipt(code: string, email: string): Promise<ReservationReceipt | null> {
    const { data, error } = await this.supabase.rpc('get_reservation', { p_code: code, p_email: email });
    if (error) throw error;
    return (data as ReservationReceipt | null) ?? null;
  }

  // ---------------------------------------------------------------- reservations (manager)
  async getReservations(): Promise<ReservationRow[]> {
    const { data, error } = await this.supabase
      .from('reservations')
      .select('*, cafe_tables(label, zone)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as ReservationRow[];
  }

  async updateReservationStatus(id: string, status: ReservationStatus): Promise<ReservationRow> {
    const { data, error } = await this.supabase
      .from('reservations')
      .update({ status })
      .eq('id', id)
      .select('*, cafe_tables(label, zone)')
      .single();
    if (error) throw error;
    return data as ReservationRow;
  }

  async deleteReservation(id: string): Promise<void> {
    const { error } = await this.supabase.from('reservations').delete().eq('id', id);
    if (error) throw error;
  }
}
