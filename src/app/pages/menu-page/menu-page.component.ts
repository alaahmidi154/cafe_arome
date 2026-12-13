import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product } from '../../core/models';
import { SupabaseService } from '../../services/supabase.service';
import { RevealDirective } from '../../shared/reveal.directive';

type SortKey = 'popular' | 'price-asc' | 'price-desc' | 'name';

const CATEGORY_ICONS: Record<string, string> = {
  'Hot Drinks': 'bi-cup-hot',
  'Cold Drinks': 'bi-cup-straw',
  'Pastries': 'bi-basket',
  'Desserts': 'bi-cake2'
};

@Component({
  selector: 'app-menu-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RevealDirective],
  templateUrl: './menu-page.component.html',
  styleUrls: ['./menu-page.component.scss']
})
export class MenuPageComponent implements OnInit {
  private db = inject(SupabaseService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  products = signal<Product[]>([]);
  loading = signal(true);
  error = signal('');

  search = signal('');
  category = signal('All');
  sort = signal<SortKey>('popular');
  availableOnly = signal(false);

  categories = computed(() => ['All', ...Array.from(new Set(this.products().map(p => p.category))).sort()]);

  filtered = computed(() => {
    const q = this.normalize(this.search());
    const list = this.products().filter(p =>
      (this.category() === 'All' || p.category === this.category()) &&
      (!this.availableOnly() || p.available) &&
      (!q || this.normalize(`${p.name} ${p.description} ${p.category}`).includes(q))
    );
    const sorted = [...list];
    switch (this.sort()) {
      case 'price-asc': sorted.sort((a, b) => a.price - b.price); break;
      case 'price-desc': sorted.sort((a, b) => b.price - a.price); break;
      case 'name': sorted.sort((a, b) => a.name.localeCompare(b.name)); break;
      default: sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.available) - Number(a.available));
    }
    return sorted;
  });

  async ngOnInit() {
    const cat = this.route.snapshot.queryParamMap.get('category');
    if (cat) this.category.set(cat);
    try {
      this.products.set(await this.db.getProducts());
    } catch {
      this.error.set('The menu could not be loaded. Please refresh the page.');
    } finally {
      this.loading.set(false);
    }
  }

  setCategory(c: string) {
    this.category.set(c);
    this.router.navigate([], { queryParams: { category: c === 'All' ? null : c }, replaceUrl: true });
  }

  count(c: string): number {
    return c === 'All' ? this.products().length : this.products().filter(p => p.category === c).length;
  }

  icon(c: string): string {
    return c === 'All' ? 'bi-grid' : CATEGORY_ICONS[c] ?? 'bi-tag';
  }

  reset() {
    this.search.set('');
    this.availableOnly.set(false);
    this.setCategory('All');
  }

  private normalize(s: string): string {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }
}
