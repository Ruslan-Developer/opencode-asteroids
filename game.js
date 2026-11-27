'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Skins (apariencias de la nave) ────────────────────────────────────────────
// Cada skin define silueta, detalles internos y paleta. `shape` es un polígono
// cerrado; `details` son polilíneas extra (array de puntos [x, y], u objetos
// `{ pts, color, fill }` con color y relleno propios); `shapeFill` rellena la
// silueta; `dash` opcional para trazo discontinuo; `flameX` es el borde trasero
// donde nace la llama. Los rellenos (`shapeFill` y `fill`) admiten color plano
// (string) o un degradado lineal `{ x0, y0, x1, y1, stops }` en coordenadas
// locales de la nave. Efectos exclusivos opt-in: `glow` (resplandor, con
// boostColor/boostBlur al activar el power-up), `sparkle` (colores RGB de la
// estela de chispas al propulsar), `wings` (alas desplegables animadas, con
// `navLights` opcionales de luz roja/verde en la punta), `flameCore`/`flameFade`
// (llama de reactor con degradado en vez del trazo clásico), `rcs` (vapor de
// los propulsores de control al rotar) e `iconShape` (silueta estática
// alternativa para los iconos de vidas).
const SKINS = [
  {
    name: 'Clásica',
    color: '#fff',
    boost: '#4ef',
    flame: 'rgba(255, 130, 0, 0.85)',
    flameCore: 'rgba(215, 245, 255, 0.95)',   // blanco-azul en la tobera (llama con degradado)
    flameX: -10.5,
    // Morro afilado, pequeñas aletas traseras y muesca para alojar la tobera
    shape: [[22, 0], [6, -5], [-9, -10], [-12, -6], [-7, -3], [-7, 3], [-12, 6], [-9, 10], [6, 5]],
    // Casco metálico: degradado con luz en el lomo y vientre en sombra
    shapeFill: { x0: 0, y0: -10, x1: 0, y1: 10,
                 stops: [[0, 'rgba(215, 230, 245, 0.30)'],
                         [0.5, 'rgba(130, 150, 175, 0.13)'],
                         [1, 'rgba(10, 20, 35, 0.38)']] },
    details: [
      // Cabina: cristal cian translúcido con reflejo
      { pts: [[17, 0], [13.5, -2.6], [10, -2], [10, 2], [13.5, 2.6]],
        color: '#bfe9ff', fill: 'rgba(140, 210, 255, 0.30)' },
      { pts: [[15.5, -1], [12, -1.7]], color: 'rgba(255, 255, 255, 0.75)' },
      // Tobera: trapecio oscuro con aro gris, encajado en la muesca trasera
      { pts: [[-7, -2], [-10.5, -3.8], [-10.5, 3.8], [-7, 2]],
        color: '#8a94a6', fill: '#1d232e' },
      // Líneas de panel y quilla central hasta la tobera
      { pts: [[4, -5.5], [4, 5.5]], color: 'rgba(255, 255, 255, 0.16)' },
      { pts: [[-3, -7.8], [-3, 7.8]], color: 'rgba(255, 255, 255, 0.12)' },
      { pts: [[9.5, 0], [-7, 0]], color: 'rgba(255, 255, 255, 0.12)' },
      // Volumen: luz en el lomo superior y sombra en el vientre
      { pts: [[21, -0.6], [6, -4.5], [-8.6, -9.4]], color: 'rgba(255, 255, 255, 0.45)' },
      { pts: [[21, 0.6], [6, 4.5], [-8.6, 9.4]], color: 'rgba(0, 0, 0, 0.4)' },
    ],
  },
  {
    name: 'Interceptor',
    color: '#f4a',
    boost: '#fff',
    flame: 'rgba(255, 80, 200, 0.85)',
    flameCore: 'rgba(255, 225, 242, 0.95)',   // blanco-rosa en la tobera
    flameFade: 'rgba(255, 80, 200, 0)',
    flameX: -12.5,
    // Dardo con bordes cóncavos y botalones gemelos; muesca para la tobera
    shape: [[22, 0], [10, -3.5], [-14, -12], [-9, -3], [-9, 3], [-14, 12], [10, 3.5]],
    // Metal rosa: luz en el lomo, vientre oscuro
    shapeFill: { x0: 0, y0: -12, x1: 0, y1: 12,
                 stops: [[0, 'rgba(255, 170, 220, 0.30)'],
                         [0.5, 'rgba(200, 90, 160, 0.13)'],
                         [1, 'rgba(60, 10, 40, 0.40)']] },
    details: [
      // Cabina: cristal frío con reflejo
      { pts: [[16, 0], [12.5, -2.4], [9.5, -1.6], [9.5, 1.6], [12.5, 2.4]],
        color: '#aee6ff', fill: 'rgba(140, 210, 255, 0.28)' },
      { pts: [[14.5, -0.8], [11.5, -1.3]], color: 'rgba(255, 255, 255, 0.7)' },
      // Tobera entre los botalones, encajada en la muesca
      { pts: [[-9.5, -1.6], [-12.5, -2.4], [-12.5, 2.4], [-9.5, 1.6]],
        color: '#8a94a6', fill: '#1d232e' },
      // Líneas de panel
      { pts: [[4, -4.2], [4, 4.2]], color: 'rgba(255, 255, 255, 0.15)' },
      { pts: [[-2, -6.2], [-2, 6.2]], color: 'rgba(255, 255, 255, 0.12)' },
      // Volumen: luz en el lomo superior y sombra en el vientre
      { pts: [[21, -0.5], [10, -3.1], [-13, -11.3]], color: 'rgba(255, 255, 255, 0.45)' },
      { pts: [[21, 0.5], [10, 3.1], [-13, 11.3]], color: 'rgba(0, 0, 0, 0.4)' },
    ],
  },
  {
    name: 'Víbora',
    color: '#5f5',
    boost: '#ff0',
    flame: 'rgba(80, 255, 120, 0.85)',
    flameCore: 'rgba(225, 255, 225, 0.95)',   // blanco-verdoso en la tobera
    flameFade: 'rgba(60, 255, 120, 0)',
    flameX: -13.5,
    shape: [[24, 0], [-2, -5], [-14, -10], [-10, 0], [-14, 10], [-2, 5]],
    // Metal verde serpiente: luz en el lomo, vientre oscuro
    shapeFill: { x0: 0, y0: -10, x1: 0, y1: 10,
                 stops: [[0, 'rgba(170, 255, 170, 0.28)'],
                         [0.5, 'rgba(70, 190, 90, 0.12)'],
                         [1, 'rgba(5, 45, 15, 0.42)']] },
    details: [
      // Quilla central hasta la tobera
      [[20, 0], [-10.5, 0]],
      // Cabina alargada de víbora: cristal verde pálido con reflejo
      { pts: [[17, 0], [14, -1.3], [9, -2.2], [9, 2.2], [14, 1.3]],
        color: '#c9ffc9', fill: 'rgba(160, 255, 160, 0.22)' },
      { pts: [[15.5, -0.6], [11, -1.5]], color: 'rgba(255, 255, 255, 0.7)' },
      // Tobera encajada en la V de las aletas
      { pts: [[-10.8, -0.7], [-13.5, -3], [-13.5, 3], [-10.8, 0.7]],
        color: '#8a94a6', fill: '#1d232e' },
      // Líneas de panel
      { pts: [[2, -4.1], [2, 4.1]], color: 'rgba(255, 255, 255, 0.15)' },
      { pts: [[-5, -6.1], [-5, 6.1]], color: 'rgba(255, 255, 255, 0.12)' },
      // Volumen: luz en el lomo superior y sombra en el vientre
      { pts: [[23, -0.4], [-2, -4.6], [-13.2, -9.5]], color: 'rgba(255, 255, 255, 0.45)' },
      { pts: [[23, 0.4], [-2, 4.6], [-13.2, 9.5]], color: 'rgba(0, 0, 0, 0.4)' },
    ],
  },
  {
    name: 'Áurea',
    color: '#fd4',
    boost: '#fff',
    flame: 'rgba(255, 200, 60, 0.85)',
    flameCore: 'rgba(255, 246, 205, 0.95)',   // blanco-dorado en la tobera
    flameFade: 'rgba(255, 190, 40, 0)',
    flameX: -8.5,
    shape: [[18, 0], [10, -7], [-4, -8], [-13, -13], [-9, -3], [-5, 0],
            [-9, 3], [-13, 13], [-4, 8], [10, 7]],
    // Oro viejo: brillo en el lomo, bronce oscuro en el vientre
    shapeFill: { x0: 0, y0: -13, x1: 0, y1: 13,
                 stops: [[0, 'rgba(255, 235, 150, 0.32)'],
                         [0.5, 'rgba(220, 170, 50, 0.12)'],
                         [1, 'rgba(80, 50, 5, 0.42)']] },
    details: [
      // Cabina: cristal ámbar con reflejo
      { pts: [[14, 0], [11.5, -2.4], [9, -2.8], [9, 2.8], [11.5, 2.4]],
        color: '#ffe9a8', fill: 'rgba(255, 215, 130, 0.25)' },
      { pts: [[12.8, -1], [10, -1.6]], color: 'rgba(255, 255, 255, 0.7)' },
      // Tobera encajada en la muesca de la cola
      { pts: [[-5.5, -1], [-8.5, -2.2], [-8.5, 2.2], [-5.5, 1]],
        color: '#8a94a6', fill: '#1d232e' },
      // Banda del casco y líneas de panel
      [[4, -7], [4, 7]],
      { pts: [[9, -6], [9, 6]], color: 'rgba(255, 255, 255, 0.15)' },
      { pts: [[-1, -7.5], [-1, 7.5]], color: 'rgba(255, 255, 255, 0.12)' },
      // Volumen: luz en el lomo superior y sombra en el vientre
      { pts: [[17.2, -0.5], [10, -6.5], [-4, -7.6], [-12.2, -12.4]], color: 'rgba(255, 255, 255, 0.45)' },
      { pts: [[17.2, 0.5], [10, 6.5], [-4, 7.6], [-12.2, 12.4]], color: 'rgba(0, 0, 0, 0.4)' },
    ],
  },
  {
    name: 'Fantasma',
    color: '#9cf',
    boost: '#4ef',
    flame: 'rgba(150, 220, 255, 0.7)',
    flameCore: 'rgba(235, 250, 255, 0.9)',   // blanco espectral en la tobera
    flameFade: 'rgba(120, 200, 255, 0)',
    flameX: -10,
    dash: [4, 4],
    shape: [[20, 0], [6, -4], [0, -10], [-6, -4], [-14, -9], [-9, 0],
            [-14, 9], [-6, 4], [0, 10], [6, 4]],
    // Cuerpo espectral: azul translúcido que se intensifica hacia el vientre
    shapeFill: { x0: 0, y0: -10, x1: 0, y1: 10,
                 stops: [[0, 'rgba(160, 220, 255, 0.20)'],
                         [0.5, 'rgba(100, 180, 255, 0.08)'],
                         [1, 'rgba(40, 90, 180, 0.14)']] },
    details: [
      // Cabina: brillo espectral
      { pts: [[13.5, 0], [11, -1.6], [8, -2.2], [8, 2.2], [11, 1.6]],
        color: '#dff4ff', fill: 'rgba(190, 235, 255, 0.30)' },
      // Vapor interior: líneas tenues que se disipan hacia la cola
      { pts: [[8, -3], [-6, -1]], color: 'rgba(180, 230, 255, 0.25)' },
      { pts: [[8, 3], [-6, 1]], color: 'rgba(180, 230, 255, 0.2)' },
    ],
  },
  {
    name: 'Russ Lightyear',
    color: '#fff',                          // traje espacial blanco
    boost: '#f74',                          // destello naranja-rojo de su láser
    flame: 'rgba(255, 95, 50, 0.85)',
    flameCore: 'rgba(255, 225, 185, 0.95)', // blanco cálido en la tobera
    flameFade: 'rgba(255, 95, 50, 0)',
    flameX: -7.5,
    rcs: true,                              // vapor de propulsores al rotar
    // Traje con volumen: luz solar arriba, sombra azulada abajo
    shapeFill: { x0: 0, y0: -9, x1: 0, y1: 9,
                 stops: [[0, 'rgba(255, 255, 255, 0.24)'],
                         [0.5, 'rgba(210, 220, 240, 0.10)'],
                         [1, 'rgba(90, 110, 150, 0.25)']] },
    glow: { color: '#a6f', blur: 8, boostColor: '#f74', boostBlur: 14 },
    sparkle: ['166,110,255', '140,245,70'], // estela violeta y lima al propulsar
    // Casco redondeado con muesca trasera
    shape: [[17, 0], [12, -7], [4, -9], [-4, -9], [-8, -6], [-5, 0],
            [-8, 6], [-4, 9], [4, 9], [12, 7]],
    // Alas desplegables: giran sobre el pivote al propulsar (0) y se pliegan (fold)
    wings: {
      pivot: [-5, -4],
      fold: 0.9,
      fill: 'rgba(166, 110, 255, 0.25)',
      tipsColor: '#a6f',
      pts: [[-3, -7], [-13, -14], [-18, -16], [-21, -12], [-16, -6], [-9, -4]],
      tips: [[-19, -15.5], [-20, -12.5]],
      // Luces de navegación en la punta: rojo babor / verde estribor
      navLights: { rojo: '#f55', verde: '#5f5', pos: [-19.5, -14], size: 1.5 },
    },
    details: [
      // Casco burbuja translúcido con anillo violeta
      { pts: [[17.5, 0], [15.6, -4.6], [11, -6.5], [6.4, -4.6], [4.5, 0],
              [6.4, 4.6], [11, 6.5], [15.6, 4.6]],
        color: '#a6f', fill: 'rgba(170, 220, 255, 0.15)' },
      // Visera dorada en la parte frontal de la burbuja
      { pts: [[15.6, -4.6], [17.5, 0], [15.6, 4.6], [14.2, 3.2], [13.6, 0], [14.2, -3.2]],
        color: '#e8c560', fill: 'rgba(232, 197, 96, 0.35)' },
      // Reflejos del cristal: arco superior y destello en la visera
      { pts: [[9.5, -5.4], [7, -4.2]], color: 'rgba(255, 255, 255, 0.6)' },
      { pts: [[15.8, -2.6], [14.6, -3.6]], color: 'rgba(255, 255, 255, 0.85)' },
      // Capucha/collar violeta tras el casco
      { pts: [[3, -7], [0, -7.5], [0, 7.5], [3, 7]], color: '#a6f' },
      // Panel de control verde lima del pecho, con botoncitos
      { pts: [[1, -3], [-3, -3], [-3, 3], [1, 3]],
        color: '#8f4', fill: 'rgba(140, 245, 70, 0.45)' },
      { pts: [[-2, -1.5], [-2, -0.5]], color: '#8f4' },
      { pts: [[-2, 0.5], [-2, 1.5]], color: '#8f4' },
      // Mangueras de soporte vital: del cuello al panel del pecho
      { pts: [[2.4, -6.6], [3.4, -4.6], [1.2, -3.1]], color: '#c8cfe0' },
      { pts: [[2.4, 6.6], [3.4, 4.6], [1.2, 3.1]], color: '#c8cfe0' },
      // Juntas articuladas de los hombros
      { pts: [[2, -8.3], [2, -6.9]], color: '#c8cfe0' },
      { pts: [[-1, -8.3], [-1, -6.9]], color: '#c8cfe0' },
      { pts: [[2, 6.9], [2, 8.3]], color: '#c8cfe0' },
      { pts: [[-1, 6.9], [-1, 8.3]], color: '#c8cfe0' },
      // Tobera encajada en la muesca trasera del traje
      { pts: [[-5.5, -0.8], [-7.5, -1.8], [-7.5, 1.8], [-5.5, 0.8]],
        color: '#8a94a6', fill: '#1d232e' },
    ],
    // Silueta estática con alas abiertas para los iconos de vidas
    iconShape: [[18, 0], [10, -8], [0, -9], [-15, -15], [-18, -9], [-8, -5],
                [-6, 0], [-8, 5], [-18, 9], [-15, 15], [0, 9], [10, 8]],
  },
];

const SKIN_KEY = 'asteroids-skin';
let skinIndex      = loadSkinIndex();
let skinToastTimer = 0;   // aviso en pantalla al cambiar (segundos restantes)

function loadSkinIndex() {
  try {
    const n = parseInt(localStorage.getItem(SKIN_KEY), 10);
    if (n >= 0 && n < SKINS.length) return n;
  } catch (e) { /* sin almacenamiento disponible */ }
  return 0;
}

function saveSkinIndex() {
  try { localStorage.setItem(SKIN_KEY, String(skinIndex)); } catch (e) {}
}

function cycleSkin() {
  skinIndex = (skinIndex + 1) % SKINS.length;
  saveSkinIndex();
  skinToastTimer = 1.6;
}

// Resuelve un relleno: color plano (string) o degradado lineal definido por
// `{ x0, y0, x1, y1, stops }` en coordenadas locales de la nave. Cualquier otro
// valor (p. ej. una función) se devuelve tal cual y se ignora como relleno.
function resolveFill(fill) {
  if (!fill || typeof fill !== 'object' || !fill.stops) return fill;
  const grad = ctx.createLinearGradient(fill.x0, fill.y0, fill.x1, fill.y1);
  for (const [pos, color] of fill.stops) grad.addColorStop(pos, color);
  return grad;
}

// Traza una polilínea con los puntos [x, y]; cerrada si forma un polígono.
// `fill` (opcional) rellena el polígono antes de trazarlo (color o degradado).
function strokePolyline(pts, closed, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
  const f = resolveFill(fill);
  if (f) { ctx.fillStyle = f; ctx.fill(); }
  ctx.stroke();
}

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.angle  = angle;                   // orientación del bolt en vuelo
    this.ttl    = 1.1;
    this.radius = 2;                       // hitbox intacta: lo visual es mayor
    this.color  = SKINS[skinIndex].color;  // cada nave dispara su propio color
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  // Bolt de plasma orientado a su trayectoria: halo de color con resplandor,
  // núcleo blanco y estela que se desvanece hacia atrás
  draw() {
    const fade = Math.min(1, this.ttl / 0.25);   // desvanecido al agotar su vida

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.globalAlpha = fade;
    ctx.lineCap = 'round';

    // Halo exterior de color
    ctx.shadowColor = this.color;
    ctx.shadowBlur  = 8;
    ctx.strokeStyle = this.color;
    ctx.lineWidth   = 3;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(3, 0);
    ctx.stroke();

    // Estela hacia atrás, más tenue
    ctx.shadowBlur  = 0;
    ctx.globalAlpha = fade * 0.4;
    ctx.strokeStyle = this.color;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-16, 0);
    ctx.stroke();

    // Núcleo blanco brillante
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(3, 0);
    ctx.stroke();

    ctx.restore();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

// Asteroide rápido: cometa de hielo, variante de dificultad extra
const FAST_MULT         = 2.5;   // multiplicador de velocidad
const FAST_BONUS        = 50;    // puntos extra al destruirlo
const FAST_LEVEL_CHANCE = 0.55;  // probabilidad de uno por nivel

// Asteroide frágil: inestable, se hace añicos al chocar con otro asteroide
// (o al recibir un disparo) — variante de caos y espectáculo
const FRAGIL_LEVEL_CHANCE = 0.4;   // dado por cada hueco libre: ~65% de niveles
                                   // con frágil y ~16% con dos a la vez
const FRAGIL_TROZOS       = 3;     // trozos en que se rompe al estallar

// Catálogo de familias de silueta: cada perfil es una «receta» de forma que
// combina armónicos (pares [frecuencia, amplitud] sumados como senos de fase
// aleatoria), rugosidad por vértice y número de vértices. Opciones extra:
// `escala` deforma el contorno (p. ej. aplastado) y `suavizado` (0–1) acerca
// el trazo a un polígono recto para rocas angulosas (1 = curva plena). Todos
// los perfiles se renormalizan al radio de colisión en el constructor.
const SHAPE_PROFILES = [
  { nombre: 'clásica',    armonicos: [[2, 0.13], [3, 0.08], [7, 0.05]], ruido: 0.02,  nVerts: [14, 18] },
  { nombre: 'alargada',   armonicos: [[1, 0.22], [2, 0.06]],            ruido: 0.015, nVerts: [16, 20], escala: [1.2, 0.82] },
  { nombre: 'huevo',      armonicos: [[1, 0.42], [2, 0.08]],            ruido: 0.02,  nVerts: [14, 18] },
  { nombre: 'cacahuete',  armonicos: [[2, 0.32], [4, 0.05]],            ruido: 0.02,  nVerts: [16, 22] },
  { nombre: 'trébol',     armonicos: [[3, 0.30], [2, 0.05]],            ruido: 0.02,  nVerts: [18, 24] },
  { nombre: 'espinuda',   armonicos: [[5, 0.22], [3, 0.08]],            ruido: 0.03,  nVerts: [18, 24] },
  { nombre: 'sierra',     armonicos: [[9, 0.13], [5, 0.07]],            ruido: 0.03,  nVerts: [22, 28], suavizado: 0.55 },
  { nombre: 'facetada',   armonicos: [[3, 0.12], [2, 0.08]],            ruido: 0.05,  nVerts: [9, 11],  suavizado: 0.12 },
  { nombre: 'lunar',      armonicos: [[2, 0.04], [3, 0.03]],            ruido: 0.015, nVerts: [18, 24] },
  { nombre: 'aplastada',  armonicos: [[2, 0.10], [3, 0.06]],            ruido: 0.02,  nVerts: [16, 20], escala: [1, 0.66] },
  { nombre: 'crestada',   armonicos: [[2, 0.16], [6, 0.09]],            ruido: 0.02,  nVerts: [20, 26] },
  { nombre: 'erosionada', armonicos: [[4, 0.15], [2, 0.06]],            ruido: 0.12,  nVerts: [10, 12], suavizado: 0.75 },
  { nombre: 'binaria',    armonicos: [[1, 0.20], [2, 0.24]],            ruido: 0.025, nVerts: [16, 20] },
  { nombre: 'nudo',       armonicos: [[4, 0.26], [2, 0.06]],            ruido: 0.02,  nVerts: [18, 24] },
  { nombre: 'caótica',    armonicos: [[3, 0.14], [5, 0.10], [7, 0.08]], ruido: 0.09,  nVerts: [18, 24] },
];

// ── Asteroide realista: horneado del sprite ──────────────────────────────────
// Cada asteroide «hornea» una sola vez su aspecto completo (volumen, cráteres,
// regolito, grietas) en un canvas offscreen; en pantalla solo se rota esa
// imagen. La luz va acoplada al sprite, así que rota con él (estándar arcade).

// Dirección de la luz, compartida por todos los asteroides (arriba-izquierda)
const LIGHT = { x: -0.62, y: -0.78 };

// Paletas de superficie: regolito gris lunar, condrita marrón rojiza y tipo M
// metálica azulada. Cada asteroide elige una al azar al crearse.
const PALETTES = [
  {
    light: '#a89f94', mid: '#6e675e', dark: '#262320',
    rim: 'rgba(232, 224, 212, 0.5)', edge: 'rgba(255, 250, 240, 0.45)',
    outline: 'rgba(0, 0, 0, 0.8)',
    speckLight: 'rgba(216, 210, 198, 0.4)', speckDark: 'rgba(12, 10, 8, 0.45)',
  },
  {
    light: '#ad8f74', mid: '#77594a', dark: '#2a1f16',
    rim: 'rgba(240, 214, 185, 0.5)', edge: 'rgba(255, 235, 210, 0.45)',
    outline: 'rgba(0, 0, 0, 0.8)',
    speckLight: 'rgba(228, 198, 165, 0.4)', speckDark: 'rgba(18, 10, 6, 0.45)',
  },
  {
    light: '#97a0ab', mid: '#616a76', dark: '#20242b',
    rim: 'rgba(220, 230, 245, 0.5)', edge: 'rgba(235, 242, 255, 0.45)',
    outline: 'rgba(0, 0, 0, 0.8)',
    speckLight: 'rgba(200, 212, 228, 0.4)', speckDark: 'rgba(8, 10, 14, 0.45)',
  },
];

// Traza la silueta como curva cerrada suave: curvas cuadráticas entre los
// puntos medios de vértices consecutivos. `tension` (0–1) acerca el punto de
// control al centro de la cuerda: 1 = curva plena (vértice como control) y
// 0 = polígono de rectas, para siluetas facetadas.
function traceSilhouette(g, verts, tension = 1) {
  const n = verts.length;
  g.beginPath();
  g.moveTo((verts[n - 1][0] + verts[0][0]) / 2, (verts[n - 1][1] + verts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = verts[(i - 1 + n) % n];
    const v = verts[i];
    const w = verts[(i + 1) % n];
    const mx = (v[0] + w[0]) / 2, my = (v[1] + w[1]) / 2;   // destino: punto medio
    // Control interpolado entre el centro de la cuerda (tensión 0, recta)
    // y el propio vértice (tensión 1, curva original)
    const cx = (p[0] + 2 * v[0] + w[0]) / 4;
    const cy = (p[1] + 2 * v[1] + w[1]) / 4;
    g.quadraticCurveTo(cx + (v[0] - cx) * tension, cy + (v[1] - cy) * tension, mx, my);
  }
  g.closePath();
}

// Radio de la silueta en un ángulo dado (los vértices están equiespaciados en
// ángulo; interpola linealmente entre los dos más cercanos). Sirve para
// colocar el detalle interior dentro de la roca, no en círculos fijos.
function silhouetteRadius(verts, ang) {
  const n  = verts.length;
  const t  = (((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2))
           / (Math.PI * 2) * n;
  const i0 = Math.floor(t) % n;
  const i1 = (i0 + 1) % n;
  const f  = t - Math.floor(t);
  const r0 = Math.hypot(verts[i0][0], verts[i0][1]);
  const r1 = Math.hypot(verts[i1][0], verts[i1][1]);
  return r0 + (r1 - r0) * f;
}

// Pinta el asteroide completo en un canvas offscreen y lo devuelve. `tint`
// (opcional) colorea el resultado, p. ej. el rojizo del asteroide rápido.
// `tension` (opcional) ajusta el redondeado de la silueta (véase traceSilhouette).
function bakeAsteroid(verts, radius, palette, tint = null, tension = 1) {
  const lado = Math.ceil(radius * 2 + 8);   // margen para el trazo del borde
  const cv   = document.createElement('canvas');
  cv.width   = cv.height = lado;
  const g    = cv.getContext('2d');
  g.translate(lado / 2, lado / 2);
  const angLuz = Math.atan2(LIGHT.y, LIGHT.x);

  // Volumen: gradiente radial desplazado hacia la luz — cara iluminada clara
  // y terminador oscuro en el borde opuesto
  traceSilhouette(g, verts, tension);
  const volumen = g.createRadialGradient(
    LIGHT.x * radius * 0.45, LIGHT.y * radius * 0.45, radius * 0.1,
    0, 0, radius * 1.3);
  volumen.addColorStop(0, palette.light);
  volumen.addColorStop(0.55, palette.mid);
  volumen.addColorStop(1, palette.dark);
  g.fillStyle = volumen;
  g.fill();

  // El detalle de superficie se recorta a la silueta
  g.save();
  g.clip();

  // Cráteres: depresión oscurecida, sombra en la pared que mira a la luz y
  // aro iluminado en el borde del lado de la luz
  const crateres = Math.max(2, Math.round(radius / 9));
  for (let i = 0; i < crateres; i++) {
    const ang = rand(0, Math.PI * 2);
    const d   = rand(0.1, 0.62) * silhouetteRadius(verts, ang);
    const cx  = Math.cos(ang) * d;
    const cy  = Math.sin(ang) * d;
    const cr  = rand(0.12, 0.3) * radius;

    // Depresión base
    const hueco = g.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
    hueco.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
    hueco.addColorStop(0.75, 'rgba(0, 0, 0, 0.25)');
    hueco.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = hueco;
    g.beginPath();
    g.arc(cx, cy, cr, 0, Math.PI * 2);
    g.fill();

    // Luz rasante: sombra en el lado que mira a la luz, pared iluminada enfrente
    const sombra = g.createLinearGradient(
      cx + LIGHT.x * cr, cy + LIGHT.y * cr,
      cx - LIGHT.x * cr, cy - LIGHT.y * cr);
    sombra.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    sombra.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    sombra.addColorStop(1, 'rgba(255, 240, 220, 0.16)');
    g.fillStyle = sombra;
    g.beginPath();
    g.arc(cx, cy, cr, 0, Math.PI * 2);
    g.fill();

    // Aro del borde: fino y claro del lado de la luz, oscuro enfrente
    g.lineWidth = Math.max(1, cr * 0.16);
    g.beginPath();
    g.arc(cx, cy, cr * 0.96, angLuz - 1.5, angLuz + 1.5);
    g.strokeStyle = palette.rim;
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, cr * 0.96, angLuz + Math.PI - 1.1, angLuz + Math.PI + 1.1);
    g.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    g.stroke();
  }

  // Regolito: motas y guijarros dispersos (distribución uniforme en área)
  const motas = Math.round(radius * 1.5);
  for (let i = 0; i < motas; i++) {
    const ang = rand(0, Math.PI * 2);
    const d   = Math.sqrt(Math.random()) * silhouetteRadius(verts, ang) * 0.95;
    g.beginPath();
    g.arc(Math.cos(ang) * d, Math.sin(ang) * d, rand(0.4, 1.6), 0, Math.PI * 2);
    g.fillStyle = Math.random() < 0.5 ? palette.speckLight : palette.speckDark;
    g.fill();
  }

  // Grietas: pequeños recorridos aleatorios oscuros
  g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  g.lineWidth   = 1;
  for (let i = 0, fin = randInt(1, 3); i < fin; i++) {
    const ang = rand(0, Math.PI * 2);
    let px  = Math.cos(ang) * rand(0.15, 0.5) * silhouetteRadius(verts, ang);
    let py  = Math.sin(ang) * rand(0.15, 0.5) * silhouetteRadius(verts, ang);
    let dir = rand(0, Math.PI * 2);
    g.beginPath();
    g.moveTo(px, py);
    for (let s = 0, segs = randInt(3, 5); s < segs; s++) {
      dir += rand(-0.9, 0.9);
      px += Math.cos(dir) * rand(0.1, 0.22) * radius;
      py += Math.sin(dir) * rand(0.1, 0.22) * radius;
      g.lineTo(px, py);
    }
    g.stroke();
  }

  g.restore();

  // Borde con degradado a lo largo del eje de luz: arista iluminada en la cara
  // de la luz y contorno que se funde con el fondo en la cara oculta
  traceSilhouette(g, verts, tension);
  const borde = g.createLinearGradient(
    LIGHT.x * radius, LIGHT.y * radius,
    -LIGHT.x * radius, -LIGHT.y * radius);
  borde.addColorStop(0, palette.edge);
  borde.addColorStop(1, palette.outline);
  g.strokeStyle = borde;
  g.lineWidth   = 1.5;
  g.lineJoin    = 'round';
  g.stroke();

  // Tinte opcional: colorea solo lo ya dibujado (composite source-atop)
  if (tint) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = tint;
    g.fillRect(0, 0, lado, lado);
    g.globalCompositeOperation = 'source-over';
  }

  return cv;
}

class Asteroid {
  constructor(x, y, size = 3, perfil = null) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Silueta: familia de forma del catálogo (o heredada del padre al
    // partirse), con fases aleatorias propias de cada asteroide
    this.perfil  = perfil ?? SHAPE_PROFILES[randInt(0, SHAPE_PROFILES.length - 1)];
    this.tension = this.perfil.suavizado ?? 1;
    const n      = randInt(this.perfil.nVerts[0], this.perfil.nVerts[1]);
    const fases  = this.perfil.armonicos.map(() => rand(0, Math.PI * 2));
    const brutos = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      let r = 1;
      this.perfil.armonicos.forEach(([f, amp], k) => { r += amp * Math.sin(a * f + fases[k]); });
      r += rand(-this.perfil.ruido, this.perfil.ruido);   // irregularidad por vértice
      brutos.push(r);
    }

    // Polares → cartesianas, con la deformación opcional del perfil
    const [sx, sy] = this.perfil.escala ?? [1, 1];
    this.verts = brutos.map((r, i) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.cos(a) * r * sx, Math.sin(a) * r * sy];
    });

    // Normalización: el saliente máximo es exactamente el radio de colisión
    let dMax = 0;
    for (const [px, py] of this.verts) dMax = Math.max(dMax, Math.hypot(px, py));
    this.verts = this.verts.map(([px, py]) => [px * this.radius / dMax, py * this.radius / dMax]);

    // Aspecto realista horneado una sola vez a un canvas offscreen
    this.palette = PALETTES[randInt(0, PALETTES.length - 1)];
    this.tint    = null;   // el asteroide rápido define el suyo y rehornea
    this.bake();
  }

  // Vuelca el aspecto completo del asteroide a this.sprite (canvas offscreen)
  bake() {
    this.sprite = bakeAsteroid(this.verts, this.radius, this.palette, this.tint, this.tension);
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    // Los fragmentos heredan la familia de silueta del asteroide padre
    return [
      new Asteroid(this.x, this.y, this.size - 1, this.perfil),
      new Asteroid(this.x, this.y, this.size - 1, this.perfil),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.drawImage(this.sprite, -this.sprite.width / 2, -this.sprite.height / 2);
    ctx.restore();
  }
}

// Puff de vapor horneado una vez: manchas radiales suaves blanco-azuladas
// solapadas (nube irregular, no un círculo perfecto). En pantalla solo se
// dibuja escalado con drawImage, así que aguantan cientos a 60 fps.
const SPRITE_VAPOR = (() => {
  const lado = 64;
  const cv   = document.createElement('canvas');
  cv.width   = cv.height = lado;
  const g    = cv.getContext('2d');
  for (const [cx, cy, r, a] of [[32, 32, 30, 0.5], [22, 26, 18, 0.35], [43, 38, 15, 0.3]]) {
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `rgba(235, 245, 255, ${a})`);
    grad.addColorStop(1, 'rgba(235, 245, 255, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
})();

// Puff de vapor: nube que nace junto a la roca, frena, se expande y se
// disipa. Turbulencia = deriva aleatoria cada frame, para que el vapor se
// revuelva en vez de ir en línea recta.
class PuffVapor {
  constructor(x, y, vx, vy, r, crece, vida, alfa) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.r   = r;      // radio actual
    this.gr  = crece;  // expansión en px/s
    this.life = this.ttl = vida;
    this.alfa = alfa;
    this.dead = false;
  }

  update(dt) {
    // Frenado del chorro + agitación suave: el rastro se queda atrás casi
    // sin revolverse, como la estela de condensación de un jet
    const freno = Math.max(0, 1 - 2.4 * dt);
    this.vx = this.vx * freno + rand(-40, 40) * dt;
    this.vy = this.vy * freno + rand(-40, 40) * dt;
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.r  += this.gr * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const t = this.ttl / this.life;   // 1 al nacer → 0 al disiparse
    ctx.globalAlpha = this.alfa * Math.min(1, 4 * (1 - t)) * t;
    ctx.drawImage(SPRITE_VAPOR, this.x - this.r, this.y - this.r, this.r * 2, this.r * 2);
    ctx.globalAlpha = 1;
  }
}

// Ráfaga de vapor: nube radial de puffs, para el estallido final del cometa
function rafagaVapor(x, y, n = 12) {
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const a  = rand(0, Math.PI * 2);
    const sp = rand(20, 90);
    puffs.push(new PuffVapor(
      x + Math.cos(a) * rand(0, 18), y + Math.sin(a) * rand(0, 18),
      Math.cos(a) * sp, Math.sin(a) * sp,
      rand(8, 16), rand(30, 60), rand(0.5, 1), rand(0.4, 0.65)));
  }
  return puffs;
}

// Variante rápida: cometa de hielo, mucho más veloz que el resto. Deja un
// rastro fino de vapor blanco-azulado, ceñido a su trayectoria, que se va
// disipando lentamente detrás.
class FastAsteroid extends Asteroid {
  constructor(x, y) {
    super(x, y, 3);
    this.fast = true;
    // Tinte azul hielo horneado sobre su sprite, para conservar su identidad
    this.tint = 'rgba(120, 190, 255, 0.30)';
    this.bake();
    this.vx *= FAST_MULT;
    this.vy *= FAST_MULT;
  }

  update(dt) {
    super.update(dt);

    // Chorro de vapor: puffs que nacen solo en vértices del hemisferio
    // trasero (los que miran en contra del movimiento), heredan parte de la
    // velocidad de la roca y salen hacia atrás con dispersión lateral
    const cos  = Math.cos(this.rot);
    const sin  = Math.sin(this.rot);
    const back = Math.atan2(-this.vy, -this.vx);
    for (let i = 0; i < 2; i++) {
      // Busca un vértice trasero: su dirección radial (girada con la roca)
      // debe abrirse en contra del movimiento
      let ox = 0, oy = 0, out = back;
      for (let k = 0; k < 8; k++) {
        [ox, oy] = this.verts[randInt(0, this.verts.length - 1)];
        out = Math.atan2(ox * sin + oy * cos, ox * cos - oy * sin);
        if (Math.cos(out - back) > 0.25) break;
      }
      const px = this.x + ox * cos - oy * sin;
      const py = this.y + ox * sin + oy * cos;
      const aB = back + rand(-0.25, 0.25);   // chorro ceñido a la ruta
      const sp = rand(25, 60);

      vapores.push(new PuffVapor(
        px, py,
        this.vx * 0.5 + Math.cos(aB) * sp + Math.cos(out) * 15,
        this.vy * 0.5 + Math.sin(aB) * sp + Math.sin(out) * 15,
        rand(3, 5.5),        // radio al nacer: rastro fino
        rand(12, 25),        // expansión lenta
        rand(0.8, 1.4),      // vida larga: el rastro se estira atrás
        rand(0.25, 0.42)));  // opacidad tenue
    }
  }

  // La estela no se dibuja aquí: vive en el arreglo global `vapores` y se
  // pinta en su propio pase, detrás de los asteroides. El sprite horneado
  // del cometa se dibuja con el Asteroid.draw() heredado.
}

// Asteroide frágil: inestable, con grietas ámbar pulsantes. Al estallar —por
// disparo, escudo o choque contra otro asteroide— se rompe en varios trozos
// repartidos en círculo, heredando la familia de silueta del padre.
class FragilAsteroid extends Asteroid {
  constructor(x, y) {
    super(x, y, 3);
    this.fragil = true;
    // Tinte ámbar horneado sobre su sprite, para conservar su identidad
    this.tint = 'rgba(255, 190, 60, 0.30)';
    this.bake();
    this.fase = rand(0, Math.PI * 2);   // desfase propio del pulso del halo
  }

  // Añicos: trozos repartidos en círculo, naciendo separados del centro y
  // saliendo despedidos hacia fuera (los hijos son asteroides normales,
  // así que no hay reacciones en cadena)
  split() {
    if (this.size <= 1) return [];
    const trozos = [];
    for (let i = 0; i < FRAGIL_TROZOS; i++) {
      const ang = (i / FRAGIL_TROZOS) * Math.PI * 2 + rand(-0.4, 0.4);
      const t   = new Asteroid(this.x + Math.cos(ang) * this.radius * 0.4,
                               this.y + Math.sin(ang) * this.radius * 0.4,
                               this.size - 1, this.perfil);
      const sp = rand(25, 60);
      t.vx += Math.cos(ang) * sp;
      t.vy += Math.sin(ang) * sp;
      trozos.push(t);
    }
    return trozos;
  }

  update(dt) {
    super.update(dt);

    // Chispas ámbar ocasionales: la roca cruge sin parar
    if (Math.random() < 0.08) {
      const [ox, oy] = this.verts[randInt(0, this.verts.length - 1)];
      const cos = Math.cos(this.rot);
      const sin = Math.sin(this.rot);
      const p   = new Particle(this.x + ox * cos - oy * sin,
                               this.y + ox * sin + oy * cos, '255,190,80');
      const fuera = rand(0, Math.PI * 2);
      const sp    = rand(15, 50);
      p.vx = Math.cos(fuera) * sp;
      p.vy = Math.sin(fuera) * sp;
      p.life = p.ttl = rand(0.2, 0.4);
      particles.push(p);
    }
  }

  draw() {
    super.draw();

    // Halo pulsante aditivo: energía inestable escapando de las grietas
    const r = this.radius * 1.1 * (0.9 + 0.1 * Math.sin(animClock * 5 + this.fase));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r);
    g.addColorStop(0,   'rgba(255, 200, 90, 0.22)');
    g.addColorStop(0.6, 'rgba(255, 160, 50, 0.10)');
    g.addColorStop(1,   'rgba(255, 120, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting      = false;
    this.invincible     = 3;
    this.shootCooldown  = 0;
    this.speedTimer     = 0;
    this.tripleTimer    = 0;
    this.shieldTimer    = 0;
    this.shieldHits     = 0;
    this.shieldRecovery = 0;
    this.shieldImpact   = 0;   // segundos restantes del destello del último impacto
    this.shieldHitAngle = 0;   // ángulo (en mundo) del último impacto contra la burbuja
    this.arcs  = [];           // arcos eléctricos activos dentro de la burbuja
    this.cells = [];           // celdas del panal destellando
    this.dead           = false;
    this.wingAngle      = SKINS[skinIndex].wings?.fold ?? 0;   // alas plegadas al aparecer
    this.navPhase       = 0;   // reloj de las luces de navegación
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible     > 0) this.invincible     -= dt;
    if (this.shootCooldown  > 0) this.shootCooldown  -= dt;
    if (this.shieldTimer    > 0) this.shieldTimer    -= dt;
    if (this.shieldRecovery > 0) this.shieldRecovery -= dt;
    if (this.shieldImpact   > 0) this.shieldImpact   -= dt;

    // Electricidad estática: chispazo ambiental ~1 arco cada 0,3 s con escudo
    if (this.shieldTimer > 0 && this.shieldHits > 0 && Math.random() < dt / 0.3)
      this.spawnStatic(1);
    for (const arc of this.arcs)       arc.ttl -= dt;
    for (const cell of this.cells)     cell.ttl -= dt;
    this.arcs  = this.arcs.filter(a => a.ttl > 0);
    this.cells = this.cells.filter(c => c.ttl > 0);

    // Power-up «Speed»: empuje y rotación al doble mientras esté activo
    const boost  = this.speedTimer > 0 ? 2 : 1;
    const ROT    = 3.5 * boost;   // rad/s
    const THRUST = 260 * boost;   // px/s²
    const DRAG   = 0.987;
    this.speedTimer = Math.max(0, this.speedTimer - dt);
    // Power-up «Triple»: tres balas en abanico mientras esté activo
    this.tripleTimer = Math.max(0, this.tripleTimer - dt);
    this.navPhase += dt;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    // Alas desplegables: se abren al propulsar y se recogen al soltar
    const skin = SKINS[skinIndex];
    if (skin.wings) {
      const target = this.thrusting ? 0 : skin.wings.fold;
      this.wingAngle += (target - this.wingAngle) * Math.min(1, dt * 6);
    }

    // Estela de chispas exclusiva (violeta y lima) mientras propulsa
    if (this.thrusting && skin.sparkle && Math.random() < 0.7) {
      const p = new Particle(
        this.x + Math.cos(this.angle) * skin.flameX,
        this.y + Math.sin(this.angle) * skin.flameX,
        skin.sparkle[randInt(0, skin.sparkle.length - 1)]);
      const back = this.angle + Math.PI + rand(-0.5, 0.5);
      const sp   = rand(25, 90);
      p.vx = Math.cos(back) * sp + this.vx * 0.5;
      p.vy = Math.sin(back) * sp + this.vy * 0.5;
      p.life = p.ttl = rand(0.3, 0.6);
      particles.push(p);
    }

    // Vapor de los propulsores RCS al rotar: bocanada blanca desde el costado
    // hacia el que gira el morro (skins que definen `rcs`)
    if (skin.rcs && (keys['ArrowLeft'] || keys['ArrowRight']) && Math.random() < 0.6) {
      const lado = keys['ArrowLeft'] ? -1 : 1;
      const ca   = Math.cos(this.angle), sa = Math.sin(this.angle);
      const p    = new Particle(
        this.x + (-2) * ca - (8 * lado) * sa,
        this.y + (-2) * sa + (8 * lado) * ca,
        '225, 240, 255');
      const fuera = this.angle + lado * Math.PI / 2 + rand(-0.3, 0.3);
      const sp    = rand(25, 60);
      p.vx = Math.cos(fuera) * sp + this.vx * 0.5;
      p.vy = Math.sin(fuera) * sp + this.vy * 0.5;
      p.life = p.ttl = rand(0.2, 0.4);
      particles.push(p);
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    // Fogonazo del cañón: una ráfaga de chispas breves por pulsación (aunque
    // el Triple dispare 3 balas), en un cono hacia delante
    const flashColor = hexToRgbTriplet(SKINS[skinIndex].color);
    for (let i = 0; i < 5; i++) {
      const p = new Particle(ox, oy, flashColor);
      const a = this.angle + rand(-0.5, 0.5);
      const sp = rand(80, 200);
      p.vx   = Math.cos(a) * sp;
      p.vy   = Math.sin(a) * sp;
      p.life = p.ttl = rand(0.1, 0.2);
      particles.push(p);
    }
    // Power-up «Triple»: tres balas en abanico (centro, izquierda y derecha)
    if (this.tripleTimer > 0) {
      const SPREAD = 0.13;   // rad de apertura por lado (~7°)
      return [
        new Bullet(ox, oy, this.angle - SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    const boosted = this.speedTimer > 0;
    const skin    = SKINS[skinIndex];
    const base    = boosted ? skin.boost : skin.color;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    if (skin.dash) ctx.setLineDash(skin.dash);
    ctx.strokeStyle = base;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Resplandor de las skins que lo definen (con boost cambia a su color real)
    if (skin.glow) {
      ctx.shadowColor = boosted && skin.glow.boostColor ? skin.glow.boostColor : skin.glow.color;
      ctx.shadowBlur  = boosted && skin.glow.boostBlur  ? skin.glow.boostBlur  : skin.glow.blur;
    }

    // Alas desplegables, detrás del casco
    if (skin.wings) this.drawWings(skin.wings, base);

    // Silueta según la skin activa (con relleno translúcido si lo define)
    strokePolyline(skin.shape, true, skin.shapeFill);

    // Detalles internos de la skin (los que definen `color` lo sobreescriben;
    // los que definen `fill` se cierran y rellenan antes del trazo). Ojo: para
    // detalles que son arrays simples, `d.fill` es `Array.prototype.fill`, así
    // que solo se pasa como relleno en los detalles-objeto.
    for (const d of skin.details) {
      if (d.color) ctx.strokeStyle = d.color;
      strokePolyline(d.pts ?? d, !!d.fill, d.pts ? d.fill : undefined);
      if (d.color) ctx.strokeStyle = base;
    }

    // Llama del propulsor (más larga con el power-up activo)
    if (this.thrusting && Math.random() > 0.35) {
      ctx.setLineDash([]);   // la llama siempre con trazo sólido
      if (skin.flameCore) {
        // Llama de reactor con degradado: blanco-azul en la tobera y naranja
        // que se desvanece en la punta (solo skins que definen `flameCore`)
        const len  = rand(9, 16) * (boosted ? 1.6 : 1);
        const half = boosted ? 4.5 : 3.5;
        const grad = ctx.createLinearGradient(skin.flameX, 0, skin.flameX - len, 0);
        grad.addColorStop(0, skin.flameCore);
        grad.addColorStop(0.55, skin.flame);
        grad.addColorStop(1, skin.flameFade ?? 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(skin.flameX, -half);
        ctx.lineTo(skin.flameX - len, 0);
        ctx.lineTo(skin.flameX, half);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(skin.flameX, -4);
        ctx.lineTo(skin.flameX - rand(6, 14) * (boosted ? 1.6 : 1), 0);
        ctx.lineTo(skin.flameX,  4);
        ctx.strokeStyle = skin.flame;
        ctx.stroke();
      }
    }

    ctx.restore();

    // Burbuja del escudo, fuera del rotate(): la esfera no gira con la nave
    this.drawShield();
  }

  // Burbuja de energía del escudo, estilo película: esfera translúcida con
  // rejilla hexagonal a la deriva, borde brillante y destello expansivo en el
  // punto exacto de cada impacto. Se atenúa según los impactos restantes.
  drawShield() {
    if (this.shieldTimer <= 0 || this.shieldHits <= 0) return;

    const golpe  = Math.max(0, this.shieldImpact / SHIELD_IMPACT_TIME); // 1 = recién impactada
    const entera = this.shieldHits / SHIELD_HITS;                       // integridad restante

    // La burbuja «respira» y se expande un instante al recibir el impacto
    const R      = SHIELD_R * (1 + 0.04 * Math.sin(animClock * 2.4) + 0.08 * golpe);
    const cuerpo = 0.16 + 0.2 * entera + 0.55 * golpe;   // opacidad base del tinte

    ctx.save();
    ctx.translate(this.x, this.y);

    // Cuerpo: gradiente radial, centro transparente y tinte hacia el borde
    const tinte = ctx.createRadialGradient(0, 0, R * 0.35, 0, 0, R);
    tinte.addColorStop(0,    `rgba(${SHIELD_RGB}, 0)`);
    tinte.addColorStop(0.72, `rgba(${SHIELD_RGB}, ${(cuerpo * 0.3).toFixed(3)})`);
    tinte.addColorStop(1,    `rgba(${SHIELD_RGB}, ${cuerpo.toFixed(3)})`);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fillStyle = tinte;
    ctx.fill();

    // Rejilla hexagonal recortada a la burbuja, con deriva vertical lenta
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(0, (animClock * 5) % (HEX_SIDE * Math.sqrt(3)));
    ctx.strokeStyle = `rgba(${SHIELD_RGB}, ${(cuerpo * 0.45).toFixed(3)})`;
    ctx.lineWidth   = 1;
    drawHexGrid(R);
    ctx.restore();

    // Electricidad estática: arcos zigzagueantes y celdas del panal
    // destellando, siempre recortados dentro de la burbuja
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.clip();

    for (const cell of this.cells) {
      const a = cell.ttl / cell.life;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const va = Math.PI / 3 * k;
        k === 0
          ? ctx.moveTo(cell.x + Math.cos(va) * HEX_SIDE, cell.y + Math.sin(va) * HEX_SIDE)
          : ctx.lineTo(cell.x + Math.cos(va) * HEX_SIDE, cell.y + Math.sin(va) * HEX_SIDE);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(${SHIELD_RGB}, ${(a * 0.3).toFixed(3)})`;
      ctx.fill();
    }

    for (const arc of this.arcs) {
      const a = arc.ttl / arc.life;
      ctx.beginPath();
      ctx.moveTo(arc.pts[0][0], arc.pts[0][1]);
      for (let k = 1; k < arc.pts.length; k++)
        ctx.lineTo(arc.pts[k][0], arc.pts[k][1]);
      ctx.strokeStyle = `rgba(235, 250, 255, ${(a * (0.7 + 0.3 * golpe)).toFixed(3)})`;
      ctx.lineWidth   = 1;
      ctx.stroke();
      // Chispa brillante en la punta del arco
      const punta = arc.pts[arc.pts.length - 1];
      ctx.beginPath();
      ctx.arc(punta[0], punta[1], 1.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(235, 250, 255, ${(a * 0.9).toFixed(3)})`;
      ctx.fill();
    }

    ctx.restore();

    // Borde: halo exterior + borde nítido; brilla más al impactar
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(200, 240, 255, ${(0.3 + 0.25 * entera + 0.4 * golpe).toFixed(3)})`;
    ctx.lineWidth   = 1.5;
    ctx.shadowColor = `rgb(${SHIELD_RGB})`;
    ctx.shadowBlur  = 8 + 12 * golpe;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Impacto: destello en el punto del choque + anillo que crece y se apaga
    if (golpe > 0) {
      const ix = Math.cos(this.shieldHitAngle) * R;
      const iy = Math.sin(this.shieldHitAngle) * R;
      const destello = ctx.createRadialGradient(ix, iy, 0, ix, iy, R * 0.8);
      destello.addColorStop(0,   `rgba(235, 250, 255, ${(0.9 * golpe).toFixed(3)})`);
      destello.addColorStop(0.4, `rgba(${SHIELD_RGB}, ${(0.55 * golpe).toFixed(3)})`);
      destello.addColorStop(1,   `rgba(${SHIELD_RGB}, 0)`);
      ctx.fillStyle = destello;
      ctx.fillRect(ix - R * 0.8, iy - R * 0.8, R * 1.6, R * 1.6);

      ctx.beginPath();
      ctx.arc(0, 0, R * (1 + 0.5 * (1 - golpe)), this.shieldHitAngle - 0.9, this.shieldHitAngle + 0.9);
      ctx.strokeStyle = `rgba(235, 250, 255, ${(0.8 * golpe).toFixed(3)})`;
      ctx.lineWidth   = 2.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Descarga estática: genera arcos eléctricos y celdas del panal que
  // destellan dentro de la burbuja. Con `ang` fijado se concentran cerca de
  // ese punto (ráfaga al recibir un impacto).
  spawnStatic(n = 1, ang = null) {
    if (this.shieldTimer <= 0 || this.shieldHits <= 0) return;
    for (let i = 0; i < n; i++)
      this.arcs.push(makeArc(ang === null ? rand(0, Math.PI * 2) : ang + rand(-0.7, 0.7)));

    // 1–2 celdas del panal se encienden junto a cada descarga
    const dx = HEX_SIDE * 1.5, dy = HEX_SIDE * Math.sqrt(3);
    const drift = (animClock * 5) % dy;                 // misma deriva que la rejilla
    const nG    = Math.ceil(SHIELD_R / dx) + 1;
    for (let i = 0, nCeldas = randInt(1, 2); i < nCeldas; i++) {
      for (let intento = 0; intento < 5; intento++) {
        const col = randInt(-nG, nG), row = randInt(-nG, nG);
        const x   = col * dx;
        const y   = row * dy + (col % 2 ? dy / 2 : 0) + drift;
        if (Math.hypot(x, y) < SHIELD_R - HEX_SIDE) {
          const life = rand(0.1, 0.25);
          this.cells.push({ x, y, life, ttl: life });
          break;
        }
      }
    }
  }

  // Par de alas desplegables: la inferior es el espejo de la superior; giran
  // alrededor del pivote según wingAngle (0 = desplegadas, fold = plegadas)
  drawWings(w, base) {
    for (const m of [1, -1]) {
      const a  = this.wingAngle * m;
      const c  = Math.cos(a), s = Math.sin(a);
      const cy = w.pivot[1] * m;
      const xf = p => {
        const ox = p[0] - w.pivot[0];
        const oy = (p[1] - w.pivot[1]) * m;
        return [w.pivot[0] + ox * c - oy * s, cy + ox * s + oy * c];
      };
      strokePolyline(w.pts.map(xf), true, w.fill);
      if (w.tips) {
        ctx.strokeStyle = w.tipsColor ?? base;
        strokePolyline(w.tips.map(xf), false);
        ctx.strokeStyle = base;
      }
      // Luz de navegación en la punta: roja a babor y verde a estribor,
      // parpadeando alternadas como en las aeronaves reales
      if (w.navLights) {
        const fase = Math.floor(this.navPhase * 1.5) % 2 === 0;
        if (m === 1 ? fase : !fase) {
          const [lx, ly] = xf(w.navLights.pos);
          ctx.fillStyle = m === 1 ? w.navLights.rojo : w.navLights.verde;
          ctx.beginPath();
          ctx.arc(lx, ly, w.navLights.size ?? 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = base;
        }
      }
    }
  }
}

// Rejilla hexagonal («panal») centrada en el origen que cubre un círculo de
// radio `R`; se llama con la burbuja del escudo ya recortada, así que puede
// sobresalir sin problema. El trazo lo fija quien la llama.
const HEX_SIDE = 8;   // lado de cada hexágono en px
function drawHexGrid(R) {
  const dx = HEX_SIDE * 1.5;           // separación entre columnas
  const dy = HEX_SIDE * Math.sqrt(3);  // separación entre filas
  const n  = Math.ceil(R / dx) + 1;
  ctx.beginPath();
  for (let col = -n; col <= n; col++) {
    const cx = col * dx;
    for (let row = -n; row <= n; row++) {
      const cy = row * dy + (col % 2 ? dy / 2 : 0);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 3 * k;
        k === 0
          ? ctx.moveTo(cx + Math.cos(a) * HEX_SIDE, cy + Math.sin(a) * HEX_SIDE)
          : ctx.lineTo(cx + Math.cos(a) * HEX_SIDE, cy + Math.sin(a) * HEX_SIDE);
      }
      ctx.closePath();
    }
  }
  ctx.stroke();
}

// Trazo de un arco eléctrico: polilínea zigzagueante precalculada que va desde
// el borde de la burbuja hacia el interior, con desplazamientos perpendiculares
// aleatorios (más amplios en el tramo central). Se genera una vez al aparecer
// para que vibre con el alpha, no con la geometría.
function makeArc(ang) {
  const pasos = 7;
  const x0 = Math.cos(ang) * SHIELD_R, y0 = Math.sin(ang) * SHIELD_R;
  const aF = ang + rand(-0.5, 0.5), rF = rand(4, 11);
  const x1 = Math.cos(aF) * rF,        y1 = Math.sin(aF) * rF;
  const pts = [[x0, y0]];
  for (let k = 1; k < pasos; k++) {
    const t  = k / pasos;
    const nx = -(y1 - y0), ny = x1 - x0;
    const len = Math.hypot(nx, ny) || 1;
    const d   = rand(-5, 5) * Math.sin(Math.PI * t);   // zigzag, 0 en los extremos
    pts.push([x0 + (x1 - x0) * t + nx / len * d,
              y0 + (y1 - y0) * t + ny / len * d]);
  }
  pts.push([x1, y1]);
  const life = rand(0.08, 0.18);
  return { pts, life, ttl: life };
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
// Convierte un color hex ('#rgb' o '#rrggbb') al formato «R,G,B» que usa Particle
function hexToRgbTriplet(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

class Particle {
  constructor(x, y, color = '255,255,255') {
    this.x  = x;
    this.y  = y;
    this.color = color;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(${this.color},${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── PowerUp (velocidad x2, escudo y triple disparo) ───────────────────────────
const BOOST_TIME  = 10;   // duración del efecto de velocidad en segundos
const TRIPLE_TIME = 10;   // duración del triple disparo en segundos
const SHIELD_TIME  = 15;  // duración del escudo en segundos
const SHIELD_HITS  = 3;   // impactos que resiste el escudo antes de romperse
const SHIELD_RGB   = '70, 170, 255';  // azul eléctrico de la burbuja de energía
const SHIELD_R     = 20;              // radio de la burbuja en px
const SHIELD_IMPACT_TIME = 0.35;      // duración del destello en cada impacto
const DROP_CHANCE = 0.12; // probabilidad de que un asteroide destruido suelte uno

class PowerUp {
  constructor(x, y, tipo = 'velocidad') {
    this.x      = x;
    this.y      = y;
    this.tipo   = tipo;   // 'velocidad' | 'escudo' | 'triple'
    this.radius = 10;
    this.ttl    = 10;  // segundos en pantalla antes de desaparecer
    this.dead   = false;
  }

  update(dt) {
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Parpadeo durante sus últimos 2 segundos en pantalla
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;

    // «S» (velocidad) en cian, «E» (escudo) en azul, «T» (triple) en amarillo
    const color = this.tipo === 'escudo' ? '#46aaff'
                : this.tipo === 'triple' ? '#fd4' : '#4ef';

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = color;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Rombo con la letra del tipo dentro («S», «E» o «T»)
    ctx.beginPath();
    ctx.moveTo( 0, -this.radius);
    ctx.lineTo( this.radius, 0);
    ctx.lineTo( 0,  this.radius);
    ctx.lineTo(-this.radius, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle   = color;
    ctx.font        = 'bold 11px monospace';
    ctx.textAlign   = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.tipo === 'escudo' ? 'E' : this.tipo === 'triple' ? 'T' : 'S', 0, 1);
    ctx.restore();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, vapores, powerUps;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let animClock = 0;   // reloj continuo para animaciones (respiración del escudo…)

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  // El primer asteroide del nivel puede ser rápido; hasta dos más pueden ser
  // frágiles (tiradas independientes): a veces hay dos y pueden llegar a
  // chocar entre ellos
  const hayRapido = Math.random() < FAST_LEVEL_CHANCE;
  let fragiles    = (Math.random() < FRAGIL_LEVEL_CHANCE ? 1 : 0)
                  + (Math.random() < FRAGIL_LEVEL_CHANCE ? 1 : 0);
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    // Aparta el punto de los asteroides ya colocados (40 intentos máximo:
    // en niveles largos el tablero se llena y mejor solapar que colgar)
    for (let k = 0; k < 40
         && asteroids.some(a => Math.hypot(x - a.x, y - a.y) < 110); k++) {
      x = rand(0, W);
      y = rand(0, H);
    }
    if (i === 0 && hayRapido) {
      asteroids.push(new FastAsteroid(x, y));
    } else if (fragiles > 0) {
      fragiles--;
      asteroids.push(new FragilAsteroid(x, y));
    } else {
      asteroids.push(new Asteroid(x, y, 3));
    }
  }
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  vapores   = [];
  powerUps  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  vapores   = [];
  powerUps  = [];
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8, color = '255,255,255') {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  animClock += dt;

  // Cambiar de skin: disponible en cualquier estado del juego
  if (pressed('KeyC')) cycleSkin();
  if (skinToastTimer > 0) skinToastTimer -= dt;

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    vapores.forEach(v => v.update(dt));
    vapores   = vapores.filter(v => !v.dead);
    asteroids.forEach(a => a.update(dt));
    powerUps.forEach(p => p.update(dt));
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  vapores.forEach(v => v.update(dt));
  powerUps.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);
  vapores   = vapores.filter(v => !v.dead);
  powerUps  = powerUps.filter(p => !p.dead);

  // Asteroide frágil vs otros asteroides: al rozarse, ambos se hacen añicos
  const escombros = [];
  for (const a of asteroids) {
    if (a.dead || !a.fragil) continue;
    for (const b of asteroids) {
      if (b === a || b.dead) continue;
      if (dist(a, b) < (a.radius + b.radius) * 0.8) {
        a.dead = true;
        b.dead = true;
        explode(a.x, a.y, a.size * 6, '255,180,80');   // fogonazo ámbar del frágil
        explode(b.x, b.y, b.size * 5, '255,255,255');  // escombros de la víctima
        escombros.push(...a.split(), ...b.split());
        break;
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(escombros);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        if (a.fast) score += FAST_BONUS;   // bonus por el cometa
        explode(a.x, a.y, a.size * 5, a.fast ? '225,240,255' : '255,255,255');
        // El cometa estalla en una nube de vapor
        if (a.fast) vapores.push(...rafagaVapor(a.x, a.y, 12));
        newAsteroids.push(...a.split());
        // Probabilidad de soltar un power-up (velocidad, escudo o triple, a partes iguales)
        if (Math.random() < DROP_CHANCE)
          powerUps.push(new PowerUp(a.x, a.y,
            ['velocidad', 'escudo', 'triple'][randInt(0, 2)]));
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs asteroide
  const postNave = [];
  if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        // Burbuja recargándose tras un impacto: ignora el choque un instante
        if (ship.shieldRecovery > 0) break;

        // Con escudo: el asteroide se desintegra contra él y la nave se salva
        if (ship.shieldTimer > 0 && ship.shieldHits > 0) {
          ship.shieldHits--;
          ship.shieldRecovery = 0.8;   // margen para apartarse de los fragmentos
          ship.shieldImpact   = SHIELD_IMPACT_TIME;   // destello de la burbuja
          ship.shieldHitAngle = Math.atan2(a.y - ship.y, a.x - ship.x);
          ship.spawnStatic(3, ship.shieldHitAngle);   // descarga estática del golpe
          a.dead = true;
          score += POINTS[a.size];
          if (a.fast) score += FAST_BONUS;
          explode(a.x, a.y, a.size * 5, SHIELD_RGB);
          // El cometa también estalla en vapor contra la burbuja
          if (a.fast) vapores.push(...rafagaVapor(a.x, a.y, 12));
          // El frágil se hace añicos incluso contra el escudo: hay que usar
          // el margen de recuperación para apartarse de sus trozos
          if (a.fragil) postNave.push(...a.split());
        } else {
          killShip();
        }
        break;
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(postNave);

  // Nave vs power-up
  for (const p of powerUps) {
    if (dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.tipo === 'escudo') {
        ship.shieldTimer = SHIELD_TIME;
        ship.shieldHits  = SHIELD_HITS;
        explode(p.x, p.y, 8, SHIELD_RGB);   // azul de la burbuja
      } else if (p.tipo === 'triple') {
        ship.tripleTimer = TRIPLE_TIME;
        explode(p.x, p.y, 8, '255,221,68');   // amarillo
      } else {
        ship.speedTimer = BOOST_TIME;
        explode(p.x, p.y, 8, '68,238,255');   // cian
      }
    }
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  const skin = SKINS[skinIndex];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(0.45, 0.45);
  ctx.strokeStyle = skin.color;
  ctx.lineWidth   = 2.7;   // 1.2 real tras la escala
  ctx.lineJoin    = 'round';
  ctx.setLineDash([]);   // el icono siempre con trazo sólido
  strokePolyline(skin.iconShape ?? skin.shape, true);
  ctx.restore();
}

// Barra de power-up activo: etiqueta con segundos restantes + línea que se vacía
function drawPowerBar(label, timer, maxTime, color, y) {
  const ratio   = timer / maxTime;
  // Parpadeo durante el último segundo
  const apagada = timer < 1 && Math.floor(timer * 8) % 2 === 0;

  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(`${label}  ${timer.toFixed(1)}s`, 14, y);

  if (!apagada) {
    ctx.strokeStyle = color;
    ctx.lineWidth   = 5;
    ctx.beginPath();
    ctx.moveTo(14, y + 6);
    ctx.lineTo(14 + 140 * ratio, y + 6);
    ctx.stroke();
  }
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  // Aviso temporal al cambiar de skin
  if (skinToastTimer > 0) {
    const alpha = Math.min(1, skinToastTimer / 0.4).toFixed(2);   // desvanecido final
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SKIN: ${SKINS[skinIndex].name.toUpperCase()}`, W / 2, H - 40);
  }

  // Indicadores de power-ups activos: texto + línea de color que se vacía.
  // Cada barra en su fila para no solaparse: escudo, triple y velocidad.
  if (ship.shieldTimer > 0 && ship.shieldHits > 0)
    drawPowerBar(`ESCUDO ${ship.shieldHits}/${SHIELD_HITS}`, ship.shieldTimer, SHIELD_TIME, '#46aaff', H - 46);
  if (ship.tripleTimer > 0)
    drawPowerBar('TRIPLE DISPARO', ship.tripleTimer, TRIPLE_TIME, '#fd4', H - 30);
  if (ship.speedTimer > 0)
    drawPowerBar('VELOCIDAD x2', ship.speedTimer, BOOST_TIME, '#4ef', H - 14);
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  vapores.forEach(v => v.draw());
  asteroids.forEach(a => a.draw());
  powerUps.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
