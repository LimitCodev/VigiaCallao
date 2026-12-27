// node docs/site/monitor.test.mjs
// Pasa el mismo recorrido por ml/zone_monitor.py y por monitor.js: deben decidir lo mismo en cada paso.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ZoneMonitor, recibir } from './monitor.js';

const zona = [100, 200, 800, 600], umbral = 30;
// [id, x, y, segundo]: entra, llega justo al umbral, sale, vuelve; el 2 pisa el borde; el 3 nunca entra.
const pasos = [[1, 50, 300, 0], [1, 100, 300, 1], [2, 800, 600, 2], [3, 801, 600, 2], [1, 400, 400, 30], [1, 700, 500, 31], [2, 500, 300, 32],
  [1, 90, 300, 33], [1, 300, 300, 34], [1, 300, 300, 63], [1, 300, 300, 64]];

const python = `
import json, sys, types
z, u, pasos = json.loads(sys.argv[2])
sys.modules["config"] = types.SimpleNamespace(RESTRICTED_ZONE=z, PARKING_THRESHOLD_SECONDS=u)
sys.path.insert(0, sys.argv[1])
import zone_monitor
m, sal = zone_monitor.ZoneMonitor(), []
for i, x, y, t in pasos:
    zone_monitor.time = types.SimpleNamespace(time=lambda: t)
    sal.append(m.update(i, (x, y)))
print(json.dumps(sal))`;
const ml = fileURLToPath(new URL('../../ml', import.meta.url));
const esperado = JSON.parse(execFileSync('python3', ['-B', '-c', python, ml, JSON.stringify([zona, umbral, pasos])], { encoding: 'utf8' }));

const m = new ZoneMonitor(zona, umbral);
assert.deepEqual(pasos.map(([i, x, y, t]) => m.update(i, [x, y], t)), esperado);
assert.equal(esperado.filter(([a]) => a).length, 3);

const alertas = [];
assert.ok(recibir(alertas, { track: 7, tipo: 'camion', segundos: 30.4 }));
assert.equal(recibir(alertas, { track: 7, tipo: 'camion', segundos: 41.9 }), null);
assert.deepEqual(alertas.map((a) => a.segundos), [41]);
alertas[0].estado = 'resolved'; // si se atiende y sigue ahí, vuelve a avisar
assert.ok(recibir(alertas, { track: 7, tipo: 'camion', segundos: 42 }));
console.log('Igual que ml/zone_monitor.py en', pasos.length, 'pasos');
