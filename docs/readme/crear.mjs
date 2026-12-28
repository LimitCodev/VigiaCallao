// node docs/readme/crear.mjs
// Dibuja las imágenes del README con la letra, los símbolos y los colores de la página.
import { readFileSync, writeFileSync } from 'node:fs';
const aqui = (r) => new URL(r, import.meta.url);
const letra = (f) => readFileSync(aqui(`../site/${f}`)).toString('base64');
const simbolos = readFileSync(aqui('../index.html'), 'utf8').match(/<symbol[\s\S]*?<\/pattern>\s*<pattern[\s\S]*?<\/pattern>/)[0];
const base = (w, h, alt, css, cuerpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${alt}">
<defs>${simbolos}<pattern id="losa" width="360" height="360" patternUnits="userSpaceOnUse"><rect width="360" height="360" fill="#D8D5CA"/><path d="M1 0v360M0 1h360" stroke="#BFBBAE" stroke-width="2"/></pattern></defs>
<style>@font-face{font-family:O;src:url(data:font/woff2;base64,${letra('overpass.woff2')});font-weight:400 900}@font-face{font-family:M;src:url(data:font/woff2;base64,${letra('overpass-mono.woff2')})}
text{font-family:O,sans-serif;fill:#23282D}.t{font-weight:900;letter-spacing:-.035em}.m{font:600 21px M,monospace}${css}</style>
${cuerpo}</svg>`;
const camion = (x, y, color, texto, blanco, extra = '') => `<g transform="translate(${x} ${y})"${extra}><use href="#camion" width="300" height="84"/><rect x="-9" y="-9" width="318" height="102" fill="none" stroke="${color}" stroke-width="6"/><path d="M-10-40h204v30H-10z" fill="${color}"/><text class="m" x="0" y="-19" style="fill:${blanco ? '#fff' : '#15181b'}">${texto}</text></g>`;
const zona = (x, y, w, h, roja) => `<g><path d="M${x} ${y}h${w}v${h}h${-w}zM${x + 46} ${y + 46}v${h - 92}h${w - 92}v${92 - h}z" fill="url(#${roja ? 'rayas-rojas' : 'rayas'})"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${roja ? '#DC0000' : '#F6BD16'}" stroke-width="9"/></g>`;
const cajas = (xs, y) => xs.map(([x, c], i) => `<use href="#contenedor" x="${x}" y="${y + (i * 7) % 12}" width="60" height="240" style="--caja:${c}"/>`).join('');
const A = '#1B3A6B', G = '#5B6B73', C = '#EDEADF', V = '#3E5F6B';

// Bucle de 14 s sin corte: empieza en alerta (el cuadro que se lee solo), el camión se va, otro igual entra por la
// derecha, cuenta y vuelve a la misma alerta. Quien pide menos movimiento ve ese primer cuadro quieto.
const D = 14, pct = (t) => `${(100 * t / D).toFixed(2)}%`;
const ENTRA = 5, ALERTA = 11.4; // segundos del bucle
const cuentas = [0, 6, 12, 18, 24], tramo = (ALERTA - ENTRA - 0.9) / cuentas.length;
const ve = (n, a, b) => `@keyframes ${n}{0%,${pct(a)}{opacity:0}${pct(a + 0.12)},${pct(b)}{opacity:1}${pct(b + 0.12)},100%{opacity:0}}`;
const css = `.v,.r,.k{animation:${D}s linear infinite}.v{animation-name:v}.r{animation-name:r}.k{opacity:0}.k{animation-timing-function:ease}`
  + `@keyframes v{0%,${pct(2.2)}{transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.5)}${pct(3.8)}{transform:translateX(-860px)}${pct(3.81)}{transform:translateX(620px)}${pct(4)}{transform:translateX(620px);animation-timing-function:cubic-bezier(.12,.7,.3,1)}${pct(6)},100%{transform:none}}`
  + `@keyframes r{0%,${pct(2.6)}{opacity:1}${pct(3)},${pct(ALERTA)}{opacity:0}${pct(ALERTA + 0.5)},100%{opacity:1}}`
  + cuentas.map((_, i) => ve(`k${i}`, ENTRA - 0.12 + i * (tramo + 0.18), i === cuentas.length - 1 ? ALERTA + 0.3 : ENTRA - 0.12 + (i + 1) * (tramo + 0.18))).join('')
  + '@media(prefers-reduced-motion:reduce){.v,.r,.k{animation:none}}';
const patio = (x, y) => zona(x, y, 440, 230) + `<g class="r">${zona(x, y, 440, 230, true)}</g><g class="v">`
  + camion(x + 70, y + 84, '#00C800', '#7 camión 0 s', false)
  + cuentas.map((n, i) => camion(x + 70, y + 84, '#FFA500', `#7 camión ${n} s`, false, ` class="k" style="animation-name:k${i}"`)).join('')
  + `${camion(x + 70, y + 84, '#DC0000', '#7 camión 30 s', true, ' class="r"')}</g>`;
const alt = 'Se quedó 30 segundos. Ya tienes la alerta. VigíaCallao, alerta de vehículos en zona restringida.';
writeFileSync(aqui('portada.svg'), base(1280, 520, alt, css, `<rect width="1280" height="520" fill="url(#losa)"/>${cajas([[716, A], [784, G], [852, C], [988, A], [1056, V], [1124, A], [1192, G]], -138)}${cajas([[716, V], [852, A], [920, C], [988, A], [1124, G], [1192, A]], 408)}${patio(770, 142)}
<text class="t" font-size="86" y="156"><tspan x="60">Se quedó</tspan><tspan x="60" dy="84">30 segundos.</tspan><tspan x="60" dy="84">Ya tienes</tspan><tspan x="60" dy="84">la alerta.</tspan></text><text x="60" y="470" font-size="25" font-weight="700">VigíaCallao, para el Puerto del Callao</text>`));
writeFileSync(aqui('portada-angosta.svg'), base(640, 700, alt, css, `<rect width="640" height="700" fill="url(#losa)"/>${cajas([[20, A], [88, G], [224, A], [292, C], [428, V], [496, A], [564, G]], 640)}${patio(100, 356)}
<text class="t" font-size="78" y="98"><tspan x="36">Se quedó</tspan><tspan x="36" dy="76">30 segundos.</tspan><tspan x="36" dy="76">Ya tienes</tspan><tspan x="36" dy="76">la alerta.</tspan></text>`));

const paso = (x, y, n, color, seg, titulo, l1, l2) => `<g transform="translate(${x} ${y})"><rect width="380" height="430" fill="#23282D"/><text x="26" y="196" class="t" style="fill:${n === 3 ? '#FF4A3D' : '#F6BD16'}" font-size="210">${seg}</text>
<path d="M0 222h380v120H0z" fill="url(#rayas${n === 3 ? '-rojas' : ''})"/><path d="M0 240h380v84H0z" fill="#23282D"/><g transform="translate(${n === 1 ? 150 : 74} 247) scale(.78)"><use href="#camion" width="300" height="84"/><rect x="-9" y="-9" width="318" height="102" fill="none" stroke="${color}" stroke-width="7"/></g>
<text x="26" y="378" font-size="25" font-weight="800" style="fill:#F4F2EA">${titulo}</text><text x="26" y="406" font-size="18" style="fill:#CFCDC4">${l1}${l2}</text></g>`;
const pasos = [[1, '#FFA500', '0', 'Entra', 'Arranca un reloj solo para él.', ''], [2, '#FFA500', '18', 'Se queda', 'El reloj sigue mientras esté dentro.', ''], [3, '#DC0000', '30', 'Avisa', 'Una alerta con captura en la consola.', '']];
const altP = 'Tres pasos. Entra: arranca un reloj solo para él. Se queda: el reloj sigue mientras esté dentro. Avisa a los 30 segundos: una alerta con captura en la consola.';
const recorte = (x, y) => `<clipPath id="k${x}-${y}"><path d="M${x} ${y}h380v430H${x}z"/></clipPath>`;
const tira = (pos) => pasos.map((p, i) => `${recorte(...pos[i])}<g clip-path="url(#k${pos[i][0]}-${pos[i][1]})">${paso(...pos[i], ...p)}</g>`).join('');
writeFileSync(aqui('pasos.svg'), base(1180, 430, altP, '', tira([[0, 0], [400, 0], [800, 0]])));
writeFileSync(aqui('pasos-angosta.svg'), base(380, 1330, altP, '', tira([[0, 0], [0, 450], [0, 900]])));
