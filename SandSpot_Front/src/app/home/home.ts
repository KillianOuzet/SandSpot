import { Component } from '@angular/core';
import { Map } from '../map/map';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  imports: [Map, Sidebar],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {}
