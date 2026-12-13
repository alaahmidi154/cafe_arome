import { AfterViewInit, Directive, ElementRef, Input, OnDestroy } from '@angular/core';

/**
 * Fades and slides an element in when it scrolls into view.
 * Usage: <div appReveal>…</div> or <div appReveal [revealDelay]="150">…</div>
 * Replays each time it comes back into view (set [revealRepeat]="false" to animate only once).
 * Respects the "reduce motion" accessibility setting (see styles.scss).
 */
@Directive({
  selector: '[appReveal]',
  standalone: true
})
export class RevealDirective implements AfterViewInit, OnDestroy {
  @Input() revealDelay = 0;
  @Input() revealFrom: 'up' | 'left' | 'right' | 'zoom' = 'up';
  /** Replay the animation every time the element comes back into view. */
  @Input() revealRepeat = true;

  private observer?: IntersectionObserver;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngAfterViewInit() {
    const node = this.el.nativeElement;
    if (typeof IntersectionObserver === 'undefined') return;

    node.classList.add('reveal', `reveal-${this.revealFrom}`);
    node.style.transitionDelay = `${this.revealDelay}ms`;

    this.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          node.classList.add('revealed');
          if (!this.revealRepeat) this.observer?.disconnect();
        } else if (this.revealRepeat) {
          // fully out of view again: reset so it animates the next time it appears
          node.classList.remove('revealed');
        }
      }
    }, { threshold: [0, 0.12], rootMargin: '0px 0px -40px 0px' });
    this.observer.observe(node);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
