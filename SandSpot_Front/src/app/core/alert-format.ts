/** Mise en forme des alertes, partagée par le panneau, le détail d'un terrain et « Mes alertes ». */

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** « 18h », « 18h30 » */
export function formatHour(date: Date): string {
  const minutes = date.getMinutes();
  return `${date.getHours()}h${minutes ? String(minutes).padStart(2, '0') : ''}`;
}

/** « Aujourd'hui, 18h », « Demain, 10h », « Hier, 17h », « Samedi, 15h » ou « 12 déc., 15h ». */
export function formatWhen(date: Date): string {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const hour = formatHour(date);

  if (sameDay(date, today)) return `Aujourd'hui, ${hour}`;
  if (sameDay(date, tomorrow)) return `Demain, ${hour}`;
  if (sameDay(date, yesterday)) return `Hier, ${hour}`;

  // Dans la semaine qui vient : le nom du jour suffit
  const inAWeek = new Date();
  inAWeek.setDate(today.getDate() + 6);
  if (date > today && date < inAWeek) {
    const day = date.toLocaleDateString('fr-FR', { weekday: 'long' });
    return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${hour}`;
  }
  return `${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}, ${hour}`;
}
