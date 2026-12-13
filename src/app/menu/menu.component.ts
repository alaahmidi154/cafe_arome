import { Component, OnInit, inject } from '@angular/core';
import { Product } from '../core/models';
import { SupabaseService } from '../services/supabase.service';

/** Homepage preview of the menu: favourites only, the full list lives on /menu. */
@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss']
})
export class MenuComponent implements OnInit {
  private db = inject(SupabaseService);

  products: Product[] = [];
  categories: string[] = [];
  loading = true;

  async ngOnInit() {
    try {
      const all = (await this.db.getProducts()).filter(p => p.available);
      const featured = all.filter(p => p.featured);
      this.products = (featured.length >= 4 ? featured : [...featured, ...all.filter(p => !p.featured)]).slice(0, 4);
      this.categories = Array.from(new Set(all.map(p => p.category))).sort();
    } catch {
      this.products = [];
    } finally {
      this.loading = false;
    }
  }
}
