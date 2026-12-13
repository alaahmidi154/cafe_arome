import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Product, ProductInput } from '../../core/models';
import { AdminStore } from '../admin-store.service';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';

const EMPTY: ProductInput = { name: '', description: '', price: 0, category: '', image_url: '', available: true, featured: false };
const MAX_IMAGE_MB = 3;

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './products.component.html',
  styleUrls: ['./products.component.scss']
})
export class ProductsComponent {
  store = inject(AdminStore);

  search = signal('');
  category = signal('All');

  editing = signal<Product | null>(null);
  formOpen = signal(false);
  form: ProductInput = { ...EMPTY };
  saving = signal(false);
  uploading = signal(false);
  formError = signal('');
  toDelete = signal<Product | null>(null);

  categories = computed(() => Array.from(new Set(this.store.products().map(p => p.category))).sort());

  filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    return this.store.products()
      .filter(p => (this.category() === 'All' || p.category === this.category()) &&
        (!q || `${p.name} ${p.description}`.toLowerCase().includes(q)))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  });

  stats = computed(() => {
    const all = this.store.products();
    return { total: all.length, available: all.filter(p => p.available).length, featured: all.filter(p => p.featured).length };
  });

  count(c: string) {
    return c === 'All' ? this.store.products().length : this.store.products().filter(p => p.category === c).length;
  }

  openNew() {
    this.editing.set(null);
    this.form = { ...EMPTY, category: this.category() !== 'All' ? this.category() : '' };
    this.formError.set('');
    this.formOpen.set(true);
  }

  openEdit(p: Product) {
    this.editing.set(p);
    const { id, created_at, ...rest } = p;
    this.form = { ...rest, image_url: rest.image_url ?? '' };
    this.formError.set('');
    this.formOpen.set(true);
  }

  close() {
    this.formOpen.set(false);
  }

  async onFile(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    (ev.target as HTMLInputElement).value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.formError.set('Please choose an image file.'); return; }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) { this.formError.set(`The image must be smaller than ${MAX_IMAGE_MB} MB.`); return; }
    this.uploading.set(true);
    this.formError.set('');
    try {
      this.form.image_url = await this.store.uploadImage(file);
    } catch (e: any) {
      this.formError.set('Upload failed: ' + (e?.message ?? 'unknown error'));
    } finally {
      this.uploading.set(false);
    }
  }

  async save() {
    const f = this.form;
    if (!f.name.trim()) return this.formError.set('Give the product a name.');
    if (!f.category.trim()) return this.formError.set('Choose or type a category.');
    if (!(Number(f.price) >= 0)) return this.formError.set('The price must be a positive number.');
    this.saving.set(true);
    const ok = await this.store.saveProduct({
      ...f,
      name: f.name.trim(),
      description: f.description.trim(),
      category: f.category.trim(),
      price: Math.round(Number(f.price) * 100) / 100,
      image_url: f.image_url?.trim() || null
    }, this.editing()?.id);
    this.saving.set(false);
    if (ok) this.close();
  }

  toggle(p: Product, key: 'available' | 'featured') {
    this.store.patchProduct(p, { [key]: !p[key] });
  }

  async confirmDelete() {
    const p = this.toDelete();
    this.toDelete.set(null);
    if (p) await this.store.deleteProduct(p);
  }
}
