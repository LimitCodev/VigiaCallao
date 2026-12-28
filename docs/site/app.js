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
const CURVA = 'cubic-bezier(.16, .84, .3, 1)';
const entre = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (x) => 1 - (1 - entre(x, 0, 1)) ** 3;
const mayus = (s) => s[0].toUpperCase() + s.slice(1);
const etiqueta = (id, tipo, s) => `#${id} ${T[tipo]} ${Math.floor(s)} s`;
const poner = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const estado = (monitor, id, alerta) => (alerta ? 'alerta' : monitor.desde.has(id) ? 'dentro' : 'fuera');

/* Pausa. El ritmo baja y sube poco a poco: todo frena, nada se corta */
let pausado = false, ritmo = 1;
$('[data-pausa]').addEventListener('click', (e) => {
  pausado = !pausado;
  raiz.toggleAttribute('data-pausado', pausado);
  e.currentTarget.setAttribute('aria-label', pausado ? T.sigue : T.pausa);
  e.currentTarget.setAttribute('aria-pressed', pausado);
});

/* Un botón igual no se repite a la vista: el de la cabecera entra cuando los demás salen */
const cabecera = $('.cabecera'), conAccion = new Set();
const miraAccion = new IntersectionObserver((es) => {
  es.forEach((e) => (e.isIntersecting ? conAccion.add(e.target) : conAccion.delete(e.target)));
  cabecera.classList.toggle('con-accion', conAccion.size === 0);
}, { rootMargin: '-64px 0px 0px' });
$$('.acciones, #probar').forEach((el) => miraAccion.observe(el));

/* Entradas y salidas de los bloques */
const miraGesto = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('dentro', e.isIntersecting)), { rootMargin: '-4% 0px -7%' });
$$('[data-gesto]').forEach((el) => miraGesto.observe(el));

/* Preguntas: la respuesta se despliega desde su renglón, y si se toca a mitad da la vuelta desde donde está */
if (!quieto) $$('details').forEach((d) => {
  const resp = $('.resp', d); let anim;
  $('summary', d).addEventListener('click', (e) => {
    e.preventDefault();
    const abre = !d.open || d.classList.contains('cierra'), desde = d.open ? resp.offsetHeight : 0;
    d.open = true; d.classList.toggle('cierra', !abre); anim?.cancel();
    anim = resp.animate({ height: [`${desde}px`, `${abre ? resp.scrollHeight : 0}px`], opacity: [desde ? 1 : 0, abre ? 1 : 0] }, { duration: abre ? 420 : 280, easing: CURVA, fill: 'forwards' });
    anim.onfinish = () => { if (!abre) { d.open = false; d.classList.remove('cierra'); } anim.cancel(); };
  });
});

/* Portada: el camión entra, se queda, se vuelve alerta y se va */
const hero = $('[data-hero]'), camion = $('[data-camion]'), etqHero = $('[data-etq]');
const mHero = new ZoneMonitor([130, 250, 570, 512], 30);
let tHero = 6.4; // arranca como el dibujo del HTML: el camión ya en alerta
mHero.desde.set(7, tHero * VELOCIDAD - 31);
function pasoHero(dt) {
  tHero = (tHero + dt) % 13;
  const x = tHero < 10 ? 800 - 600 * suave(tHero / 2.2) : 200 - 700 * entre((tHero - 10) / 1.8, 0, 1) ** 2;
  const [alerta, s] = mHero.update(7, [x + 150, 381], tHero * VELOCIDAD);
  camion.setAttribute('transform', `translate(${x.toFixed(1)} 339)`);
  poner(etqHero, etiqueta(7, 'camion', s));
  hero.dataset.estado = estado(mHero, 7, alerta);
}
// Señalar o tocar una palabra enciende su pieza del patio
let apaga;
const encender = (p) => {
  clearTimeout(apaga);
  $$('.pieza').forEach((x) => x.classList.toggle('encendida', x === p));
  if (p) hero.dataset.ve = p.dataset.pieza; else delete hero.dataset.ve;
};
$$('.pieza').forEach((p) => {
  p.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') encender(p); });
  p.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') encender(); });
  p.addEventListener('click', () => { encender(p); apaga = setTimeout(encender, 2600); });
});

/* El reloj: cuánto bajaste decide el segundo */
const reloj = $('.reloj'), escena = $('[data-escena]'), numero = $('[data-numero]'), camionG = $('[data-camion-g]'), etqG = $('[data-etq-g]'), zonaPiso = $('[data-zona-piso]'), pasos = $$('.pasos li');
let avance = -1, reinicia = true, vuelo;
function mandarCaptura(volando) {
  vuelo?.cancel(); $('.vuela')?.remove();
  const de = $('svg', camionG).getBoundingClientRect(), a = $('.llegada svg').getBoundingClientRect(), base = escena.getBoundingClientRect();
  if (!volando) { escena.classList.add('con-foto'); return; }
  const foto = document.createElement('div'); foto.className = 'vuela'; foto.style.width = `${de.width}px`;
  foto.append($('svg', camionG).cloneNode(true)); foto.dataset.estado = 'alerta'; escena.append(foto);
  const k = a.width / de.width * 0.86, en = (r, dx, dy, z) => `translate(${r.left - base.left + dx}px, ${r.top - base.top + dy}px) scale(${z})`;
  vuelo = foto.animate({ transform: [en(de, 0, 0, 1), `${en(de, -de.width * 0.04, -de.height * 0.35, 1.08)}`, en(a, a.width * 0.07, (a.height - de.height * k) / 2, k)], opacity: [1, 1, 0.9] }, { duration: 800, easing: 'cubic-bezier(.45, 0, .2, 1)' });
  vuelo.onfinish = () => { escena.classList.add('con-foto'); foto.remove(); };
}
function pasoReloj(dt) {
  const r = reloj.getBoundingClientRect(), destino = entre(-r.top / (r.height - innerHeight), 0, 1);
  if (destino === avance && !reinicia) return;
  // Sigue a la página con un poco de inercia, para que la rueda del mouse no lo mueva a tirones
  const p = reinicia || Math.abs(destino - avance) < 0.0004 ? destino : avance + (destino - avance) * Math.min(1, dt * 11);
  const salto = reinicia;
  avance = p; reinicia = false;
  const w = escena.clientWidth, a = camionG.offsetWidth, z1 = zonaPiso.offsetLeft, z2 = z1 + zonaPiso.offsetWidth;
  const meta = (z1 + z2 - a) / 2;
  const x = p < 0.78 ? w + (meta - w) * suave(p / 0.14) : meta - (meta + a) * ((p - 0.78) / 0.2) ** 1.4;
  const dentro = x + a / 2 >= z1 && x + a / 2 <= z2; // como en el programa, cuenta el centro del vehículo
  const s = !dentro ? 0 : p < 0.6 ? 30 * entre((p - 0.1) / 0.5, 0, 1) : 30 + 40 * (p - 0.6);
  const paso = !dentro && p > 0.5 ? 3 : p < 0.2 ? 0 : s < 30 ? 1 : 2;
  camionG.style.transform = `translateX(${x}px)`;
  const previo = Number(escena.dataset.paso);
  escena.dataset.paso = paso;
  if (paso >= 2 && (previo < 2 || !escena.classList.contains('con-foto') && !$('.vuela'))) mandarCaptura(previo === 1 && paso === 2 && !salto);
  if (paso < 2) { vuelo?.cancel(); $('.vuela')?.remove(); escena.classList.remove('con-foto'); }
  camionG.dataset.estado = !dentro ? 'fuera' : paso === 2 ? 'alerta' : 'dentro';
  poner(numero, String(Math.floor(s)));
  poner(etqG, etiqueta(7, 'camion', s));
  pasos.forEach((li, i) => li.classList.toggle('ahora', i === paso));
}

/* Demo. Posiciones en fracción de la losa, para que un giro de pantalla no cambie nada */
const losa = $('[data-losa]'), zonaEl = $('[data-zona]'), lista = $('[data-lista]'), voz = $('[data-voz]');
const angosto = losa.clientWidth < losa.clientHeight * 1.2;
const zona = angosto ? { x: 0.08, y: 0.04, w: 0.74, h: 0.68 } : { x: 0.3, y: 0.08, w: 0.5, h: 0.66 };
const PUESTO = { 7: 0.19, 12: 0.48, 23: 0.74 }; // cada uno en su fila de la zona: nadie tapa el reloj de otro
const enPuesto = (id) => [zona.x + zona.w / 2, zona.y + zona.h * PUESTO[id]];
const PARTIDA = { 7: enPuesto(7), 12: angosto ? [0.17, 0.9] : [0.17, 0.89], 23: [angosto ? 0.75 : 0.87, 0.9] };
const ANCHO = angosto ? { camion: 0.4, bus: 0.3, auto: 0.17 } : { camion: 0.29, bus: 0.22, auto: 0.12 };
const monitor = new ZoneMonitor([], 30);
const alertas = [];
let tDemo = 0;
const vehiculos = $$('[data-veh]').map((el) => {
  const id = Number(el.dataset.veh), tipo = el.dataset.tipo;
  el.style.width = `${ANCHO[tipo] * 100}%`;
  return { el, id, tipo, etq: $('.etq-v', el), pos: PARTIDA[id], casa: tipo === 'camion' ? [0.52, 0.9] : PARTIDA[id] };
});
function pintarZona() {
  zona.w = entre(zona.w, 0.25, 0.96); zona.h = entre(zona.h, 0.2, 0.96);
  zona.x = entre(zona.x, 0.01, 0.99 - zona.w); zona.y = entre(zona.y, 0.01, 0.99 - zona.h);
  for (const [k, v] of [['left', zona.x], ['top', zona.y], ['width', zona.w], ['height', zona.h]]) zonaEl.style[k] = `${v * 100}%`;
  monitor.zona = [zona.x, zona.y, zona.x + zona.w, zona.y + zona.h];
}
function pintarVehiculo(v, libre) {
  if (!libre) v.pos = [entre(v.pos[0], 0.08, 0.92), entre(v.pos[1], 0.08, 0.94)];
  v.el.style.left = `${v.pos[0] * 100}%`; v.el.style.top = `${v.pos[1] * 100}%`; v.el.style.transform = 'translate(-50%, -50%)';
}
// Lo que se mueve solo pasa por todos los puntos hasta su meta: el reloj arranca cuando el centro cruza la línea
const zonaCasa = { ...zona };
let zonaMeta = null;
function conducir(dt) {
  const k = quieto ? 1 : Math.min(1, dt * 4.5);
  for (const v of vehiculos) {
    if (!v.meta) continue;
    v.pos = v.pos.map((x, i) => x + (v.meta[i] - x) * k);
    if (Math.hypot(v.pos[0] - v.meta[0], v.pos[1] - v.meta[1]) < 0.002) { v.pos = v.meta; v.meta = null; }
    pintarVehiculo(v, true);
  }
  if (!zonaMeta) return;
  let falta = 0;
  for (const n in zona) { zona[n] += (zonaMeta[n] - zona[n]) * k; falta += Math.abs(zonaMeta[n] - zona[n]); }
  if (falta < 0.004) { Object.assign(zona, zonaMeta); zonaMeta = null; }
  pintarZona();
}
function arrastrar(el, mover, tocar) {
  let previo, movido = 0;
  el.addEventListener('pointerdown', (e) => { previo = [e.clientX, e.clientY]; movido = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!previo) return;
    movido += Math.abs(e.clientX - previo[0]) + Math.abs(e.clientY - previo[1]);
    mover((e.clientX - previo[0]) / losa.clientWidth, (e.clientY - previo[1]) / losa.clientHeight);
    previo = [e.clientX, e.clientY];
  });
  for (const fin of ['pointerup', 'pointercancel']) el.addEventListener(fin, () => { previo = null; });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
    if (d) { e.preventDefault(); mover(...d); }
  });
  el.addEventListener('click', (e) => { if (e.detail === 0 || movido < 6) tocar(); }); // un toque o Enter, no el final de un arrastre
}
const dentro = ([x, y]) => x >= zona.x && x <= zona.x + zona.w && y >= zona.y && y <= zona.y + zona.h;
const aSuSitio = () => { zonaMeta = zonaCasa; };
for (const v of vehiculos) {
  arrastrar(v.el, (dx, dy) => { v.meta = null; v.pos = [v.pos[0] + dx, v.pos[1] + dy]; pintarVehiculo(v); },
    () => { v.meta = dentro(v.meta ?? v.pos) ? [...v.casa] : enPuesto(v.id); });
  pintarVehiculo(v);
}
arrastrar($('[data-mover]'), (dx, dy) => { zonaMeta = null; zona.x += dx; zona.y += dy; pintarZona(); }, aSuSitio);
arrastrar($('[data-talla]'), (dx, dy) => { zonaMeta = null; zona.w += dx; zona.h += dy; pintarZona(); }, aSuSitio);
$('#umbral').addEventListener('input', (e) => { monitor.umbral = Number(e.target.value); poner($('[data-umbral]'), `${monitor.umbral} s`); });

function pintarAlertas() {
  const activas = alertas.filter((a) => a.estado === 'active');
  poner($('[data-cuenta]'), String(activas.length));
  $('[data-vacio]').classList.toggle('oculto', activas.length > 0);
  for (const li of [...lista.children]) {
    if (li.dataset.sale || activas.some((a) => a.id === Number(li.dataset.id))) continue;
    li.dataset.sale = 1; $('button', li).disabled = true;
    if (quieto) li.remove();
    else li.animate({ height: [`${li.offsetHeight}px`, '0px'], paddingTop: ['10px', '0px'], paddingBottom: ['8px', '0px'], opacity: [1, 0], transform: ['none', 'translateX(60px)'] }, { duration: 320, easing: 'ease-in-out' }).onfinish = () => li.remove();
  }
  for (const a of activas) {
    let li = $(`[data-id="${a.id}"]`, lista);
    if (!li) {
      li = document.createElement('li'); li.dataset.id = a.id;
      li.innerHTML = '<b></b><button type="button"></button><span></span>';
      $('b', li).textContent = `${mayus(T[a.tipo])} #${a.track}`;
      $('button', li).textContent = T.atender;
      $('button', li).setAttribute('aria-label', `${T.atender}: ${T[a.tipo]} #${a.track}`);
      // Si el vehículo siguiera dentro, la regla crearía otra alerta: atender es mandarlo fuera, y se cierra al cruzar la línea
      $('button', li).onclick = () => { const v = vehiculos.find((x) => x.id === a.track); a.atendida = true; v.meta = [...v.casa]; };
      lista.prepend(li);
      if (!quieto) li.animate({ height: ['0px', `${li.offsetHeight}px`], opacity: [0, 1], transform: ['translateX(60px)', 'none'] }, { duration: 450, easing: CURVA });
    }
    poner($('span', li), `${a.segundos} s`);
    $('button', li).disabled = !!a.atendida;
  }
}
function pasoDemo(dt) {
  tDemo += dt * VELOCIDAD;
  let hay = false, cambia = false;
  for (const v of vehiculos) {
    const [alerta, s] = monitor.update(v.id, v.pos, tDemo);
    v.el.dataset.estado = estado(monitor, v.id, alerta);
    poner(v.etq, etiqueta(v.id, v.tipo, s));
    for (const a of alertas) if (a.track === v.id && a.atendida && a.estado === 'active') {
      if (!monitor.desde.has(v.id)) { a.estado = 'resolved'; cambia = true; } else if (!v.meta) { a.atendida = false; cambia = true; } // la persona lo retuvo dentro
    }
    if (!alerta) continue;
    hay = true;
    if (recibir(alertas, { track: v.id, tipo: v.tipo, segundos: s })) voz.textContent = T.voz(`${T[v.tipo]} #${v.id}`, Math.floor(s));
  }
  zonaEl.classList.toggle('alerta', hay);
  if (hay || cambia) pintarAlertas();
}
pintarZona(); pasoDemo(0);
if (!quieto) { // los vehículos llegan manejando la primera vez que se ve la losa
  const llegada = { 7: [1.3, PARTIDA[7][1]], 12: [-0.3, PARTIDA[12][1]], 23: [1.2, PARTIDA[23][1]] };
  for (const v of vehiculos) { v.pos = llegada[v.id]; pintarVehiculo(v, true); }
  pasoDemo(0);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { for (const v of vehiculos) v.meta ??= [...PARTIDA[v.id]]; o.disconnect(); } }, { threshold: 0.35 }).observe(losa);
}

/* Recreación de la pestaña Demo: «Iniciar demo» manda 10 alertas, una cada 5 s; el programa espera entre 5 y 10 (backend/routes/alerts.py) */
const consola = $('[data-consola]'), ALERTAS = [['camion', 'Camión', 30], ['bus', 'Bus', 42], ['auto', 'Auto', 36]];
let llegadas = 0, quedan = 0, faltan = 0;
const inicia = $('[data-inicia]');
const marcaInicia = () => inicia.setAttribute('aria-disabled', quedan > 0);
function alertaConsola() {
  const [foto, nombre, seg] = ALERTAS[llegadas % 3];
  llegadas += 1;
  poner($('[data-r-n]'), `#${llegadas} detectada`); poner($('[data-r-que]'), `${nombre} detenido`); poner($('[data-r-s]'), `${seg}s`);
  $$('[data-foto]').forEach((u) => u.classList.toggle('si', u.dataset.foto === foto));
  consola.classList.add('con-alerta');
  if (!quieto) $('.r-alerta > div').animate({ transform: ['translateX(34px)', 'none'], opacity: [0, 1] }, { duration: 420, easing: CURVA });
  if (!quieto) $('.r-marco').animate({ transform: ['scale(1.35)', 'none'], opacity: [0, 1] }, { duration: 600, easing: CURVA });
}
inicia.addEventListener('click', () => { if (!quedan) { quedan = 9; faltan = 5; alertaConsola(); marcaInicia(); } });
$('[data-simula]').addEventListener('click', alertaConsola);
function pasoConsola(dt) { if (quedan && (faltan -= dt) <= 0) { faltan = 5; quedan -= 1; alertaConsola(); marcaInicia(); } }

/* Un solo bucle, y solo para lo que está en pantalla */
const baja = matchMedia('(max-height: 599px)'); // celular echado: la escena fija no cabe y se leen los cuadros quietos
const grande = parseFloat(getComputedStyle(raiz).fontSize) > 22;
raiz.classList.toggle('grande', grande);
const modo = () => { raiz.classList.toggle('viva', !quieto && !baja.matches && !grande); reinicia = true; };
modo();
const visibles = new Set();
const mira = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target))));
[hero, reloj, losa, consola].forEach((el) => mira.observe(el));
if (!quieto) new IntersectionObserver(([e]) => $('.se-va').classList.toggle('pasa', e.isIntersecting), { threshold: 0.4 }).observe($('.muelle'));
const sombra = $('.sombra').getAnimations()[0];
let antes = performance.now();
(function bucle(t) {
  const dt = Math.min(0.1, Math.max(0, (t - antes) / 1000)); antes = t; // el navegador detiene rAF con la pestaña oculta
  if (raiz.classList.contains('viva') && visibles.has(reloj)) pasoReloj(dt);
  const meta = pausado ? 0 : 1;
  if (ritmo !== meta) {
    ritmo = Math.abs(meta - ritmo) < 0.02 ? meta : ritmo + (meta - ritmo) * Math.min(1, dt * 7);
    if (sombra) sombra.playbackRate = ritmo;
  }
  conducir(dt); // lo que pide la persona se mueve aunque esté en pausa, y lo empezado termina
  if (ritmo > 0 && !quieto && visibles.has(hero)) pasoHero(dt * ritmo);
  if (visibles.has(losa)) pasoDemo(dt * ritmo); // en pausa el tiempo no corre, pero la zona sigue respondiendo
  if (ritmo > 0 && visibles.has(consola)) pasoConsola(dt * ritmo);
  requestAnimationFrame(bucle);
})(antes);
addEventListener('resize', modo);

/* Cambiar de idioma deja en la misma parte de la página */
$('nav a[hreflang]').addEventListener('click', (e) => {
  const parte = $$('main section[id]').findLast((x) => x.getBoundingClientRect().top < innerHeight / 2);
  e.currentTarget.hash = parte ? parte.id : '';
});
