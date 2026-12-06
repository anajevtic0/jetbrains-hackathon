import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Component, ElementRef, Input, PLATFORM_ID, ViewChild, inject } from '@angular/core';
import { drawAgentAvatar, type AgentId } from '../game';

@Component({
  selector: 'app-agent-avatar',
  template: '<canvas #canvas width="128" height="128" aria-hidden="true"></canvas>',
  styles: [`
    :host { display: block; }
    canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
  `],
})
export class AgentAvatarComponent implements AfterViewInit {
  @Input({ required: true }) agent!: AgentId;
  @ViewChild('canvas', { static: true }) private readonly canvas!: ElementRef<HTMLCanvasElement>;

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  ngAfterViewInit(): void {
    if (this.isBrowser && typeof CanvasRenderingContext2D !== 'undefined') {
      drawAgentAvatar(this.canvas.nativeElement, this.agent);
    }
  }
}