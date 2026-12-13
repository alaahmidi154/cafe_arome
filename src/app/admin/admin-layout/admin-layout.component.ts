import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SupabaseService } from '../../services/supabase.service';
import { AdminStore } from '../admin-store.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss']
})
export class AdminLayoutComponent implements OnInit {
  store = inject(AdminStore);
  private db = inject(SupabaseService);
  private router = inject(Router);

  email = signal<string | null>(null);
  menuOpen = signal(false);

  nav = [
    { path: '/admin', icon: 'bi-grid-1x2', label: 'Overview', exact: true },
    { path: '/admin/reservations', icon: 'bi-calendar-check', label: 'Reservations', exact: false, badge: true },
    { path: '/admin/check-in', icon: 'bi-qr-code-scan', label: 'Check-in', exact: false },
    { path: '/admin/floor-plan', icon: 'bi-grid-3x3-gap', label: 'Floor plan', exact: false },
    { path: '/admin/products', icon: 'bi-cup-hot', label: 'Products', exact: false }
  ];

  async ngOnInit() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.menuOpen.set(false));
    this.email.set(await this.db.currentUserEmail());
    await this.store.loadAll();
  }

  initial(): string {
    return (this.email() ?? 'A').charAt(0).toUpperCase();
  }

  async logout() {
    await this.db.signOut();
    this.store.loaded.set(false);
    this.router.navigate(['/login']);
  }
}
