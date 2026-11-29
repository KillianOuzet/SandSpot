import { Component } from '@angular/core';

/**
 * Icône de coucher de soleil (demi-soleil sur l'horizon, flèche vers le bas).
 * Même principe que NetIcon : un SVG au trait plutôt qu'un emoji, dont le rendu varie
 * selon le système et jure avec le reste de l'interface. Il prend la couleur du texte (currentColor).
 */
@Component({
  selector: 'app-sunset-icon',
  template: `
    <svg
      viewBox="0 0 16 16"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M8 1.5v4.5M6.2 4.4 8 6.2l1.8-1.8" stroke-width="1.3" />
      <path d="M4.3 12a3.7 3.7 0 0 1 7.4 0" stroke-width="1.5" />
      <path d="M2.6 7.9l1 .9M13.4 7.9l-1 .9M1.5 12h1.2M13.3 12h1.2" stroke-width="1.3" />
      <path d="M1.5 14.5h13" stroke-width="1.3" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: -0.125em;
    }
  `,
})
export class SunsetIcon {}
