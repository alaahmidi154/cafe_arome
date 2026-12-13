import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';

@Component({
  selector: 'app-hero',
  templateUrl: './hero.component.html',
  styleUrls: ['./hero.component.scss']
})
export class HeroComponent {
  @ViewChild('hero', { static: true }) hero!: ElementRef<HTMLElement>;

  private ticking = false;
  private reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Parallax: the photo moves slower than the page, the text lifts and fades out. */
  @HostListener('window:scroll')
  onScroll() {
    if (this.reduceMotion || this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => {
      const y = Math.min(window.scrollY, window.innerHeight);
      const el = this.hero.nativeElement;
      el.style.setProperty('--parallax', `${y * 0.35}px`);
      el.style.setProperty('--lift', `${y * -0.25}px`);
      el.style.setProperty('--fade', `${Math.max(0, 1 - y / (window.innerHeight * 0.6))}`);
      this.ticking = false;
    });
  }

  scrollDown(ev: Event) {
    ev.preventDefault();
    window.scrollTo({ top: this.hero.nativeElement.offsetHeight - 60, behavior: 'smooth' });
  }
}
