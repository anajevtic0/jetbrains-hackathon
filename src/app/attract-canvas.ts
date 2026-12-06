import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, PLATFORM_ID, ViewChild, inject } from '@angular/core';
import { mountAttractMode } from '../game';

@Component({
  selector: 'app-attract-canvas',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styles: [`
    :host { position: absolute; z-index: 0; inset: 0; display: block; overflow: hidden; opacity: .7; pointer-events: none; }
    canvas { display: block; width: 100%; height: 100%; object-fit: cover; }
  `],
})
export class AttractCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas', { static: true }) private readonly canvas!: ElementRef<HTMLCanvasElement>;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private stopAttractMode: (() => void) | null = null;

  ngAfterViewInit(): void {
    if (this.isBrowser && typeof CanvasRenderingContext2D !== 'undefined') {
      this.stopAttractMode = mountAttractMode(this.canvas.nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.stopAttractMode?.();
  }
}