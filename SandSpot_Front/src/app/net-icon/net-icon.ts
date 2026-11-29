import { Component } from '@angular/core';

/**
 * Icône de filet de volley (deux poteaux et un filet tendu).
 * Aucun emoji ne représente un filet de volley (🥅 est une cage de but),
 * d'où ce petit SVG. Il prend la couleur du texte autour (currentColor).
 */
@Component({
  selector: 'app-net-icon',
  template: `
    <svg viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 2.5v11.5M14 2.5v11.5" stroke-width="1.6" stroke-linecap="round" />
      <path d="M2 4h12M2 8.5h12" stroke-width="1.2" />
      <path d="M5 4v4.5M8 4v4.5M11 4v4.5" stroke-width="0.9" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: -0.125em;
    }
  `,
})
export class NetIcon {}
