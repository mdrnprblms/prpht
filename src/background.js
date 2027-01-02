/* The slow wash of colour behind every page (BlobBackground.swift), drawn by the graphics chip at 64 by 132 and blurred
   up to size by the style sheet. It takes its colour from the card in view, and rests while something covers it.
   Without WebGL 2 the plain page colour shows instead. */
import { accentHex } from './accent.js';
import { S } from './state.js';
import { $, isDark, reduceMotion } from './helpers.js';
import { currentSlot } from './page-foryou.js';
import { H2H } from './games.js';

export const Background = (() => {
  const WASH = [
    [63, 146, 114],
    [122, 134, 204],
    [61, 147, 166],
    [138, 164, 224],
  ];
  const PAGE_TINT = [null, [61, 147, 166], [63, 146, 114], [122, 134, 204]];
  /* Each sport has one colour, always the same, so the background says what the card is about.
     Anything not listed uses the card's own colour, and mini games the brand green. */
  const SPORT_TINT = {
    Football: '#4CC76C',
    Basketball: '#FF9636',
    Cricket: '#FF6A5E',
    Tennis: '#EBD62A',
    Racing: '#6BA2FF',
    'Love Island': '#FF7CBC',
  };
  const EVERY = 66; // milliseconds between pictures: it drifts, so 15 a second is plenty

  const VERTEX = `#version 300 es
    void main() {
      vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const FRAGMENT = `#version 300 es
    precision highp float;
    precision highp int;
    uniform vec2 size;
    uniform float t, strength, lift;
    uniform vec3 page, low, middle, high;
    out vec4 colour;

    float hash(ivec2 p) {
      uint n = (uint(p.x) * 0x27d4eb2du) ^ (uint(p.y) * 0x165667b1u);
      n = (n ^ (n >> 15)) * 0x2c1b3c6du;
      n = (n ^ (n >> 12)) * 0x297a2d39u;
      n ^= n >> 15;
      return float(n) / 4294967295.0;
    }
    float noise(vec2 p) {
      ivec2 i = ivec2(floor(p));
      vec2 f = p - floor(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + ivec2(1, 0)), f.x),
        mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), f.x), f.y);
    }
    float layers(vec2 p) {
      return (0.5 * noise(p) + 0.25 * noise(p * 2.0) + 0.125 * noise(p * 4.0)) / 0.875;
    }
    void main() {
      vec2 at = vec2(gl_FragCoord.x - 0.5, size.y - 0.5 - gl_FragCoord.y) / size * vec2(1.7, 3.1);
      vec2 warp = vec2(layers(at * 1.25 + vec2(t, 0.0)), layers(at * 1.25 + vec2(4.7, -t * 0.85)));
      float v = layers(at + warp * 1.9 + vec2(t * 0.6, 0.0));
      float k = smoothstep(0.5, 0.86, v);
      vec3 c = k < 0.5 ? mix(low, middle, k * 2.0) : mix(middle, high, k * 2.0 - 1.0);
      c = mix(c, vec3(1.0), smoothstep(0.78, 0.9, v) * lift);
      colour = vec4(mix(page, c, smoothstep(0.5, 0.74, v) * strength), 1.0);
    }`;

  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  /* Lift dark colours so they read. */
  /** @param {number[]} colour */
  function washTint([r, g, b]) {
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    if (!max) return [173, 173, 173];
    const sat = (max - min) / max,
      v = Math.max(max / 255, 0.68) * 255,
      s = Math.min(sat, 0.8);
    return [r, g, b].map(c => (sat ? v * (1 - (s * (max - c)) / (max - min)) : v));
  }
  /* A table view borrows the background (tavern.js), in its own light or dark and always the brand green. */
  const table = () => $('.device > .gw.tavern');
  function cardColour() {
    if (table()) return hexRGB(accentHex());
    if (S.page) return PAGE_TINT[S.page];
    const fx = currentSlot()?.fx;
    return hexRGB(SPORT_TINT[fx?.sport] || fx?.color || accentHex());
  }
  const covered = () => !table() && (H2H.open || S.sheet?.type === 'newbet' || !!$('.device > .gw'));

  let canvas,
    gl,
    at = {},
    tint = null,
    paintedAt = 0;

  function setUp() {
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) gl = null;
      return;
    }
    gl.useProgram(program);
    for (const name of ['size', 't', 'strength', 'lift', 'page', 'low', 'middle', 'high'])
      at[name] = gl.getUniformLocation(program, name);
    gl.uniform2f(at.size, canvas.width, canvas.height);
  }

  function paint(ms) {
    const seconds = ms / 1000,
      since = Math.min(0.25, Math.max(0, (ms - paintedAt) / 1000));
    paintedAt = ms;
    const target = washTint(cardColour());
    tint = tint && !reduceMotion ? mix(tint, target, 1 - Math.exp(-since / 0.32)) : target;
    const ring = phase => {
      const p = ((Math.sin(seconds * 0.075 + phase * 2.1) + 1) / 2) * (WASH.length - 1),
        i = Math.floor(p);
      return mix(WASH[i], WASH[Math.min(i + 1, WASH.length - 1)], p - i);
    };
    const felt = table(),
      dark = felt ? !felt.classList.contains('light') : isDark(),
      set = (name, rgb) => gl.uniform3f(at[name], ...rgb.map(c => c / 255));
    set('page', dark ? [4, 4, 3] : [252, 244, 246]);
    set(
      'low',
      mix(
        tint.map(c => c * 0.62),
        ring(0),
        0.3,
      ),
    );
    set('middle', mix(tint, ring(1), 0.18));
    set('high', mix(tint, [255, 255, 255], 0.25));
    gl.uniform1f(at.t, seconds * 0.175);
    gl.uniform1f(at.strength, dark ? 0.62 : 0.56);
    gl.uniform1f(at.lift, dark ? 0.35 : 0.22);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(ms) {
    if (!gl) return;
    if (ms - paintedAt >= EVERY && !gl.isContextLost() && !covered()) paint(ms);
    requestAnimationFrame(loop);
  }

  function start() {
    $('#grain').style.backgroundImage = grain(1.2);
    canvas = $('#blob');
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return;
    // a phone may take the graphics chip back while the app is in the background
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', setUp);
    setUp();
    if (!gl) return;
    if (!reduceMotion) return requestAnimationFrame(loop);
    const still = () => gl && !gl.isContextLost() && paint(performance.now());
    still();
    setInterval(still, 1000);
  }
  const grain = f =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${f}' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`)}")`;

  return { start, paint: ms => gl && paint(ms) };
})();
