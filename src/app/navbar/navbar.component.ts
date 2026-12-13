import { Component, HostListener, OnDestroy, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';

/** Pages whose header is dark: the transparent navbar uses light text there. */
const DARK_HEADER = /^\/(menu|reserve)(\/|\?|$)/;

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss']
})
export class NavbarComponent implements OnDestroy {
  private router = inject(Router);
  private sub: Subscription;

  open = false;
  scrolled = false;
  onDark = false;

  constructor() {
    // The navbar is created right after the first navigation, so read the current URL too.
    this.onDark = DARK_HEADER.test(this.router.url);
    this.sub = this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
      this.onDark = DARK_HEADER.test(e.urlAfterRedirects);
      this.open = false;
      setTimeout(() => this.onScroll());
    });
  }

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled = window.scrollY > 40;
  }

  close() {
    this.open = false;
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }
}
