import { NearbyAlert } from './models/nearby-alert.model';

/**
 * Données fictives en attendant la route API des alertes.
 * Les dates sont calculées à partir d'aujourd'hui pour que la bande des 7 jours reste utilisable.
 * À supprimer quand le panneau sera branché sur le back.
 */
function inDays(days: number, hour: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

export const MOCK_NEARBY_ALERTS: NearbyAlert[] = [
  {
    id: 1,
    zoneName: 'Plage des Minimes',
    latitude: 46.1453,
    longitude: -1.1615,
    dateTime: inDays(0, 18),
    players: 2,
    maxPlayers: 4,
    ball: true,
    net: false,
    levelId: 4,
  },
  {
    id: 2,
    zoneName: 'Plage de la Concurrence',
    latitude: 46.1555,
    longitude: -1.1625,
    dateTime: inDays(1, 10),
    players: 3,
    maxPlayers: 6,
    ball: true,
    net: true,
    levelId: 2,
  },
  {
    id: 3,
    zoneName: 'Beach stadium Aytré',
    latitude: 46.1323,
    longitude: -1.1182,
    dateTime: inDays(2, 19),
    players: 6,
    maxPlayers: 6,
    ball: true,
    net: true,
    levelId: 3,
  },
  {
    id: 4,
    zoneName: 'Plage de Chef de Baie',
    latitude: 46.1585,
    longitude: -1.1935,
    dateTime: inDays(4, 15),
    players: 1,
    maxPlayers: 4,
    ball: false,
    net: true,
    levelId: 1,
  },
  {
    id: 5,
    zoneName: 'Plage de Châtelaillon',
    latitude: 46.0731,
    longitude: -1.0886,
    dateTime: inDays(5, 11),
    players: 4,
    maxPlayers: 8,
    ball: true,
    net: true,
    levelId: 4,
  },
];
