/* ============================================================================
 * Our Christmas Tree 路 3D scene
 * Three.js r128 (global THREE, non-module).  Exposes window.createLoveTreeScene.
 *
 *   const scene = await window.createLoveTreeScene({
 *     canvas, memories, onSelect, onProgress, onError
 *   });
 *   scene.setInteractive(false|true)
 *   scene.setMood('idle'|'finale')
 *   scene.celebrate()
 *   scene.dispose()
 *
 * Everything is drawn with additive sprites / custom GLSL point fields plus a
 * few canvas-textured billboards, so no post-processing pipeline is needed and
 * the "bloom" still feels soft and rich.  No external assets besides thumb
 * images passed through `memories[i].thumb`.
 * ========================================================================== */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var GOLDEN = 2.399963229728653;
  var Y_AXIS = null; // initialised after THREE check

  /* ------------------------------------------------------------------ *
   *  Small utilities
   * ------------------------------------------------------------------ */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function damp(cur, target, lambda, dt) { return cur + (target - cur) * (1 - Math.exp(-lambda * dt)); }
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s += 0x6D2B79F5;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rr(rnd, a, b) { return a + (b - a) * rnd(); }
  function pick(rnd, arr) { return arr[Math.min(arr.length - 1, Math.floor(rnd() * arr.length))]; }
  function hexToRgb(hex) {
    var n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function mixRgb(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgbStr(c, a) {
    return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + (a == null ? 1 : a) + ')';
  }
  function safeCall(fn, arg) { if (typeof fn === 'function') { try { fn(arg); } catch (e) { /* listener errors must not kill the scene */ } } }

  /* ------------------------------------------------------------------ *
   *  Quality tier
   * ------------------------------------------------------------------ */
  function pickQuality() {
    var w = window.innerWidth || 390;
    var h = window.innerHeight || 844;
    var small = Math.min(w, h) < 700;
    var cores = navigator.hardwareConcurrency || 4;
    var mem = navigator.deviceMemory || 4;
    var reduced = false;
    try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { reduced = false; }
    var tier = 'high';
    if (small) tier = (cores <= 2 || mem <= 2 || reduced) ? 'low' : 'mid';
    else tier = (cores <= 2 || mem <= 2) ? 'mid' : 'high';
    if (reduced && tier === 'high') tier = 'mid';
    var cfg = {
      high: { dprCap: 2, foliage: 8400, sparkle: 1750, bulbs: 70, farStars: 560, brightStars: 30, snow: 430, dust: 520, fireflies: 34, hearts: 330, fwHeart: 980, fwGold: 580, ringSparkle: 150, bgOct: 3, tex: 384 },
      mid: { dprCap: 2, foliage: 5600, sparkle: 1120, bulbs: 54, farStars: 340, brightStars: 20, snow: 290, dust: 330, fireflies: 24, hearts: 240, fwHeart: 700, fwGold: 350, ringSparkle: 100, bgOct: 2, tex: 384 },
      low: { dprCap: 1.5, foliage: 3600, sparkle: 740, bulbs: 42, farStars: 230, brightStars: 14, snow: 190, dust: 220, fireflies: 16, hearts: 160, fwHeart: 480, fwGold: 230, ringSparkle: 70, bgOct: 2, tex: 256 }
    }[tier];
    cfg.tier = tier;
    cfg.reduced = reduced;
    return cfg;
  }

  /* ================================================================== *
   *  GLSL building blocks
   * ================================================================== */
  var GLSL_NOISE = [
    'float hash21(vec2 p){',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    'float vnoise(vec2 p){',
    '  vec2 i = floor(p); vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  float a = hash21(i);',
    '  float b = hash21(i + vec2(1.0, 0.0));',
    '  float c = hash21(i + vec2(0.0, 1.0));',
    '  float d = hash21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}'
  ].join('\n');

  var BG_VERT = [
    'varying vec2 vUv;',
    'void main(){',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  function buildBgFrag(octaves) {
    return [
      'precision highp float;',
      'varying vec2 vUv;',
      'uniform float uTime;',
      'uniform float uMood;',
      'uniform vec2 uRes;',
      GLSL_NOISE,
      'float fbm(vec2 p){',
      '  float s = 0.0; float a = 0.5;',
      '  for (int i = 0; i < ' + octaves + '; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(13.7, 7.1); a *= 0.5; }',
      '  return s;',
      '}',
      'float auroraBand(float x, float y, float base, float amp, float phase, float speed, float thick){',
      '  float yc = base + amp * sin(x * 2.4 + uTime * speed + phase) + amp * 0.42 * sin(x * 5.2 - uTime * speed * 0.63 + phase * 1.9);',
      '  float d = (y - yc) / thick;',
      '  float band = exp(-d * d * 1.35);',
      '  float rays = 0.55 + 0.45 * sin(x * 38.0 + 2.4 * sin(x * 9.0 + uTime * 0.13 + phase) + phase * 2.0);',
      '  rays = pow(max(rays, 0.0), 1.4);',
      '  float fine = 0.78 + 0.22 * sin(x * 83.0 + phase + uTime * 0.2);',
      '  return band * (0.35 + 0.65 * rays) * fine;',
      '}',
      'void main(){',
      '  vec2 uv = vUv;',
      '  float aspect = uRes.x / max(uRes.y, 1.0);',
      '  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);',
      '  // deep-space base gradient (idle: midnight navy/emerald 鈫?finale: plum wine)',
      '  vec3 cTop = mix(vec3(0.012, 0.015, 0.045), vec3(0.040, 0.012, 0.032), uMood);',
      '  vec3 cMid = mix(vec3(0.020, 0.036, 0.090), vec3(0.072, 0.022, 0.048), uMood);',
      '  vec3 cBot = mix(vec3(0.010, 0.050, 0.054), vec3(0.055, 0.022, 0.032), uMood);',
      '  vec3 col = mix(cBot, cMid, smoothstep(0.02, 0.55, uv.y));',
      '  col = mix(col, cTop, smoothstep(0.52, 1.0, uv.y));',
      '  // halo of light behind the tree',
      '  float glow = exp(-(p.x * p.x * 1.9 + (uv.y - 0.43) * (uv.y - 0.43) * 5.5));',
      '  col += mix(vec3(0.018, 0.095, 0.080), vec3(0.100, 0.042, 0.038), uMood) * glow * 0.9;',
      '  // domain-warped nebula clouds',
      '  vec2 q = p * vec2(2.1, 3.0) + vec2(0.0, uTime * 0.008);',
      '  float warp = fbm(q * 0.9 + vec2(2.7, 1.1));',
      '  float n1 = fbm(q * 1.35 + vec2(warp * 1.1, 0.0) + vec2(0.0, uTime * 0.010));',
      '  float n2 = fbm(q * 2.1 + vec2(5.2, -uTime * 0.009) + warp * 0.6);',
      '  col += mix(vec3(0.028, 0.150, 0.165), vec3(0.170, 0.058, 0.095), uMood) * smoothstep(0.46, 0.86, n1) * 0.54;',
      '  col += mix(vec3(0.100, 0.070, 0.230), vec3(0.130, 0.055, 0.105), uMood) * smoothstep(0.50, 0.90, n2) * 0.37;',
      '  // milky way diagonal haze',
      '  float mwy = uv.y - (0.63 + (uv.x - 0.5) * 0.30);',
      '  float mw = exp(-mwy * mwy * 52.0);',
      '  col += vec3(0.058, 0.066, 0.118) * mw * (0.42 + 0.95 * n1) * (1.0 - 0.30 * uMood);',
      '  // aurora curtains',
      '  float ax = (uv.x - 0.5) * aspect;',
      '  float edge = smoothstep(0.00, 0.16, uv.x) * smoothstep(1.00, 0.84, uv.x);',
      '  float a1 = auroraBand(ax, uv.y, 0.66, 0.075, 0.5, 0.085, 0.075);',
      '  float a2 = auroraBand(ax * 1.15 + 0.02, uv.y, 0.79, 0.090, 2.2, 0.062, 0.095);',
      '  float a3 = auroraBand(ax * 0.8 - 0.02, uv.y, 0.57, 0.055, 4.1, 0.100, 0.060);',
      '  vec3 aur1 = mix(vec3(0.10, 0.55, 0.43), vec3(0.85, 0.34, 0.42), uMood);',
      '  vec3 aur2 = mix(vec3(0.24, 0.30, 0.82), vec3(0.85, 0.46, 0.32), uMood);',
      '  vec3 aur3 = mix(vec3(0.20, 0.72, 0.62), vec3(1.00, 0.64, 0.46), uMood);',
      '  float aw = 1.0 - 0.22 * uMood;',
      '  col += aur1 * a1 * edge * 0.30 * aw;',
      '  col += aur2 * a2 * edge * 0.23 * aw;',
      '  col += aur3 * a3 * edge * 0.20 * aw;',
      '  // faint warm column behind the tree',
      '  float colg = exp(-pow((uv.x - 0.5) * aspect * 1.7, 2.0)) * smoothstep(0.04, 0.34, uv.y) * smoothstep(0.95, 0.45, uv.y);',
      '  col += mix(vec3(0.018, 0.068, 0.062), vec3(0.080, 0.036, 0.030), uMood) * colg * 0.9;',
      '  // vignette + gentle top/bottom shading for HUD legibility',
      '  vec2 vp = vec2((uv.x - 0.5) * 1.05, (uv.y - 0.5) * 1.12);',
      '  col *= 1.0 - 0.55 * smoothstep(0.34, 0.90, length(vp));',
      '  col *= 1.0 - 0.20 * smoothstep(0.82, 1.0, uv.y);',
      '  col *= 1.0 - 0.22 * smoothstep(0.16, 0.0, uv.y);',
      '  // fine grain / dither to avoid banding',
      '  float g = hash21(gl_FragCoord.xy + floor(uTime * 24.0) * 0.37);',
      '  col += (g - 0.5) * 0.014;',
      '  gl_FragColor = vec4(max(col, 0.0), 1.0);',
      '}'
    ].join('\n');
  }

  /* ---- generic twinkling point field ---------------------------------- */
  var FOLIAGE_VERT = [
    'attribute float aSize;',
    'attribute vec3 aColor;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'attribute float aTwinkle;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uMood;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  float tw = 0.72 + 0.28 * sin(uTime * aSpeed + aPhase);',
    '  float breathe = 0.92 + 0.08 * sin(uTime * 0.55 + aPhase * 0.3);',
    '  vAlpha = mix(1.0, tw, aTwinkle) * breathe;',
    '  vec3 c = aColor * (1.0 + 0.10 * uMood);',
    '  c = mix(c, c * vec3(1.12, 1.02, 0.92) + vec3(0.016, 0.010, 0.0), uMood * 0.42);',
    '  vColor = c;',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.82 + 0.34 * tw);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FOLIAGE_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float r = length(p) * 2.0;',
    '  float glow = exp(-r * r * 4.0) * (1.0 - smoothstep(0.78, 1.0, r));',
    '  float core = exp(-r * r * 22.0);',
    '  gl_FragColor = vec4(vColor * (glow * 0.85 + core * 1.25) * vAlpha, 1.0);',
    '}'
  ].join('\n');

  var SPARK_VERT = [
    'attribute float aSize;',
    'attribute vec3 aColor;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'attribute float aTwinkle;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uMood;',
    'uniform float uBoost;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  float tw = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);',
    '  vAlpha = mix(0.8, tw, aTwinkle) * (0.92 + 0.08 * sin(uTime * 0.5 + aPhase));',
    '  vec3 c = aColor * (1.0 + 0.20 * uMood) * (1.0 + 0.45 * uBoost);',
    '  c = mix(c, c * vec3(1.12, 1.0, 0.90) + vec3(0.03, 0.015, 0.0), uMood * 0.5);',
    '  vColor = c;',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.72 + 0.48 * tw) * (1.0 + 0.25 * uBoost);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var SPARK_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float r = length(p) * 2.0;',
    '  float core = exp(-r * r * 14.0);',
    '  float hx = max(0.0, 1.0 - abs(p.x) * 16.0) * max(0.0, 1.0 - abs(p.y) * 2.6);',
    '  float vy = max(0.0, 1.0 - abs(p.y) * 16.0) * max(0.0, 1.0 - abs(p.x) * 2.6);',
    '  float rays = hx + vy;',
    '  float halo = exp(-r * r * 3.4) * 0.45;',
    '  float b = core * 1.25 + rays * 0.85 + halo * 0.5;',
    '  gl_FragColor = vec4(vColor * b * vAlpha, 1.0);',
    '}'
  ].join('\n');

  var BULB_VERT = [
    'attribute float aSize;',
    'attribute vec3 aColor;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uMood;',
    'uniform float uBoost;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  float tw = 0.66 + 0.34 * sin(uTime * aSpeed + aPhase);',
    '  vAlpha = tw * (1.0 + 0.30 * uMood) * (1.0 + 0.55 * uBoost);',
    '  vec3 c = aColor * (1.0 + 0.18 * uMood);',
    '  c = mix(c, c * vec3(1.12, 0.98, 0.92) + vec3(0.04, 0.012, 0.0), uMood * 0.55);',
    '  vColor = c;',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.82 + 0.26 * tw) * (1.0 + 0.20 * uBoost);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var BULB_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float r = length(gl_PointCoord - 0.5) * 2.0;',
    '  float core = exp(-r * r * 26.0);',
    '  float halo = exp(-r * r * 4.2) * 0.55;',
    '  float ring = exp(-pow((r - 0.28) * 7.0, 2.0)) * 0.10;',
    '  gl_FragColor = vec4(vColor * (core * 1.35 + halo + ring) * vAlpha, 1.0);',
    '}'
  ].join('\n');

  var SNOW_VERT = [
    'attribute float aSize;',
    'attribute float aSpeed;',
    'attribute float aPhase;',
    'attribute float aSway;',
    'attribute vec3 aColor;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uMinY;',
    'uniform float uHeight;',
    'uniform float uAlpha;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec3 p = position;',
    '  p.y = uMinY + mod(p.y - uTime * aSpeed - uMinY, uHeight);',
    '  p.x += sin(uTime * 0.32 + aPhase) * aSway + sin(uTime * 0.11 + aPhase * 2.3) * aSway * 0.6;',
    '  p.z += cos(uTime * 0.24 + aPhase * 1.3) * aSway * 0.8;',
    '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
    '  vColor = aColor;',
    '  vAlpha = (0.55 + 0.35 * sin(uTime * 0.6 + aPhase * 3.0)) * uAlpha;',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0));',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var SNOW_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float r = length(gl_PointCoord - 0.5) * 2.0;',
    '  float a = smoothstep(1.0, 0.08, r);',
    '  a = pow(a, 1.5);',
    '  gl_FragColor = vec4(vColor, a * vAlpha);',
    '}'
  ].join('\n');

  var DUST_VERT = [
    'attribute float aSize;',
    'attribute float aSpeed;',
    'attribute float aPhase;',
    'attribute float aRadius;',
    'attribute float aAngle;',
    'attribute float aY;',
    'attribute vec3 aColor;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uMood;',
    'uniform float uRange;',
    'uniform float uMinY;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float prog = fract(aPhase + uTime * aSpeed);',
    '  float y = uMinY + prog * uRange;',
    '  float ang = aAngle + prog * 1.8 + uTime * 0.05;',
    '  float rr = aRadius * (1.0 + 0.26 * prog) + 0.10 * sin(uTime * 0.7 + aPhase * 20.0);',
    '  vec3 p = vec3(cos(ang) * rr, y, sin(ang) * rr);',
    '  p.x += sin(uTime * 0.6 + aPhase * 17.0) * 0.12;',
    '  p.z += cos(uTime * 0.5 + aPhase * 13.0) * 0.12;',
    '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
    '  float tw = 0.5 + 0.5 * sin(uTime * (1.4 + aSpeed * 26.0) + aPhase * 40.0);',
    '  vAlpha = smoothstep(0.0, 0.08, prog) * smoothstep(1.0, 0.82, prog) * (0.32 + 0.68 * tw);',
    '  vColor = aColor * (1.0 + 0.24 * uMood);',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.7 + 0.5 * tw);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var DUST_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float r = length(p) * 2.0;',
    '  float core = exp(-r * r * 13.0);',
    '  float hx = max(0.0, 1.0 - abs(p.x) * 15.0) * max(0.0, 1.0 - abs(p.y) * 2.4);',
    '  float vy = max(0.0, 1.0 - abs(p.y) * 15.0) * max(0.0, 1.0 - abs(p.x) * 2.4);',
    '  float halo = exp(-r * r * 3.2) * 0.35;',
    '  float b = core * 1.0 + (hx + vy) * 0.65 + halo;',
    '  gl_FragColor = vec4(vColor * b * vAlpha, 1.0);',
    '}'
  ].join('\n');

  var FIREFLY_VERT = [
    'attribute float aSize;',
    'attribute vec3 aBase;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'attribute vec3 aColor;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uMood;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec3 p = aBase;',
    '  p.x += sin(uTime * 0.21 * aSpeed + aPhase) * 1.25 + sin(uTime * 0.5 + aPhase * 2.0) * 0.22;',
    '  p.y += sin(uTime * 0.33 * aSpeed + aPhase * 1.7) * 0.65;',
    '  p.z += cos(uTime * 0.17 * aSpeed + aPhase * 0.6) * 1.0;',
    '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
    '  float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.1 + aSpeed * 0.8) + aPhase * 3.0), 2.0);',
    '  vAlpha = pulse;',
    '  vColor = aColor * (1.0 + 0.28 * uMood);',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.8 + 0.35 * pulse);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FIREFLY_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float r = length(gl_PointCoord - 0.5) * 2.0;',
    '  float halo = exp(-r * r * 3.8) * 0.72;',
    '  float core = exp(-r * r * 24.0) * 0.95;',
    '  gl_FragColor = vec4(vColor * (halo + core) * vAlpha, 1.0);',
    '}'
  ].join('\n');

  var HEART_VERT = [
    'attribute float aSize;',
    'attribute vec3 aColor;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'attribute float aOrder;',
    'uniform float uTime;',
    'uniform float uPR;',
    'uniform float uReveal;',
    'varying vec3 vColor;',
    'varying float vShow;',
    'varying float vTw;',
    'void main(){',
    '  float show = smoothstep(aOrder * 0.90, aOrder * 0.90 + 0.075, uReveal);',
    '  float tw = 0.55 + 0.45 * sin(uTime * aSpeed + aPhase);',
    '  vec3 p = position;',
    '  p.y += sin(uTime * 0.8 + aPhase * 2.0) * 0.05;',
    '  p.x += sin(uTime * 0.55 + aPhase) * 0.035;',
    '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
    '  vColor = aColor * (1.0 + 0.20 * sin(uTime * 0.9 + aPhase * 3.0)) * (1.0 + 0.42 * uReveal);',
    '  vShow = show;',
    '  vTw = tw;',
    '  gl_PointSize = show * aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.72 + 0.46 * tw);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var HEART_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vShow;',
    'varying float vTw;',
    'void main(){',
    '  if (vShow < 0.01) discard;',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float r = length(p) * 2.0;',
    '  float core = exp(-r * r * 13.0);',
    '  float hx = max(0.0, 1.0 - abs(p.x) * 16.0) * max(0.0, 1.0 - abs(p.y) * 2.6);',
    '  float vy = max(0.0, 1.0 - abs(p.y) * 16.0) * max(0.0, 1.0 - abs(p.x) * 2.6);',
    '  float halo = exp(-r * r * 3.0) * 0.42;',
    '  float b = core * 1.15 + (hx + vy) * 0.85 + halo;',
    '  gl_FragColor = vec4(vColor * b * vShow * (0.65 + 0.35 * vTw), 1.0);',
    '}'
  ].join('\n');

  /* ---- fireworks: heart burst ----------------------------------------- */
  var FW_HEART_VERT = [
    'attribute vec3 aDir;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'attribute float aLife;',
    'attribute float aDelay;',
    'uniform float uTime;',
    'uniform float uPR;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float t = max(0.0, uTime - aDelay);',
    '  float e = 1.0 - pow(1.0 - clamp(t * 1.9, 0.0, 1.0), 3.0);',
    '  vec3 p = position + aDir * e;',
    '  p.y -= 0.36 * t * t * (0.55 + 0.45 * aSpeed);',
    '  p.x += sin(t * 1.1 + aPhase) * 0.07 * t;',
    '  p.z += cos(t * 0.9 + aPhase * 1.4) * 0.05 * t;',
    '  float fadeIn = smoothstep(0.0, 0.07, t);',
    '  float fadeOut = 1.0 - smoothstep(aLife * 0.52, aLife, t);',
    '  float tw = 0.62 + 0.38 * sin(uTime * (7.0 + aSpeed * 5.0) + aPhase * 5.0);',
    '  vAlpha = fadeIn * fadeOut * tw;',
    '  vColor = aColor;',
    '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.5 + 0.65 * e) * (0.7 + 0.35 * tw);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FW_HEART_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float r = length(p) * 2.0;',
    '  float core = exp(-r * r * 14.0);',
    '  float hx = max(0.0, 1.0 - abs(p.x) * 15.0) * max(0.0, 1.0 - abs(p.y) * 2.4);',
    '  float vy = max(0.0, 1.0 - abs(p.y) * 15.0) * max(0.0, 1.0 - abs(p.x) * 2.4);',
    '  float halo = exp(-r * r * 3.2) * 0.5;',
    '  float b = core * 1.2 + (hx + vy) * 0.85 + halo;',
    '  gl_FragColor = vec4(vColor * b * vAlpha, 1.0);',
    '}'
  ].join('\n');

  var FW_GOLD_VERT = [
    'attribute vec3 aDir;',
    'attribute vec3 aColor;',
    'attribute float aSize;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'attribute float aLife;',
    'attribute float aDelay;',
    'uniform float uTime;',
    'uniform float uPR;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float t = max(0.0, uTime - aDelay);',
    '  float drag = (1.0 - exp(-t * 1.5)) / 1.5;',
    '  vec3 p = position + aDir * drag;',
    '  p.y -= 0.52 * t * t;',
    '  p.x += sin(t * 1.6 + aPhase * 4.0) * 0.12 * t;',
    '  p.z += cos(t * 1.3 + aPhase * 2.0) * 0.10 * t;',
    '  float fadeIn = smoothstep(0.0, 0.08, t);',
    '  float fadeOut = 1.0 - smoothstep(aLife * 0.5, aLife, t);',
    '  float tw = 0.5 + 0.5 * sin(uTime * (8.0 + aSpeed * 6.0) + aPhase * 6.0);',
    '  vAlpha = fadeIn * fadeOut * (0.35 + 0.65 * tw);',
    '  vColor = aColor;',
    '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.7 + 0.45 * tw);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var GROUND_VERT = [
    'varying vec2 vUv;',
    'void main(){',
    '  vUv = uv;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  function buildGroundFrag(octaves) {
    return [
      'precision highp float;',
      'varying vec2 vUv;',
      'uniform float uTime;',
      'uniform float uMood;',
      'uniform float uBurstT;',
      GLSL_NOISE,
      'float fbm(vec2 p){ float s=0.0; float a=0.5; for(int i=0;i<' + octaves + ';i++){ s += a*vnoise(p); p = p*2.03 + vec2(11.3,5.7); a*=0.5; } return s; }',
      'void main(){',
      '  vec2 c = (vUv - 0.5) * 2.0;',
      '  float rw = length(c) * 8.8;', // world-ish radius, plane is 17.6 wide
      '  float q = rw / 3.75;',
      '  if (q > 2.4) discard;',
      '  vec3 base = mix(vec3(0.014, 0.082, 0.080), vec3(0.150, 0.070, 0.060), uMood);',
      '  float glow = exp(-q * q * 2.7);',
      '  vec3 col = base * glow * 0.90;',
      '  // soft outer snow-field mist',
      '  float mist = exp(-pow((q - 0.85) * 1.7, 2.0));',
      '  col += mix(vec3(0.028, 0.064, 0.082), vec3(0.105, 0.056, 0.055), uMood) * mist * 0.56;',
      '  // gold halo rings (main at r 3.15 鈫?q .84, outer thin .94)',
      '  float ring1 = exp(-pow((q - 0.84) * 22.0, 2.0));',
      '  float ring2 = exp(-pow((q - 1.00) * 34.0, 2.0));',
      '  float ring3 = exp(-pow((q - 0.68) * 26.0, 2.0));',
      '  vec3 gold = mix(vec3(0.86, 0.60, 0.24), vec3(1.0, 0.52, 0.40), uMood);',
      '  col += gold * ring1 * 0.78;',
      '  col += gold * ring2 * 0.38;',
      '  col += mix(vec3(0.26, 0.68, 0.55), vec3(0.98, 0.64, 0.52), uMood) * ring3 * 0.26;',
      '  // slow rippling reflection',
      '  float rip = sin(q * 23.0 - uTime * 1.4) * exp(-q * q * 1.8) * 0.055;',
      '  col += vec3(0.20, 0.56, 0.50) * max(rip, 0.0);',
      '  // drifting misty patches',
      '  float n = fbm(vec2(c.x * 1.8 + 3.0, c.y * 2.4 - uTime * 0.03));',
      '  col += mix(vec3(0.02, 0.07, 0.07), vec3(0.08, 0.035, 0.035), uMood) * smoothstep(0.45, 0.85, n) * exp(-q * q * 1.1) * 0.9;',
      '  // frost glints scattered on the snow / mirror',
      '  vec2 gp = (vUv - 0.5) * 52.0;',
      '  vec2 cell = floor(gp);',
      '  vec2 fr = fract(gp);',
      '  float hs = hash21(cell);',
      '  vec2 sp = vec2(hash21(cell + 1.37), hash21(cell + 2.71));',
      '  float dd = length(fr - sp);',
      '  float tw = 0.5 + 0.5 * sin(uTime * (0.7 + hs * 2.6) + hs * 40.0);',
      '  float glint = smoothstep(0.085, 0.0, dd) * step(0.78, hs) * tw;',
      '  col += vec3(0.88, 0.92, 1.0) * glint * exp(-q * q * 0.9) * 0.68;',
      '  // celebration ripple pulse',
      '  float bq = uBurstT * 2.4;',
      '  float bring = exp(-pow((q - bq) * 9.0, 2.0)) * max(0.0, 1.0 - uBurstT / 2.4) * step(0.001, uBurstT);',
      '  col += gold * bring * 1.15;',
      '  col *= 1.0 - smoothstep(1.35, 2.35, q);',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');
  }

  /* ---- shared uniforms ------------------------------------------------ */
  var U = {
    time: { value: 0 },
    mood: { value: 0 },
    pr: { value: 1 },
    boost: { value: 0 },
    reveal: { value: 0 },
    burstT: { value: 99 }
  };

  /* ================================================================== *
   *  Canvas-generated textures
   * ================================================================== */
  function canvasTexture(canvas) {
    var t = new THREE.CanvasTexture(canvas);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  function makeGlowTexture() {
    var s = 128;
    var c = document.createElement('canvas'); c.width = c.height = s;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.16, 'rgba(255,255,255,0.78)');
    gr.addColorStop(0.38, 'rgba(255,255,255,0.30)');
    gr.addColorStop(0.66, 'rgba(255,255,255,0.08)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return canvasTexture(c);
  }

  function makeFlareTexture() {
    var s = 512;
    var c = document.createElement('canvas'); c.width = c.height = s;
    var g = c.getContext('2d');
    var cx = s / 2, cy = s / 2;
    // soft halo
    var gr = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.5);
    gr.addColorStop(0, 'rgba(255,250,235,1)');
    gr.addColorStop(0.06, 'rgba(255,246,220,0.95)');
    gr.addColorStop(0.16, 'rgba(255,226,170,0.45)');
    gr.addColorStop(0.38, 'rgba(255,205,130,0.11)');
    gr.addColorStop(0.7, 'rgba(255,190,110,0.02)');
    gr.addColorStop(1, 'rgba(255,180,100,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    function ray(angle, len, width, alpha) {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      var lg = g.createLinearGradient(0, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,252,240,' + alpha + ')');
      lg.addColorStop(0.22, 'rgba(255,242,210,' + (alpha * 0.72) + ')');
      lg.addColorStop(0.62, 'rgba(255,225,170,' + (alpha * 0.20) + ')');
      lg.addColorStop(1, 'rgba(255,215,150,0)');
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(0, -width / 2);
      g.quadraticCurveTo(len * 0.2, -width * 0.16, len, 0);
      g.quadraticCurveTo(len * 0.2, width * 0.16, 0, width / 2);
      g.closePath();
      g.fill();
      g.restore();
    }
    ray(0, s * 0.49, s * 0.022, 0.95);
    ray(Math.PI, s * 0.49, s * 0.022, 0.95);
    ray(Math.PI / 2, s * 0.49, s * 0.022, 0.95);
    ray(-Math.PI / 2, s * 0.49, s * 0.022, 0.95);
    ray(Math.PI / 4, s * 0.27, s * 0.014, 0.55);
    ray(Math.PI * 3 / 4, s * 0.27, s * 0.014, 0.55);
    ray(-Math.PI / 4, s * 0.27, s * 0.014, 0.55);
    ray(-Math.PI * 3 / 4, s * 0.27, s * 0.014, 0.55);
    ray(0.28, s * 0.36, s * 0.008, 0.32);
    ray(Math.PI - 0.28, s * 0.36, s * 0.008, 0.32);
    ray(0.28 + Math.PI / 2, s * 0.30, s * 0.008, 0.22);
    ray(-Math.PI / 2 - 0.28, s * 0.30, s * 0.008, 0.22);
    // bright core
    var cg = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.12);
    cg.addColorStop(0, 'rgba(255,255,252,1)');
    cg.addColorStop(0.35, 'rgba(255,248,225,0.9)');
    cg.addColorStop(1, 'rgba(255,235,190,0)');
    g.fillStyle = cg;
    g.beginPath(); g.arc(cx, cy, s * 0.12, 0, TAU); g.fill();
    return canvasTexture(c);
  }

  function makeRingTexture() {
    var s = 256;
    var c = document.createElement('canvas'); c.width = c.height = s;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.60, 'rgba(255,255,255,0)');
    gr.addColorStop(0.70, 'rgba(255,255,255,0.10)');
    gr.addColorStop(0.80, 'rgba(255,255,255,0.85)');
    gr.addColorStop(0.86, 'rgba(255,255,255,0.30)');
    gr.addColorStop(0.94, 'rgba(255,255,255,0.06)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return canvasTexture(c);
  }

  function makeStreakTexture() {
    var w = 256, h = 40;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    // tapered tail: head at the right side
    var lg = g.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.45, 'rgba(255,245,225,0.12)');
    lg.addColorStop(0.78, 'rgba(255,248,232,0.62)');
    lg.addColorStop(0.93, 'rgba(255,255,250,0.95)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    // blurry wide layer
    g.fillStyle = lg;
    var vg = g.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.35, 'rgba(0,0,0,0.15)');
    vg.addColorStop(0.5, 'rgba(0,0,0,1)');
    vg.addColorStop(0.65, 'rgba(0,0,0,0.15)');
    vg.addColorStop(1, 'rgba(0,0,0,0)');
    // draw to temp then mask vertically using destination-in
    var tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    var tg = tmp.getContext('2d');
    tg.fillStyle = lg; tg.fillRect(0, 0, w, h);
    tg.globalCompositeOperation = 'destination-in';
    tg.fillStyle = vg; tg.fillRect(0, 0, w, h);
    g.drawImage(tmp, 0, 0);
    // tail hole: thin central line
    var lg2 = g.createLinearGradient(0, 0, w, 0);
    lg2.addColorStop(0, 'rgba(255,255,255,0)');
    lg2.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    lg2.addColorStop(0.9, 'rgba(255,255,255,1)');
    lg2.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg2;
    g.fillRect(0, h / 2 - 1.5, w, 3);
    // head glow
    var hg = g.createRadialGradient(w * 0.92, h / 2, 0, w * 0.92, h / 2, 26);
    hg.addColorStop(0, 'rgba(255,255,250,1)');
    hg.addColorStop(0.3, 'rgba(255,248,225,0.75)');
    hg.addColorStop(1, 'rgba(255,230,190,0)');
    g.fillStyle = hg;
    g.beginPath(); g.arc(w * 0.92, h / 2, 26, 0, TAU); g.fill();
    return canvasTexture(c);
  }

  function heartPath(g, x, y, size) {
    g.beginPath();
    g.moveTo(x, y + size * 0.72);
    g.bezierCurveTo(x - size * 1.5, y - size * 0.10, x - size * 0.72, y - size * 1.0, x, y - size * 0.30);
    g.bezierCurveTo(x + size * 0.72, y - size * 1.0, x + size * 1.5, y - size * 0.10, x, y + size * 0.72);
    g.closePath();
  }
  function star4(g, x, y, r, color) {
    g.save();
    g.translate(x, y);
    g.fillStyle = color;
    g.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * TAU - Math.PI / 2;
      var rr = (i % 2 === 0) ? r : r * 0.26;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  /* ---- memory orb canvas ---------------------------------------------- */
  function drawOrbCanvas(S, img, isVideo, index) {
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var g = c.getContext('2d');
    var cx = S / 2, cy = S / 2;
    var rad = S * 0.405; // main orb radius; canvas is 1.235x rad
    var i;
    g.clearRect(0, 0, S, S);

    // outer breathing halo baked softly into the texture
    var halo = g.createRadialGradient(cx, cy, rad * 0.96, cx, cy, rad * 1.235);
    halo.addColorStop(0, isVideo ? 'rgba(255,188,170,0.34)' : 'rgba(255,224,168,0.30)');
    halo.addColorStop(0.45, 'rgba(255,214,160,0.10)');
    halo.addColorStop(1, 'rgba(255,214,160,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(cx, cy, rad * 1.235, 0, TAU); g.fill();

    // ---- clipped orb interior
    g.save();
    g.beginPath(); g.arc(cx, cy, rad * 0.998, 0, TAU); g.closePath(); g.clip();
    g.fillStyle = '#0b1418';
    g.fillRect(0, 0, S, S);

    var hasImg = false;
    if (img && img.width && img.height) {
      try {
        var sc = Math.max((rad * 2.0) / img.width, (rad * 2.0) / img.height);
        var dw = img.width * sc, dh = img.height * sc;
        g.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
        hasImg = true;
      } catch (e) { hasImg = false; }
    }
    if (!hasImg) {
      var bg = g.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      bg.addColorStop(0, '#123a36');
      bg.addColorStop(0.5, '#231b3a');
      bg.addColorStop(1, '#4a2634');
      g.fillStyle = bg;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      // little stars & a heart
      for (i = 0; i < 14; i++) {
        var a = (i * 2.39 + index) % TAU;
        var rr = rad * (0.35 + 0.5 * ((i * 0.37) % 1));
        star4(g, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, S * (0.008 + (i % 3) * 0.004), 'rgba(255,238,205,0.75)');
      }
      g.save();
      g.translate(cx, cy);
      heartPath(g, 0, 0, rad * 0.52);
      var hg = g.createLinearGradient(-rad * 0.4, -rad * 0.5, rad * 0.4, rad * 0.5);
      hg.addColorStop(0, '#fff1cd');
      hg.addColorStop(0.5, '#ffc9b7');
      hg.addColorStop(1, '#e88a8f');
      g.fillStyle = hg;
      g.fill();
      g.restore();
    }

    // glass-sphere color grading: sheen 鈫?vignette 鈫?edge darkening
    var vg = g.createRadialGradient(cx - rad * 0.18, cy - rad * 0.22, rad * 0.1, cx, cy, rad * 1.05);
    vg.addColorStop(0, 'rgba(255,248,234,0.07)');
    vg.addColorStop(0.52, 'rgba(10,8,16,0.0)');
    vg.addColorStop(0.86, 'rgba(6,6,15,0.34)');
    vg.addColorStop(1, 'rgba(4,5,12,0.68)');
    g.fillStyle = vg;
    g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    var eg = g.createRadialGradient(cx, cy, rad * 0.66, cx, cy, rad);
    eg.addColorStop(0, 'rgba(0,0,0,0)');
    eg.addColorStop(0.84, 'rgba(0,0,0,0.08)');
    eg.addColorStop(1, 'rgba(0,0,0,0.52)');
    g.fillStyle = eg;
    g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    // broad upper-left glass reflection
    var hg2 = g.createLinearGradient(cx - rad * 0.82, cy - rad * 0.92, cx + rad * 0.20, cy + rad * 0.42);
    hg2.addColorStop(0, 'rgba(255,255,250,0.42)');
    hg2.addColorStop(0.24, 'rgba(255,250,235,0.12)');
    hg2.addColorStop(0.58, 'rgba(255,250,235,0)');
    g.fillStyle = hg2;
    g.beginPath(); g.arc(cx, cy, rad * 0.93, 0, TAU); g.fill();

    // specular oval
    g.save();
    g.translate(cx - rad * 0.38, cy - rad * 0.47);
    g.rotate(-0.62);
    var sg = g.createRadialGradient(0, 0, 0, 0, 0, rad * 0.52);
    sg.addColorStop(0, 'rgba(255,253,244,0.62)');
    sg.addColorStop(0.42, 'rgba(255,250,235,0.16)');
    sg.addColorStop(1, 'rgba(255,250,235,0)');
    g.scale(1, 0.40);
    g.fillStyle = sg;
    g.beginPath(); g.arc(0, 0, rad * 0.52, 0, TAU); g.fill();
    g.restore();

    // rose reflection lower-right
    g.save();
    g.translate(cx + rad * 0.40, cy + rad * 0.46);
    g.rotate(-0.62);
    var rg = g.createRadialGradient(0, 0, 0, 0, 0, rad * 0.34);
    rg.addColorStop(0, 'rgba(255,214,190,0.24)');
    rg.addColorStop(1, 'rgba(255,190,170,0)');
    g.scale(1, 0.42);
    g.fillStyle = rg;
    g.beginPath(); g.arc(0, 0, rad * 0.34, 0, TAU); g.fill();
    g.restore();
    g.restore(); // end clip

    // ---- metal ring assembly
    var c1 = isVideo ? '#ffe3d4' : '#fff2cf';
    var c2 = isVideo ? '#eeb29f' : '#edc37d';
    var c3 = isVideo ? '#b56e62' : '#95672f';
    var c4 = isVideo ? '#ffdccb' : '#ffe8b0';
    var ringG = g.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
    ringG.addColorStop(0, c1);
    ringG.addColorStop(0.22, c2);
    ringG.addColorStop(0.46, c3);
    ringG.addColorStop(0.72, c4);
    ringG.addColorStop(1, c2);

    // dark separator rim
    g.lineWidth = S * 0.020;
    g.strokeStyle = 'rgba(6,8,14,0.82)';
    g.beginPath(); g.arc(cx, cy, rad * 0.995, 0, TAU); g.stroke();
    // main gold band
    g.lineWidth = S * 0.036;
    g.strokeStyle = ringG;
    g.beginPath(); g.arc(cx, cy, rad * 0.975, 0, TAU); g.stroke();
    // highlight arc
    g.lineWidth = S * 0.009;
    g.strokeStyle = 'rgba(255,255,246,0.78)';
    g.beginPath(); g.arc(cx, cy, rad * 0.975, Math.PI * 1.06, Math.PI * 1.62); g.stroke();
    // thin outer and inner lines
    g.lineWidth = S * 0.007;
    g.strokeStyle = isVideo ? 'rgba(255,222,208,0.62)' : 'rgba(255,236,194,0.62)';
    g.beginPath(); g.arc(cx, cy, rad * 1.078, 0, TAU); g.stroke();
    g.lineWidth = S * 0.006;
    g.strokeStyle = 'rgba(255,246,228,0.55)';
    g.beginPath(); g.arc(cx, cy, rad * 0.885, 0, TAU); g.stroke();

    // little gems on the ring
    for (i = 0; i < 8; i++) {
      var ga = i / 8 * TAU + 0.42;
      var gx = cx + Math.cos(ga) * rad * 0.975;
      var gy = cy + Math.sin(ga) * rad * 0.975;
      var dg = g.createRadialGradient(gx, gy, 0, gx, gy, S * 0.024);
      dg.addColorStop(0, 'rgba(255,255,246,0.98)');
      dg.addColorStop(0.5, 'rgba(255,232,184,0.5)');
      dg.addColorStop(1, 'rgba(255,220,160,0)');
      g.fillStyle = dg;
      g.beginPath(); g.arc(gx, gy, S * 0.024, 0, TAU); g.fill();
    }

    // top bail (thread loop)
    g.lineWidth = S * 0.013;
    g.strokeStyle = ringG;
    g.beginPath(); g.arc(cx, cy - rad * 1.083, rad * 0.085, 0, TAU); g.stroke();

    // video play badge (rose gold)
    if (isVideo) {
      var bx = cx + rad * 0.655, by = cy + rad * 0.64, br = S * 0.098;
      g.beginPath(); g.arc(bx, by, br * 1.18, 0, TAU);
      g.fillStyle = 'rgba(18,8,14,0.78)'; g.fill();
      var bg2 = g.createLinearGradient(bx - br, by - br, bx + br, by + br);
      bg2.addColorStop(0, '#fff2e5');
      bg2.addColorStop(0.32, '#ffcdb9');
      bg2.addColorStop(0.62, '#e28d7f');
      bg2.addColorStop(1, '#ffdcc2');
      g.beginPath(); g.arc(bx, by, br, 0, TAU);
      g.fillStyle = bg2; g.fill();
      g.lineWidth = S * 0.008;
      g.strokeStyle = 'rgba(255,246,232,0.82)';
      g.beginPath(); g.arc(bx, by, br * 0.84, 0, TAU); g.stroke();
      g.fillStyle = '#3b151c';
      g.beginPath();
      g.moveTo(bx - br * 0.26, by - br * 0.40);
      g.lineTo(bx + br * 0.48, by);
      g.lineTo(bx - br * 0.26, by + br * 0.40);
      g.closePath(); g.fill();
      // tiny rose gem above badge
      star4(g, bx - br * 0.92, by - br * 1.02, br * 0.42, 'rgba(255,240,224,0.92)');
    } else {
      star4(g, cx + rad * 0.63, cy - rad * 0.68, S * 0.038, 'rgba(255,249,228,0.92)');
    }

    // final tiny sparkle on upper-left ring
    star4(g, cx - rad * 0.78, cy - rad * 0.80, S * 0.026, 'rgba(255,252,240,0.85)');
    return c;
  }

  /* ================================================================== *
   *  Preview placeholder image (used only if a thumb fails to load)
   * ================================================================== */
  function makeFallbackImage(index) {
    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 64, 64);
    gr.addColorStop(0, '#14362f');
    gr.addColorStop(0.55, '#33213d');
    gr.addColorStop(1, '#5b3340');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  }

  /* ================================================================== *
   *  Tree geometry constants
   * ================================================================== */
  var TREE = { baseY: -4.10, topY: 4.55, height: 8.65, baseR: 2.72, tiers: 7 };
  var GROUND_Y = -4.18;
  var STAR_Y = 5.06;
  var STAR_TOP = 6.80;
  var HEART_Z = -6.2;

  function treeRadiusAt(t) {
    t = clamp(t, 0, 1);
    var env = Math.pow(1 - t, 0.93) * 0.985 + 0.025;
    var tier = t * TREE.tiers;
    var local = tier - Math.floor(tier);
    var factor = 1.10 - 0.27 * local;
    return TREE.baseR * env * factor;
  }
  function treeSmoothRadius(t) {
    t = clamp(t, 0, 1);
    var env = Math.pow(1 - t, 0.93) * 0.985 + 0.025;
    return TREE.baseR * env * 1.02 + 0.10;
  }

  /* Heart-shaped curve used by finale constellation and fireworks. */
  function heartXY(u, s, centerY) {
    var hx = 16 * Math.pow(Math.sin(u), 3);
    var hy = 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u);
    return [hx * s, (hy + 2.5) * s + centerY];
  }

  /* Ornament slot layout 鈥?deterministic, bottom鈫抰op golden-angle spiral. */
  function buildOrnamentLayout(list) {
    var n = list.length;
    var out = [];
    for (var i = 0; i < n; i++) {
      var frac = n > 1 ? i / (n - 1) : 0.5;
      var t = 0.105 + 0.745 * frac + (((i * 7) % 5) - 2) * 0.004;
      var theta = i * GOLDEN + 0.42;
      var video = !!(list[i] && list[i].type === 'video');
      var rad = video ? 0.56 : 0.50;
      var outR = treeRadiusAt(t) * 0.985 + 0.23;
      var orbY = TREE.baseY + t * TREE.height - 0.10;
      var threadLen = 0.58 + 0.24 * (((i * 11) % 7) / 6);
      var anchorR = Math.max(0.05, outR - 0.06);
      out.push({
        i: i,
        t: t,
        theta: theta,
        video: video,
        rad: rad,
        outR: outR,
        orbY: orbY,
        threadLen: threadLen,
        anchorX: Math.cos(theta) * anchorR,
        anchorY: orbY + threadLen,
        anchorZ: Math.sin(theta) * anchorR,
        endX: Math.cos(theta) * 0.06,
        endY: -threadLen,
        endZ: Math.sin(theta) * 0.06
      });
    }
    return out;
  }

  /* ================================================================== *
   *  Builders
   * ================================================================== */
  function attr(data, size) { return { data: data, size: size }; }

  function makePoints(attrs, vert, frag, uniforms, renderOrder) {
    var geo = new THREE.BufferGeometry();
    for (var k in attrs) {
      if (attrs.hasOwnProperty(k)) geo.setAttribute(k, new THREE.BufferAttribute(attrs[k].data, attrs[k].size));
    }
    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false
    });
    var pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = renderOrder == null ? 5 : renderOrder;
    return pts;
  }

  function weightedColor(rnd, palette) {
    var r = rnd(), acc = 0;
    for (var i = 0; i < palette.length; i++) {
      acc += palette[i][3];
      if (r <= acc) return palette[i];
    }
    return palette[palette.length - 1];
  }

  var FOLIAGE_PALETTE = [
    [0.022, 0.135, 0.102, 0.17],
    [0.035, 0.205, 0.152, 0.21],
    [0.055, 0.300, 0.216, 0.24],
    [0.085, 0.435, 0.318, 0.16],
    [0.190, 0.660, 0.500, 0.09],
    [0.390, 0.850, 0.690, 0.035],
    [0.340, 0.700, 0.860, 0.022],
    [0.620, 0.870, 0.740, 0.014],
    [0.960, 0.720, 0.360, 0.024],
    [0.330, 0.620, 0.290, 0.035]
  ];

  var FARSTAR_VERT = [
    'attribute float aSize;',
    'attribute vec3 aColor;',
    'attribute float aPhase;',
    'attribute float aSpeed;',
    'uniform float uTime;',
    'uniform float uPR;',
    'varying vec3 vColor;',
    'varying float vTw;',
    'void main(){',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  float tw = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);',
    '  vTw = tw; vColor = aColor;',
    '  gl_PointSize = aSize * uPR * (300.0 / max(-mv.z, 1.0)) * (0.82 + 0.30 * tw);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FARSTAR_FRAG = [
    'precision highp float;',
    'varying vec3 vColor;',
    'varying float vTw;',
    'void main(){',
    '  vec2 p = gl_PointCoord - 0.5;',
    '  float r = length(p) * 2.0;',
    '  float g = exp(-r * r * 6.0) * (1.0 - smoothstep(0.80, 1.0, r));',
    '  gl_FragColor = vec4(vColor * g * vTw * 1.45, 1.0);',
    '}'
  ].join('\n');

  function createBackground(q) {
    var geo = new THREE.PlaneGeometry(2, 2);
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.time,
        uMood: U.mood,
        uRes: { value: new THREE.Vector2(1, 1) }
      },
      vertexShader: BG_VERT,
      fragmentShader: buildBgFrag(q.bgOct),
      depthTest: false,
      depthWrite: false,
      transparent: false
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1000;
    return { mesh: mesh, mat: mat };
  }

  function createStarfield(rng, q) {
    var group = new THREE.Group();
    var n = q.farStars;
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    var size = new Float32Array(n), phase = new Float32Array(n), speed = new Float32Array(n);
    var palette = [
      [1.0, 0.95, 0.84], [1.0, 0.90, 0.72], [0.78, 0.90, 1.0],
      [1.0, 0.80, 0.84], [0.82, 0.80, 1.0], [0.90, 0.98, 0.94]
    ];
    for (var i = 0; i < n; i++) {
      var milky = rng() < 0.42;
      var x, y, z;
      if (milky) {
        x = rr(rng, -34, 34);
        var g = (rng() + rng() + rng() - 1.5) * 2.0;
        y = 3.0 + x * 0.30 + g * 2.6;
        z = -22 - rng() * 32;
      } else {
        x = rr(rng, -36, 36);
        y = rr(rng, -13, 21);
        z = -22 - rng() * 42;
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      var c = pick(rng, palette);
      var br = milky ? rr(rng, 0.20, 0.70) : rr(rng, 0.35, 1.0);
      if (rng() < 0.12) br *= 1.5;
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      size[i] = milky ? rr(rng, 0.28, 0.72) : rr(rng, 0.38, 1.10);
      phase[i] = rng() * TAU;
      speed[i] = rr(rng, 0.4, 1.7);
    }
    var far = makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1), aPhase: attr(phase, 1), aSpeed: attr(speed, 1)
    }, FARSTAR_VERT, FARSTAR_FRAG, { uTime: U.time, uPR: U.pr }, 0);
    group.add(far);

    // bright stars with small 4-point flares
    var nb = q.brightStars;
    var bp = new Float32Array(nb * 3), bc = new Float32Array(nb * 3);
    var bz = new Float32Array(nb), bph = new Float32Array(nb), bsp = new Float32Array(nb), btw = new Float32Array(nb);
    var brightCols = [
      [1.0, 0.95, 0.83], [1.0, 0.86, 0.62], [0.76, 0.91, 1.0],
      [1.0, 0.78, 0.82], [0.88, 0.85, 1.0], [1.0, 0.9, 0.72]
    ];
    for (var j = 0; j < nb; j++) {
      var bx = rr(rng, -26, 26);
      var by = rr(rng, -8, 19);
      var bzz = -20 - rng() * 26;
      bp[j * 3] = bx; bp[j * 3 + 1] = by; bp[j * 3 + 2] = bzz;
      var cc = pick(rng, brightCols);
      var brr = rr(rng, 0.65, 1.25);
      bc[j * 3] = cc[0] * brr; bc[j * 3 + 1] = cc[1] * brr; bc[j * 3 + 2] = cc[2] * brr;
      bz[j] = rr(rng, 1.1, 3.0);
      bph[j] = rng() * TAU;
      bsp[j] = rr(rng, 0.5, 1.8);
      btw[j] = 0.85;
    }
    var bright = makePoints({
      position: attr(bp, 3), aColor: attr(bc, 3), aSize: attr(bz, 1), aPhase: attr(bph, 1), aSpeed: attr(bsp, 1), aTwinkle: attr(btw, 1)
    }, SPARK_VERT, SPARK_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood, uBoost: U.boost }, 0);
    group.add(bright);
    return group;
  }

  function createFoliage(rng, q) {
    var total = q.foliage;
    var pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
    var size = new Float32Array(total), phase = new Float32Array(total);
    var speed = new Float32Array(total), twinkle = new Float32Array(total);
    var k = 0;
    var tiers = TREE.tiers;

    // 1) lush tier skirts, so the silhouette reads as layered fir branches
    var skirtPerTier = Math.max(12, Math.round(total * 0.13 / tiers));
    for (var ti = 0; ti < tiers && k < total; ti++) {
      for (var s = 0; s < skirtPerTier && k < total; s++) {
        var st = (ti + 0.015 + rng() * 0.075) / tiers;
        var sth = rng() * TAU;
        var sR = treeRadiusAt(st);
        var shell = 0.94 + rng() * 0.14;
        var mod = 1 + 0.07 * Math.sin(sth * 17 + ti * 2.1) + 0.04 * Math.sin(sth * 31 + 0.7);
        var rr0 = sR * shell * mod;
        pos[k * 3] = Math.cos(sth) * rr0;
        pos[k * 3 + 1] = TREE.baseY + st * TREE.height + (rng() - 0.5) * 0.09;
        pos[k * 3 + 2] = Math.sin(sth) * rr0;
        var cp = (rng() < 0.16) ? FOLIAGE_PALETTE[8] : ((rng() < 0.38) ? FOLIAGE_PALETTE[5] : weightedColor(rng, FOLIAGE_PALETTE));
        var br = rr(rng, 0.50, 0.86) * (rng() < 0.14 ? 1.18 : 1);
        col[k * 3] = cp[0] * br; col[k * 3 + 1] = cp[1] * br; col[k * 3 + 2] = cp[2] * br;
        size[k] = rr(rng, 0.34, 0.74);
        phase[k] = rng() * TAU; speed[k] = rr(rng, 0.8, 2.4); twinkle[k] = rr(rng, 0.35, 0.95);
        k++;
      }
    }

    // 2) body: soft volumetric scatter biased to the outside of the cone
    while (k < total) {
      var t = Math.pow(rng(), 1.08) * 0.985;
      var th = rng() * TAU;
      var R = treeRadiusAt(t);
      var tier = t * tiers;
      var sh = 0.68 + 0.37 * Math.pow(rng(), 0.62);
      var md = 1 + 0.085 * Math.sin(th * 17 + tier * 2.3) + 0.045 * Math.sin(th * 31 + 0.7);
      var r = R * sh * md;
      pos[k * 3] = Math.cos(th) * r;
      pos[k * 3 + 1] = TREE.baseY + t * TREE.height + (rng() - 0.5) * 0.13;
      pos[k * 3 + 2] = Math.sin(th) * r;
      var pal = weightedColor(rng, FOLIAGE_PALETTE);
      var b = rr(rng, 0.34, 0.82) * (0.70 + 0.44 * sh);
      if (sh > 0.98) b *= 1.18;
      col[k * 3] = pal[0] * b; col[k * 3 + 1] = pal[1] * b; col[k * 3 + 2] = pal[2] * b;
      size[k] = sh > 0.96 ? rr(rng, 0.42, 1.02) : rr(rng, 0.30, 0.86);
      phase[k] = rng() * TAU;
      speed[k] = rr(rng, 0.7, 2.6);
      twinkle[k] = rr(rng, 0.25, 0.9);
      k++;
    }

    var pts = makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1),
      aPhase: attr(phase, 1), aSpeed: attr(speed, 1), aTwinkle: attr(twinkle, 1)
    }, FOLIAGE_VERT, FOLIAGE_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood }, 4);
    return pts;
  }

  function helixPoint(t, strand, out) {
    var angled, r;
    if (strand === 0) {
      angled = t * TAU * 2.55 + 0.25;
      r = treeSmoothRadius(t) * 1.01 + 0.085 + 0.025 * Math.sin(t * 55.0);
    } else {
      angled = -t * TAU * 2.18 + 1.25;
      r = treeSmoothRadius(t) * 1.05 + 0.115;
    }
    out.set(
      Math.cos(angled) * r,
      TREE.baseY + 0.10 + t * (TREE.height - 0.24),
      Math.sin(angled) * r
    );
    return out;
  }

  function createGarlands(rng, q) {
    var group = new THREE.Group();
    var mats = [];
    var v = new THREE.Vector3();
    var strands = [
      { strand: 0, tube: 0.040, glow: 0.088, idle: [0.88, 0.60, 0.23], finale: [0.99, 0.62, 0.48], op: 0.94, gop: 0.14 },
      { strand: 1, tube: 0.024, glow: 0.060, idle: [0.98, 0.76, 0.40], finale: [1.0, 0.74, 0.60], op: 0.62, gop: 0.11 }
    ];
    var samples = 110;
    for (var si = 0; si < strands.length; si++) {
      var st = strands[si];
      var pts = [];
      for (var i = 0; i <= samples; i++) {
        var t = i / samples;
        pts.push(helixPoint(t, st.strand, new THREE.Vector3()));
      }
      var curve = new THREE.CatmullRomCurve3(pts);
      var tg = new THREE.TubeGeometry(curve, 230, st.tube, 5, false);
      var tm = new THREE.MeshBasicMaterial({
        color: new THREE.Color(st.idle[0], st.idle[1], st.idle[2]),
        transparent: true, opacity: st.op, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
      });
      var tube = new THREE.Mesh(tg, tm);
      tube.frustumCulled = false; tube.renderOrder = 6;
      group.add(tube);
      mats.push({ mat: tm, idle: st.idle, finale: st.finale, op: st.op });

      var gg = new THREE.TubeGeometry(curve, 230, st.glow, 5, false);
      var gm = new THREE.MeshBasicMaterial({
        color: new THREE.Color(st.idle[0], st.idle[1], st.idle[2]),
        transparent: true, opacity: st.gop, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
      });
      var gt = new THREE.Mesh(gg, gm);
      gt.frustumCulled = false; gt.renderOrder = 6;
      group.add(gt);
      mats.push({ mat: gm, idle: st.idle, finale: st.finale, op: st.gop });
    }

    // warm bulbs + tiny light points riding the spirals
    var nMain = Math.round(q.bulbs * 0.48);
    var nSecond = Math.round(q.bulbs * 0.28);
    var nMicro = Math.round(q.bulbs * 1.35);
    var total = nMain + nSecond + nMicro;
    var pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
    var size = new Float32Array(total), phase = new Float32Array(total), speed = new Float32Array(total);
    var k = 0;
    var warmCols = [
      [1.0, 0.78, 0.40], [1.0, 0.68, 0.33], [1.0, 0.90, 0.62],
      [1.0, 0.60, 0.50], [1.0, 0.74, 0.38]
    ];
    for (var a = 0; a < nMain; a++) {
      var tt = 0.035 + 0.915 * ((a + 0.15 + rng() * 0.7) / nMain);
      helixPoint(tt, 0, v);
      var ofs = 0.95 + rng() * 0.12;
      pos[k * 3] = v.x * ofs; pos[k * 3 + 1] = v.y + (rng() - 0.5) * 0.05; pos[k * 3 + 2] = v.z * ofs;
      var wc = rng() < 0.2 ? warmCols[3] : pick(rng, warmCols);
      var br = rr(rng, 0.78, 1.08);
      col[k * 3] = wc[0] * br; col[k * 3 + 1] = wc[1] * br; col[k * 3 + 2] = wc[2] * br;
      size[k] = rr(rng, 1.18, 1.90);
      phase[k] = rng() * TAU; speed[k] = rr(rng, 0.9, 2.1);
      k++;
    }
    for (var b2 = 0; b2 < nSecond; b2++) {
      var t2 = 0.04 + 0.90 * ((b2 + 0.2 + rng() * 0.6) / nSecond);
      helixPoint(t2, 1, v);
      var of2 = 0.98 + rng() * 0.10;
      pos[k * 3] = v.x * of2; pos[k * 3 + 1] = v.y + (rng() - 0.5) * 0.05; pos[k * 3 + 2] = v.z * of2;
      var wc2 = rng() < 0.35 ? [1.0, 0.60, 0.56] : [1.0, 0.80, 0.48];
      var br2 = rr(rng, 0.70, 0.98);
      col[k * 3] = wc2[0] * br2; col[k * 3 + 1] = wc2[1] * br2; col[k * 3 + 2] = wc2[2] * br2;
      size[k] = rr(rng, 0.78, 1.28);
      phase[k] = rng() * TAU; speed[k] = rr(rng, 0.8, 1.9);
      k++;
    }
    for (var c3 = 0; c3 < nMicro; c3++) {
      var sd = rng() < 0.62 ? 0 : 1;
      var t3 = 0.03 + 0.925 * rng();
      helixPoint(t3, sd, v);
      var of3 = 1.0 + rng() * 0.08;
      pos[k * 3] = v.x * of3 + (rng() - 0.5) * 0.10;
      pos[k * 3 + 1] = v.y + (rng() - 0.5) * 0.10;
      pos[k * 3 + 2] = v.z * of3 + (rng() - 0.5) * 0.10;
      var wc3 = rng() < 0.25 ? [1.0, 0.62, 0.50] : [1.0, 0.78, 0.42];
      var br3 = rr(rng, 0.40, 0.86);
      col[k * 3] = wc3[0] * br3; col[k * 3 + 1] = wc3[1] * br3; col[k * 3 + 2] = wc3[2] * br3;
      size[k] = rr(rng, 0.30, 0.72);
      phase[k] = rng() * TAU; speed[k] = rr(rng, 1.4, 4.0);
      k++;
    }
    var bulbs = makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1), aPhase: attr(phase, 1), aSpeed: attr(speed, 1)
    }, BULB_VERT, BULB_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood, uBoost: U.boost }, 7);
    group.add(bulbs);

    return { group: group, mats: mats };
  }

  function createSparkles(rng, q) {
    var n = q.sparkle;
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    var size = new Float32Array(n), phase = new Float32Array(n), speed = new Float32Array(n), twinkle = new Float32Array(n);
    var v = new THREE.Vector3();
    var cols = [
      [1.0, 0.80, 0.46], [1.0, 0.92, 0.74], [1.0, 0.68, 0.36],
      [0.62, 0.96, 0.80], [1.0, 0.64, 0.66], [0.60, 0.86, 1.0],
      [1.0, 0.78, 0.58]
    ];
    for (var i = 0; i < n; i++) {
      var mode = rng();
      var px, py, pz;
      if (mode < 0.5) {
        // outer branch tips
        var t = rng() * 0.965;
        var th = rng() * TAU;
        var R = treeRadiusAt(t);
        var rad = R * rr(rng, 0.98, 1.12);
        px = Math.cos(th) * rad; py = TREE.baseY + t * TREE.height + (rng() - 0.5) * 0.12; pz = Math.sin(th) * rad;
      } else if (mode < 0.72) {
        // sparkles hugging the garland
        var tt = 0.03 + rng() * 0.93;
        helixPoint(tt, rng() < 0.7 ? 0 : 1, v);
        var of = rr(rng, 0.98, 1.10);
        px = v.x * of + (rng() - 0.5) * 0.16;
        py = v.y + (rng() - 0.5) * 0.16;
        pz = v.z * of + (rng() - 0.5) * 0.16;
      } else if (mode < 0.88) {
        // halo just outside the silhouette
        var t2 = rng() * 0.95;
        var th2 = rng() * TAU;
        var rad2 = treeRadiusAt(t2) * rr(rng, 1.12, 1.32) + 0.12;
        px = Math.cos(th2) * rad2; py = TREE.baseY + t2 * TREE.height; pz = Math.sin(th2) * rad2;
      } else {
        // crown dust around the star
        var ang = rng() * TAU, rd = Math.pow(rng(), 0.7) * 1.25;
        px = Math.cos(ang) * rd; py = STAR_Y + (rng() - 0.45) * 1.6; pz = Math.sin(ang) * rd * 0.7;
      }
      pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
      var c = pick(rng, cols);
      var br = rr(rng, 0.44, 1.0);
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      size[i] = 0.38 + Math.pow(rng(), 1.9) * 1.18;
      phase[i] = rng() * TAU;
      speed[i] = rr(rng, 1.1, 4.2);
      twinkle[i] = rr(rng, 0.65, 1.0);
    }
    return makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1),
      aPhase: attr(phase, 1), aSpeed: attr(speed, 1), aTwinkle: attr(twinkle, 1)
    }, SPARK_VERT, SPARK_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood, uBoost: U.boost }, 5);
  }

  /* ---- crown: crystal star + flare ------------------------------------ */
  function buildCrystalStarGeo() {
    var pos = [], col = [];
    function tri(a, b, c, ca, cb, cc) {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    }
    var tipC = [1.25, 1.18, 1.02];
    var baseC = [0.62, 0.48, 0.26];
    var fanC = [0.30, 0.22, 0.10];
    function addRay(dx, dy, dz, len, w) {
      var dir = new THREE.Vector3(dx, dy, dz).normalize();
      var ref = Math.abs(dir.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      var u = new THREE.Vector3().crossVectors(dir, ref).normalize();
      var v2 = new THREE.Vector3().crossVectors(dir, u).normalize();
      var base = dir.clone().multiplyScalar(len * 0.07);
      var bs = [
        base.clone().addScaledVector(u, w),
        base.clone().addScaledVector(v2, w),
        base.clone().addScaledVector(u, -w),
        base.clone().addScaledVector(v2, -w)
      ];
      var tip = dir.clone().multiplyScalar(len);
      var center = base.clone();
      for (var k = 0; k < 4; k++) {
        tri(tip, bs[k], bs[(k + 1) % 4], tipC, baseC, baseC);
        tri(center, bs[(k + 1) % 4], bs[k], fanC, baseC, baseC);
      }
    }
    addRay(1, 0, 0, 1.42, 0.135);
    addRay(-1, 0, 0, 1.42, 0.135);
    addRay(0, 1, 0, 1.72, 0.155);
    addRay(0, -1, 0, 1.02, 0.140);
    addRay(0.62, 0.62, 0, 0.98, 0.085);
    addRay(-0.62, 0.62, 0, 0.98, 0.085);
    addRay(0.62, -0.62, 0, 0.86, 0.085);
    addRay(-0.62, -0.62, 0, 0.86, 0.085);
    addRay(0, 0, 1, 0.62, 0.11);
    addRay(0, 0, -1, 0.62, 0.11);
    addRay(0.92, 0.24, 0, 0.66, 0.05);
    addRay(-0.92, 0.24, 0, 0.66, 0.05);
    addRay(0.92, -0.24, 0, 0.60, 0.05);
    addRay(-0.92, -0.24, 0, 0.60, 0.05);
    addRay(0.24, 0.92, 0, 0.56, 0.045);
    addRay(-0.24, 0.92, 0, 0.56, 0.045);
    addRay(0.24, -0.92, 0, 0.62, 0.045);
    addRay(-0.24, -0.92, 0, 0.62, 0.045);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    return geo;
  }

  function createCrown(rng, flareTex, glowTex) {
    var group = new THREE.Group();
    group.position.set(0, STAR_Y, 0);
    var geo = buildCrystalStarGeo();
    var starMat = new THREE.MeshBasicMaterial({
      vertexColors: true, color: new THREE.Color(1.0, 0.96, 0.86),
      transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending,
      depthTest: false, depthWrite: false, side: THREE.DoubleSide
    });
    var mesh = new THREE.Mesh(geo, starMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 25;
    group.add(mesh);

    var coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.0, 0.93, 0.78), transparent: true, opacity: 0.82,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
    core.scale.set(1.0, 1.4, 1.0);
    core.frustumCulled = false;
    core.renderOrder = 25;
    group.add(core);

    var flareMat = new THREE.SpriteMaterial({
      map: flareTex, color: new THREE.Color(1.0, 0.93, 0.82), transparent: true, opacity: 0.96,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var flare = new THREE.Sprite(flareMat);
    flare.scale.set(3.6, 3.6, 1);
    flare.renderOrder = 26;
    group.add(flare);

    var haloMat = new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(1.0, 0.86, 0.62), transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var halo = new THREE.Sprite(haloMat);
    halo.scale.set(2.2, 2.2, 1);
    halo.renderOrder = 24;
    group.add(halo);

    // little orbiting glints
    var n = 22;
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    var size = new Float32Array(n), phase = new Float32Array(n), speed = new Float32Array(n), tw = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var a = rng() * TAU, rd = rr(rng, 0.45, 1.25);
      pos[i * 3] = Math.cos(a) * rd;
      pos[i * 3 + 1] = Math.sin(a) * rd * 0.85 + rr(rng, -0.1, 0.3);
      pos[i * 3 + 2] = rr(rng, -0.35, 0.35);
      var c = pick(rng, [[1.0, 0.92, 0.75], [1.0, 0.82, 0.64], [1.0, 0.96, 0.86]]);
      var br = rr(rng, 0.6, 1.1);
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      size[i] = rr(rng, 0.4, 0.95);
      phase[i] = rng() * TAU; speed[i] = rr(rng, 1.0, 2.8); tw[i] = 1.0;
    }
    var glints = makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1),
      aPhase: attr(phase, 1), aSpeed: attr(speed, 1), aTwinkle: attr(tw, 1)
    }, SPARK_VERT, SPARK_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood, uBoost: U.boost }, 24);
    group.add(glints);

    return {
      group: group, mesh: mesh, core: core, flare: flare, halo: halo, glints: glints,
      starMat: starMat, coreMat: coreMat, flareMat: flareMat, haloMat: haloMat
    };
  }

  /* ---- mirror ground, snowfield & halo rings -------------------------- */
  function createGround(rng, q, glowTex) {
    var group = new THREE.Group();
    var mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uMood: U.mood, uBurstT: U.burstT },
      vertexShader: GROUND_VERT,
      fragmentShader: buildGroundFrag(q.bgOct),
      transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
      side: THREE.DoubleSide
    });
    var plane = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 17.6, 1, 1), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, GROUND_Y - 0.015, 0);
    plane.frustumCulled = false;
    plane.renderOrder = 1;
    group.add(plane);

    var ringDefs = [
      { r: 3.15, tube: 0.034, idle: [0.90, 0.64, 0.26], finale: [1.0, 0.66, 0.52], op: 0.88 },
      { r: 3.75, tube: 0.014, idle: [1.0, 0.80, 0.48], finale: [1.0, 0.76, 0.62], op: 0.50 },
      { r: 2.55, tube: 0.024, idle: [0.30, 0.74, 0.58], finale: [1.0, 0.68, 0.56], op: 0.45 }
    ];
    var ringMats = [];
    for (var i = 0; i < ringDefs.length; i++) {
      var rd = ringDefs[i];
      var geo = new THREE.TorusGeometry(rd.r, rd.tube, 6, 200);
      var m = new THREE.MeshBasicMaterial({
        color: new THREE.Color(rd.idle[0], rd.idle[1], rd.idle[2]),
        transparent: true, opacity: rd.op, blending: THREE.AdditiveBlending,
        depthTest: false, depthWrite: false
      });
      var ring = new THREE.Mesh(geo, m);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = GROUND_Y + 0.015;
      ring.frustumCulled = false;
      ring.renderOrder = 2;
      group.add(ring);
      ringMats.push({ mat: m, idle: rd.idle, finale: rd.finale, op: rd.op });
    }

    // frozen sparkles along the rings
    var n = q.ringSparkle;
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    var size = new Float32Array(n), phase = new Float32Array(n), speed = new Float32Array(n), tw = new Float32Array(n);
    var radii = [3.15, 3.75, 2.55];
    var ringCols = [[1.0, 0.86, 0.58], [1.0, 0.95, 0.82], [0.68, 0.96, 0.84], [1.0, 0.76, 0.66]];
    for (var j = 0; j < n; j++) {
      var rrPick = rng();
      var rad = radii[rrPick < 0.5 ? 0 : (rrPick < 0.8 ? 1 : 2)] + rr(rng, -0.06, 0.06);
      var a = rng() * TAU;
      pos[j * 3] = Math.cos(a) * rad;
      pos[j * 3 + 1] = GROUND_Y + 0.03 + rr(rng, -0.03, 0.06);
      pos[j * 3 + 2] = Math.sin(a) * rad;
      var c = pick(rng, ringCols);
      var br = rr(rng, 0.5, 1.05);
      col[j * 3] = c[0] * br; col[j * 3 + 1] = c[1] * br; col[j * 3 + 2] = c[2] * br;
      size[j] = rr(rng, 0.42, 1.15);
      phase[j] = rng() * TAU; speed[j] = rr(rng, 1.0, 3.4); tw[j] = 1.0;
    }
    var ringSparkle = makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1),
      aPhase: attr(phase, 1), aSpeed: attr(speed, 1), aTwinkle: attr(tw, 1)
    }, SPARK_VERT, SPARK_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood, uBoost: U.boost }, 3);
    group.add(ringSparkle);

    var baseGlowMat = new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(0.10, 0.42, 0.34), transparent: true, opacity: 0.44,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var baseGlow = new THREE.Sprite(baseGlowMat);
    baseGlow.position.set(0, GROUND_Y + 0.42, 0.25);
    baseGlow.scale.set(9.4, 3.1, 1);
    baseGlow.renderOrder = 2;
    group.add(baseGlow);

    return { group: group, mat: mat, ringMats: ringMats, baseGlowMat: baseGlowMat };
  }

  /* ---- finale heart constellation ------------------------------------- */
  function createHearts(rng, q) {
    var nMain = Math.round(q.hearts * 0.70);
    var nInner = Math.round(q.hearts * 0.20);
    var nDust = q.hearts - nMain - nInner;
    var total = nMain + nInner + nDust;
    var pos = new Float32Array(total * 3), col = new Float32Array(total * 3);
    var size = new Float32Array(total), phase = new Float32Array(total);
    var speed = new Float32Array(total), order = new Float32Array(total);
    var mainCols = [[1.0, 0.60, 0.69], [1.0, 0.76, 0.82], [1.0, 0.89, 0.70], [1.0, 0.97, 0.90], [1.0, 0.82, 0.50]];
    var k = 0;
    var i, u, p, s, c, br;
    for (i = 0; i < nMain; i++) {
      u = ((i + rng() * 0.7) / nMain) * TAU;
      s = 0.2875 * rr(rng, 0.94, 1.07);
      p = heartXY(u, s, 1.95);
      pos[k * 3] = p[0] + rr(rng, -0.06, 0.06);
      pos[k * 3 + 1] = p[1] + rr(rng, -0.06, 0.06);
      pos[k * 3 + 2] = HEART_Z + rr(rng, -0.45, 0.45);
      c = pick(rng, mainCols);
      br = rr(rng, 0.80, 1.25);
      col[k * 3] = c[0] * br; col[k * 3 + 1] = c[1] * br; col[k * 3 + 2] = c[2] * br;
      size[k] = 0.64 + Math.pow(rng(), 1.5) * 1.12;
      phase[k] = rng() * TAU; speed[k] = rr(rng, 0.8, 2.4);
      order[k] = (i / nMain + (rng() - 0.5) * 0.05 + 1) % 1;
      k++;
    }
    for (i = 0; i < nInner; i++) {
      u = ((i + rng() * 0.7) / nInner) * TAU;
      s = 0.1725 * rr(rng, 0.93, 1.06);
      p = heartXY(u, s, 1.95);
      pos[k * 3] = p[0] + rr(rng, -0.04, 0.04);
      pos[k * 3 + 1] = p[1] + rr(rng, -0.04, 0.04);
      pos[k * 3 + 2] = HEART_Z + rr(rng, -0.4, 0.4);
      c = pick(rng, mainCols);
      br = rr(rng, 0.58, 1.0);
      col[k * 3] = c[0] * br; col[k * 3 + 1] = c[1] * br; col[k * 3 + 2] = c[2] * br;
      size[k] = 0.48 + Math.pow(rng(), 1.6) * 0.72;
      phase[k] = rng() * TAU; speed[k] = rr(rng, 0.8, 2.2);
      order[k] = 0.20 + (i / nInner) * 0.62;
      k++;
    }
    for (i = 0; i < nDust; i++) {
      u = rng() * TAU;
      s = 0.2875 * Math.sqrt(rng()) * 0.85;
      p = heartXY(u, s, 1.95);
      pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = HEART_Z + rr(rng, -0.6, 0.6);
      c = pick(rng, mainCols);
      br = rr(rng, 0.30, 0.65);
      col[k * 3] = c[0] * br; col[k * 3 + 1] = c[1] * br; col[k * 3 + 2] = c[2] * br;
      size[k] = 0.30 + Math.pow(rng(), 1.6) * 0.46;
      phase[k] = rng() * TAU; speed[k] = rr(rng, 0.6, 2.0);
      order[k] = rng();
      k++;
    }
    var pts = makePoints({
      position: attr(pos, 3), aColor: attr(col, 3), aSize: attr(size, 1),
      aPhase: attr(phase, 1), aSpeed: attr(speed, 1), aOrder: attr(order, 1)
    }, HEART_VERT, HEART_FRAG, { uTime: U.time, uPR: U.pr, uReveal: U.reveal }, 3);
    return pts;
  }

  /* ---- atmosphere: snow / gold dust / fireflies ----------------------- */
  function createSnow(rng, q) {
    var n = q.snow;
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    var size = new Float32Array(n), speed = new Float32Array(n), phase = new Float32Array(n), sway = new Float32Array(n);
    var cols = [[0.82, 0.90, 1.0], [1.0, 0.96, 0.88], [0.92, 0.95, 1.0], [1.0, 0.90, 0.92]];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = rr(rng, -11.5, 11.5);
      pos[i * 3 + 1] = rr(rng, -4.8, 11.6);
      pos[i * 3 + 2] = rr(rng, -4.5, 5.2);
      var c = pick(rng, cols);
      var br = rr(rng, 0.66, 1.0);
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      size[i] = 0.32 + Math.pow(rng(), 2.0) * 0.70;
      speed[i] = rr(rng, 0.28, 0.9);
      phase[i] = rng() * TAU;
      sway[i] = rr(rng, 0.15, 1.0);
    }
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.time, uPR: U.pr, uMinY: { value: -4.7 }, uHeight: { value: 16.4 }, uAlpha: { value: 0.66 }
      },
      vertexShader: SNOW_VERT, fragmentShader: SNOW_FRAG,
      transparent: true, blending: THREE.NormalBlending, depthTest: false, depthWrite: false
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
    var pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 30;
    return { points: pts, mat: mat };
  }

  function createDust(rng, q) {
    var n = q.dust;
    var pos = new Float32Array(n * 3);
    var col = new Float32Array(n * 3), size = new Float32Array(n), speed = new Float32Array(n);
    var phase = new Float32Array(n), radius = new Float32Array(n), angle = new Float32Array(n), y0 = new Float32Array(n);
    var cols = [[1.0, 0.84, 0.52], [1.0, 0.93, 0.72], [1.0, 0.74, 0.66], [0.72, 0.95, 0.80], [1.0, 0.88, 0.60]];
    for (var i = 0; i < n; i++) {
      col[i * 3] = 0; col[i * 3 + 1] = 0; col[i * 3 + 2] = 0; // unused position attr
      var c = pick(rng, cols);
      var br = rr(rng, 0.55, 1.05);
      // pack colour into separate arrays below (position attribute stays zero)
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      size[i] = rr(rng, 0.32, 1.05);
      speed[i] = rr(rng, 0.016, 0.052);
      phase[i] = rng();
      radius[i] = 0.8 + Math.pow(rng(), 0.82) * 4.4;
      angle[i] = rng() * TAU;
      y0[i] = 0;
    }
    var attrs = {
      position: attr(pos, 3),
      aColor: attr(col, 3),
      aSize: attr(size, 1),
      aSpeed: attr(speed, 1),
      aPhase: attr(phase, 1),
      aRadius: attr(radius, 1),
      aAngle: attr(angle, 1),
      aY: attr(y0, 1)
    };
    return makePoints(attrs, DUST_VERT, DUST_FRAG, {
      uTime: U.time, uPR: U.pr, uMood: U.mood, uRange: { value: 13.6 }, uMinY: { value: -4.3 }
    }, 16);
  }

  function createFireflies(rng, q) {
    var n = q.fireflies;
    var pos = new Float32Array(n * 3), base = new Float32Array(n * 3);
    var col = new Float32Array(n * 3), size = new Float32Array(n), phase = new Float32Array(n), speed = new Float32Array(n);
    var cols = [[1.0, 0.84, 0.50], [0.76, 0.95, 0.64], [1.0, 0.92, 0.74], [1.0, 0.76, 0.62]];
    for (var i = 0; i < n; i++) {
      var a = rng() * TAU;
      var rad = rr(rng, 2.1, 5.2);
      base[i * 3] = Math.cos(a) * rad;
      base[i * 3 + 1] = rr(rng, -3.4, 2.6);
      base[i * 3 + 2] = Math.sin(a) * rad * 0.8 + 0.4;
      pos[i * 3] = base[i * 3]; pos[i * 3 + 1] = base[i * 3 + 1]; pos[i * 3 + 2] = base[i * 3 + 2];
      var c = pick(rng, cols);
      var br = rr(rng, 0.55, 0.95);
      col[i * 3] = c[0] * br; col[i * 3 + 1] = c[1] * br; col[i * 3 + 2] = c[2] * br;
      size[i] = rr(rng, 0.85, 1.85);
      phase[i] = rng() * TAU;
      speed[i] = rr(rng, 0.7, 1.35);
    }
    return makePoints({
      position: attr(pos, 3), aBase: attr(base, 3), aColor: attr(col, 3), aSize: attr(size, 1),
      aPhase: attr(phase, 1), aSpeed: attr(speed, 1)
    }, FIREFLY_VERT, FIREFLY_FRAG, { uTime: U.time, uPR: U.pr, uMood: U.mood }, 16);
  }

  /* ---- fireworks: 3D heart burst + golden fountain + flash ------------ */
  function createFireworks(rng, q, glowTex, flareTex) {
    var fwTime = { value: -10 };
    var group = new THREE.Group();

    // heart-shaped burst
    var nH = q.fwHeart;
    var hPos = new Float32Array(nH * 3), hDir = new Float32Array(nH * 3), hCol = new Float32Array(nH * 3);
    var hSize = new Float32Array(nH), hPhase = new Float32Array(nH), hSpeed = new Float32Array(nH);
    var hLife = new Float32Array(nH), hDelay = new Float32Array(nH);
    var hCols = [
      [1.0, 0.50, 0.62, 0.24], [1.0, 0.63, 0.72, 0.22], [1.0, 0.78, 0.82, 0.16],
      [1.0, 0.84, 0.52, 0.18], [1.0, 0.92, 0.72, 0.12], [1.0, 0.96, 0.88, 0.08]
    ];
    var originY = 3.05, originZ = 1.9;
    for (var i = 0; i < nH; i++) {
      hPos[i * 3] = 0; hPos[i * 3 + 1] = originY; hPos[i * 3 + 2] = originZ;
      var u = rng() * TAU;
      var s = 0.153 * rr(rng, 0.95, 1.08);
      var p = heartXY(u, s, 0);
      var fill = rng() < 0.60 ? 1.0 : (0.25 + Math.sqrt(rng()) * 0.75);
      var jit = rr(rng, 0.94, 1.10);
      hDir[i * 3] = p[0] * fill * jit + rr(rng, -0.11, 0.11);
      hDir[i * 3 + 1] = p[1] * fill * jit + rr(rng, -0.11, 0.11);
      hDir[i * 3 + 2] = rr(rng, -0.5, 0.5) * (0.4 + 0.6 * fill);
      var hc = weightedColor(rng, hCols);
      var hb = rr(rng, 0.8, 1.25);
      hCol[i * 3] = hc[0] * hb; hCol[i * 3 + 1] = hc[1] * hb; hCol[i * 3 + 2] = hc[2] * hb;
      hSize[i] = 0.55 + Math.pow(rng(), 1.5) * 1.15;
      hPhase[i] = rng() * TAU;
      hSpeed[i] = rr(rng, 0.4, 1.4);
      hLife[i] = rr(rng, 1.8, 2.7);
      hDelay[i] = rng() * 0.12;
    }
    var heartPts = makePoints({
      position: attr(hPos, 3), aDir: attr(hDir, 3), aColor: attr(hCol, 3), aSize: attr(hSize, 1),
      aPhase: attr(hPhase, 1), aSpeed: attr(hSpeed, 1), aLife: attr(hLife, 1), aDelay: attr(hDelay, 1)
    }, FW_HEART_VERT, FW_HEART_FRAG, { uTime: fwTime, uPR: U.pr }, 42);
    heartPts.visible = false;
    group.add(heartPts);

    // golden fountain from the base / lower branches
    var nG = q.fwGold;
    var gPos = new Float32Array(nG * 3), gDir = new Float32Array(nG * 3), gCol = new Float32Array(nG * 3);
    var gSize = new Float32Array(nG), gPhase = new Float32Array(nG), gSpeed = new Float32Array(nG);
    var gLife = new Float32Array(nG), gDelay = new Float32Array(nG);
    var gCols = [
      [1.0, 0.86, 0.56, 0.36], [1.0, 0.94, 0.74, 0.26], [1.0, 0.74, 0.62, 0.18],
      [1.0, 0.98, 0.9, 0.12], [0.92, 0.78, 0.42, 0.08]
    ];
    for (var j = 0; j < nG; j++) {
      var bx, by, bz;
      if (rng() < 0.7) {
        bx = rr(rng, -2.9, 2.9);
        bz = Math.sqrt(Math.max(0.04, 8.4 - bx * bx)) * rr(rng, 0.28, 1.0) + 0.25;
        by = GROUND_Y + rr(rng, 0.0, 0.35);
      } else {
        var tt = rr(rng, 0.14, 0.58);
        var th = rr(rng, 0.18 * Math.PI, 0.82 * Math.PI);
        var rad = treeRadiusAt(tt) + rr(rng, 0.05, 0.55);
        bx = Math.cos(th) * rad; by = TREE.baseY + tt * TREE.height; bz = Math.sin(th) * rad;
      }
      gPos[j * 3] = bx; gPos[j * 3 + 1] = by; gPos[j * 3 + 2] = bz;
      gDir[j * 3] = bx * 0.5 + rr(rng, -1.15, 1.15);
      gDir[j * 3 + 1] = rr(rng, 2.3, 6.8);
      gDir[j * 3 + 2] = rr(rng, 0.6, 2.4) + bz * 0.25;
      var gc = weightedColor(rng, gCols);
      var gb = rr(rng, 0.75, 1.2);
      gCol[j * 3] = gc[0] * gb; gCol[j * 3 + 1] = gc[1] * gb; gCol[j * 3 + 2] = gc[2] * gb;
      gSize[j] = 0.42 + Math.pow(rng(), 1.6) * 1.05;
      gPhase[j] = rng() * TAU;
      gSpeed[j] = rr(rng, 0.4, 1.3);
      gLife[j] = rr(rng, 1.7, 2.8);
      gDelay[j] = rng() * 0.38;
    }
    var goldPts = makePoints({
      position: attr(gPos, 3), aDir: attr(gDir, 3), aColor: attr(gCol, 3), aSize: attr(gSize, 1),
      aPhase: attr(gPhase, 1), aSpeed: attr(gSpeed, 1), aLife: attr(gLife, 1), aDelay: attr(gDelay, 1)
    }, FW_GOLD_VERT, FW_HEART_FRAG, { uTime: fwTime, uPR: U.pr }, 43);
    goldPts.visible = false;
    group.add(goldPts);

    // flashes
    var flashGlowMat = new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(1.0, 0.82, 0.66), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var flashGlow = new THREE.Sprite(flashGlowMat);
    flashGlow.position.set(0, originY, originZ);
    flashGlow.renderOrder = 44;
    flashGlow.visible = false;
    group.add(flashGlow);

    var flashFlareMat = new THREE.SpriteMaterial({
      map: flareTex, color: new THREE.Color(1.0, 0.86, 0.76), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var flashFlare = new THREE.Sprite(flashFlareMat);
    flashFlare.position.set(0, originY, originZ);
    flashFlare.renderOrder = 44;
    flashFlare.visible = false;
    group.add(flashFlare);

    return {
      group: group, heartPts: heartPts, goldPts: goldPts, fwTime: fwTime,
      flashGlow: flashGlow, flashGlowMat: flashGlowMat,
      flashFlare: flashFlare, flashFlareMat: flashFlareMat
    };
  }

  /* ================================================================== *
   *  Public factory
   * ================================================================== */
  async function createLoveTreeScene(opts) {
    opts = opts || {};
    var canvas = opts.canvas;
    var onSelect = opts.onSelect;
    var onProgress = opts.onProgress;
    var onError = opts.onError;
    function progress(p) { safeCall(onProgress, clamp(p, 0, 1)); }

    if (!window.THREE) {
      var eThree = new Error('LoveTree: window.THREE is not loaded');
      safeCall(onError, eThree);
      throw eThree;
    }
    Y_AXIS = new THREE.Vector3(0, 1, 0);
    if (!canvas) {
      var eCanvas = new Error('LoveTree: opts.canvas is required');
      safeCall(onError, eCanvas);
      throw eCanvas;
    }

    var quality = pickQuality();
    var reduced = quality.reduced;
    var list = (opts.memories && opts.memories.length) ? Array.prototype.slice.call(opts.memories, 0, 24) : [];
    var allowAdaptive = opts.adaptive !== false;
    var nowMs = (window.performance && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: false,
        alpha: false,
        stencil: false,
        depth: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      safeCall(onError, err);
      throw err;
    }
    renderer.setClearColor(0x05060f, 1);
    renderer.autoClear = true;
    progress(0.03);

    var W = 0, H = 0;
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
    scene.add(camera);
    var _v = new THREE.Vector3();
    var _proj = new THREE.Vector3();
    var _endV = new THREE.Vector3();
    var _q = new THREE.Quaternion();
    var _c1 = new THREE.Color();

    /* ---- canvas textures -------------------------------------------- */
    var glowTex = makeGlowTexture();
    var flareTex = makeFlareTexture();
    var ringTex = makeRingTexture();
    var streakTex = makeStreakTexture();
    var textures = [glowTex, flareTex, ringTex, streakTex];

    /* ---- environment ------------------------------------------------ */
    var rng = makeRng(20261225);
    var bg = createBackground(quality);
    scene.add(bg.mesh);
    var starfield = createStarfield(rng, quality);
    scene.add(starfield);

    var treeGroup = new THREE.Group();
    scene.add(treeGroup);
    var foliage = createFoliage(rng, quality);
    treeGroup.add(foliage);
    var garlands = createGarlands(rng, quality);
    treeGroup.add(garlands.group);
    var sparkles = createSparkles(rng, quality);
    treeGroup.add(sparkles);
    var crown = createCrown(rng, flareTex, glowTex);
    treeGroup.add(crown.group);
    var ground = createGround(rng, quality, glowTex);
    scene.add(ground.group);
    // soft emerald body haze behind the needle lights (fills the cone with glow)
    var hazes = [];
    function addHaze(x, y, z, sx, sy, idle, fin, op, order) {
      var hm = new THREE.SpriteMaterial({
        map: glowTex, color: new THREE.Color(idle[0], idle[1], idle[2]), transparent: true, opacity: op,
        blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
      });
      var hspr = new THREE.Sprite(hm);
      hspr.position.set(x, y, z);
      hspr.scale.set(sx, sy, 1);
      hspr.frustumCulled = false;
      hspr.renderOrder = order;
      scene.add(hspr);
      hazes.push({ mat: hm, idle: idle, fin: fin, op: op });
      return hspr;
    }
    addHaze(0, 0.35, -1.7, 8.4, 11.2, [0.085, 0.38, 0.295], [0.32, 0.20, 0.16], 0.50, 2.2);
    addHaze(0, -1.3, -1.2, 6.6, 7.2, [0.10, 0.42, 0.315], [0.38, 0.22, 0.175], 0.28, 2.25);
    addHaze(0, 0.5, -0.2, 4.6, 7.6, [0.44, 0.27, 0.09], [0.55, 0.30, 0.21], 0.13, 2.3);
    var hearts = createHearts(rng, quality);
    scene.add(hearts);
    var snow = createSnow(rng, quality);
    scene.add(snow.points);
    var dust = createDust(rng, quality);
    scene.add(dust);
    var fireflies = createFireflies(rng, quality);
    scene.add(fireflies);
    var fireworks = createFireworks(rng, quality, glowTex, flareTex);
    scene.add(fireworks.group);

    /* ---- shooting-star pool ----------------------------------------- */
    var shooting = [];
    for (var sI = 0; sI < 2; sI++) {
      var sMat = new THREE.SpriteMaterial({
        map: streakTex, color: 0xfff1dc, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
      });
      var sSpr = new THREE.Sprite(sMat);
      sSpr.visible = false;
      sSpr.frustumCulled = false;
      sSpr.renderOrder = 3.6;
      scene.add(sSpr);
      shooting.push({ sprite: sSpr, mat: sMat, active: false, t: 0, dur: 1, from: new THREE.Vector3(), to: new THREE.Vector3() });
    }

    /* ---- ripple feedback pool --------------------------------------- */
    var ripples = [];
    for (var rI = 0; rI < 3; rI++) {
      var rMat = new THREE.SpriteMaterial({
        map: ringTex, color: new THREE.Color(1.0, 0.86, 0.62), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
      });
      var rSpr = new THREE.Sprite(rMat);
      rSpr.visible = false;
      rSpr.frustumCulled = false;
      rSpr.renderOrder = 27;
      scene.add(rSpr);
      ripples.push({ sprite: rSpr, mat: rMat, active: false, t: 0, dur: 0.85, rad: 0.66 });
    }

    /* ---- ornament shared materials ---------------------------------- */
    var orbGlowMat = new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(1.0, 0.80, 0.52), transparent: true, opacity: 0.50,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var anchorGlowMat = new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(1.0, 0.82, 0.54), transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var hoverRingMat = new THREE.SpriteMaterial({
      map: ringTex, color: new THREE.Color(1.0, 0.88, 0.65), transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    var threadMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.95, 0.80, 0.52), transparent: true, opacity: 0.80,
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });

    /* ---- camera rig / layout ---------------------------------------- */
    var layout = buildOrnamentLayout(list);
    var camRig = { target: new THREE.Vector3(0, 0.45, 0), dir: new THREE.Vector3(0, 0.18, 0.98), dist: 22 };
    var zoom = 1, zoomTarget = 1;
    var parX = 0, parY = 0, parTX = 0, parTY = 0;

    function fitCamera() {
      if (W < 2 || H < 2) return;
      var aspect = W / H;
      camera.aspect = aspect;
      camera.fov = aspect < 0.72 ? 40 : (aspect < 1.15 ? 38 : 35);
      camera.updateProjectionMatrix();
      var elev = aspect < 0.72 ? 0.185 : 0.15;
      var target = new THREE.Vector3(0, 0.45, 0);
      var dir = new THREE.Vector3(0, Math.sin(elev), Math.cos(elev));
      var topN = aspect < 0.72 ? 0.150 : 0.068;
      var botN = aspect < 0.72 ? 0.860 : 0.934;
      var sideN = aspect < 0.72 ? 0.968 : 0.80;
      var ndcTop = 1 - 2 * topN, ndcBot = 1 - 2 * botN, ndcSide = 2 * sideN - 1;
      var pts = [];
      var k, a, t;
      pts.push([0, STAR_TOP, 0], [1.7, STAR_Y, 0], [-1.7, STAR_Y, 0], [0, STAR_Y - 1.2, 0]);
      // foliage silhouette
      var ts = [0.05, 0.17, 0.30, 0.44, 0.58, 0.72, 0.86, 0.96];
      for (k = 0; k < ts.length; k++) {
        t = ts[k];
        var fr = treeRadiusAt(t) * 1.07 + 0.08;
        for (a = 0; a < 8; a++) {
          var ang = a / 8 * TAU;
          pts.push([Math.cos(ang) * fr, TREE.baseY + t * TREE.height, Math.sin(ang) * fr]);
        }
      }
      // ornaments: extents for any tree rotation
      for (k = 0; k < layout.length; k++) {
        var o = layout[k];
        var rmax = o.outR + o.rad * 1.06;
        for (a = 0; a < 8; a++) {
          var oa = a / 8 * TAU;
          pts.push([Math.cos(oa) * rmax, o.orbY, Math.sin(oa) * rmax]);
        }
        pts.push([o.outR + o.rad * 1.03, o.orbY, 0], [-o.outR - o.rad * 1.03, o.orbY, 0]);
        pts.push([0, o.orbY + o.rad * 1.04, o.outR], [0, o.orbY - o.rad * 1.04, o.outR]);
        pts.push([0, o.orbY + o.rad * 1.04, -o.outR], [0, o.orbY - o.rad * 1.04, -o.outR]);
      }
      // mirror ring & glow floor
      for (a = 0; a < 20; a++) {
        var ra = a / 20 * TAU;
        pts.push([Math.cos(ra) * 3.78, GROUND_Y + 0.02, Math.sin(ra) * 3.78]);
      }
      pts.push([0, GROUND_Y - 0.15, 3.9], [0, GROUND_Y - 0.15, -3.9]);

      var lo = 7, hi = 80, best = hi;
      for (var it = 0; it < 28; it++) {
        var mid = (lo + hi) / 2;
        camera.position.copy(target).addScaledVector(dir, mid);
        camera.lookAt(target);
        camera.updateMatrixWorld(true);
        var ok = true;
        for (k = 0; k < pts.length; k++) {
          _v.set(pts[k][0], pts[k][1], pts[k][2]).project(camera);
          if (_v.y > ndcTop + 0.0008 || _v.y < ndcBot - 0.0008 || Math.abs(_v.x) > ndcSide + 0.0008) { ok = false; break; }
        }
        if (ok) { best = mid; hi = mid; } else { lo = mid; }
      }
      camRig.target.copy(target);
      camRig.dir.copy(dir);
      camRig.dist = best;
      applyCamera();
    }

    function applyCamera() {
      var d = camRig.dist * zoom;
      camera.position.set(
        camRig.target.x + parX * 0.30,
        camRig.target.y + camRig.dir.y * d + parY * 0.20,
        camRig.target.z + camRig.dir.z * d
      );
      camera.lookAt(camRig.target);
      camera.updateMatrixWorld(true);
    }

    /* ---- state ------------------------------------------------------- */
    var state = {
      interactive: true,
      mood: 'idle',
      moodTarget: 0,
      moodMix: 0,
      heartReveal: 0,
      rotY: 6.04,
      rotVel: 0,
      idleTime: 10,
      hoverIdx: -1,
      dragging: false,
      selectedCount: 0,
      lastSelected: -1,
      fireT0: -999,
      burstBoost: 0,
      celebrateCount: 0,
      fps: 60,
      frameAcc: 0,
      frameCount: 0,
      slowStreak: 0,
      adaptiveDpr: 0,
      contextLost: false,
      elapsed: 0
    };
    var disposed = false;
    var rafId = 0;
    var clock = { last: 0 };
    var nextShoot = 2.3;
    var ornaments = [];
    var pointerMap = new Map();
    var dragState = null;
    var pinchState = null;
    var lastPointerType = 'mouse';
    var mouse = { x: 0, y: 0, inside: false };
    var resizeRaf = 0;
    var resizeObs = null;
    var prevTouchAction = canvas.style.touchAction || '';
    var swayF = reduced ? 0.35 : 1;

    /* ---- image loading ---------------------------------------------- */
    function loadImage(url, timeoutMs) {
      return new Promise(function (resolve) {
        if (!url) { resolve(null); return; }
        var img = new Image();
        var done = false;
        var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, timeoutMs);
        img.onload = function () { if (done) return; done = true; clearTimeout(timer); resolve(img); };
        img.onerror = function () { if (done) return; done = true; clearTimeout(timer); resolve(null); };
        try {
          if (/^https?:/i.test(url) && typeof location !== 'undefined' && url.indexOf(location.origin) !== 0) {
            img.crossOrigin = 'anonymous';
          }
        } catch (e) { /* ignore */ }
        try { img.decoding = 'async'; } catch (e) {}
        img.src = url;
      });
    }

    /* ---- create a view for the current canvas size ------------------ */
    function getViewport() {
      var w = 0, h = 0;
      try {
        var rect = canvas.getBoundingClientRect();
        w = Math.round(rect.width); h = Math.round(rect.height);
      } catch (e) {}
      if (!(w > 1) || !(h > 1)) { w = window.innerWidth || 390; h = window.innerHeight || 844; }
      return { w: w, h: h };
    }

    function applyViewport() {
      var vp = getViewport();
      W = vp.w; H = vp.h;
      var dpr = Math.min(window.devicePixelRatio || 1, quality.dprCap);
      if (state.adaptiveDpr > 0) dpr = Math.min(dpr, state.adaptiveDpr);
      dpr = Math.max(1, dpr);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      U.pr.value = dpr;
      bg.mat.uniforms.uRes.value.set(W, H);
      fitCamera();
      applyCamera();
    }

    function scheduleResize() {
      if (resizeRaf || disposed) return;
      resizeRaf = requestAnimationFrame(function () {
        resizeRaf = 0;
        if (!disposed) applyViewport();
      });
    }

    /* ---- ornament construction -------------------------------------- */
    var planeGeo = new THREE.PlaneGeometry(1, 1);
    var threadGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);

    function buildOrnaments(imgs) {
      var orbSize = quality.tex;
      for (var oi = 0; oi < list.length; oi++) {
        var lay = layout[oi];
        var mem = list[oi] || {};
        var tex = null, can = null;
        try {
          can = drawOrbCanvas(orbSize, imgs[oi] || null, lay.video, oi);
          tex = canvasTexture(can);
          textures.push(tex);
        } catch (e) {
          try {
            can = drawOrbCanvas(orbSize, null, lay.video, oi);
            tex = canvasTexture(can);
            textures.push(tex);
          } catch (e2) { tex = null; }
        }

        var pivot = new THREE.Group();
        pivot.position.set(lay.anchorX, lay.anchorY, lay.anchorZ);
        treeGroup.add(pivot);
        var end = new THREE.Vector3(lay.endX, lay.endY, lay.endZ);
        var L = end.length();
        var thread = new THREE.Mesh(threadGeo, threadMat);
        thread.scale.set(0.0105, L, 0.0105);
        thread.position.copy(end).multiplyScalar(0.5);
        thread.quaternion.setFromUnitVectors(Y_AXIS, end.clone().normalize());
        thread.frustumCulled = false;
        thread.renderOrder = 17;
        pivot.add(thread);

        var anchorGlow = new THREE.Sprite(anchorGlowMat);
        anchorGlow.scale.set(0.32, 0.32, 1);
        anchorGlow.renderOrder = 17;
        pivot.add(anchorGlow);

        var discMat = new THREE.MeshBasicMaterial({
          map: tex, color: 0xffffff, transparent: true, opacity: 1,
          depthTest: false, depthWrite: false, blending: THREE.NormalBlending
        });
        if (tex) { discMat.map = tex; } else { discMat.color.setRGB(0.15, 0.28, 0.25); discMat.opacity = 0.85; }
        var disc = new THREE.Mesh(planeGeo, discMat);
        disc.frustumCulled = false;
        disc.renderOrder = 20;
        scene.add(disc);

        var glow = new THREE.Sprite(orbGlowMat);
        glow.frustumCulled = false;
        glow.renderOrder = 18;
        scene.add(glow);

        var hRing = new THREE.Sprite(hoverRingMat);
        hRing.visible = false;
        hRing.frustumCulled = false;
        hRing.renderOrder = 23;
        scene.add(hRing);

        ornaments.push({
          i: oi, layout: lay, pivot: pivot, end: end, thread: thread, disc: disc, glow: glow, hoverRing: hRing,
          anchorGlow: anchorGlow, phase: oi * 1.731 + 0.4,
          swaySpeed: rr(rng, 0.52, 0.9), ampX: rr(rng, 0.035, 0.075), ampZ: rr(rng, 0.035, 0.07),
          hover: 0, pulse: 0, planeSize: (2 * lay.rad) / 0.81, hitR: lay.rad * 1.06,
          world: new THREE.Vector3()
        });
      }
    }

    /* ---- interaction helpers ---------------------------------------- */
    function hitTest(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var rx = clientX - rect.left, ry = clientY - rect.top;
      if (rx < 0 || ry < 0 || rx > rect.width || ry > rect.height) return -1;
      if (!ornaments.length) return -1;
      camera.updateMatrixWorld(true);
      var tanHalf = Math.tan(camera.fov * Math.PI / 360);
      var pad = (lastPointerType === 'touch') ? 13 : 6;
      var best = -1, bestScore = 1e12;
      for (var k = 0; k < ornaments.length; k++) {
        var o = ornaments[k];
        _proj.copy(o.disc.position).project(camera);
        var sx = rect.left + (_proj.x * 0.5 + 0.5) * rect.width;
        var sy = rect.top + (-_proj.y * 0.5 + 0.5) * rect.height;
        var dcam = camera.position.distanceTo(o.disc.position);
        var rpx = (o.hitR / (tanHalf * Math.max(1, dcam))) * (rect.height * 0.5) * (1 + 0.20 * o.hover) + pad;
        var dd = Math.hypot(clientX - sx, clientY - sy);
        if (dd <= rpx) {
          var score = dcam * 1000 + dd;
          if (score < bestScore) { bestScore = score; best = k; }
        }
      }
      return best;
    }

    function setHover(idx) {
      if (!state.interactive) idx = -1;
      if (state.hoverIdx === idx) return;
      state.hoverIdx = idx;
      if (state.interactive && !state.dragging) canvas.style.cursor = idx >= 0 ? 'pointer' : 'grab';
    }

    function updateParallax(e) {
      try {
        var rect = canvas.getBoundingClientRect();
        parTX = clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1);
        parTY = clamp(1 - ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2, -1, 1);
      } catch (err) {}
    }

    function spawnRipple(pos, rad) {
      var rp = null;
      for (var k = 0; k < ripples.length; k++) { if (!ripples[k].active) { rp = ripples[k]; break; } }
      if (!rp) rp = ripples[0];
      rp.active = true; rp.t = 0; rp.dur = 0.85; rp.rad = rad || 0.66;
      rp.sprite.position.copy(pos);
      rp.sprite.position.z += 0.3;
      rp.sprite.visible = true;
      rp.mat.opacity = 0.95;
    }

    function selectOrnament(idx) {
      if (!state.interactive) return;
      if (idx < 0 || idx >= ornaments.length) return;
      var o = ornaments[idx];
      o.pulse = 1;
      state.lastSelected = idx;
      state.selectedCount++;
      spawnRipple(o.disc.position, o.layout.rad);
      safeCall(onSelect, idx);
    }

    /* ---- pointer / wheel events ------------------------------------- */
    function onPointerDown(e) {
      if (!state.interactive) return;
      lastPointerType = e.pointerType || 'mouse';
      if (e.pointerType === 'mouse') {
        mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
      }
      if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
      pointerMap.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (pointerMap.size === 2) {
        var pts = [];
        pointerMap.forEach(function (p) { pts.push(p); });
        var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchState = { d0: Math.max(24, dist), zoom0: zoomTarget };
        dragState = null;
        state.dragging = false;
        state.rotVel = 0;
        setHover(-1);
        canvas.style.cursor = 'grabbing';
        return;
      }
      if (pointerMap.size > 1) return;
      dragState = {
        id: e.pointerId, x0: e.clientX, y0: e.clientY, lastX: e.clientX,
        lastT: nowMs(), startT: nowMs(), moved: false
      };
      if (e.pointerType === 'mouse') setHover(hitTest(e.clientX, e.clientY));
    }

    function onPointerMove(e) {
      if (!state.interactive) return;
      if (pointerMap.has(e.pointerId)) pointerMap.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.pointerType === 'mouse') {
        lastPointerType = 'mouse';
        mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
      }
      if (pinchState && pointerMap.size >= 2) {
        var pts = [];
        pointerMap.forEach(function (p) { pts.push(p); });
        var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        zoomTarget = clamp(pinchState.zoom0 * (pinchState.d0 / Math.max(1, dist)), 0.84, 1.15);
        return;
      }
      if (dragState && e.pointerId === dragState.id) {
        var tNow = nowMs();
        var totalDx = e.clientX - dragState.x0;
        var totalDy = e.clientY - dragState.y0;
        if (!dragState.moved && Math.hypot(totalDx, totalDy) > 7) {
          dragState.moved = true;
          state.dragging = true;
          state.idleTime = 0;
          setHover(-1);
          canvas.style.cursor = 'grabbing';
          parTX = 0; parTY = 0;
        }
        if (dragState.moved) {
          var dx = e.clientX - dragState.lastX;
          var dtm = Math.max(8, tNow - dragState.lastT);
          var dRot = dx * 0.0052;
          state.rotY += dRot;
          state.rotVel = clamp(0.55 * state.rotVel + 0.45 * (dRot / (dtm / 1000)), -3.2, 3.2);
          state.idleTime = 0;
          dragState.lastX = e.clientX;
          dragState.lastT = tNow;
        } else if (e.pointerType === 'mouse') {
          setHover(hitTest(e.clientX, e.clientY));
          updateParallax(e);
        }
        return;
      }
      if (e.pointerType === 'mouse') {
        setHover(hitTest(e.clientX, e.clientY));
        updateParallax(e);
      }
    }

    function endDragCommon(e) {
      pointerMap.delete(e.pointerId);
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    }

    function onPointerUp(e) {
      var hadPinch = !!pinchState;
      endDragCommon(e);
      if (hadPinch) {
        if (pointerMap.size < 2) pinchState = null;
        if (dragState && dragState.id === e.pointerId) dragState = null;
        state.dragging = false;
        if (state.interactive) {
          canvas.style.cursor = 'grab';
          if (e.pointerType === 'mouse') setHover(hitTest(e.clientX, e.clientY));
        }
        return;
      }
      if (dragState && dragState.id === e.pointerId) {
        var d = dragState;
        dragState = null;
        state.dragging = false;
        if (!state.interactive) { setHover(-1); return; }
        var movedFar = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
        var held = nowMs() - d.startT;
        if (!d.moved && held <= 750 && movedFar <= 9) {
          var idx = hitTest(e.clientX, e.clientY);
          if (idx >= 0) selectOrnament(idx);
        } else if (d.moved) {
          state.idleTime = 0;
        }
        if (!state.interactive) {
          setHover(-1);
          canvas.style.cursor = 'default';
          return;
        }
        if (e.pointerType === 'mouse') {
          setHover(hitTest(e.clientX, e.clientY));
          canvas.style.cursor = state.hoverIdx >= 0 ? 'pointer' : 'grab';
        } else {
          setHover(-1);
          canvas.style.cursor = 'grab';
        }
      }
    }

    function onPointerCancel(e) {
      endDragCommon(e);
      if (dragState && dragState.id === e.pointerId) { dragState = null; state.dragging = false; }
      if (pointerMap.size < 2) pinchState = null;
      if (state.interactive) { setHover(-1); canvas.style.cursor = 'grab'; }
    }

    function onPointerLeave(e) {
      if (e.pointerType === 'mouse') {
        mouse.inside = false;
        if (!dragState) { setHover(-1); parTX = 0; parTY = 0; }
      }
    }

    function onPointerEnter(e) {
      if (e.pointerType === 'mouse') {
        mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
      }
    }

    function onWheel(e) {
      if (!state.interactive) return;
      if (!e.deltaY) return;
      e.preventDefault();
      var dir = e.deltaY > 0 ? 1 : -1;
      zoomTarget = clamp(zoomTarget * (1 + dir * 0.055), 0.84, 1.15);
    }

    function onVisibility() {
      if (document.hidden) clock.last = 0;
      else clock.last = nowMs();
    }

    function onContextLost(e) {
      try { e.preventDefault(); } catch (err) {}
      state.contextLost = true;
    }
    function onContextRestored() {
      state.contextLost = false;
      clock.last = 0;
    }

    /* ---- lighting / mood helpers ------------------------------------ */
    function mixColorArr(out, idle, fin, m) {
      out[0] = lerp(idle[0], fin[0], m);
      out[1] = lerp(idle[1], fin[1], m);
      out[2] = lerp(idle[2], fin[2], m);
      return out;
    }

    function applyMoodColors(mm) {
      var k, arr;
      for (k = 0; k < garlands.mats.length; k++) {
        var gm = garlands.mats[k];
        gm.mat.color.setRGB(lerp(gm.idle[0], gm.finale[0], mm), lerp(gm.idle[1], gm.finale[1], mm), lerp(gm.idle[2], gm.finale[2], mm));
        gm.mat.opacity = gm.op * (1 + 0.22 * mm);
      }
      for (k = 0; k < ground.ringMats.length; k++) {
        var rm = ground.ringMats[k];
        rm.mat.color.setRGB(lerp(rm.idle[0], rm.finale[0], mm), lerp(rm.idle[1], rm.finale[1], mm), lerp(rm.idle[2], rm.finale[2], mm));
        rm.mat.opacity = rm.op * (1 + 0.16 * mm);
      }
      ground.baseGlowMat.color.setRGB(lerp(0.16, 0.82, mm), lerp(0.56, 0.40, mm), lerp(0.46, 0.34, mm));
      ground.baseGlowMat.opacity = 0.42 + 0.18 * mm;
      for (k = 0; k < hazes.length; k++) {
        var hz = hazes[k];
        hz.mat.color.setRGB(lerp(hz.idle[0], hz.fin[0], mm), lerp(hz.idle[1], hz.fin[1], mm), lerp(hz.idle[2], hz.fin[2], mm));
        hz.mat.opacity = hz.op * (1 + 0.18 * mm);
      }
      orbGlowMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.80, 0.69, mm), lerp(0.52, 0.57, mm));
      anchorGlowMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.82, 0.74, mm), lerp(0.54, 0.56, mm));
      hoverRingMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.88, 0.74, mm), lerp(0.65, 0.66, mm));
      threadMat.color.setRGB(lerp(0.95, 1.0, mm), lerp(0.80, 0.72, mm), lerp(0.52, 0.58, mm));
      crown.starMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.96, 0.82, mm), lerp(0.86, 0.74, mm));
      crown.coreMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.93, 0.84, mm), lerp(0.78, 0.74, mm));
      crown.flareMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.93, 0.82, mm), lerp(0.82, 0.76, mm));
      crown.haloMat.color.setRGB(lerp(1.0, 1.0, mm), lerp(0.86, 0.74, mm), lerp(0.62, 0.58, mm));
      for (k = 0; k < ripples.length; k++) {
        ripples[k].mat.color.setRGB(1.0, lerp(0.86, 0.72, mm), lerp(0.62, 0.62, mm));
      }
      for (k = 0; k < shooting.length; k++) {
        shooting[k].mat.color.setRGB(1.0, lerp(0.94, 0.84, mm), lerp(0.84, 0.78, mm));
      }
    }

    /* ---- shooting stars --------------------------------------------- */
    function ndcToWorldZ(nx, ny, zPlane, out) {
      out.set(nx, ny, 0.5).unproject(camera);
      var dz = out.z - camera.position.z;
      var tt = dz !== 0 ? (zPlane - camera.position.z) / dz : 1;
      out.set(
        camera.position.x + (out.x - camera.position.x) * tt,
        camera.position.y + (out.y - camera.position.y) * tt,
        zPlane
      );
      return out;
    }

    function spawnShootingStar() {
      var slot = null;
      for (var k = 0; k < shooting.length; k++) { if (!shooting[k].active) { slot = shooting[k]; break; } }
      if (!slot) return false;
      var sx = rr(Math.random, -0.88, -0.28);
      var sy = rr(Math.random, 0.34, 0.86);
      var ex = sx + rr(Math.random, 0.30, 0.58);
      var ey = sy - rr(Math.random, 0.16, 0.34);
      ndcToWorldZ(sx, sy, -17, slot.from);
      ndcToWorldZ(ex, ey, -17, slot.to);
      var dxPx = (ex - sx) * W * 0.5;
      var dyPx = -(ey - sy) * H * 0.5;
      slot.sprite.material.rotation = Math.atan2(dyPx, dxPx);
      var len = slot.from.distanceTo(slot.to);
      slot.sprite.scale.set(len, Math.max(0.34, len * 0.14), 1);
      slot.sprite.position.copy(slot.from);
      slot.sprite.visible = true;
      slot.active = true;
      slot.t = 0;
      slot.dur = rr(Math.random, 0.9, 1.35);
      slot.mat.opacity = 0;
      return true;
    }

    /* ---- main tick -------------------------------------------------- */
    function tick(dt) {
      state.elapsed += dt;
      var t = state.elapsed;
      U.time.value = t;

      // fps meter + gentle adaptive resolution for slow devices
      state.frameAcc += dt;
      state.frameCount++;
      if (state.frameAcc >= 1.25) {
        state.fps = state.frameCount / state.frameAcc;
        state.frameAcc = 0;
        state.frameCount = 0;
        if (allowAdaptive && state.fps < 34) {
          state.slowStreak++;
          if (state.slowStreak >= 2 && state.adaptiveDpr > 1.02) {
            state.adaptiveDpr = Math.max(1, state.adaptiveDpr * 0.72);
            state.slowStreak = 0;
            applyViewport();
          }
        } else {
          state.slowStreak = 0;
        }
      }

      // mood transition
      state.moodMix = damp(state.moodMix, state.moodTarget, 1.7, dt);
      U.mood.value = state.moodMix;
      state.heartReveal = damp(state.heartReveal, state.moodTarget, state.moodTarget > 0.5 ? 1.05 : 2.2, dt);
      U.reveal.value = state.heartReveal;
      var mm = state.moodMix;

      // fireworks clock + ground ripple
      var fwT = state.elapsed - state.fireT0;
      U.burstT.value = (fwT >= 0 && fwT < 2.6) ? fwT : 99;
      state.burstBoost = (fwT >= 0 && fwT < 3.2) ? Math.exp(-fwT * 1.7) : 0;
      U.boost.value = state.burstBoost;
      if (fwT >= 0 && fwT <= 3.6) {
        fireworks.fwTime.value = fwT;
        fireworks.heartPts.visible = true;
        fireworks.goldPts.visible = true;
        var f1 = clamp(fwT / 0.8, 0, 1);
        var fo = Math.pow(1 - f1, 2.2) * clamp(fwT / 0.04, 0, 1);
        if (f1 >= 1) {
          fireworks.flashGlow.visible = false;
          fireworks.flashFlare.visible = false;
        } else {
          fireworks.flashGlow.visible = true;
          fireworks.flashFlare.visible = true;
          var sc1 = 1.5 + 8.0 * f1;
          var sc2 = 2.0 + 9.5 * f1;
          fireworks.flashGlow.scale.set(sc1, sc1, 1);
          fireworks.flashFlare.scale.set(sc2, sc2, 1);
          fireworks.flashGlowMat.opacity = 0.9 * fo;
          fireworks.flashFlareMat.opacity = 0.95 * fo;
        }
      } else if (fwT > 3.6 && fireworks.heartPts.visible) {
        fireworks.heartPts.visible = false;
        fireworks.goldPts.visible = false;
        fireworks.flashGlow.visible = false;
        fireworks.flashFlare.visible = false;
        fireworks.fwTime.value = 99;
      }

      applyMoodColors(mm);
      snow.mat.uniforms.uAlpha.value = 0.66 - 0.07 * mm;

      // rotation: dragging 鈫?direct; otherwise inertia + slow auto orbit
      if (!state.dragging) {
        state.rotY += state.rotVel * dt;
        state.rotVel *= Math.exp(-dt * 2.35);
        if (Math.abs(state.rotVel) < 0.002) state.rotVel = 0;
        state.idleTime += dt;
        if (state.idleTime > 1.2 && Math.abs(state.rotVel) < 0.18) {
          state.rotY += (reduced ? 0.022 : (0.074 + 0.028 * mm)) * dt;
        }
      }
      treeGroup.rotation.y = state.rotY;

      // camera parallax + zoom
      if (!state.interactive) { parTX = 0; parTY = 0; }
      zoom = damp(zoom, zoomTarget, 6.0, dt);
      parX = damp(parX, parTX, 3.0, dt);
      parY = damp(parY, parTY, 3.0, dt);
      applyCamera();

      // crown animation
      crown.group.position.y = STAR_Y + Math.sin(t * 0.8) * 0.05;
      crown.group.rotation.y = t * 0.30;
      var starPulse = 1 + 0.05 * Math.sin(t * 1.7) + 0.04 * state.burstBoost;
      crown.mesh.scale.setScalar(starPulse);
      crown.core.rotation.y = -t * 0.75;
      crown.core.rotation.x = t * 0.42;
      var fl = 0.94 + 0.10 * Math.sin(t * 1.3) + 0.14 * state.burstBoost;
      crown.flare.scale.set(3.6 * fl, 3.6 * fl, 1);
      crown.flareMat.opacity = 0.86 + 0.08 * Math.sin(t * 2.1);
      var hl = 0.95 + 0.08 * Math.sin(t * 0.9) + 0.10 * mm;
      crown.halo.scale.set(2.2 * hl, 2.2 * hl, 1);
      crown.haloMat.opacity = 0.38 + 0.18 * mm;

      // ornaments: pendulum sway 鈫?world position 鈫?billboard
      var oi, o;
      for (oi = 0; oi < ornaments.length; oi++) {
        o = ornaments[oi];
        var sw = t * o.swaySpeed + o.phase;
        var amp = 1 + 0.3 * Math.sin(t * 0.33 + o.phase * 2.0);
        o.pivot.rotation.x = Math.sin(sw) * o.ampX * amp * swayF;
        o.pivot.rotation.z = Math.sin(sw * 0.83 + o.phase * 1.3) * o.ampZ * amp * swayF;
      }
      treeGroup.updateMatrixWorld(true);

      // hover follows moving ornaments when the mouse is still
      if (state.interactive && mouse.inside && lastPointerType === 'mouse' && !dragState && !pinchState) {
        setHover(hitTest(mouse.x, mouse.y));
      }

      for (oi = 0; oi < ornaments.length; oi++) {
        o = ornaments[oi];
        o.pivot.localToWorld(_endV.copy(o.end));
        o.world.copy(_endV);
        o.disc.position.copy(_endV);
        o.disc.quaternion.copy(camera.quaternion);
        o.hover = damp(o.hover, state.hoverIdx === oi ? 1 : 0, 12, dt);
        o.pulse *= Math.exp(-dt * 4.4);
        if (o.pulse < 0.002) o.pulse = 0;
        var sc = 1 + 0.20 * o.hover + 0.30 * o.pulse + 0.010 * Math.sin(t * 1.0 + o.phase);
        o.disc.scale.setScalar(o.planeSize * sc);
        o.disc.renderOrder = state.hoverIdx === oi ? 22 : 20;
        o.glow.position.copy(_endV);
        o.glow.position.z += 0.04;
        var gs = o.layout.rad * 4.8 * (1 + 0.18 * o.hover + 0.34 * o.pulse);
        o.glow.scale.set(gs, gs, 1);
        var ringOn = o.hover > 0.03 || o.pulse > 0.05;
        o.hoverRing.visible = ringOn;
        if (ringOn) {
          o.hoverRing.position.copy(_endV);
          o.hoverRing.position.z += 0.05;
          var rs = o.layout.rad * (4.2 + 2.8 * o.pulse) * (0.95 + 0.06 * o.hover);
          o.hoverRing.scale.set(rs, rs, 1);
        }
        var ag = 0.30 + 0.07 * Math.sin(t * 1.5 + o.phase * 2.0) + 0.10 * o.hover;
        o.anchorGlow.scale.set(ag, ag, 1);
      }

      // ripples
      for (var rk = 0; rk < ripples.length; rk++) {
        var rp = ripples[rk];
        if (!rp.active) continue;
        rp.t += dt;
        var ru = rp.t / rp.dur;
        if (ru >= 1) {
          rp.active = false;
          rp.sprite.visible = false;
          continue;
        }
        var rsc = rp.rad * (4.4 + 9.6 * ru);
        rp.sprite.scale.set(rsc, rsc, 1);
        rp.mat.opacity = Math.pow(1 - ru, 1.7) * 0.95;
      }

      // shooting stars
      if (t > nextShoot && !reduced) {
        if (spawnShootingStar()) {
          nextShoot = t + (mm > 0.5 ? rr(Math.random, 2.4, 5.2) : rr(Math.random, 5.2, 9.4));
        } else {
          nextShoot = t + 0.8;
        }
      } else if (reduced && t > nextShoot) {
        nextShoot = t + 16;
      }
      for (var sk = 0; sk < shooting.length; sk++) {
        var sh = shooting[sk];
        if (!sh.active) continue;
        sh.t += dt;
        var su = sh.t / sh.dur;
        if (su >= 1) {
          sh.active = false;
          sh.sprite.visible = false;
          continue;
        }
        sh.sprite.position.lerpVectors(sh.from, sh.to, su);
        sh.mat.opacity = Math.pow(Math.sin(Math.PI * su), 0.75) * 0.95;
      }

      renderer.render(scene, camera);
    }

    function frame(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(frame);
      if (state.contextLost) return;
      var tNow = now || nowMs();
      var dt = (tNow - clock.last) / 1000;
      clock.last = tNow;
      if (!(dt > 0)) dt = 0.016;
      if (dt > 0.1) dt = 0.1;
      tick(dt);
    }

    /* ---- controller methods ----------------------------------------- */
    function setInteractive(v) {
      v = v !== false;
      if (state.interactive === v) return;
      state.interactive = v;
      if (!v) {
        if (dragState) {
          try { canvas.releasePointerCapture(dragState.id); } catch (e) {}
        }
        dragState = null;
        pinchState = null;
        pointerMap.clear();
        state.dragging = false;
        state.rotVel = 0;
        setHover(-1);
        parTX = 0; parTY = 0;
        canvas.style.cursor = 'default';
      } else {
        lastPointerType = 'mouse';
        canvas.style.cursor = 'grab';
        if (mouse.inside) setHover(hitTest(mouse.x, mouse.y));
      }
    }

    function setMood(mood) {
      state.mood = (mood === 'finale') ? 'finale' : 'idle';
      state.moodTarget = state.mood === 'finale' ? 1 : 0;
    }

    function celebrate() {
      state.fireT0 = state.elapsed + 0.02;
      state.celebrateCount++;
      state.burstBoost = 1;
      fireworks.fwTime.value = 0;
      fireworks.heartPts.visible = true;
      fireworks.goldPts.visible = true;
      fireworks.flashGlow.visible = true;
      fireworks.flashFlare.visible = true;
      fireworks.flashGlowMat.opacity = 0;
      fireworks.flashFlareMat.opacity = 0;
      fireworks.flashGlow.scale.set(1.5, 1.5, 1);
      fireworks.flashFlare.scale.set(2.0, 2.0, 1);
    }

    function getScreenState() {
      camera.updateMatrixWorld(true);
      var rect = canvas.getBoundingClientRect();
      var tanHalf = Math.tan(camera.fov * Math.PI / 360);
      var arr = [];
      for (var k = 0; k < ornaments.length; k++) {
        var o = ornaments[k];
        _proj.copy(o.disc.position).project(camera);
        var x = rect.left + (_proj.x * 0.5 + 0.5) * rect.width;
        var y = rect.top + (-_proj.y * 0.5 + 0.5) * rect.height;
        var dcam = camera.position.distanceTo(o.disc.position);
        var rpx = (o.hitR / (tanHalf * Math.max(1, dcam))) * (rect.height * 0.5);
        arr.push({
          index: k, type: o.layout.video ? 'video' : 'photo',
          x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10,
          radius: Math.round(rpx * 10) / 10,
          ndcX: Math.round(_proj.x * 1000) / 1000, ndcY: Math.round(_proj.y * 1000) / 1000,
          depth: Math.round(dcam * 100) / 100,
          front: Math.sin(o.layout.theta + state.rotY) > 0,
          hover: Math.round(o.hover * 100) / 100,
          scale: Math.round(o.disc.scale.x / o.planeSize * 100) / 100,
          visible: !!o.disc.visible
        });
      }
      return {
        width: W, height: H,
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        rotationY: state.rotY,
        rotationVel: state.rotVel,
        mood: state.mood,
        moodMix: Math.round(state.moodMix * 1000) / 1000,
        heartReveal: Math.round(state.heartReveal * 1000) / 1000,
        interactive: state.interactive,
        hoverIndex: state.hoverIdx,
        lastSelected: state.lastSelected,
        selectCount: state.selectedCount,
        elapsed: Math.round(state.elapsed * 100) / 100,
        fps: Math.round(state.fps * 10) / 10,
        dpr: renderer.getPixelRatio(),
        tier: quality.tier,
        reducedMotion: reduced,
        counts: {
          foliage: quality.foliage, sparkle: quality.sparkle, bulbs: quality.bulbs,
          farStars: quality.farStars, brightStars: quality.brightStars,
          snow: quality.snow, dust: quality.dust, fireflies: quality.fireflies,
          hearts: quality.hearts, fwHeart: quality.fwHeart, fwGold: quality.fwGold,
          ornaments: ornaments.length
        },
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        zoom: Math.round((1 / zoom) * 1000) / 1000,
        celebrating: fwTActive(),
        ornaments: arr
      };
    }

    function fwTActive() {
      var fwT = state.elapsed - state.fireT0;
      return fwT >= 0 && fwT < 3.6;
    }

    /* ---- listeners --------------------------------------------------- */
    function bindEvents() {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerCancel);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('pointerenter', onPointerEnter);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('webglcontextlost', onContextLost, false);
      canvas.addEventListener('webglcontextrestored', onContextRestored, false);
      window.addEventListener('resize', scheduleResize);
      window.addEventListener('orientationchange', scheduleResize);
      document.addEventListener('visibilitychange', onVisibility);
      if (typeof ResizeObserver !== 'undefined') {
        try {
          resizeObs = new ResizeObserver(function () { scheduleResize(); });
          resizeObs.observe(canvas);
        } catch (e) { resizeObs = null; }
      }
    }

    function unbindEvents() {
      try {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('pointerenter', onPointerEnter);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
        window.removeEventListener('resize', scheduleResize);
        window.removeEventListener('orientationchange', scheduleResize);
        document.removeEventListener('visibilitychange', onVisibility);
      } catch (e) {}
      try { if (resizeObs) resizeObs.disconnect(); } catch (e) {}
      resizeObs = null;
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      try { cancelAnimationFrame(rafId); } catch (e) {}
      try { if (resizeRaf) cancelAnimationFrame(resizeRaf); } catch (e) {}
      unbindEvents();
      var mats = [], geos = [], texs = [];
      function pushUnique(arr, v) { if (v && arr.indexOf(v) === -1) arr.push(v); }
      try {
        scene.traverse(function (obj) {
          if (obj.geometry) pushUnique(geos, obj.geometry);
          if (obj.material) {
            var ms = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (var k = 0; k < ms.length; k++) {
              var m = ms[k];
              if (!m) continue;
              pushUnique(mats, m);
              for (var key in m) {
                if (m.hasOwnProperty(key) && m[key] && m[key].isTexture) pushUnique(texs, m[key]);
              }
              if (m.uniforms) {
                for (var uk in m.uniforms) {
                  if (m.uniforms[uk] && m.uniforms[uk].value && m.uniforms[uk].value.isTexture) pushUnique(texs, m.uniforms[uk].value);
                }
              }
            }
          }
        });
      } catch (e) {}
      for (var ti = 0; ti < textures.length; ti++) pushUnique(texs, textures[ti]);
      for (var a = 0; a < texs.length; a++) { try { texs[a].dispose(); } catch (e) {} }
      for (var b = 0; b < mats.length; b++) { try { mats[b].dispose(); } catch (e) {} }
      for (var c = 0; c < geos.length; c++) { try { geos[c].dispose(); } catch (e) {} }
      try { renderer.dispose(); } catch (e) {}
      try { renderer.forceContextLoss(); } catch (e) {}
      try {
        canvas.style.cursor = '';
        canvas.style.touchAction = prevTouchAction || '';
        canvas.style.webkitUserSelect = '';
        canvas.style.userSelect = '';
      } catch (e) {}
      ornaments.length = 0;
      pointerMap.clear();
      scene = null;
    }

    /* ---- initialise -------------------------------------------------- */
    try {
      canvas.style.touchAction = 'none';
      canvas.style.webkitUserSelect = 'none';
      canvas.style.userSelect = 'none';
      canvas.style.cursor = 'grab';

      bindEvents();
      applyViewport();
      progress(0.10);

      // let the loading UI paint before the image batch starts
      await new Promise(function (res) { setTimeout(res, 0); });

      var n = list.length;
      var imgs = new Array(n);
      var imgCache = {};
      var doneCount = 0;
      var jobs = [];
      for (var li = 0; li < n; li++) {
        (function (idx) {
          var m = list[idx] || {};
          var url = m.thumb || m.poster || m.src || '';
          var key = url || ('__missing_' + idx);
          if (!imgCache[key]) imgCache[key] = loadImage(url, 5200);
          jobs.push(imgCache[key].then(function (img) {
            imgs[idx] = img;
            doneCount++;
            progress(0.12 + 0.74 * (doneCount / Math.max(1, n)));
          }));
        })(li);
      }
      if (n > 0) await Promise.all(jobs);
      if (disposed) return null;

      buildOrnaments(imgs);
      progress(0.90);

      // first synchronous frame (also positions ornaments before returning)
      state.elapsed = 0;
      tick(0.016);
      clock.last = nowMs();
      rafId = requestAnimationFrame(frame);
      progress(1);

      var controller = {
        setInteractive: setInteractive,
        setMood: setMood,
        celebrate: celebrate,
        dispose: dispose,
        getScreenState: getScreenState,
        canvas: canvas
      };
      return controller;
    } catch (err) {
      try { dispose(); } catch (e) {}
      safeCall(onError, err);
      throw err;
    }
  }

  /* expose */
  /* expose */
  window.createLoveTreeScene = createLoveTreeScene;
  window.__LoveTreeInternals = { TREE: TREE };
})();
