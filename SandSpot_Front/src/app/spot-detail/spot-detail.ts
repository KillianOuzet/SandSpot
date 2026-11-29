import { Component, input, output } from '@angular/core';
import { Zone } from '../core/zone';
import { ZoneWeather } from '../zone-weather/zone-weather';

@Component({
  imports: [ZoneWeather],
  selector: 'app-spot-detail',
  styleUrl: './spot-detail.css',
  templateUrl: './spot-detail.html',
})
export class SpotDetail {
  // Zone sélectionnée sur la carte
  zone = input.required<Zone>();

  // Prévient le parent qu'on veut revenir à la liste des alertes
  back = output<void>();
}
