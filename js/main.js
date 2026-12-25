/* ============================================================================
 * Our Christmas Tree · UI / interaction / 2D fireworks
 * Consumes: window.MEMORIES, window.LOVE_CONFIG, window.THREE,
 *           window.createLoveTreeScene({canvas, memories, onSelect, onProgress, onError})
 * ========================================================================== */
(function () {
  'use strict';

  /* ==========================================================================
   * 0. Defaults (fallbacks only — window.LOVE_CONFIG always wins)
   * ======================================================================== */
  var DEFAULTS = {
    to: '我最喜欢的你',
    from: '永远偏爱你的我',
    dateLabel: '2026.12.25',
    year: '2026',
    siteTitle: '给你的一棵圣诞树 · Merry Christmas',
    loading: {
      line: '正在为你点亮星星',
      note: '把 20 个瞬间挂到树上，需要一点点时间。'
    },
    intro: {
      eyebrow: 'MERRY CHRISTMAS · 2026',
      title: '给你的一棵圣诞树',
      script: 'Merry Christmas, my love',
      subtitle: '20 个关于你的瞬间，被我挂成了一整棵会发光的树。',
      giftHint: '这是一份，只为你准备的圣诞礼物',
      button: '轻触，拆开我的心意',
      soundHint: '建议开启声音，慢慢看 ♪',
      tiny: 'A LITTLE GIFT, A WHOLE LOT OF LOVE'
    },
    hud: {
      topLeft: 'TO 我最喜欢的你',
      title: 'Merry Christmas',
      titleSub: 'to my one and only',
      hint: '轻触树上的星星，打开我们的回忆',
      dragHint: '拖动，旋转这片星河',
      progress: '已点亮 {viewed} / {total}',
      progressZero: '20 颗星，等你去点亮',
      progressAll: '20 颗星，都亮了',
      allMemories: '全部回忆',
      wish: '点亮心愿 ♥',
      wishShort: '有一句话想对你说',
      footer: '愿这一树星光，都落在你身上。',
      soundOn: '音乐已开启',
      soundOff: '音乐已关闭',
      tip: '每颗星里，都藏着一个你。'
    },
    viewer: {
      eyebrow: 'OUR MEMORY',
      starOf: '第 {n} 颗星',
      photoLabel: 'PHOTO',
      videoLabel: 'VIDEO',
      swipeHint: '左右滑动 · 翻阅我们的星星',
      prev: '上一颗',
      next: '下一颗',
      close: '回到圣诞树',
      closeShort: '关闭',
      play: '播放这段回忆',
      pause: '暂停',
      playedAll: '20 颗星，都亮了。',
      playedAllCta: '现在，可以听听我的心愿吗？',
      playedAllAction: '拆开心愿',
      toastOpened: '已点亮第 {n} 颗星',
      videoUnsupported: '这段视频暂时播不了，换一颗星星看看吧。',
      photoMissing: '这张照片暂时走丢了，换一颗星星看看吧。'
    },
    gallery: {
      eyebrow: 'OUR 20 MOMENTS',
      title: '我们的二十个瞬间',
      sub: '7 张照片 · 13 段视频，每一帧都是你。',
      photoCount: '{count} 张照片',
      videoCount: '{count} 段视频',
      hint: '点任意一颗星，打开那一刻',
      close: '回到圣诞树',
      cta: '翻完了？听听我的心愿 ♥',
      viewed: '已点亮 {viewed} / {total}',
      empty: '回忆正在赶来的路上，稍等片刻。'
    },
    finale: {
      eyebrow: 'A SECRET WISH',
      entry: '有一句话，我在心里练习了很多遍。',
      entrySub: '可以，给我一点勇气吗？',
      entryButton: '我准备好了',
      letterTitle: '亲爱的你：',
      letterLines: [
        '遇见你以后，我开始偷偷期待每一个节日。',
        '今年的圣诞愿望，不是礼物，也不是雪，',
        '而是——以后每一个圣诞节，身边都有你。'
      ],
      questionPre: '所以，可以让我有幸，',
      question: '你愿意，做我的女朋友吗？',
      questionSub: '不是一时兴起，是想了很久、很认真的那种喜欢。',
      yes: '我愿意 ♡',
      no: '让我再想想',
      noReplyTitle: '没关系，我等你。',
      noReplyBody: '等你想好了，这个按钮会一直在这里。',
      noReplySmall: '毕竟，我已经等了这么久，不差这一小会儿。',
      yesEyebrow: 'SHE SAID YES ♡',
      yesTitle: '谢谢你，愿意',
      yesBody: '从今天起，每一个下雪的日子，都有我陪你把圣诞过成童话。',
      yesBody2: '往后的每一个圣诞，都请多指教。',
      yesDate: '2026.12.25 · 我们的第一个圣诞',
      yesSignature: '永远偏爱你的我',
      replay: '再看一遍我们的回忆',
      stay: '就停在这一刻',
      close: '回到圣诞树',
      small: '不管答案是什么，这棵树都只为你亮着。',
      merry: '圣诞快乐，我的女孩。'
    },
    share: {
      aria: '分享这份心意',
      message: '点右上角 ··· 就能把这份心意分享出去啦',
      copied: '链接已复制，去分享给那个特别的人吧。'
    },
    fallback: {
      title: '你的浏览器没有点亮 3D 魔法',
      body: '没关系，我们的回忆依然在这里闪闪发光。',
      action: '打开我们的二十个瞬间'
    },
    music: { defaultOn: true }
  };

  /* ==========================================================================
   * 1. Small utilities
   * ======================================================================== */
  function isPlain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  function mergeDeep(base, over) {
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!isPlain(over)) return out;
    Object.keys(over).forEach(function (k) {
      var b = out[k], o = over[k];
      if (o === undefined) return;
      if (isPlain(b) && isPlain(o)) out[k] = mergeDeep(b, o);
      else if (Array.isArray(o)) out[k] = o.slice();
      else out[k] = o;
    });
    return out;
  }

  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fmt(str, map) {
    if (typeof str !== 'string') return '';
    return str.replace(/\{(\w+)\}/g, function (m, k) { return map && map[k] != null ? map[k] : m; });
  }
  function getPath(obj, path) {
    var parts = String(path).split('.'), cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function escAttr(s) { return escHtml(s); }
  function formatDuration(sec) {
    if (sec == null || !isFinite(Number(sec))) return '';
    var total = Math.max(0, Math.round(Number(sec)));
    var m = Math.floor(total / 60), s = total % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function motionReduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function focusEl(el) {
    if (!el || !el.focus) return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} }
  }
  function seedRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cleanParam(v) {
    if (!v) return '';
    var s = String(v).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
    var chars = Array.from(s);
    if (chars.length > 28) chars = chars.slice(0, 28);
    return chars.join('');
  }
  function safeCall(fn) {
    try { return fn(); } catch (e) { console.warn('[xmas]', e); }
  }

  /* ==========================================================================
   * 2. Config resolution + URL personalisation
   * ======================================================================== */
  var qs;
  try { qs = new URLSearchParams(window.location.search || ''); } catch (e) { qs = null; }
  function q(name) { return qs ? qs.get(name) : null; }

  var PARAM = {
    stub: q('stub') === '1',
    fail: q('fallback') === '1' || q('no3d') === '1',
    reset: q('reset') === '1',
    to: cleanParam(q('to') || ''),
    from: cleanParam(q('from') || '')
  };

  var RAW_CONFIG = (window.LOVE_CONFIG && typeof window.LOVE_CONFIG === 'object') ? window.LOVE_CONFIG : {};
  var UI = mergeDeep(DEFAULTS, RAW_CONFIG);
  var ORIG_TO = (typeof RAW_CONFIG.to === 'string' && RAW_CONFIG.to) ? RAW_CONFIG.to : DEFAULTS.to;
  var ORIG_FROM = (typeof RAW_CONFIG.from === 'string' && RAW_CONFIG.from) ? RAW_CONFIG.from : DEFAULTS.from;

  if (PARAM.to) UI.to = PARAM.to;
  if (PARAM.from) UI.from = PARAM.from;

  (function personaliseTree(node) {
    if (typeof node === 'string') {
      var s = node;
      if (PARAM.to && ORIG_TO) s = s.split(ORIG_TO).join(UI.to);
      if (PARAM.from && ORIG_FROM) s = s.split(ORIG_FROM).join(UI.from);
      return s;
    }
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) node[i] = personaliseTree(node[i]);
      return node;
    }
    if (isPlain(node)) {
      Object.keys(node).forEach(function (k) { node[k] = personaliseTree(node[k]); });
      return node;
    }
    return node;
  })(UI);

  (function updateDocumentMeta() {
    var base = UI.siteTitle || ((UI.intro && UI.intro.title) || 'Our Christmas Tree');
    var title = PARAM.to ? (((UI.intro && UI.intro.title) ? UI.intro.title + ' · To ' + UI.to : base + ' · To ' + UI.to)) : base;
    document.title = title;
    var ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);
    var desc = (UI.intro && UI.intro.subtitle) || '';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && desc) metaDesc.setAttribute('content', desc + ' ' + ((UI.intro && UI.intro.giftHint) || ''));
    var ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && desc) ogDesc.setAttribute('content', desc);
  })();

  /* ==========================================================================
   * 3. Data, state, DOM refs
   * ======================================================================== */
  var MEMORIES = (Array.isArray(window.MEMORIES) ? window.MEMORIES : []).filter(function (m) {
    return m && typeof m === 'object' && m.src;
  });
  var TOTAL = MEMORIES.length || 20;

  var LS_VIEWED = 'ourChristmasTree.viewed.v1';
  var LS_MUSIC = 'ourChristmasTree.music.v1';

  var state = {
    phase: 'loading',
    entered: false,
    scene: null,
    sceneReady: false,
    sceneFailed: false,
    scenePending: false,
    stub: PARAM.stub,
    forceFail: PARAM.fail,
    viewed: {},
    viewedCount: 0,
    viewerOpen: false,
    viewerIndex: -1,
    viewerFrom: 'main',
    galleryOpen: false,
    galleryBuilt: false,
    finaleOpen: false,
    finaleVisited: false,
    answeredYes: false,
    declined: false,
    finaleStep: 'entry',
    videoPlaying: false,
    videoToken: 0,
    videoUserPaused: false,
    photoToken: 0,
    musicOn: true,
    musicAvailable: true,
    bgmPlaying: false,
    yesSound: null,
    loadingDone: false,
    fpBusy: false
  };

  var loading = { p: 0.06, creepTimer: null, finishTimer: null };
  var letterTimers = [];
  var celebrateTimers = [];
  var viewerTimers = [];
  var toastTimer = null;
  var celebrateLingerTimer = null;
  var bgm = null;
  var audioCtx = null;
  var fx = null;
  var progressDots = [];
  var stubOrbs = [];
  var focusBeforeGallery = null;
  var focusBeforeViewer = null;
  var focusBeforeFinale = null;

  var dom = {
    app: $('app'),
    sceneCanvas: $('scene-canvas'),
    fxCanvas: $('fx-canvas'),
    stubScene: $('stub-scene'),
    stubSvg: $('stub-svg'),
    stubOrbs: $('stub-orbs'),
    stubTree: $('stub-tree'),
    ambientStars: $('ambient-stars'),
    introStars: $('intro-stars'),
    loadingStars: $('loading-stars'),

    mainHud: $('main-hud'),
    hudTo: $('hud-to'),
    hudProgress: $('hud-progress'),
    hudProgressText: $('hud-progress-text'),
    progressDots: $('progress-dots'),
    hudDrag: $('hud-drag'),
    allBtn: $('all-btn'),
    allBtnCount: $('all-btn-count'),
    wishBtn: $('wish-btn'),
    shareBtn: $('share-btn'),
    musicBtn: $('music-btn'),
    allviewed: $('allviewed'),
    allviewedBtn: $('allviewed-btn'),
    fallbackCard: $('fallback-card'),
    fallbackBtn: $('fallback-btn'),

    loadingLayer: $('loading-layer'),
    loadingRingFg: $('loading-ring-fg'),
    loadingFill: $('loading-fill'),
    loadingPct: $('loading-pct'),
    loadingBar: $('loading-bar'),

    introLayer: $('intro-layer'),
    enterBtn: $('enter-btn'),

    galleryLayer: $('gallery-layer'),
    galleryBody: $('gallery-body'),
    galleryGrid: $('gallery-grid'),
    galleryEmpty: $('gallery-empty'),
    galleryClose: $('gallery-close'),
    galleryBack: $('gallery-back'),
    galleryCta: $('gallery-cta'),
    galleryPhotoCount: $('gallery-photo-count'),
    galleryVideoCount: $('gallery-video-count'),
    galleryViewed: $('gallery-viewed'),

    viewerLayer: $('viewer-layer'),
    viewerPanel: $('viewer-panel'),
    viewerClose: $('viewer-close'),
    viewerStar: $('viewer-star'),
    viewerFrac: $('viewer-frac'),
    viewerStage: $('viewer-stage'),
    mediaShell: $('media-shell'),
    photoShell: $('photo-shell'),
    viewerImg: $('viewer-img'),
    photoLoader: $('photo-loader'),
    photoError: $('photo-error'),
    videoShell: $('video-shell'),
    viewerVideo: $('viewer-video'),
    videoVeil: $('video-veil'),
    videoPlay: $('video-play'),
    viewerType: $('viewer-type'),
    viewerSeen: $('viewer-seen'),
    viewerTitle: $('viewer-title'),
    viewerCaption: $('viewer-caption'),
    viewerAllviewed: $('viewer-allviewed'),
    viewerAllviewedBtn: $('viewer-allviewed-btn'),
    viewerErrorNote: $('viewer-error-note'),
    viewerPrev: $('viewer-prev'),
    viewerNext: $('viewer-next'),
    viewerBackTree: $('viewer-back-tree'),

    finaleBackdrop: $('finale-backdrop'),
    finaleLayer: $('finale-layer'),
    finaleClose: $('finale-close'),
    finaleScroll: $('finale-scroll'),
    finaleLive: $('finale-live'),
    finaleBegin: $('finale-begin'),
    finaleToEntry: $('finale-to-entry'),
    finaleToLetter: $('finale-to-letter'),
    letterCard: $('letter-card'),
    letterLines: $('letter-lines'),
    letterQuestion: $('letter-question'),
    letterReply: $('letter-reply'),
    letterActions: $('letter-actions'),
    finaleYes: $('finale-yes'),
    finaleNo: $('finale-no'),
    finaleTitle: $('finale-title'),
    finaleTitleEntry: $('finale-title-entry'),
    successCard: $('success-card'),
    successTitle: $('success-title'),
    successReplay: $('success-replay'),
    successStay: $('success-stay'),
    successBack: $('success-back'),

    toast: $('toast')
  };

  /* ==========================================================================
   * 4. Copy binding
   * ======================================================================== */
  function renderLetterLines() {
    if (!dom.letterLines) return;
    var lines = Array.isArray(UI.finale.letterLines) ? UI.finale.letterLines : DEFAULTS.finale.letterLines;
    dom.letterLines.innerHTML = '';
    lines.forEach(function (line, i) {
      var p = document.createElement('p');
      p.className = 'letter-line';
      p.setAttribute('data-copy', 'finale.letterLines.' + i);
      p.textContent = line;
      dom.letterLines.appendChild(p);
    });
  }

  function bindCopy() {
    $$('[data-copy]').forEach(function (node) {
      var v = getPath(UI, node.getAttribute('data-copy'));
      if (typeof v === 'string') node.textContent = v;
      else if (typeof v === 'number') node.textContent = String(v);
    });
    $$('[data-aria-copy]').forEach(function (node) {
      var v = getPath(UI, node.getAttribute('data-aria-copy'));
      if (typeof v === 'string' && v) node.setAttribute('aria-label', v);
    });
    if (dom.finaleToEntry) dom.finaleToEntry.textContent = UI.to;
    if (dom.finaleToLetter) dom.finaleToLetter.textContent = UI.to;
    // optional sound state / music button labels
    updateMusicButton();
  }

  /* ==========================================================================
   * 5. Persistence
   * ======================================================================== */
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  function loadStoredState() {
    if (PARAM.reset) {
      lsSet(LS_VIEWED, '[]');
      lsSet(LS_MUSIC, '');
    }
    state.viewed = {};
    state.viewedCount = 0;
    var raw = lsGet(LS_VIEWED);
    var arr = [];
    try { arr = JSON.parse(raw || '[]'); } catch (e) { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    arr.forEach(function (v) {
      var idx = -1;
      if (typeof v === 'number') idx = v;
      else if (typeof v === 'string') {
        idx = MEMORIES.findIndex(function (m) { return m.id === v; });
      }
      if (idx >= 0 && idx < MEMORIES.length && Math.floor(idx) === idx) {
        state.viewed[idx] = true;
      }
    });
    state.viewedCount = Object.keys(state.viewed).length;

    state.musicOn = UI.music && UI.music.defaultOn !== false;
    var savedMusic = lsGet(LS_MUSIC);
    if (!PARAM.reset && (savedMusic === '0' || savedMusic === '1')) state.musicOn = savedMusic === '1';
  }

  function saveViewed() {
    var ids = [];
    for (var i = 0; i < MEMORIES.length; i++) if (state.viewed[i]) ids.push(i);
    state.viewedCount = ids.length;
    lsSet(LS_VIEWED, JSON.stringify(ids));
  }

  function isViewed(i) { return !!state.viewed[i]; }
  function allViewed() { return MEMORIES.length > 0 && state.viewedCount >= MEMORIES.length; }

  /* ==========================================================================
   * 6. Toast
   * ======================================================================== */
  function toast(msg, ms) {
    if (!msg || !dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.classList.add('is-shown');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { dom.toast.classList.remove('is-shown'); }, ms || 2400);
  }

  /* ==========================================================================
   * 7. 2D fireworks / petals engine
   * ======================================================================== */
  function FxEngine(canvas) {
    this.canvas = canvas;
    this.ctx = null;
    try { this.ctx = canvas ? canvas.getContext('2d') : null; } catch (e) { this.ctx = null; }
    this.ok = !!this.ctx;
    this.w = 0; this.h = 0; this.dpr = 1;
    this.parts = [];
    this.petals = [];
    this.sprites = {};
    this.active = false;
    this.running = false;
    this.raf = 0;
    this.lastT = 0;
    this.elapsed = 0;
    this.nextBurst = 0;
    this.nextPetal = 0;
    this.nextDust = 0;
    this.flash = 0;
    this.safeEl = null;
    this.safe = null;
    this.reduced = motionReduced();
    this.mobile = Math.min(window.innerWidth || 390, window.innerHeight || 844) < 620;
    this.short = Math.min(window.innerWidth || 390, window.innerHeight || 844) < 680;
    this.maxParts = this.reduced ? 230 : (this.mobile ? 560 : 900);
    this.maxPetals = this.reduced ? 10 : (this.mobile ? 22 : 36);
    this._tick = this._tick.bind(this);
    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    this.resize();
    this._makeSprites();
  }

  FxEngine.prototype.resize = function () {
    if (!this.ok) return;
    var w = window.innerWidth || 390;
    var h = window.innerHeight || 844;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.w === w && this.h === h && this.dpr === dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.mobile = Math.min(w, h) < 620;
    this.short = Math.min(w, h) < 680;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.globalCompositeOperation = 'source-over';
    if (this.safeEl) this._measureSafe();
  };
  FxEngine.prototype._onResize = function () { var self = this; clearTimeout(this._rz); this._rz = setTimeout(function () { self.resize(); }, 120); };

  FxEngine.prototype._makeSprites = function () {
    if (!this.ok) return;
    function radial(size, stops) {
      var c = document.createElement('canvas');
      c.width = size; c.height = size;
      var g = c.getContext('2d');
      var grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      stops.forEach(function (s) { grd.addColorStop(s[0], s[1]); });
      g.fillStyle = grd; g.fillRect(0, 0, size, size);
      return c;
    }
    this.sprites.gold = radial(32, [[0, 'rgba(255,252,238,1)'], [0.18, 'rgba(255,236,188,.98)'], [0.42, 'rgba(255,205,128,.72)'], [0.72, 'rgba(255,176,92,.24)'], [1, 'rgba(255,160,80,0)']]);
    this.sprites.rose = radial(32, [[0, 'rgba(255,248,246,1)'], [0.18, 'rgba(255,196,206,.98)'], [0.44, 'rgba(244,140,164,.7)'], [0.74, 'rgba(232,107,134,.22)'], [1, 'rgba(232,107,134,0)']]);
    this.sprites.ivory = radial(32, [[0, 'rgba(255,255,250,1)'], [0.22, 'rgba(255,246,225,.95)'], [0.5, 'rgba(255,230,200,.45)'], [1, 'rgba(255,220,180,0)']]);
    this.sprites.cyan = radial(32, [[0, 'rgba(240,255,251,1)'], [0.22, 'rgba(180,246,230,.9)'], [0.5, 'rgba(143,230,207,.38)'], [1, 'rgba(143,230,207,0)']]);
    this.sprites.emerald = radial(32, [[0, 'rgba(210,255,240,1)'], [0.25, 'rgba(143,230,207,.7)'], [0.55, 'rgba(76,190,160,.26)'], [1, 'rgba(76,190,160,0)']]);

    function petal(c1, c2, c3) {
      var s = 64, c = document.createElement('canvas');
      c.width = s; c.height = s;
      var g = c.getContext('2d');
      g.translate(s / 2, s / 2);
      g.beginPath();
      g.moveTo(0, -20);
      g.bezierCurveTo(15, -18, 20, -3, 12, 10);
      g.bezierCurveTo(8, 18, 3, 22, 0, 24);
      g.bezierCurveTo(-3, 22, -8, 18, -12, 10);
      g.bezierCurveTo(-20, -3, -15, -18, 0, -20);
      g.closePath();
      var grd = g.createLinearGradient(-15, -20, 13, 24);
      grd.addColorStop(0, c1); grd.addColorStop(0.45, c2); grd.addColorStop(1, c3);
      g.fillStyle = grd;
      g.fill();
      g.beginPath();
      g.moveTo(0, -14);
      g.quadraticCurveTo(3.5, 0, 0, 18);
      g.strokeStyle = 'rgba(255,245,240,.42)';
      g.lineWidth = 1.1;
      g.stroke();
      return c;
    }
    this.sprites.petalRose = petal('rgba(255,236,238,.99)', 'rgba(246,180,194,.97)', 'rgba(214,104,128,.95)');
    this.sprites.petalBlush = petal('rgba(255,246,234,.99)', 'rgba(250,210,204,.97)', 'rgba(233,164,160,.95)');
    this.sprites.petalGold = petal('rgba(255,250,230,.98)', 'rgba(249,222,166,.96)', 'rgba(213,168,96,.94)');
  };

  FxEngine.prototype.setSafeElement = function (el) { this.safeEl = el || null; this._measureSafe(); };
  FxEngine.prototype._measureSafe = function () {
    this.safe = null;
    if (!this.safeEl) return;
    try {
      var r = this.safeEl.getBoundingClientRect();
      if (r && r.width > 10 && r.height > 10) {
        this.safe = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      }
    } catch (e) { this.safe = null; }
  };

  FxEngine.prototype._anchors = function () {
    var w = this.w, h = this.h, r = this.safe, a = [];
    if (r) {
      var topSpace = r.top - 10;
      if (topSpace > 78) {
        var ty = Math.max(44, Math.min(r.top - 48, topSpace * 0.52));
        a.push({ x: w * 0.5, y: ty });
        if (w > 330 && topSpace > 98) {
          a.push({ x: w * 0.24, y: Math.max(44, Math.min(ty + 2, r.top - 50)) });
          a.push({ x: w * 0.76, y: Math.max(44, Math.min(ty + 2, r.top - 50)) });
        }
      }
      var botSpace = h - r.bottom - 10;
      if (botSpace > 54) {
        var by = Math.min(h - 44, r.bottom + Math.max(26, Math.min(64, botSpace * 0.55)));
        a.push({ x: w * 0.5, y: by });
        if (w > 330 && botSpace > 98) {
          a.push({ x: w * 0.24, y: Math.min(h - 44, by + 1) });
          a.push({ x: w * 0.76, y: Math.min(h - 44, by + 1) });
        }
      }
      var sideL = r.left - 14;
      var sideR = w - r.right - 14;
      if (sideL > 130) {
        a.push({ x: r.left - Math.min(112, sideL * 0.6), y: h * 0.28 });
        a.push({ x: r.left - Math.min(112, sideL * 0.6), y: h * 0.56 });
      }
      if (sideR > 130) {
        a.push({ x: r.right + Math.min(112, sideR * 0.6), y: h * 0.3 });
        a.push({ x: r.right + Math.min(112, sideR * 0.6), y: h * 0.58 });
      }
    }
    if (!a.length) {
      a.push({ x: w * 0.5, y: Math.min(92, h * 0.14) });
      a.push({ x: w * 0.78, y: h * 0.22 });
    }
    return a;
  };

  FxEngine.prototype._palette = function (name) {
    if (name === 'rose') return ['rose', 'rose', 'gold', 'ivory'];
    if (name === 'gold') return ['gold', 'gold', 'ivory', 'gold'];
    if (name === 'cyan') return ['cyan', 'ivory', 'gold', 'emerald'];
    return ['gold', 'ivory', 'rose'];
  };
  FxEngine.prototype._pickSprite = function (name) {
    var list = this._palette(name);
    var key = list[Math.floor(Math.random() * list.length)];
    return { spr: this.sprites[key] || this.sprites.gold, key: key };
  };
  FxEngine.prototype._colOf = function (key) {
    return { gold: '255,223,158', rose: '255,170,190', ivory: '255,246,225', cyan: '143,230,207', emerald: '143,230,207' }[key] || '255,223,158';
  };

  FxEngine.prototype._heartBurst = function (cx, cy, size, paletteName) {
    var count = this.reduced ? 26 : (this.mobile ? 64 : 92);
    this.parts.push({ kind: 'ring', x: cx, y: cy, r0: size * 0.22, r1: size * 1.5, age: 0, life: 0.62, alpha0: 0.46, col: '255,223,158' });
    for (var i = 0; i < count; i++) {
      var t = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
      var hx = 16 * Math.pow(Math.sin(t), 3);
      var hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      var inner = Math.random() < 0.2 ? (0.42 + Math.random() * 0.36) : 1;
      var jit = 0.93 + Math.random() * 0.14;
      var pick = this._pickSprite(paletteName || 'rose');
      this.parts.push({
        kind: 'b',
        x0: cx, y0: cy,
        tx: cx + (hx / 16) * size * inner * jit,
        ty: cy + (hy / 15) * size * inner * jit,
        x: cx, y: cy,
        age: 0, delay: Math.random() * 0.1, fly: 0.68 + Math.random() * 0.32,
        afterLife: 0.8 + Math.random() * 1.0,
        size: (this.mobile ? 5.6 : 6.8) + Math.random() * 5.0,
        spr: pick.spr,
        tw: Math.random() * 6.28,
        vx: (Math.random() * 2 - 1) * 18,
        vy: -8 - Math.random() * 26,
        g: 24
      });
    }
    // little core sparks
    var n = this.reduced ? 5 : (this.mobile ? 12 : 18);
    for (var j = 0; j < n; j++) {
      var ang = Math.random() * Math.PI * 2;
      var sp = size * (0.5 + Math.random() * 1.6);
      this.parts.push({
        kind: 't', x: cx, y: cy,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 12,
        age: 0, life: 0.5 + Math.random() * 0.5,
        size: 1.2 + Math.random() * 1.4,
        spr: this.sprites.gold, col: '255,223,158', drag: 0.94, g: 38, alpha0: 0.9
      });
    }
  };

  FxEngine.prototype._goldBurst = function (cx, cy, power) {
    var n = this.reduced ? 26 : (this.mobile ? 48 : 74);
    var pw = power || 80;
    this.parts.push({ kind: 'ring', x: cx, y: cy, r0: pw * 0.2, r1: pw * 1.45, age: 0, life: 0.55, alpha0: 0.35, col: '255,235,200' });
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var sp = (0.28 + Math.random() * 0.82) * pw * 2.7;
      var pick = this._pickSprite(Math.random() < 0.72 ? 'gold' : (Math.random() < 0.5 ? 'rose' : 'cyan'));
      this.parts.push({
        kind: 't', x: cx, y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 10,
        age: 0, life: 0.8 + Math.random() * 0.95,
        size: 1.3 + Math.random() * 1.9,
        spr: pick.spr, col: this._colOf(pick.key),
        drag: 0.955, g: 38, alpha0: 0.95
      });
    }
    // crackle sparkles
    var m = this.reduced ? 4 : 10;
    for (var k = 0; k < m; k++) {
      var a2 = Math.random() * Math.PI * 2, r2 = pw * (0.3 + Math.random() * 0.9);
      this.parts.push({
        kind: 'b', x0: cx + Math.cos(a2) * r2, y0: cy + Math.sin(a2) * r2,
        tx: cx + Math.cos(a2) * (r2 + 8), ty: cy + Math.sin(a2) * (r2 + 8),
        x: cx, y: cy, age: 0, delay: 0.12 + Math.random() * 0.3, fly: 0.25,
        afterLife: 0.55 + Math.random() * 0.6,
        size: 3.8 + Math.random() * 2.4, spr: this.sprites.ivory, tw: Math.random() * 6.28,
        vx: 0, vy: 0, g: 0
      });
    }
  };

  FxEngine.prototype._launchBurst = function (immediate) {
    this._measureSafe();
    var anchors = this._anchors();
    var a = anchors[Math.floor(Math.random() * anchors.length)];
    a.x += (Math.random() * 2 - 1) * Math.min(36, this.w * 0.06);
    var kind = Math.random() < 0.55 ? 'heart' : 'gold';
    var mobile = this.mobile;
    var short = this.short;
    var size = kind === 'heart'
      ? (mobile ? (short ? 42 + Math.random() * 10 : 50 + Math.random() * 13) : 62 + Math.random() * 24)
      : (mobile ? (short ? 54 + Math.random() * 14 : 66 + Math.random() * 18) : 86 + Math.random() * 26);
    if (immediate || this.reduced || Math.random() < 0.5) {
      if (kind === 'heart') this._heartBurst(a.x, a.y, size, Math.random() < 0.32 ? 'gold' : 'rose');
      else this._goldBurst(a.x, a.y, size);
    } else {
      this.parts.push({
        kind: 'rocket', x: a.x, y: a.y, x0: a.x + (Math.random() * 44 - 22), y0: this.h + 10,
        x1: a.x, y1: a.y, age: -Math.random() * 0.25, dur: 0.55 + Math.random() * 0.24,
        burstKind: kind, size: size, acc: 0,
        spr: this.sprites.gold, col: '255,223,158'
      });
    }
  };

  FxEngine.prototype._spawnPetal = function (initial) {
    if (this.petals.length >= this.maxPetals) return;
    var w = this.w, h = this.h;
    var which = Math.random();
    var sprite = which < 0.5 ? this.sprites.petalRose : (which < 0.82 ? this.sprites.petalBlush : this.sprites.petalGold);
    this.petals.push({
      x: Math.random() * (w + 80) - 40,
      y: initial ? (-20 - Math.random() * h * 0.95) : (-22 - Math.random() * 50),
      vx: -16 + Math.random() * 32,
      vy: 30 + Math.random() * 46,
      size: 11 + Math.random() * 15,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() * 2 - 1) * 1.3,
      sway: Math.random() * 6.28,
      swayAmp: 10 + Math.random() * 22,
      age: 0,
      alpha: 0.48 + Math.random() * 0.42,
      sprite: sprite
    });
  };

  FxEngine.prototype._spawnDust = function () {
    if (this.parts.length >= this.maxParts) return;
    var w = this.w, h = this.h;
    var pick = this._pickSprite(Math.random() < 0.6 ? 'gold' : 'ivory');
    this.parts.push({
      kind: 'd',
      x: Math.random() * w,
      y: h * (0.55 + Math.random() * 0.5),
      vx: -8 + Math.random() * 16,
      vy: -(9 + Math.random() * 23),
      age: 0, life: 2.4 + Math.random() * 2.6,
      size: 3 + Math.random() * 5.5,
      spr: pick.spr, tw: Math.random() * 6.28
    });
  };

  FxEngine.prototype.celebrate = function () {
    if (!this.ok) return;
    this.resize();
    this.reduced = motionReduced();
    this.active = true;
    this.elapsed = 0;
    this.nextBurst = 0.26;
    this.nextPetal = 0.22;
    this.nextDust = 0.05;
    this.flash = this.reduced ? 0 : 0.3;
    this._measureSafe();
    if (!this.reduced) {
      var n = this.mobile ? 16 : 26;
      for (var i = 0; i < n; i++) this._spawnPetal(true);
      // opening flourish
      var anchors = this._anchors();
      var first = anchors[0];
      this._heartBurst(first.x, first.y, this.mobile ? (this.short ? 48 : 58) : 78, 'gold');
      var bottomAnchor = anchors.length > 3 ? anchors[3] : anchors[anchors.length - 1];
      if (bottomAnchor && bottomAnchor !== first) {
        this._goldBurst(bottomAnchor.x, bottomAnchor.y, this.mobile ? (this.short ? 56 : 68) : 92);
      }
    } else {
      for (var j = 0; j < 6; j++) this._spawnPetal(true);
    }
    this.canvas.classList.add('is-active');
    if (!this.running) {
      this.running = true;
      this.lastT = 0;
      this.raf = requestAnimationFrame(this._tick);
    }
  };

  FxEngine.prototype.quiet = function () {
    this.active = false;
  };

  FxEngine.prototype.stop = function () {
    this.active = false;
    this.parts.length = 0;
    this.petals.length = 0;
    this.flash = 0;
    if (this.running) {
      this.running = false;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.ok) this.ctx.clearRect(0, 0, this.w, this.h);
    if (this.canvas) this.canvas.classList.remove('is-active');
  };

  FxEngine.prototype._tick = function (now) {
    if (!this.running || !this.ok) return;
    if (!this.lastT) this.lastT = now;
    var dt = (now - this.lastT) / 1000;
    this.lastT = now;
    if (!isFinite(dt) || dt <= 0) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    this._update(dt);
    this._draw();
    if (this.active || this.parts.length || this.petals.length || this.flash > 0.002) {
      this.raf = requestAnimationFrame(this._tick);
    } else {
      this.running = false;
      this.raf = 0;
      this.ctx.clearRect(0, 0, this.w, this.h);
      this.canvas.classList.remove('is-active');
    }
  };

  FxEngine.prototype._update = function (dt) {
    this.elapsed += dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 0.72);
    if (this.active) {
      this.nextBurst -= dt;
      if (this.nextBurst <= 0) {
        if (this.parts.length < this.maxParts) this._launchBurst(false);
        var base = this.elapsed < 7.5 ? (this.reduced ? 1.7 : 0.5) : (this.reduced ? 2.8 : 1.15);
        this.nextBurst = base * (0.65 + Math.random() * 0.68);
      }
      this.nextPetal -= dt;
      if (this.nextPetal <= 0) {
        if (this.petals.length < this.maxPetals) this._spawnPetal(false);
        this.nextPetal = this.reduced ? 0.85 : (0.15 + Math.random() * 0.24);
      }
      this.nextDust -= dt;
      if (this.nextDust <= 0) {
        if (this.parts.length < this.maxParts - 40) this._spawnDust();
        this.nextDust = 0.11 + Math.random() * 0.14;
      }
    }

    var i, p, q, e, age;
    for (i = this.parts.length - 1; i >= 0; i--) {
      p = this.parts[i];
      p.age += dt;
      if (p.kind === 'b') {
        if (p.age < p.delay) continue;
        var tt = p.age - p.delay;
        var pp = tt / p.fly;
        if (pp >= 1) {
          var aft = tt - p.fly;
          if (aft > p.afterLife) { this.parts.splice(i, 1); continue; }
          p.x = p.tx + p.vx * aft;
          p.y = p.ty + p.vy * aft + 0.5 * p.g * aft * aft;
          p._a = 1 - aft / p.afterLife;
        } else {
          e = 1 - Math.pow(1 - Math.max(0, pp), 3);
          p.x = p.x0 + (p.tx - p.x0) * e;
          p.y = p.y0 + (p.ty - p.y0) * e;
          p._a = Math.min(1, 0.35 + pp * 3.2);
        }
      } else if (p.kind === 't') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.g * dt;
        var d = Math.pow(p.drag, dt * 60);
        p.vx *= d; p.vy *= d;
        p._a = Math.max(0, 1 - p.age / p.life);
        p._a = Math.pow(p._a, 1.15) * p.alpha0;
        if (p.age >= p.life) { this.parts.splice(i, 1); continue; }
      } else if (p.kind === 'd') {
        p.x += (p.vx + Math.sin(p.age * 1.1 + p.tw) * 9) * dt;
        p.y += p.vy * dt;
        q = p.age / p.life;
        p._a = Math.sin(Math.PI * clamp(q, 0, 1)) * 0.8;
        if (q >= 1) { this.parts.splice(i, 1); continue; }
      } else if (p.kind === 'ring') {
        q = p.age / p.life;
        p._r = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - clamp(q, 0, 1), 2.4));
        p._a = (1 - clamp(q, 0, 1)) * p.alpha0;
        if (q >= 1) { this.parts.splice(i, 1); continue; }
      } else if (p.kind === 'rocket') {
        if (p.age < 0) continue;
        q = clamp(p.age / p.dur, 0, 1);
        p.x = p.x0 + (p.x1 - p.x0) * q;
        p.y = p.y0 + (p.y1 - p.y0) * q - Math.sin(q * Math.PI) * 22;
        p.acc += dt;
        if (p.acc > 0.018) {
          p.acc = 0;
          if (this.parts.length < this.maxParts + 80) {
            this.parts.push({
              kind: 't', x: p.x + (Math.random() * 4 - 2), y: p.y + (Math.random() * 4 - 2),
              vx: (Math.random() * 2 - 1) * 9, vy: 10 + Math.random() * 24,
              age: 0, life: 0.28 + Math.random() * 0.3, size: 1 + Math.random() * 0.9,
              spr: Math.random() < 0.55 ? this.sprites.gold : this.sprites.ivory,
              col: '255,223,158', drag: 0.94, g: 18, alpha0: 0.8
            });
          }
        }
        if (q >= 1) {
          if (p.burstKind === 'heart') this._heartBurst(p.x1, p.y1, p.size, Math.random() < 0.36 ? 'gold' : 'rose');
          else this._goldBurst(p.x1, p.y1, p.size);
          this.parts.splice(i, 1);
          continue;
        }
      }
    }

    for (i = this.petals.length - 1; i >= 0; i--) {
      p = this.petals[i];
      p.age += dt;
      p.x += (p.vx + Math.sin(p.age * 1.15 + p.sway) * p.swayAmp) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > this.h + 36 || p.x < -70 || p.x > this.w + 70) {
        if (this.active && this.petals.length <= this.maxPetals) {
          // recycle to the top
          p.x = Math.random() * (this.w + 80) - 40;
          p.y = -24 - Math.random() * 60;
          p.age = 0;
          p.vy = 30 + Math.random() * 46;
        } else {
          this.petals.splice(i, 1);
        }
      }
    }
  };

  FxEngine.prototype._draw = function () {
    var ctx = this.ctx, w = this.w, h = this.h, i, p, a, s;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < this.parts.length; i++) {
      p = this.parts[i];
      if (p.kind === 'b') {
        if (p.age < p.delay) continue;
        a = p._a == null ? 0 : p._a;
        if (a <= 0.01) continue;
        a *= 0.74 + 0.26 * Math.sin(p.age * 12 + p.tw);
        s = p.size * (p.age - p.delay < p.fly ? 0.72 + 0.48 * Math.min(1, (p.age - p.delay) / p.fly) : 1);
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.drawImage(p.spr, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 't') {
        a = p._a == null ? 0 : p._a;
        if (a <= 0.01) continue;
        var tail = 0.032;
        ctx.globalAlpha = clamp(a * 0.86, 0, 1);
        ctx.strokeStyle = 'rgba(' + p.col + ',1)';
        ctx.lineWidth = Math.max(0.7, p.size * 0.78);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * tail, p.y - p.vy * tail);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        s = p.size * 2.9;
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.drawImage(p.spr, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'd') {
        a = p._a == null ? 0 : p._a;
        if (a <= 0.01) continue;
        s = p.size * (0.8 + 0.2 * Math.sin(p.age * 2.2 + p.tw));
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.drawImage(p.spr, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'ring') {
        a = p._a == null ? 0 : p._a;
        if (a <= 0.01) continue;
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.strokeStyle = 'rgba(' + p.col + ',1)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, p._r || p.r0), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'rocket') {
        if (p.age < 0) continue;
        ctx.globalAlpha = 0.95;
        s = 8 + Math.random() * 5;
        ctx.drawImage(p.spr, p.x - s / 2, p.y - s / 2, s, s);
        ctx.strokeStyle = 'rgba(255,235,190,.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + (p.x0 - p.x1) * 0.05, p.y + 14);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    if (this.flash > 0.002) {
      var g = ctx.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(255,230,196,' + (this.flash * 0.62).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(255,200,190,' + (this.flash * 0.22).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,200,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // petals above the glow, normal blending
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < this.petals.length; i++) {
      p = this.petals[i];
      var fade = p.age < 0.4 ? p.age / 0.4 : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = clamp(p.alpha * fade, 0, 1);
      ctx.drawImage(p.sprite, -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  /* ==========================================================================
   * 8. Stars / dots / gallery / stub tree builders
   * ======================================================================== */
  function addStars(container, count, seed, big) {
    if (!container) return;
    var rnd = seedRandom(seed || 7);
    var frag = document.createDocumentFragment();
    var colors = ['#fff8ea', '#fff8ea', '#ffe9bd', '#ffe9bd', '#f3a9b8', '#8fe6cf'];
    var i, star, size;
    for (i = 0; i < count; i++) {
      star = document.createElement('i');
      star.className = 'star';
      star.style.setProperty('--x', (rnd() * 100).toFixed(2) + '%');
      star.style.setProperty('--y', (rnd() * 100).toFixed(2) + '%');
      size = (0.6 + rnd() * 1.8).toFixed(2);
      star.style.setProperty('--s', size + 'px');
      star.style.setProperty('--o', (0.28 + rnd() * 0.58).toFixed(2));
      star.style.setProperty('--dur', (2.8 + rnd() * 4.8).toFixed(2) + 's');
      star.style.setProperty('--delay', (-rnd() * 6).toFixed(2) + 's');
      star.style.setProperty('--c', colors[Math.floor(rnd() * colors.length)]);
      frag.appendChild(star);
    }
    var b = big || 0;
    for (i = 0; i < b; i++) {
      star = document.createElement('i');
      star.className = 'star star--big';
      star.style.setProperty('--x', (5 + rnd() * 90).toFixed(2) + '%');
      star.style.setProperty('--y', (4 + rnd() * 82).toFixed(2) + '%');
      size = (8 + rnd() * 10).toFixed(1);
      star.style.setProperty('--s', size + 'px');
      star.style.setProperty('--o', (0.5 + rnd() * 0.35).toFixed(2));
      star.style.setProperty('--dur', (3.6 + rnd() * 4.2).toFixed(2) + 's');
      star.style.setProperty('--delay', (-rnd() * 5).toFixed(2) + 's');
      star.style.setProperty('--c', rnd() < 0.62 ? '#ffe9bd' : '#f8cdd5');
      frag.appendChild(star);
    }
    container.appendChild(frag);
  }

  function buildStars() {
    addStars(dom.ambientStars, 68, 11, 5);
    addStars(dom.introStars, 34, 29, 5);
    addStars(dom.loadingStars, 26, 43, 2);
  }

  function buildProgressDots() {
    if (!dom.progressDots) return;
    dom.progressDots.innerHTML = '';
    progressDots = [];
    for (var i = 0; i < TOTAL; i++) {
      var d = document.createElement('i');
      d.className = 'progress-dot';
      dom.progressDots.appendChild(d);
      progressDots.push(d);
    }
  }

  function hookImgFallback(img, holder, cls) {
    if (!img) return;
    function ok() { img.classList.add('is-loaded'); holder.classList.remove(cls); }
    function fail() { holder.classList.add(cls); img.classList.remove('is-loaded'); }
    img.addEventListener('load', ok);
    img.addEventListener('error', fail);
    if (img.complete) {
      if (img.naturalWidth > 0) ok(); else fail();
    }
  }

  function buildGallery() {
    if (!dom.galleryGrid) return;
    dom.galleryGrid.innerHTML = '';
    dom.galleryEmpty.hidden = MEMORIES.length > 0;
    MEMORIES.forEach(function (m, i) {
      var isVideo = m.type === 'video';
      var dur = isVideo ? formatDuration(m.duration) : '';
      var typeWord = isVideo ? '视频' : '照片';
      var baseLabel = '打开第 ' + pad2(i + 1) + ' 颗星：' + (m.title || '') + '（' + typeWord + (dur ? '，' + dur : '') + '）';
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'g-card';
      card.style.setProperty('--i', String(i));
      card.setAttribute('data-index', String(i));
      card.setAttribute('data-label', baseLabel);
      card.setAttribute('aria-label', baseLabel);
      var badge = isVideo
        ? '<span class="g-card__badge g-card__badge--video" aria-hidden="true"><svg class="ico" aria-hidden="true"><use href="#i-play"></use></svg><span>' + escHtml(dur) + '</span></span>'
        : '<span class="g-card__badge" aria-hidden="true">' + escHtml(UI.viewer.photoLabel || 'PHOTO') + '</span>';
      card.innerHTML =
        '<span class="g-card__media">' +
          '<img class="g-card__img" alt="" decoding="async" draggable="false">' +
          '<span class="g-card__fallback" aria-hidden="true"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg></span>' +
          '<span class="g-card__idx" aria-hidden="true">' + pad2(i + 1) + '</span>' +
          badge +
          '<span class="g-card__seen" aria-hidden="true"><svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg></span>' +
        '</span>' +
        '<span class="g-card__meta"><span class="g-card__title"></span></span>';
      card.querySelector('.g-card__title').textContent = m.title || '';
      var img = card.querySelector('.g-card__img');
      hookImgFallback(img, card, 'is-noimg');
      img.src = m.thumb || m.src || '';
      if (card.classList.contains('is-viewed')) { /* updated later */ }
      card.addEventListener('click', function () { openViewer(i, 'gallery'); });
      dom.galleryGrid.appendChild(card);
    });
    state.galleryBuilt = true;
    updateGalleryCards();
  }

  function updateGalleryCard(i) {
    if (!dom.galleryGrid) return;
    var card = dom.galleryGrid.querySelector('.g-card[data-index="' + i + '"]');
    if (!card) return;
    var v = isViewed(i);
    card.classList.toggle('is-viewed', v);
    var base = card.getAttribute('data-label') || '';
    card.setAttribute('aria-label', base + (v ? '，已点亮' : '，未点亮'));
  }
  function updateGalleryCards() {
    if (!dom.galleryGrid) return;
    for (var i = 0; i < MEMORIES.length; i++) updateGalleryCard(i);
  }

  /* ---- Static constellation (stub + fallback) ---- */
  function buildStubScene() {
    if (!dom.stubSvg) return;
    var rnd = seedRandom(20261225);
    var parts = [];
    parts.push('<defs>' +
      '<radialGradient id="stubGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#f4d390" stop-opacity=".85"/><stop offset=".45" stop-color="#ffdf9e" stop-opacity=".28"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="stubAura" cx="50%" cy="52%" r="50%"><stop offset="0" stop-color="#0e5c47" stop-opacity=".55"/><stop offset=".62" stop-color="#0e5c47" stop-opacity=".14"/><stop offset="1" stop-color="#0e5c47" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="stubLine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9bd" stop-opacity=".55"/><stop offset=".5" stop-color="#f4d390" stop-opacity=".22"/><stop offset="1" stop-color="#8fe6cf" stop-opacity=".36"/></linearGradient>' +
      '</defs>');
    parts.push('<ellipse cx="200" cy="330" rx="185" ry="215" fill="url(#stubAura)"/>');
    // cone needles
    var i, t, y, hw, x, r, op;
    for (i = 0; i < 120; i++) {
      t = rnd();
      y = 104 + t * 358;
      hw = (y - 96) / 366 * 128;
      x = 200 + (rnd() * 2 - 1) * hw;
      r = 0.6 + rnd() * 1.5;
      op = 0.16 + rnd() * 0.46;
      var col = rnd() < 0.55 ? '#8fe6cf' : (rnd() < 0.55 ? '#f4d390' : '#fff8ea');
      parts.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(2) + '" fill="' + col + '" opacity="' + op.toFixed(2) + '"/>');
    }
    // conical helix
    var pts = [];
    for (i = 0; i <= 88; i++) {
      t = i / 88;
      y = 458 - 350 * t;
      var rad = 10 + 134 * Math.pow(1 - t, 1.06);
      var ang = t * Math.PI * 2 * 3.6 + 0.55;
      x = 200 + Math.cos(ang) * rad;
      var front = Math.sin(ang) > -0.12;
      pts.push({ x: x, y: y, front: front, t: t });
    }
    var d = '';
    pts.forEach(function (p, idx) { d += (idx ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); });
    parts.push('<path d="' + d + '" fill="none" stroke="url(#stubLine)" stroke-width=".9" stroke-linejoin="round" opacity=".8"/>');
    pts.forEach(function (p, idx) {
      if (idx % 2 === 0) {
        var rr = (p.front ? 1.8 : 1.1) + rnd() * (p.front ? 2.1 : 1.1);
        var c = rnd() < 0.52 ? '#ffe9bd' : (rnd() < 0.55 ? '#fff8ea' : '#8fe6cf');
        parts.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + rr.toFixed(2) + '" fill="' + c + '" opacity="' + (p.front ? 0.9 : 0.42).toFixed(2) + '"/>');
      }
    });
    // scatter gold dust
    for (i = 0; i < 34; i++) {
      x = 58 + rnd() * 284; y = 86 + rnd() * 392;
      parts.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.6 + rnd() * 1.2).toFixed(2) + '" fill="#ffe9bd" opacity="' + (0.18 + rnd() * 0.5).toFixed(2) + '"/>');
    }
    // base ring
    parts.push('<ellipse cx="200" cy="470" rx="104" ry="15" fill="none" stroke="#f4d390" stroke-opacity=".4" stroke-width="1"/>');
    parts.push('<ellipse cx="200" cy="470" rx="72" ry="9" fill="none" stroke="#f3a9b8" stroke-opacity=".32" stroke-width=".8"/>');
    parts.push('<ellipse cx="200" cy="470" rx="42" ry="5" fill="none" stroke="#8fe6cf" stroke-opacity=".32" stroke-width=".8"/>');
    parts.push('<ellipse cx="200" cy="466" rx="86" ry="10" fill="#f4d390" opacity=".06"/>');
    // top star
    parts.push('<circle cx="200" cy="98" r="42" fill="url(#stubGlow)" opacity=".72"/>');
    parts.push('<path d="M200 68 L206 90 L228 98 L206 106 L200 128 L194 106 L172 98 L194 90 Z" fill="#fff3d2"/>');
    parts.push('<path d="M200 80 L204.5 94 L218 98 L204.5 102 L200 116 L195.5 102 L182 98 L195.5 94 Z" fill="#ffe3a5" opacity=".9"/>');
    parts.push('<circle cx="200" cy="98" r="4.5" fill="#fffdf5"/>');
    parts.push('<path d="M200 44 L201.6 56 L200 68 L198.4 56 Z" fill="#ffe9bd" opacity=".7"/>');
    parts.push('<path d="M164 98 L178 99.6 L190 98 L178 96.4 Z" fill="#ffe9bd" opacity=".55"/>');
    parts.push('<path d="M236 98 L222 99.6 L210 98 L222 96.4 Z" fill="#ffe9bd" opacity=".55"/>');
    // orbiting sparkles
    for (i = 0; i < 10; i++) {
      var a = rnd() * Math.PI * 2, rr2 = 160 + rnd() * 60;
      parts.push('<circle cx="' + (200 + Math.cos(a) * rr2).toFixed(1) + '" cy="' + (300 + Math.sin(a) * rr2 * 0.72).toFixed(1) + '" r="' + (0.8 + rnd() * 1.3).toFixed(2) + '" fill="#fff8ea" opacity="' + (0.25 + rnd() * 0.4).toFixed(2) + '"/>');
    }
    dom.stubSvg.innerHTML = parts.join('');

    // 20 clickable ornaments (same order as MEMORIES)
    var rows = [
      [[200, 140]],
      [[167, 183], [233, 183]],
      [[137, 227], [200, 227], [263, 227]],
      [[111, 272], [166, 272], [234, 272], [289, 272]],
      [[97, 321], [160, 321], [240, 321], [303, 321]],
      [[126, 369], [200, 369], [274, 369]],
      [[160, 412], [240, 412]],
      [[200, 450]]
    ];
    var pos = [];
    rows.forEach(function (row) { row.forEach(function (p) { pos.push(p); }); });
    dom.stubOrbs.innerHTML = '';
    stubOrbs = [];
    MEMORIES.forEach(function (m, i) {
      var p = pos[i] || [200, 200 + i * 10];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'stub-orb';
      b.style.left = (p[0] / 400 * 100).toFixed(2) + '%';
      b.style.top = (p[1] / 520 * 100).toFixed(2) + '%';
      b.setAttribute('aria-label', '打开第 ' + pad2(i + 1) + ' 颗星：' + (m.title || ''));
      b.innerHTML = '<img alt="" decoding="async" draggable="false"><span class="stub-orb__fallback" aria-hidden="true">' + pad2(i + 1) + '</span>';
      var img = b.querySelector('img');
      hookImgFallback(img, b, 'is-noimg');
      img.src = m.thumb || m.src || '';
      b.addEventListener('click', function () { openViewer(i, 'main'); });
      dom.stubOrbs.appendChild(b);
      stubOrbs.push(b);
    });
  }

  /* ==========================================================================
   * 9. Progress UI
   * ======================================================================== */
  function updateProgressUI() {
    var count = state.viewedCount;
    // compact top-line progress; all-viewed / zero states are announced by the banner & viewer strip
    var txt = fmt(UI.hud.progress, { viewed: count, total: TOTAL });
    if (dom.hudProgressText) dom.hudProgressText.textContent = txt;
    for (var i = 0; i < progressDots.length; i++) progressDots[i].classList.toggle('is-lit', isViewed(i));
    if (dom.allBtnCount) dom.allBtnCount.textContent = String(TOTAL);
    if (dom.hudProgress) dom.hudProgress.setAttribute('aria-label', txt + '，共 ' + TOTAL + ' 颗星');
    if (dom.galleryViewed) dom.galleryViewed.textContent = fmt(UI.gallery.viewed, { viewed: count, total: TOTAL });
    var photos = 0, videos = 0;
    MEMORIES.forEach(function (m) { if (m.type === 'video') videos++; else photos++; });
    if (dom.galleryPhotoCount) dom.galleryPhotoCount.textContent = fmt(UI.gallery.photoCount, { count: photos });
    if (dom.galleryVideoCount) dom.galleryVideoCount.textContent = fmt(UI.gallery.videoCount, { count: videos });

    var all = allViewed();
    if (dom.allviewed) dom.allviewed.hidden = !all;
    if (dom.viewerAllviewed) dom.viewerAllviewed.hidden = !all;
    if (dom.viewerLayer) dom.viewerLayer.classList.toggle('is-allviewed', all);
    for (var k = 0; k < stubOrbs.length; k++) stubOrbs[k].classList.toggle('is-viewed', isViewed(k));
    updateGalleryCards();
  }

  function markViewed(index) {
    if (index < 0 || index >= MEMORIES.length) return false;
    if (isViewed(index)) { updateProgressUI(); return false; }
    state.viewed[index] = true;
    state.viewedCount = Object.keys(state.viewed).length;
    saveViewed();
    updateProgressUI();
    updateGalleryCard(index);
    return true;
  }

  function formatQuestion() {
    if (!dom.finaleTitle) return;
    var qtext = (UI.finale && UI.finale.question) || '';
    var idx = qtext.indexOf('，');
    if (idx < 0) idx = qtext.indexOf(',');
    if (idx > 0 && idx < qtext.length - 1 && qtext.length >= 9) {
      dom.finaleTitle.innerHTML = escHtml(qtext.slice(0, idx + 1)) + '<br>' + escHtml(qtext.slice(idx + 1));
    } else {
      dom.finaleTitle.textContent = qtext;
    }
  }

  /* ==========================================================================
   * 10. Music
   * ======================================================================== */
  function updateMusicButton() {
    if (!dom.musicBtn) return;
    var playing = !!(state.musicOn && state.musicAvailable && bgm && !bgm.paused);
    dom.musicBtn.classList.toggle('is-playing', playing);
    dom.musicBtn.classList.toggle('is-off', !state.musicOn || !state.musicAvailable);
    dom.musicBtn.setAttribute('aria-pressed', state.musicOn ? 'true' : 'false');
    var label = state.musicOn ? ('关闭音乐 · ' + (UI.hud.soundOn || '')) : ('开启音乐 · ' + (UI.hud.soundOff || ''));
    dom.musicBtn.setAttribute('aria-label', label);
    dom.musicBtn.setAttribute('title', state.musicOn ? (UI.hud.soundOn || '音乐已开启') : (UI.hud.soundOff || '音乐已关闭'));
  }

  function initMusic() {
    bgm = $('bgm');
    if (!bgm) return;
    bgm.loop = true;
    try { bgm.volume = 0; } catch (e) {}
    bgm.addEventListener('playing', function () {
      state.bgmPlaying = true;
      state.musicAvailable = true;
      updateMusicButton();
    });
    bgm.addEventListener('pause', function () {
      state.bgmPlaying = false;
      updateMusicButton();
    });
    bgm.addEventListener('error', function () {
      state.musicAvailable = false;
      state.bgmPlaying = false;
      updateMusicButton();
    });
    bgm.addEventListener('canplay', function () {
      state.musicAvailable = true;
      updateMusicButton();
    });
    if (bgm.error) state.musicAvailable = false;
    updateMusicButton();
    // gentle volume controller: normal 0.52, ducked 0.12 while a memory video plays
    setInterval(musicTick, 80);
  }

  function musicTarget() {
    if (!state.musicOn || !state.musicAvailable || !state.entered) return 0;
    return state.videoPlaying ? 0.12 : 0.52;
  }

  // iOS / WKWebView ignores HTMLMediaElement.volume, so a volume "duck" would not
  // lower the BGM there. For those devices we pause the BGM while a memory video is
  // playing and resume it as soon as the video pauses / ends / closes.
  var IOS_LIKE = (function () {
    try {
      var ua = navigator.userAgent || '';
      return /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    } catch (e) { return false; }
  })();
  state.iosMusicPaused = false;

  function musicTick() {
    if (!bgm) return;
    if (IOS_LIKE) {
      if (state.videoPlaying && state.musicOn && state.entered) {
        if (!bgm.paused) {
          state.iosMusicPaused = true;
          try { bgm.pause(); } catch (e) {}
        }
        return;
      }
      if (state.iosMusicPaused && !state.videoPlaying) {
        state.iosMusicPaused = false;
        if (state.musicOn && state.musicAvailable && state.entered && bgm.paused) {
          try {
            var pr = bgm.play();
            if (pr && typeof pr.catch === 'function') pr.catch(function () {});
          } catch (e) {}
        }
      }
    }
    var target = musicTarget();
    var v = bgm.volume;
    if (!isFinite(v)) v = 0;
    v += (target - v) * 0.13;
    if (Math.abs(target - v) < 0.004) v = target;
    try { bgm.volume = clamp(v, 0, 1); } catch (e) {}
    if (!state.musicOn && v <= 0.006 && !bgm.paused) {
      try { bgm.pause(); } catch (e) {}
    }
  }

  function startMusic() {
    if (!bgm || !state.musicOn) return;
    try {
      bgm.volume = 0;
      var p = bgm.play();
      if (p && typeof p.then === 'function') {
        p.then(function () { updateMusicButton(); }).catch(function () { updateMusicButton(); });
      }
    } catch (e) { updateMusicButton(); }
  }

  function toggleMusic() {
    if (!bgm) return;
    if (!state.musicOn) {
      state.musicOn = true;
      state.musicAvailable = true;
      lsSet(LS_MUSIC, '1');
      startMusic();
    } else {
      state.musicOn = false;
      lsSet(LS_MUSIC, '0');
    }
    updateMusicButton();
    toast(state.musicOn ? UI.hud.soundOn : UI.hud.soundOff, 1500);
  }

  function playChime(kind) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      var now = audioCtx.currentTime + 0.02;
      var notes = kind === 'yes' ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [659.25, 987.77, 1318.51];
      notes.forEach(function (f, i) {
        var o = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        var t = now + i * 0.115;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(kind === 'yes' ? 0.055 : 0.04, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(t);
        o.stop(t + 0.85);
      });
    } catch (e) {}
  }

  function playYesSound() {
    if (state.yesSound) {
      try {
        var a = new Audio(state.yesSound);
        a.volume = clamp(Number(UI.music && UI.music.sfxVolume) || 0.62, 0, 1);
        var p = a.play();
        if (p && typeof p.catch === 'function') p.catch(function () { playChime('yes'); });
        a.addEventListener('error', function () { playChime('yes'); });
        return;
      } catch (e) {}
    }
    playChime('yes');
  }

  function probeYesSound() {
    // No network probing: a missing optional sound file would only add noisy 404s.
    // The YES moment uses a tiny WebAudio chime unless a sound file is explicitly listed.
    if (Array.isArray(UI.music && UI.music.sfx)) {
      for (var i = 0; i < UI.music.sfx.length; i++) {
        if (typeof UI.music.sfx[i] === 'string' && UI.music.sfx[i]) { state.yesSound = UI.music.sfx[i]; break; }
      }
    }
  }

  /* ==========================================================================
   * 11. Layer / focus / inert management
   * ======================================================================== */
  function setInert(el, on) {
    if (!el) return;
    if (on) {
      el.setAttribute('inert', '');
      el.setAttribute('aria-hidden', 'true');
    } else {
      el.removeAttribute('inert');
      el.removeAttribute('aria-hidden');
    }
  }

  function anyOverlayOpen() {
    return state.viewerOpen || state.galleryOpen || state.finaleOpen;
  }

  function syncLayers() {
    var modal = anyOverlayOpen();
    document.body.classList.toggle('is-modal', state.viewerOpen || state.galleryOpen);
    document.body.classList.toggle('has-layer', modal);
    if (dom.mainHud) setInert(dom.mainHud, !state.entered || modal);
    if (dom.galleryLayer) {
      // fully hide the gallery underneath when the viewer is open on top of it
      dom.galleryLayer.hidden = !(state.galleryOpen && !state.viewerOpen);
      if (state.galleryOpen && state.viewerOpen) {
        dom.galleryLayer.setAttribute('inert', '');
        dom.galleryLayer.setAttribute('aria-hidden', 'true');
      } else {
        dom.galleryLayer.removeAttribute('inert');
        dom.galleryLayer.removeAttribute('aria-hidden');
      }
    }
    sceneSetInteractive(state.entered && !modal);
  }

  function getFocusable(container) {
    if (!container) return [];
    return $$('button:not([disabled]):not([tabindex="-1"]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container).filter(function (n) {
      if (n.closest('[hidden]')) return false;
      if (n.getAttribute('aria-hidden') === 'true') return false;
      var cs;
      try { cs = window.getComputedStyle(n); } catch (e) { return true; }
      return cs.visibility !== 'hidden' && cs.display !== 'none' && n.getClientRects().length > 0;
    });
  }

  function activeDialog() {
    if (state.viewerOpen) return dom.viewerLayer;
    if (state.finaleOpen) return dom.finaleLayer;
    if (state.galleryOpen) return dom.galleryLayer;
    if (!state.entered && state.phase === 'intro') return dom.introLayer;
    return null;
  }

  function trapTab(e) {
    var container = activeDialog();
    if (!container) return;
    var items = getFocusable(container);
    if (!items.length) { e.preventDefault(); return; }
    var first = items[0], last = items[items.length - 1];
    var active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !container.contains(active)) { e.preventDefault(); focusEl(last); }
    } else {
      if (active === last || !container.contains(active)) { e.preventDefault(); focusEl(first); }
    }
  }

  /* ==========================================================================
   * 12. Scene bridge
   * ======================================================================== */
  function sceneCall(method, arg) {
    var s = state.scene;
    if (!s || typeof s[method] !== 'function') return;
    try { s[method](arg); } catch (e) { console.warn('[xmas] scene.' + method, e); }
  }
  function sceneSetInteractive(v) { sceneCall('setInteractive', !!v); }
  function sceneSetMood(m) { sceneCall('setMood', m); }
  function sceneCelebrate() { sceneCall('celebrate'); }

  function onSceneFail(err) {
    if (err) console.warn('[xmas] 3D scene unavailable:', (err && err.message) || err);
    state.sceneFailed = true;
    state.scenePending = false;
    state.sceneReady = false;
    state.scene = null;
    if (dom.app) {
      dom.app.classList.remove('is-scene-ready');
      if (!state.stub) dom.app.classList.add('is-fallback');
    }
    if (state.entered && dom.fallbackCard) dom.fallbackCard.hidden = false;
    if (state.stub) { /* stub never fails */ }
    syncLayers();
  }

  function startScene() {
    if (state.stub) {
      state.sceneReady = true;
      state.sceneFailed = false;
      return Promise.resolve(null);
    }
    if (state.forceFail || typeof window.createLoveTreeScene !== 'function') {
      state.sceneFailed = true;
      state.scenePending = false;
      if (dom.app) dom.app.classList.add('is-fallback');
      return Promise.resolve(null);
    }
    state.scenePending = true;
    var p;
    try {
      p = window.createLoveTreeScene({
        canvas: dom.sceneCanvas,
        memories: MEMORIES,
        onSelect: function (index) {
          if (typeof index === 'number' && index >= 0 && index < MEMORIES.length) {
            openViewer(index, 'main');
          }
        },
        onProgress: function (progress) {
          if (typeof progress === 'number' && isFinite(progress) && !state.loadingDone) {
            var mapped = 0.1 + clamp(progress, 0, 1) * 0.82;
            setLoading(Math.max(loading.p, mapped));
          }
        },
        onError: function (err) { if (!state.scene) onSceneFail(err); }
      });
    } catch (err) {
      onSceneFail(err);
      return Promise.resolve(null);
    }
    return Promise.resolve(p).then(function (scene) {
      state.scenePending = false;
      if (!scene || typeof scene !== 'object') {
        onSceneFail(new Error('scene returned empty'));
        return null;
      }
      state.scene = scene;
      state.sceneReady = true;
      state.sceneFailed = false;
      if (dom.app) {
        dom.app.classList.add('is-scene-ready');
        dom.app.classList.remove('is-fallback');
      }
      if (dom.fallbackCard) dom.fallbackCard.hidden = true;
      syncLayers();
      if (state.entered) {
        if (state.answeredYes) sceneSetMood('finale');
        if (state.finaleOpen && state.finaleStep === 'success') sceneCelebrate();
      }
      return scene;
    }).catch(function (err) {
      onSceneFail(err);
      return null;
    });
  }

  /* ==========================================================================
   * 13. Loading → intro
   * ======================================================================== */
  var RING_C = 2 * Math.PI * 58;

  function setLoading(p) {
    p = clamp(p, 0, 1);
    loading.p = Math.max(loading.p, p);
    var v = loading.p;
    if (dom.loadingRingFg) dom.loadingRingFg.style.strokeDashoffset = String(RING_C * (1 - v));
    if (dom.loadingFill) dom.loadingFill.style.width = (v * 100).toFixed(1) + '%';
    if (dom.loadingPct) dom.loadingPct.textContent = Math.round(v * 100) + '%';
    if (dom.loadingBar) dom.loadingBar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  }

  function finishLoading() {
    if (state.loadingDone) return;
    state.loadingDone = true;
    if (loading.creepTimer) { clearInterval(loading.creepTimer); loading.creepTimer = null; }
    setLoading(1);
    loading.finishTimer = setTimeout(function () {
      if (dom.loadingLayer) dom.loadingLayer.classList.add('is-leaving');
      state.phase = 'intro';
      if (dom.app) dom.app.setAttribute('data-phase', 'intro');
      if (dom.introLayer) dom.introLayer.classList.add('is-ready');
      setTimeout(function () {
        if (state.phase === 'intro' && !state.entered) focusEl(dom.enterBtn);
      }, 1100);
      setTimeout(function () {
        if (dom.loadingLayer) {
          dom.loadingLayer.hidden = true;
          dom.loadingLayer.classList.remove('is-leaving');
        }
      }, 800);
    }, 240);
  }

  function boot() {
    setLoading(0.06);
    loading.creepTimer = setInterval(function () {
      if (state.loadingDone) return;
      if (loading.p < 0.68) setLoading(loading.p + 0.012);
    }, 260);

    var minDelay = new Promise(function (res) { setTimeout(res, 850); });
    var fontsP = new Promise(function (res) {
      var done = false;
      function fin() { if (done) return; done = true; res(); }
      try {
        if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
          document.fonts.ready.then(fin, fin);
        } else fin();
      } catch (e) { fin(); }
      setTimeout(fin, 2400);
    });

    var sceneP = startScene();
    var timeoutP = new Promise(function (res) { setTimeout(function () { res('timeout'); }, 11500); });

    Promise.race([Promise.all([minDelay, fontsP, sceneP]), timeoutP]).then(function (result) {
      if (result === 'timeout' && !state.sceneReady && !state.sceneFailed && !state.stub) {
        state.scenePending = true;
        if (dom.app) dom.app.classList.add('is-fallback');
        if (dom.fallbackCard) dom.fallbackCard.hidden = true;
      }
      finishLoading();
    }).catch(function () { finishLoading(); });
  }

  function enter() {
    if (state.entered || state.phase !== 'intro') return;
    state.entered = true;
    state.phase = 'entering';
    if (dom.introLayer) {
      dom.introLayer.classList.add('is-entering');
      dom.introLayer.setAttribute('inert', '');
    }
    if (dom.app) {
      dom.app.classList.add('is-entered');
      dom.app.setAttribute('data-phase', 'main');
    }
    if (state.musicOn) startMusic();
    playChime('intro');
    if (state.sceneFailed) {
      if (dom.fallbackCard) dom.fallbackCard.hidden = false;
    } else if (state.scenePending && !state.sceneReady && !state.stub) {
      if (dom.fallbackCard) dom.fallbackCard.hidden = true;
    }
    syncLayers();
    setTimeout(function () {
      if (dom.introLayer) {
        dom.introLayer.hidden = true;
        dom.introLayer.classList.remove('is-entering', 'is-ready');
      }
      state.phase = 'main';
      if (!anyOverlayOpen()) {
        dom.mainHud.setAttribute('tabindex', '-1');
        focusEl(dom.mainHud);
      }
    }, 1050);
  }

  /* ==========================================================================
   * 14. Gallery
   * ======================================================================== */
  function openGallery() {
    if (state.galleryOpen) return;
    if (state.viewerOpen) closeViewer(true);
    focusBeforeGallery = document.activeElement && document.activeElement !== document.body ? document.activeElement : dom.allBtn;
    state.galleryOpen = true;
    if (!state.galleryBuilt) buildGallery();
    if (dom.galleryLayer) dom.galleryLayer.hidden = false;
    if (dom.galleryBody) dom.galleryBody.scrollTop = 0;
    updateProgressUI();
    syncLayers();
    setTimeout(function () { focusEl(dom.galleryClose); }, 60);
  }

  function closeGallery(silent) {
    if (!state.galleryOpen) return;
    if (state.viewerOpen) closeViewer(true);
    state.galleryOpen = false;
    if (dom.galleryLayer) dom.galleryLayer.hidden = true;
    syncLayers();
    if (!silent) {
      var target = (focusBeforeGallery && document.contains(focusBeforeGallery) && focusBeforeGallery.getClientRects().length && !focusBeforeGallery.closest('[hidden]')) ? focusBeforeGallery : dom.allBtn;
      setTimeout(function () { focusEl(target); }, 40);
      focusBeforeGallery = null;
    }
  }

  /* ==========================================================================
   * 15. Viewer
   * ======================================================================== */
  function clearViewerTimers() {
    viewerTimers.forEach(function (t) { clearTimeout(t); });
    viewerTimers = [];
  }

  function setVideoState(s) {
    if (!dom.videoShell) return;
    dom.videoShell.setAttribute('data-state', s);
    if (s === 'error' && dom.viewerErrorNote) {
      dom.viewerErrorNote.textContent = UI.viewer.videoUnsupported || '';
      dom.viewerErrorNote.hidden = false;
    } else if (s !== 'error' && dom.viewerErrorNote) {
      dom.viewerErrorNote.hidden = true;
      dom.viewerErrorNote.textContent = '';
    }
  }

  function cleanupVideo() {
    state.videoToken++;
    state.videoPlaying = false;
    state.videoUserPaused = false;
    var v = dom.viewerVideo;
    if (v) {
      try { v.pause(); } catch (e) {}
      try { v.removeAttribute('src'); v.load(); } catch (e) {}
      try { v.poster = ''; } catch (e) {}
    }
    if (dom.videoShell) dom.videoShell.setAttribute('data-state', 'loading');
    if (dom.viewerErrorNote) { dom.viewerErrorNote.hidden = true; dom.viewerErrorNote.textContent = ''; }
  }

  function attemptVideoPlay(token) {
    var v = dom.viewerVideo;
    if (!v || !state.viewerOpen || token !== state.videoToken) return;
    var p;
    try { p = v.play(); } catch (e) { setVideoState('paused'); return; }
    if (p && typeof p.then === 'function') {
      p.then(function () {
        if (token !== state.videoToken) return;
        if (v.paused && state.viewerOpen) setVideoState('paused');
      }).catch(function () {
        if (token !== state.videoToken) return;
        if (state.viewerOpen) {
          state.videoUserPaused = true;
          setVideoState('paused');
        }
      });
    }
  }

  function setupVideo(m, index) {
    var v = dom.viewerVideo;
    if (!v) return;
    clearViewerTimers();
    cleanupVideo();
    var token = ++state.videoToken;
    state.videoToken = token;
    state.videoUserPaused = false;
    state.videoPlaying = false;
    var w = Number(m.width) || 720, h = Number(m.height) || 1280;
    if (dom.videoShell) dom.videoShell.style.setProperty('--ar', w + ' / ' + h);
    setVideoState('loading');
    try {
      v.poster = m.poster || m.thumb || '';
      v.setAttribute('aria-label', (m.title || '回忆') + ' 视频');
      v.src = m.src;
      v.load();
    } catch (e) { setVideoState('error'); return; }
    attemptVideoPlay(token);
    // if the browser neither starts nor rejects within 5s, offer a manual play button
    viewerTimers.push(setTimeout(function () {
      if (state.viewerOpen && token === state.videoToken && dom.videoShell.getAttribute('data-state') === 'loading') {
        setVideoState('paused');
      }
    }, 5000));
  }

  function setupPhoto(m, index) {
    var token = ++state.photoToken;
    var img = dom.viewerImg;
    if (!img) return;
    if (dom.photoShell) {
      dom.photoShell.classList.remove('is-loaded', 'is-error');
      dom.photoShell.classList.add('is-loading');
    }
    img.alt = (m.title || '回忆') + ' · 照片';
    img.onload = function () {
      if (token !== state.photoToken) return;
      if (dom.photoShell) { dom.photoShell.classList.remove('is-loading'); dom.photoShell.classList.add('is-loaded'); }
    };
    img.onerror = function () {
      if (token !== state.photoToken) return;
      if (dom.photoShell) { dom.photoShell.classList.remove('is-loading', 'is-loaded'); dom.photoShell.classList.add('is-error'); }
    };
    img.src = m.src;
    if (img.complete && img.naturalWidth > 0) {
      if (dom.photoShell) { dom.photoShell.classList.remove('is-loading'); dom.photoShell.classList.add('is-loaded'); }
    }
  }

  function renderViewer(index) {
    var m = MEMORIES[index];
    if (!m) return;
    var isVideo = m.type === 'video';
    if (dom.viewerLayer) dom.viewerLayer.setAttribute('data-type', isVideo ? 'video' : 'photo');
    if (dom.viewerStar) dom.viewerStar.textContent = fmt(UI.viewer.starOf, { n: pad2(index + 1) });
    if (dom.viewerFrac) dom.viewerFrac.textContent = pad2(index + 1) + ' / ' + pad2(TOTAL);
    if (dom.viewerTitle) dom.viewerTitle.textContent = m.title || '';
    if (dom.viewerCaption) dom.viewerCaption.textContent = m.caption || '';
    if (dom.viewerType) {
      dom.viewerType.textContent = isVideo
        ? ((UI.viewer.videoLabel || 'VIDEO') + (m.duration != null ? ' · ' + formatDuration(m.duration) : ''))
        : (UI.viewer.photoLabel || 'PHOTO');
    }
    if (dom.photoShell) dom.photoShell.hidden = isVideo;
    if (dom.videoShell) dom.videoShell.hidden = !isVideo;
    if (dom.viewerImg) dom.viewerImg.removeAttribute('src');
    clearViewerTimers();
    cleanupVideo();
    if (isVideo) setupVideo(m, index);
    else setupPhoto(m, index);
    // re-trigger media entrance animation
    if (dom.mediaShell) {
      dom.mediaShell.style.animation = 'none';
      void dom.mediaShell.offsetWidth;
      dom.mediaShell.style.animation = '';
    }
    updateProgressUI();
    var all = allViewed();
    if (dom.viewerAllviewed) dom.viewerAllviewed.hidden = !all;
    if (dom.viewerLayer) dom.viewerLayer.classList.toggle('is-allviewed', all);
  }

  function openViewer(index, from) {
    if (typeof index !== 'number' || index < 0 || index >= MEMORIES.length) return;
    if (state.finaleOpen) return;
    if (!state.viewerOpen) {
      focusBeforeViewer = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
      focusBeforeViewer = focusBeforeViewer || (state.galleryOpen ? dom.galleryClose : dom.allBtn);
    }
    state.viewerOpen = true;
    state.viewerIndex = index;
    state.viewerFrom = (from === 'gallery' || (state.galleryOpen && from !== 'main')) ? 'gallery' : 'main';
    if (dom.viewerLayer) dom.viewerLayer.hidden = false;
    if (dom.viewerPanel) dom.viewerPanel.scrollTop = 0;
    renderViewer(index);
    syncLayers();
    markViewed(index);
    setTimeout(function () {
      if (state.viewerOpen) focusEl(dom.viewerClose);
    }, 60);
  }

  function viewerStep(dir) {
    if (!state.viewerOpen || MEMORIES.length < 2) return;
    var n = (state.viewerIndex + dir + MEMORIES.length) % MEMORIES.length;
    state.viewerIndex = n;
    if (dom.viewerPanel) dom.viewerPanel.scrollTop = 0;
    renderViewer(n);
    markViewed(n);
  }

  function closeViewer(silent) {
    if (!state.viewerOpen) return;
    clearViewerTimers();
    cleanupVideo();
    state.videoPlaying = false;
    state.viewerOpen = false;
    state.viewerIndex = -1;
    if (dom.viewerLayer) dom.viewerLayer.hidden = true;
    if (dom.viewerLayer) dom.viewerLayer.classList.remove('is-allviewed');
    if (dom.viewerAllviewed) dom.viewerAllviewed.hidden = true;
    if (dom.photoShell) dom.photoShell.classList.remove('is-loading', 'is-loaded', 'is-error');
    if (dom.photoShell) dom.photoShell.hidden = false;
    if (dom.videoShell) dom.videoShell.hidden = true;
    if (dom.viewerImg) { dom.viewerImg.onload = null; dom.viewerImg.onerror = null; dom.viewerImg.removeAttribute('src'); }
    syncLayers();
    if (silent) return;
    var target = focusBeforeViewer;
    if (!target || !document.contains(target) || !target.getClientRects().length || target.closest('[hidden]')) {
      target = state.galleryOpen ? dom.galleryClose : dom.allBtn;
    }
    setTimeout(function () { focusEl(target); }, 40);
    focusBeforeViewer = null;
  }

  /* ==========================================================================
   * 16. Finale
   * ======================================================================== */
  function clearLetterTimers() {
    letterTimers.forEach(function (t) { clearTimeout(t); });
    letterTimers = [];
  }
  function clearCelebrateTimers() {
    celebrateTimers.forEach(function (t) { clearTimeout(t); });
    celebrateTimers = [];
  }

  function goFinaleStep(step) {
    state.finaleStep = step;
    if (dom.finaleLayer) {
      dom.finaleLayer.setAttribute('data-step', step);
      dom.finaleLayer.setAttribute('aria-labelledby', step === 'letter' ? 'finale-title' : (step === 'success' ? 'success-title' : 'finale-title-entry'));
    }
    $$('.fstep', dom.finaleLayer).forEach(function (el) {
      el.hidden = el.getAttribute('data-step') !== step;
    });
    if (dom.finaleBackdrop) dom.finaleBackdrop.classList.toggle('is-success', step === 'success');
    if (dom.finaleScroll) dom.finaleScroll.scrollTop = 0;
  }

  function startCelebration() {
    if (!fx || !fx.ok) return;
    fx.setSafeElement(dom.successCard);
    if (celebrateLingerTimer) { clearTimeout(celebrateLingerTimer); celebrateLingerTimer = null; }
    fx.celebrate();
    clearCelebrateTimers();
    [1600, 3500, 5800, 8600].forEach(function (ms) {
      celebrateTimers.push(setTimeout(function () {
        if (state.finaleOpen && state.finaleStep === 'success' && state.answeredYes) sceneCelebrate();
      }, ms));
    });
  }

  function enterSuccess() {
    clearLetterTimers();
    state.finaleVisited = true;
    state.answeredYes = true;
    state.declined = false;
    goFinaleStep('success');
    syncLayers();
    sceneSetMood('finale');
    sceneCelebrate();
    startCelebration();
    playYesSound();
    if (dom.finaleLive) dom.finaleLive.textContent = (UI.finale.yesTitle || '') + '。' + (UI.finale.yesBody || '');
    setTimeout(function () {
      if (state.finaleOpen && state.finaleStep === 'success') focusEl(dom.successTitle);
    }, 140);
  }

  function startLetter() {
    state.finaleVisited = true;
    state.declined = false;
    clearLetterTimers();
    // reset reveal states
    if (dom.letterReply) dom.letterReply.hidden = true;
    if (dom.letterReply) dom.letterReply.classList.remove('is-again');
    if (dom.finaleYes) dom.finaleYes.classList.remove('is-invite');
    if (dom.finaleNo) dom.finaleNo.disabled = false;
    $$('[data-reveal="actions"]', dom.letterCard).forEach(function (n) { n.classList.remove('is-shown'); });
    $$('.letter-salute, .letter-line', dom.letterCard).forEach(function (n) { n.classList.remove('is-shown'); });
    if (dom.letterQuestion) dom.letterQuestion.classList.remove('is-shown');
    goFinaleStep('letter');
    if (dom.finaleLive) dom.finaleLive.textContent = '';

    var reduced = motionReduced();
    var sal = dom.letterCard ? dom.letterCard.querySelector('.letter-salute') : null;
    var lines = $$('.letter-line', dom.letterCard || document);
    function revealAll() {
      if (sal) sal.classList.add('is-shown');
      lines.forEach(function (l) { l.classList.add('is-shown'); });
      if (dom.letterQuestion) dom.letterQuestion.classList.add('is-shown');
      $$('[data-reveal="actions"]', dom.letterCard).forEach(function (n) { n.classList.add('is-shown'); });
      if (state.finaleOpen && state.finaleStep === 'letter') focusEl(dom.finaleYes);
    }
    if (reduced) { revealAll(); return; }
    var t = 260;
    letterTimers.push(setTimeout(function () { if (sal) sal.classList.add('is-shown'); }, t));
    t += 260;
    lines.forEach(function (line) {
      letterTimers.push(setTimeout(function () { line.classList.add('is-shown'); }, t));
      t += 340;
    });
    t += 220;
    letterTimers.push(setTimeout(function () { if (dom.letterQuestion) dom.letterQuestion.classList.add('is-shown'); if (dom.finaleLive) dom.finaleLive.textContent = UI.finale.question || ''; }, t));
    t += 600;
    letterTimers.push(setTimeout(function () {
      if (!state.finaleOpen || state.finaleStep !== 'letter') return;
      $$('[data-reveal="actions"]', dom.letterCard).forEach(function (n) { n.classList.add('is-shown'); });
      focusEl(dom.finaleYes);
    }, t));
  }

  function openFinale() {
    if (state.finaleOpen) return;
    focusBeforeFinale = (state.viewerOpen ? (focusBeforeViewer || dom.allBtn) : state.galleryOpen ? (focusBeforeGallery || dom.allBtn) : (document.activeElement && document.activeElement !== document.body ? document.activeElement : dom.wishBtn));
    if (state.viewerOpen) closeViewer(true);
    if (state.galleryOpen) closeGallery(true);
    state.finaleOpen = true;
    if (dom.finaleBackdrop) dom.finaleBackdrop.hidden = false;
    if (dom.finaleLayer) dom.finaleLayer.hidden = false;
    syncLayers();
    if (state.answeredYes) {
      enterSuccess();
    } else if (state.finaleVisited) {
      startLetter();
    } else {
      goFinaleStep('entry');
      if (dom.finaleLive) dom.finaleLive.textContent = '';
      setTimeout(function () { if (state.finaleOpen && state.finaleStep === 'entry') focusEl(dom.finaleBegin); }, 80);
    }
  }

  function closeFinale(linger) {
    if (!state.finaleOpen) return;
    clearLetterTimers();
    clearCelebrateTimers();
    state.finaleOpen = false;
    if (dom.finaleLayer) dom.finaleLayer.hidden = true;
    if (dom.finaleBackdrop) {
      dom.finaleBackdrop.hidden = true;
      dom.finaleBackdrop.classList.remove('is-success');
    }
    if (dom.finaleLive) dom.finaleLive.textContent = '';
    if (fx) fx.quiet();
    syncLayers();
    var target = focusBeforeFinale;
    if (!target || !document.contains(target) || !target.getClientRects().length || target.closest('[hidden]')) target = dom.wishBtn;
    setTimeout(function () { focusEl(target); }, 50);
    focusBeforeFinale = null;
  }

  function onDecline() {
    if (state.finaleStep !== 'letter' || state.answeredYes) return;
    state.declined = true;
    if (dom.letterReply) {
      dom.letterReply.hidden = false;
      dom.letterReply.classList.remove('is-again');
      void dom.letterReply.offsetWidth;
      dom.letterReply.classList.add('is-again');
    }
    if (dom.finaleYes) dom.finaleYes.classList.add('is-invite');
    if (dom.finaleLive) dom.finaleLive.textContent = (UI.finale.noReplyTitle || '') + ' ' + (UI.finale.noReplyBody || '');
    try {
      if (dom.letterReply && dom.letterReply.scrollIntoView) dom.letterReply.scrollIntoView({ block: 'nearest', behavior: motionReduced() ? 'auto' : 'smooth' });
    } catch (e) {}
    // Keep keyboard focus on the "no" button so the YES button stays an explicit, easy choice.
    focusEl(dom.finaleNo);
  }

  function onYes() {
    if (state.answeredYes || state.finaleStep !== 'letter') return;
    enterSuccess();
  }

  /* ==========================================================================
   * 17. Share
   * ======================================================================== */
  function onShare() {
    var url = window.location.href;
    var ua = navigator.userAgent || '';
    var isWeChat = /MicroMessenger/i.test(ua);
    var message = UI.share.message || '';
    var copiedMsg = UI.share.copied || message;
    var canShare = !isWeChat && typeof navigator.share === 'function';
    var shared = false;
    if (canShare) {
      try {
        navigator.share({ title: document.title, text: (UI.intro && UI.intro.subtitle) || '', url: url }).then(function () { shared = true; }).catch(function () {});
      } catch (e) {}
    }
    if (isWeChat) { toast(message, 3200); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        if (!shared) toast(copiedMsg, 2800);
      }).catch(function () {
        if (!shared) toast(message, 3200);
      });
    } else if (!canShare) {
      toast(message, 3200);
    }
  }

  /* ==========================================================================
   * 18. Events
   * ======================================================================== */
  function bindEvents() {
    // Intro
    if (dom.enterBtn) dom.enterBtn.addEventListener('click', enter);

    // HUD
    if (dom.allBtn) dom.allBtn.addEventListener('click', openGallery);
    if (dom.wishBtn) dom.wishBtn.addEventListener('click', openFinale);
    if (dom.allviewedBtn) dom.allviewedBtn.addEventListener('click', openFinale);
    if (dom.musicBtn) dom.musicBtn.addEventListener('click', toggleMusic);
    if (dom.shareBtn) dom.shareBtn.addEventListener('click', onShare);
    if (dom.fallbackBtn) dom.fallbackBtn.addEventListener('click', openGallery);

    // Gallery
    if (dom.galleryClose) dom.galleryClose.addEventListener('click', function () { closeGallery(false); });
    if (dom.galleryBack) dom.galleryBack.addEventListener('click', function () { closeGallery(false); });
    if (dom.galleryCta) dom.galleryCta.addEventListener('click', openFinale);

    // Viewer
    if (dom.viewerClose) dom.viewerClose.addEventListener('click', function () { closeViewer(false); });
    if (dom.viewerBackTree) dom.viewerBackTree.addEventListener('click', function () { closeViewer(false); if (state.galleryOpen) closeGallery(false); });
    if (dom.viewerPrev) dom.viewerPrev.addEventListener('click', function () { viewerStep(-1); });
    if (dom.viewerNext) dom.viewerNext.addEventListener('click', function () { viewerStep(1); });
    if (dom.viewerAllviewedBtn) dom.viewerAllviewedBtn.addEventListener('click', function () {
      closeViewer(true);
      if (state.galleryOpen) closeGallery(true);
      openFinale();
    });
    if (dom.videoPlay) dom.videoPlay.addEventListener('click', function () {
      state.videoUserPaused = false;
      var token = state.videoToken;
      try { dom.viewerVideo.play().catch(function () {
        if (token === state.videoToken && state.viewerOpen) setVideoState('paused');
      }); } catch (e) { setVideoState('paused'); }
    });

    if (dom.viewerVideo) {
      var v = dom.viewerVideo;
      v.addEventListener('playing', function () {
        if (!state.viewerOpen) return;
        state.videoPlaying = true;
        state.videoUserPaused = false;
        setVideoState('playing');
      });
      v.addEventListener('pause', function () {
        state.videoPlaying = false;
        if (!state.viewerOpen) return;
        if (v.ended) { setVideoState('paused'); return; }
        if (v.readyState >= 2 && !v.seeking) setVideoState('paused');
      });
      v.addEventListener('ended', function () {
        state.videoPlaying = false;
        if (state.viewerOpen) setVideoState('paused');
      });
      v.addEventListener('waiting', function () {
        if (state.viewerOpen && !v.paused) setVideoState('loading');
      });
      v.addEventListener('error', function () {
        if (!state.viewerOpen) return;
        state.videoPlaying = false;
        setVideoState('error');
      });
      v.addEventListener('loadedmetadata', function () {
        if (state.viewerOpen && !v.paused && state.videoUserPaused) {
          // user explicitly paused; keep paused state
          setVideoState('paused');
        }
      });
    }

    // Finale
    if (dom.finaleBegin) dom.finaleBegin.addEventListener('click', function () { startLetter(); });
    if (dom.finaleClose) dom.finaleClose.addEventListener('click', function () { closeFinale(false); });
    if (dom.finaleYes) dom.finaleYes.addEventListener('click', onYes);
    if (dom.finaleNo) dom.finaleNo.addEventListener('click', onDecline);
    if (dom.successStay) dom.successStay.addEventListener('click', function () { closeFinale(true); });
    if (dom.successBack) dom.successBack.addEventListener('click', function () { closeFinale(false); });
    if (dom.successReplay) dom.successReplay.addEventListener('click', function () {
      closeFinale(false);
      openGallery();
    });

    // Keyboard
    document.addEventListener('keydown', onKeydown, false);

    // Swipe in viewer
    var swipe = { x: 0, y: 0, t: 0, active: false };
    if (dom.viewerLayer) {
      dom.viewerLayer.addEventListener('touchstart', function (e) {
        if (!state.viewerOpen || e.touches.length !== 1) { swipe.active = false; return; }
        var target = e.target;
        if (target && target.closest && target.closest('video, button, a, input, select, textarea, .viewer-nav, .viewer-top, [data-no-swipe]')) {
          swipe.active = false; return;
        }
        var t = e.touches[0];
        swipe.x = t.clientX; swipe.y = t.clientY; swipe.t = Date.now(); swipe.active = true;
      }, { passive: true });
      dom.viewerLayer.addEventListener('touchend', function (e) {
        if (!swipe.active) return;
        swipe.active = false;
        var t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        var dx = t.clientX - swipe.x, dy = t.clientY - swipe.y, dt = Date.now() - swipe.t;
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35 && dt < 900) {
          viewerStep(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
      dom.viewerLayer.addEventListener('touchcancel', function () { swipe.active = false; }, { passive: true });
    }

    // Resize / viewport height
    var rz = null;
    function onRz() {
      clearTimeout(rz);
      rz = setTimeout(function () {
        document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
      }, 80);
    }
    window.addEventListener('resize', onRz, { passive: true });
    window.addEventListener('orientationchange', onRz, { passive: true });

    // Visibility: pause memory video when leaving the tab
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        try { if (dom.viewerVideo && !dom.viewerVideo.paused) dom.viewerVideo.pause(); } catch (e) {}
      }
    });

    // Cleanup on unload
    window.addEventListener('pagehide', function (e) {
      if (e && e.persisted) return;
      try { if (dom.viewerVideo) dom.viewerVideo.pause(); } catch (err) {}
      if (state.scene && typeof state.scene.dispose === 'function') {
        try { state.scene.dispose(); } catch (err) {}
      }
    });
  }

  function onKeydown(e) {
    var key = e.key || '';
    if (key === 'Tab') { trapTab(e); return; }
    if (key === 'Escape' || key === 'Esc') {
      if (state.viewerOpen) { e.preventDefault(); closeViewer(false); return; }
      if (state.galleryOpen) { e.preventDefault(); closeGallery(false); return; }
      if (state.finaleOpen) { e.preventDefault(); closeFinale(false); return; }
      return;
    }
    if (state.viewerOpen) {
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        var inVideo = false;
        try {
          inVideo = document.activeElement === dom.viewerVideo ||
            !!(e.target && e.target.closest && e.target.closest('.video-shell'));
        } catch (err) {}
        if (inVideo) return; // let native video controls handle seek keys
        e.preventDefault();
        viewerStep(key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }
    if (state.finaleOpen) {
      if (key === 'Enter' || key === ' ') {
        var t = e.target;
        var interactive = t && t.closest && t.closest('button, a, input, select, textarea, video, [role="button"]');
        if (!interactive) {
          var primary = state.finaleStep === 'entry' ? dom.finaleBegin : (state.finaleStep === 'letter' ? dom.finaleYes : dom.successReplay);
          var visible = false;
          try { visible = primary && primary.getClientRects().length > 0 && window.getComputedStyle(primary).visibility !== 'hidden'; } catch (err) {}
          if (visible) { e.preventDefault(); primary.click(); }
        }
      }
      return;
    }
    if (state.galleryOpen) return;
    if (!state.entered && state.phase === 'intro' && (key === 'Enter' || key === ' ')) {
      if (document.activeElement === document.body) { e.preventDefault(); enter(); }
    }
  }

  /* ==========================================================================
   * 19. Global error safety net
   * ======================================================================== */
  function emergencyShowIntro() {
    try {
      if (dom.loadingLayer) dom.loadingLayer.hidden = true;
      if (dom.introLayer) { dom.introLayer.hidden = false; dom.introLayer.classList.add('is-ready'); }
      state.phase = 'intro';
    } catch (e) {}
  }

  window.addEventListener('error', function (ev) {
    // ignore resource load errors (scripts/images/audio) — they are handled individually
    if (ev && ev.target && ev.target !== window && ev.target.tagName) return;
    console.warn('[xmas] runtime error:', ev && (ev.message || ev.error));
    try {
      if (state.phase === 'loading' && !state.loadingDone) {
        onSceneFail(ev && (ev.error || new Error(ev.message || 'runtime error')));
        finishLoading();
      }
    } catch (e) {}
  });
  window.addEventListener('unhandledrejection', function (ev) {
    console.warn('[xmas] unhandled rejection:', ev && ev.reason);
  });

  /* ==========================================================================
   * 20. Init
   * ======================================================================== */
  function init() {
    document.documentElement.style.setProperty('--app-h', (window.innerHeight || 844) + 'px');
    dom.mainHud.setAttribute('tabindex', '-1');
    setInert(dom.mainHud, true);

    renderLetterLines();
    bindCopy();
    formatQuestion();
    buildStars();
    buildProgressDots();
    loadStoredState();
    initMusic();
    bindEvents();
    probeYesSound();

    if (PARAM.reset) updateMusicButton();

    // stub / fallback state (before first paint of scene layer)
    if (state.stub) {
      dom.app.classList.add('is-stub');
      if (dom.stubScene) dom.stubScene.removeAttribute('aria-hidden');
      buildStubScene();
    } else if (state.forceFail) {
      state.sceneFailed = true;
      dom.app.classList.add('is-fallback');
      if (dom.fallbackCard) dom.fallbackCard.hidden = false;
    } else {
      if (dom.stubScene) dom.stubScene.setAttribute('aria-hidden', 'true');
      buildStubScene(); // pre-build static fallback in case WebGL fails
    }

    fx = new FxEngine(dom.fxCanvas);
    updateProgressUI();
    syncLayers();

    // ?debug=1 — tiny screen-reader-only state dump so headless QA can read video/music state
    if (q('debug') === '1') {
      var dbg = document.createElement('pre');
      dbg.id = 'debug-state';
      dbg.className = 'sr-only';
      dbg.setAttribute('aria-hidden', 'true');
      document.body.appendChild(dbg);
      setInterval(function () {
        try {
          var s = window.LoveApp ? window.LoveApp.getState() : {};
          var v = dom.viewerVideo;
          var b = $('bgm');
          dbg.textContent = JSON.stringify({
            phase: s.phase, entered: s.entered, sceneReady: s.sceneReady, sceneFailed: s.sceneFailed,
            viewerOpen: s.viewerOpen, viewerIndex: s.viewerIndex, galleryOpen: s.galleryOpen,
            finaleOpen: s.finaleOpen, finaleStep: s.finaleStep, answeredYes: s.answeredYes,
            viewed: s.viewedCount,
            video: v ? { paused: v.paused, t: +v.currentTime.toFixed(2), ready: v.readyState, err: v.error ? v.error.code : 0 } : null,
            bgm: b ? { paused: b.paused, vol: +b.volume.toFixed(2) } : null,
            videoPlaying: s.videoPlaying, fxParts: fx ? fx.parts.length : 0, fxActive: fx ? fx.active : null
          });
        } catch (e) { dbg.textContent = 'ERR ' + e.message; }
      }, 350);
    }

    // first paint of loading layer
    setLoading(0.06);
    boot();
  }

  // Debug / QA handles (non-breaking, read-mostly)
  window.LoveApp = {
    getState: function () {
      return {
        phase: state.phase, entered: state.entered, sceneReady: state.sceneReady, sceneFailed: state.sceneFailed,
        stub: state.stub, viewed: Object.keys(state.viewed).map(Number), viewedCount: state.viewedCount, total: TOTAL,
        viewerOpen: state.viewerOpen, viewerIndex: state.viewerIndex, galleryOpen: state.galleryOpen,
        finaleOpen: state.finaleOpen, finaleStep: state.finaleStep, answeredYes: state.answeredYes,
        musicOn: state.musicOn, musicAvailable: state.musicAvailable, bgmPaused: bgm ? bgm.paused : null,
        bgmVolume: bgm ? bgm.volume : null, videoPlaying: state.videoPlaying,
        videoPaused: dom.viewerVideo ? dom.viewerVideo.paused : null
      };
    },
    config: UI,
    enter: enter,
    openMemory: function (i, from) { openViewer(i, from || 'main'); },
    openGallery: openGallery,
    openFinale: openFinale,
    closeViewer: function () { closeViewer(false); },
    closeGallery: function () { closeGallery(false); },
    closeFinale: function () { closeFinale(false); },
    dismissLoading: function () { if (!state.loadingDone) finishLoading(); },
    simulateViewedAll: function () {
      for (var i = 0; i < MEMORIES.length; i++) state.viewed[i] = true;
      state.viewedCount = MEMORIES.length;
      saveViewed();
      updateProgressUI();
    },
    clearViewed: function () {
      state.viewed = {}; state.viewedCount = 0; saveViewed(); updateProgressUI();
    }
  };

  function bootSafe() {
    try { init(); }
    catch (err) {
      console.error('[xmas] init failed:', err);
      emergencyShowIntro();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSafe);
  } else {
    bootSafe();
  }
})();
