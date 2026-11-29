import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from './navbar/navbar';
import { AlertForm } from './alert-form/alert-form';
import { AlertEditorService } from './core/alert-editor';

@Component({
  imports: [RouterOutlet, Navbar, AlertForm],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('SandSpot_Front');

  // La modale d'alerte est posée ici une seule fois, et ouverte depuis n'importe quelle page
  protected readonly alertEditor = inject(AlertEditorService);
}
