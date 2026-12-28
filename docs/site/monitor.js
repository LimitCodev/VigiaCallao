// Las dos reglas reales de VigíaCallao, sin nada de pantalla.
// ZoneMonitor es ml/zone_monitor.py; recibir() es el upsert de backend/routes/alerts.py.
// monitor.test.mjs compara este archivo con el Python del repo.

export class ZoneMonitor {
  constructor(zona, umbral) {
    this.zona = zona; // [x1, y1, x2, y2]
    this.umbral = umbral;
    this.desde = new Map(); // track_id -> momento en que entró
  }

  update(id, [x, y], ahora) {
    const [x1, y1, x2, y2] = this.zona;
    if (!(x1 <= x && x <= x2 && y1 <= y && y <= y2)) {
      this.desde.delete(id);
      return [false, 0];
    }
    if (!this.desde.has(id)) this.desde.set(id, ahora);
    const segundos = ahora - this.desde.get(id);
    return [segundos >= this.umbral, segundos];
  }
}

// Una alerta activa por vehículo, que va sumando segundos. Devuelve la alerta solo si es nueva.
export function recibir(alertas, { track, tipo, segundos }) {
  const activa = alertas.findLast((a) => a.track === track && a.estado === 'active');
  if (activa) { activa.segundos = Math.trunc(segundos); return null; }
  const nueva = { id: alertas.length + 1, track, tipo, segundos: Math.trunc(segundos), estado: 'active' };
  alertas.push(nueva);
  return nueva;
}
