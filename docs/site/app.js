import { ZoneMonitor, recibir } from './monitor.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const raiz = document.documentElement;
const T = {
  es: { camion: 'camión', bus: 'bus', auto: 'auto', atender: 'Atender', pausa: 'Pausar el movimiento', sigue: 'Reanudar el movimiento',
    voz: (v, s) => `Nueva alerta: ${v}, ${s} segundos en la zona.` },
  en: { camion: 'truck', bus: 'bus', auto: 'car', atender: 'Resolve', pausa: 'Pause motion', sigue: 'Resume motion',
    voz: (v, s) => `New alert: ${v}, ${s} seconds in the zone.` },
}[raiz.lang];
const VELOCIDAD = 5; // la página lo rotula como tiempo ×5
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const entre = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (x) => 1 - (1 - entre(x, 0, 1)) ** 3;
const mayus = (s) => s[0].toUpperCase() + s.slice(1);
const etiqueta = (id, tipo, s) => `#${id} ${T[tipo]} ${Math.floor(s)} s`;
const poner = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const estado = (alerta, s) => (alerta ? 'alerta' : s > 0 ? 'dentro' : 'fuera');

/* Pausa */
let pausado = false;
$('[data-pausa]').addEventListener('click', (e) => {
  pausado = !pausado;
  raiz.toggleAttribute('data-pausado', pausado);
  e.currentTarget.setAttribute('aria-label', pausado ? T.sigue : T.pausa);
  e.currentTarget.setAttribute('aria-pressed', pausado);
});

/* Portada: el camión entra, se queda, se vuelve alerta y se va */
const hero = $('[data-hero]'), camion = $('[data-camion]'), etqHero = $('[data-etq]');
const mHero = new ZoneMonitor([130, 250, 570, 512], 30);
let tHero = 5.6; // arranca con el camión ya dentro, a 6 segundos del límite
mHero.desde.set(7, tHero * VELOCIDAD - 24);
function pasoHero(dt) {
  tHero = (tHero + dt) % 13;
  const x = tHero < 10 ? 800 - 600 * suave(tHero / 2.2) : 200 - 700 * entre((tHero - 10) / 1.8, 0, 1) ** 2;
  const [alerta, s] = mHero.update(7, [x + 150, 381], tHero * VELOCIDAD);
  camion.setAttribute('transform', `translate(${x.toFixed(1)} 339)`);
  poner(etqHero, etiqueta(7, 'camion', s));
  hero.dataset.estado = estado(alerta, s);
}

/* El reloj: cuánto bajaste decide el segundo */
const reloj = $('.reloj'), escena = $('[data-escena]'), numero = $('[data-numero]'), camionG = $('[data-camion-g]'), etqG = $('[data-etq-g]'), zonaPiso = $('[data-zona-piso]'), pasos = $$('.pasos li');
let avance = -1;
function pasoReloj() {
  const r = reloj.getBoundingClientRect(), p = entre(-r.top / (r.height - innerHeight), 0, 1);
  if (p === avance) return;
  avance = p;
  const w = escena.clientWidth, a = camionG.offsetWidth, z1 = zonaPiso.offsetLeft, z2 = z1 + zonaPiso.offsetWidth;
  const meta = (z1 + z2 - a) / 2;
  const x = p < 0.78 ? w + (meta - w) * suave(p / 0.14) : meta - (meta + a) * ((p - 0.78) / 0.2) ** 1.4;
  const dentro = x + a / 2 >= z1 && x + a / 2 <= z2; // como en el programa, cuenta el centro del vehículo
  const s = !dentro ? 0 : p < 0.6 ? 30 * entre((p - 0.1) / 0.5, 0, 1) : 30 + 40 * (p - 0.6);
  const paso = !dentro && p > 0.5 ? 3 : p < 0.2 ? 0 : s < 30 ? 1 : 2;
  camionG.style.transform = `translateX(${x}px)`;
  escena.dataset.paso = paso;
  camionG.dataset.estado = !dentro ? 'fuera' : paso === 2 ? 'alerta' : 'dentro';
  poner(numero, String(Math.floor(s)));
  poner(etqG, etiqueta(7, 'camion', s));
  pasos.forEach((li, i) => li.classList.toggle('ahora', i === paso));
}

/* Demo. Posiciones en fracción de la losa, para que un giro de pantalla no cambie nada */
const losa = $('[data-losa]'), zonaEl = $('[data-zona]'), lista = $('[data-lista]'), voz = $('[data-voz]');
const angosto = losa.clientWidth < 600;
const zona = angosto ? { x: 0.1, y: 0.2, w: 0.7, h: 0.44 } : { x: 0.3, y: 0.2, w: 0.5, h: 0.48 };
const PARTIDA = angosto ? { 7: [0.45, 0.42], 12: [0.3, 0.88], 23: [0.78, 0.8] } : { 7: [0.56, 0.4], 12: [0.24, 0.86], 23: [0.8, 0.84] };
const ANCHO = angosto ? { camion: 0.46, bus: 0.36, auto: 0.2 } : { camion: 0.3, bus: 0.23, auto: 0.12 };
const monitor = new ZoneMonitor([], 30);
const alertas = [];
let tDemo = 0;
const vehiculos = $$('[data-veh]').map((el) => {
  const id = Number(el.dataset.veh), tipo = el.dataset.tipo;
  el.style.width = `${ANCHO[tipo] * 100}%`;
  return { el, id, tipo, etq: $('.etq-v', el), pos: PARTIDA[id], casa: tipo === 'camion' ? [0.5, 0.88] : PARTIDA[id] };
});
function pintarZona() {
  zona.w = entre(zona.w, 0.25, 0.96); zona.h = entre(zona.h, 0.2, 0.96);
  zona.x = entre(zona.x, 0.01, 0.99 - zona.w); zona.y = entre(zona.y, 0.01, 0.99 - zona.h);
  for (const [k, v] of [['left', zona.x], ['top', zona.y], ['width', zona.w], ['height', zona.h]]) zonaEl.style[k] = `${v * 100}%`;
  monitor.zona = [zona.x, zona.y, zona.x + zona.w, zona.y + zona.h];
}
function pintarVehiculo(v) {
  v.pos = [entre(v.pos[0], 0.08, 0.92), entre(v.pos[1], 0.08, 0.94)];
  v.el.style.left = `${v.pos[0] * 100}%`; v.el.style.top = `${v.pos[1] * 100}%`; v.el.style.transform = 'translate(-50%, -50%)';
}
function arrastrar(el, mover) {
  let previo;
  el.addEventListener('pointerdown', (e) => { previo = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!previo) return;
    mover((e.clientX - previo[0]) / losa.clientWidth, (e.clientY - previo[1]) / losa.clientHeight);
    previo = [e.clientX, e.clientY];
  });
  for (const fin of ['pointerup', 'pointercancel']) el.addEventListener(fin, () => { previo = null; });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
    if (d) { e.preventDefault(); mover(...d); }
  });
}
for (const v of vehiculos) {
  arrastrar(v.el, (dx, dy) => { v.pos = [v.pos[0] + dx, v.pos[1] + dy]; pintarVehiculo(v); });
  v.el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    v.pos = monitor.desde.has(v.id) ? [...v.casa] : [zona.x + zona.w / 2, zona.y + zona.h / 2];
    pintarVehiculo(v);
  });
  pintarVehiculo(v);
}
arrastrar($('[data-mover]'), (dx, dy) => { zona.x += dx; zona.y += dy; pintarZona(); });
arrastrar($('[data-talla]'), (dx, dy) => { zona.w += dx; zona.h += dy; pintarZona(); });
$('#umbral').addEventListener('input', (e) => { monitor.umbral = Number(e.target.value); poner($('[data-umbral]'), `${monitor.umbral} s`); });

function pintarAlertas() {
  const activas = alertas.filter((a) => a.estado === 'active');
  poner($('[data-cuenta]'), String(activas.length));
  $('[data-vacio]').hidden = activas.length > 0;
  for (const li of [...lista.children]) if (!activas.some((a) => a.id === Number(li.dataset.id))) li.remove();
  for (const a of activas) {
    let li = $(`[data-id="${a.id}"]`, lista);
    if (!li) {
      li = document.createElement('li'); li.dataset.id = a.id;
      li.innerHTML = '<b></b><button type="button"></button><span></span>';
      $('b', li).textContent = `${mayus(T[a.tipo])} #${a.track}`;
      $('button', li).textContent = T.atender;
      $('button', li).setAttribute('aria-label', `${T.atender}: ${T[a.tipo]} #${a.track}`);
      $('button', li).onclick = () => { a.estado = 'resolved'; pintarAlertas(); };
      lista.prepend(li);
    }
    poner($('span', li), `${a.segundos} s`);
  }
}
function pasoDemo(dt) {
  tDemo += dt * VELOCIDAD;
  let hay = false;
  for (const v of vehiculos) {
    const [alerta, s] = monitor.update(v.id, v.pos, tDemo);
    v.el.dataset.estado = estado(alerta, s);
    poner(v.etq, etiqueta(v.id, v.tipo, s));
    if (!alerta) continue;
    hay = true;
    if (recibir(alertas, { track: v.id, tipo: v.tipo, segundos: s })) voz.textContent = T.voz(`${T[v.tipo]} #${v.id}`, Math.floor(s));
  }
  zonaEl.classList.toggle('alerta', hay);
  if (hay) pintarAlertas();
}
pintarZona(); pasoDemo(0);

/* Un solo bucle, y solo para lo que está en pantalla */
const baja = matchMedia('(max-height: 599px)'); // celular echado: la escena fija no cabe y se leen los cuadros quietos
const modo = () => { raiz.classList.toggle('viva', !quieto && !baja.matches); avance = -1; };
modo();
const visibles = new Set();
const mira = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target))));
[hero, reloj, losa].forEach((el) => mira.observe(el));
if (!quieto) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { $('.se-va').classList.add('pasa'); o.disconnect(); } }, { threshold: 0.4 }).observe($('.muelle'));
let antes = performance.now();
(function bucle(t) {
  const dt = Math.min(0.1, Math.max(0, (t - antes) / 1000)); antes = t; // el navegador detiene rAF con la pestaña oculta
  if (!quieto && !baja.matches && visibles.has(reloj)) pasoReloj();
  if (!pausado) {
    if (!quieto && visibles.has(hero)) pasoHero(dt);
    if (visibles.has(losa)) pasoDemo(dt);
  }
  requestAnimationFrame(bucle);
})(antes);
addEventListener('resize', modo);
