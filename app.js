(function () {
  'use strict';

  /* =========================================================
     1. SAFE STORAGE & PREFERENCES
     ========================================================= */
  var memStore = new Map();
  function safeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw);
    } catch (e) {}
    return memStore.has(key) ? memStore.get(key) : fallback;
  }
  function safeSet(key, val) {
    memStore.set(key, val);
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  var KEYS = {
    arrowPrefs: 'daigoez_arrow_prefs_v4',
    arrowMode: 'daigoez_arrow_mode_v2',
    humanCfg: 'daigoez_human_cfg_v1',
    bookmarks: 'daigoez_bookmarks_v3',
    theme: 'daigoez_theme_v1',
    sound: 'daigoez_sound_v1'
  };

  /* =========================================================
     2. WEB AUDIO SYNTHESIZER (Zero External Files)
     ========================================================= */
  var audioCtx = null;
  function getAudioCtx() {
    if (!state.soundOn) return null;
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }
  function playTone(freq, duration, type, gainVal, delay) {
    var ctx = getAudioCtx();
    if (!ctx) return;
    try {
      var now = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainVal || 0.08, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {}
  }
  function playSound(kind) {
    if (!state.soundOn) return;
    if (kind === 'checkmate') {
      playTone(523.25, 0.14, 'triangle', 0.10, 0);
      playTone(659.25, 0.14, 'triangle', 0.10, 0.10);
      playTone(783.99, 0.24, 'triangle', 0.12, 0.20);
      playTone(1046.5, 0.35, 'sine', 0.11, 0.30);
    } else if (kind === 'brilliant') {
      playTone(659.25, 0.12, 'sine', 0.09, 0);
      playTone(987.77, 0.18, 'sine', 0.10, 0.08);
      playTone(1318.5, 0.26, 'sine', 0.09, 0.16);
    } else if (kind === 'blunder') {
      playTone(220, 0.14, 'sawtooth', 0.05, 0);
      playTone(165, 0.22, 'sawtooth', 0.05, 0.10);
    } else if (kind === 'check') {
      playTone(660, 0.09, 'square', 0.045, 0);
      playTone(880, 0.12, 'square', 0.045, 0.07);
    } else if (kind === 'castle') {
      playTone(290, 0.06, 'triangle', 0.09, 0);
      playTone(350, 0.07, 'triangle', 0.09, 0.07);
    } else if (kind === 'capture') {
      playTone(185, 0.08, 'triangle', 0.13, 0);
      playTone(110, 0.09, 'sine', 0.11, 0.015);
    } else {
      playTone(320, 0.055, 'triangle', 0.08, 0);
    }
  }

  /* =========================================================
     3. CLASSIC 2D STAUNTON PIECES (Zero gradient IDs)
     ========================================================= */
  function normalizePiece(input) {
    if (!input) return null;
    if (typeof input === 'string' && input.length === 2) return { color: input[0].toLowerCase(), type: input[1].toLowerCase() };
    if (typeof input === 'object' && input.color && input.type) return { color: String(input.color).toLowerCase(), type: String(input.type).toLowerCase() };
    return null;
  }
  function getPieceSVG(colorOrKey, maybeType) {
    var norm = maybeType ? { color: String(colorOrKey).toLowerCase(), type: String(maybeType).toLowerCase() } : normalizePiece(colorOrKey);
    if (!norm) return '';
    var isW = norm.color === 'w';
    var f = isW ? '#f8fafc' : '#6c6a67', s = isW ? '#cbd5dd' : '#4f4d4a', h = isW ? '#ffffff' : '#85827e', st = '#222222';
    var baseAttr = 'stroke="' + st + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
    var body = '';
    if (norm.type === 'p') {
      body = '<g ' + baseAttr + '><circle cx="22.5" cy="11.8" r="5.3" fill="' + f + '"/><path d="M24.2 7.3a5.3 5.3 0 0 1 1.7 8 5.2 5.2 0 0 1-5.8 1 4.8 4.8 0 0 0 4.1-9z" fill="' + s + '" stroke="none"/><path d="M19.2 9.4a3 3 0 0 1 2.2-1.9" fill="none" stroke="' + h + '" stroke-width="1.15"/><path d="M16 17.8c0-1.1 2.9-1.8 6.5-1.8s6.5.7 6.5 1.8c0 1.2-2.9 2-6.5 2s-6.5-.8-6.5-2z" fill="' + f + '"/><path d="M18.2 19.6c.4 5-3.4 9.5-4.7 13.5h18c-1.3-4-5.1-8.5-4.7-13.5z" fill="' + f + '"/><path d="M23.5 19.8c-.2 5 2.4 9.3 4.1 13.1h3.7c-1.3-4-5.1-8.3-4.7-13.3z" fill="' + s + '" stroke="none"/><path d="M10.5 36.8c0-2.5 2.4-4 5.8-4h12.4c3.4 0 5.8 1.5 5.8 4v2.2H10.5v-2.2z" fill="' + f + '"/><path d="M27.6 33c2.8.3 4.9 1.6 4.9 3.8v2h1.8v-2c0-2.4-2.3-3.8-5.7-3.8h-1z" fill="' + s + '" stroke="none"/><path d="M12.2 36.4c3.5.9 17.1.9 20.6 0" fill="none" stroke="' + st + '" stroke-width="1.2"/></g>';
    } else if (norm.type === 'r') {
      body = '<g ' + baseAttr + '><path d="M11 8.5h4.5v4h4.5v-4h5v4h4.5v-4H34v6.8l-3 2.7v11.2l2.5 2.8v2.2H11.5V32l2.5-2.8V18l-3-2.7V8.5z" fill="' + f + '"/><path d="M27 18h3.7l.3 11.2 2.2 2.8v1.8h-4.4V32l-1.8-2.6V18z" fill="' + s + '" stroke="none"/><path d="M11 15.3h23M14 18h17M14 29.2h17" fill="none" stroke="' + st + '" stroke-width="1.3"/><path d="M9.5 35.8c0-1.4 1.6-2.4 3.8-2.4h18.4c2.2 0 3.8 1 3.8 2.4v3.2H9.5v-3.2z" fill="' + f + '"/><path d="M29.8 33.6h1.9c2 0 3.6 1 3.6 2.2v3h-3.8v-3c0-1.1-.7-1.8-1.7-2.2z" fill="' + s + '" stroke="none"/><path d="M11.2 36.3h22.6" fill="none" stroke="' + st + '" stroke-width="1.2"/></g>';
    } else if (norm.type === 'n') {
      body = '<g ' + baseAttr + '><path d="M14.5 33.2c0-4.2 1.8-7.4 4.2-10.6 1.5-2 1.6-4.2.5-5.6-1.2.8-2.6 1.8-3.8 2.9-.9.8-2.6.9-3.6-.1-1-.9-1.1-2.5-.3-3.5 1.8-2.2 4-4.7 6.5-6.6 1.1-.8 2.1-1.3 2.8-1.6l-.6-3.1 3.6 2.1c1.8-.3 3.7-.1 5.4.8 3.6 1.9 5.5 6.4 5.2 12.6-.2 4.3-1.2 8.7-2.4 12.7H14.5z" fill="' + f + '"/><path d="M26.5 7.4c3.9 1.6 6.2 6.2 5.9 13-.2 4.3-1.2 8.7-2.4 12.6h2.2c1.2-4 2.2-8.4 2.4-12.7.3-6.2-1.6-10.7-5.2-12.6-.9-.5-1.9-.7-2.9-.8z" fill="' + s + '" stroke="none"/><path d="M26.2 10.2c3.2 2.2 4.7 6.3 4.6 11.4-.1 3.8-.9 7.4-1.8 10.4" fill="none" stroke="' + st + '" stroke-width="1.25"/><path d="M17.2 16.5c1.5-.8 3.2-1.6 4.4-2.8" fill="none" stroke="' + st + '" stroke-width="1.2"/><circle cx="17.8" cy="13.2" r="1.2" fill="' + st + '" stroke="none"/><circle cx="13.2" cy="17.3" r="0.8" fill="' + st + '" stroke="none"/><path d="M10.2 36.2c0-2.1 2-3.4 4.8-3.4h15.2c2.8 0 4.8 1.3 4.8 3.4v2.8H10.2v-2.8z" fill="' + f + '"/><path d="M29.4 33c2.4.3 4.4 1.5 4.4 3.2v2.6h1v-2.6c0-2.1-2-3.4-4.8-3.4h-.6z" fill="' + s + '" stroke="none"/><path d="M11.8 36.3c3.8.9 17.6.9 21.4 0" fill="none" stroke="' + st + '" stroke-width="1.2"/></g>';
    } else if (norm.type === 'b') {
      body = '<g ' + baseAttr + '><circle cx="22.5" cy="6.8" r="2.6" fill="' + f + '"/><path d="M15.4 19.6c0-4.8 3.2-8.7 7.1-10.3 3.9 1.6 7.1 5.5 7.1 10.3 0 3.2-1.4 5.5-3.4 6.8h-7.4c-2-1.3-3.4-3.6-3.4-6.8z" fill="' + f + '"/><path d="M23.6 10c3.1 1.7 5.6 5.3 5.6 9.6 0 3-1.2 5.2-3 6.5h-1.8c1.9-1.5 3-3.7 3-6.5 0-3.9-1.7-7.1-3.8-9.6z" fill="' + s + '" stroke="none"/><path d="M23.5 14.5l4.4-2.8" fill="none" stroke="' + st + '" stroke-width="1.6"/><path d="M18.6 14a6.5 6.5 0 0 1 2.4-2.4" fill="none" stroke="' + h + '" stroke-width="1.15"/><path d="M16.5 26.8c0-1 2.7-1.7 6-1.7s6 .7 6 1.7c0 1-2.7 1.7-6 1.7s-6-.7-6-1.7z" fill="' + f + '"/><path d="M18.5 28.5c-.6 2.2-2.2 3.7-3.4 4.8h14.8c-1.2-1.1-2.8-2.6-3.4-4.8h-8z" fill="' + f + '"/><path d="M10.2 36.4c0-2.2 2.2-3.4 5.2-3.4h14.2c3 0 5.2 1.2 5.2 3.4v2.6H10.2v-2.6z" fill="' + f + '"/><path d="M29 33.2c2.6.2 4.6 1.3 4.6 3.2v2.4h1v-2.4c0-2.2-2.2-3.4-5.2-3.4h-.4z" fill="' + s + '" stroke="none"/><path d="M11.8 36.4c3.6.8 17.8.8 21.4 0" fill="none" stroke="' + st + '" stroke-width="1.2"/></g>';
    } else if (norm.type === 'q') {
      body = '<g ' + baseAttr + '><circle cx="8" cy="12" r="2.2" fill="' + f + '"/><circle cx="14.5" cy="9" r="2.2" fill="' + f + '"/><circle cx="22.5" cy="7.5" r="2.4" fill="' + f + '"/><circle cx="30.5" cy="9" r="2.2" fill="' + f + '"/><circle cx="37" cy="12" r="2.2" fill="' + f + '"/><path d="M9 14l4.5 14h18L36 14l-5.8 7.5L29 11.2l-6.5 9.6-6.5-9.6-1.2 10.3L9 14z" fill="' + f + '"/><path d="M34.2 16.4l-2.6 11.4h-3.8l2-10.2 4.4-1.2z" fill="' + s + '" stroke="none"/><path d="M13 28.5c2.8-1.4 16.2-1.4 19 0 .8 1.7.8 3.6 0 4.8H13c-.8-1.2-.8-3.1 0-4.8z" fill="' + f + '"/><path d="M13.6 31.2c3-.8 14.8-.8 17.8 0" fill="none" stroke="' + st + '" stroke-width="1.2"/><path d="M10.2 36.4c0-2.1 2-3.3 4.8-3.3h15c2.8 0 4.8 1.2 4.8 3.3v2.6H10.2v-2.6z" fill="' + f + '"/><path d="M29.4 33.3c2.4.2 4.2 1.3 4.2 3.1v2.4h1v-2.4c0-2.1-2-3.3-4.8-3.3h-.4z" fill="' + s + '" stroke="none"/><path d="M11.8 36.4c3.6.8 17.8.8 21.4 0" fill="none" stroke="' + st + '" stroke-width="1.2"/></g>';
    } else if (norm.type === 'k') {
      body = '<g ' + baseAttr + '><path d="M22.5 5v6.5M19.2 7.8h6.6" fill="none" stroke="' + st + '" stroke-width="2.1"/><path d="M17.5 14.2c0-2.6 2.2-4.2 5-4.2s5 1.6 5 4.2c0 1.3-.6 2.3-1.4 3h-7.2c-.8-.7-1.4-1.7-1.4-3z" fill="' + f + '"/><path d="M13.5 29.8c-4.2-3.5-5.6-8.6-3.2-11.8 2.2-3 7.2-3 12.2 1.2 5-4.2 10-4.2 12.2-1.2 2.4 3.2 1 8.3-3.2 11.8H13.5z" fill="' + f + '"/><path d="M29.5 16.5c2.2-.2 4 .5 5 1.8 2.2 3 .8 7.8-3 11.1h-2.5c3.5-3.4 4.4-7.9 2.4-10.7-.5-.7-1.2-1.5-1.9-2.2z" fill="' + s + '" stroke="none"/><path d="M22.5 19.2v10.2" fill="none" stroke="' + st + '" stroke-width="1.3"/><path d="M13 30c2.8-1.3 16.2-1.3 19 0 .7 1.2.7 2.4 0 3.4H13c-.7-1-.7-2.2 0-3.4z" fill="' + f + '"/><path d="M10.2 36.4c0-2.1 2-3.3 4.8-3.3h15c2.8 0 4.8 1.2 4.8 3.3v2.6H10.2v-2.6z" fill="' + f + '"/><path d="M29.4 33.3c2.4.2 4.2 1.3 4.2 3.1v2.4h1v-2.4c0-2.1-2-3.3-4.8-3.3h-.4z" fill="' + s + '" stroke="none"/><path d="M11.8 36.4c3.6.8 17.8.8 21.4 0" fill="none" stroke="' + st + '" stroke-width="1.2"/></g>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + body + '</svg>';
  }

  /* =========================================================
     4. UNIFIED 13 BADGES & BOARD THEMES
     ========================================================= */
  var BOARD_THEMES = [
    { id: 'blue',     name: 'Blue',     light: '#f0f4f8', dark: '#547da1' },
    { id: 'green',    name: 'Emerald',  light: '#eeeed2', dark: '#769656' },
    { id: 'walnut',   name: 'Walnut',   light: '#f0d9b5', dark: '#b58863' },
    { id: 'obsidian', name: 'Slate',    light: '#cbd5e1', dark: '#475569' },
    { id: 'cyber',    name: 'Cyber',    light: '#1e293b', dark: '#0f172a' }
  ];

  var BADGE_ORDER = ['brilliant', 'tricky', 'book', 'great', 'best', 'excellent', 'good', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder', 'checkmate'];
  var KEY_DOT_BADGES = { brilliant: 1, tricky: 1, great: 1, best: 1, inaccuracy: 1, mistake: 1, miss: 1, blunder: 1, checkmate: 1 };
  var BADGE_META = {
    brilliant:  { label: 'Brilliant',  color: '#1bada6', text: '!!', glyph: 'text', desc: 'An exceptionally strong, non-obvious move—usually a sound piece sacrifice—that shifts the game in your favor and is tough to spot.' },
    tricky:     { label: 'Tricky',     color: '#9333ea', text: '',   glyph: 'bolt' },
    book:       { label: 'Book',       color: '#a88865', text: '',   glyph: 'book' },
    great:      { label: 'Great',      color: '#5c8bb0', text: '!',  glyph: 'text' },
    best:       { label: 'Best',       color: '#96bc4b', text: '',   glyph: 'star' },
    excellent:  { label: 'Excellent',  color: '#81b64c', text: '',   glyph: 'thumb' },
    good:       { label: 'Good',       color: '#95b776', text: '',   glyph: 'check' },
    forced:     { label: 'Forced',     color: '#8a8886', text: '',   glyph: 'arrow' },
    inaccuracy: { label: 'Inaccuracy', color: '#f7c631', text: '?!', glyph: 'text' },
    mistake:    { label: 'Mistake',    color: '#e6912c', text: '?',  glyph: 'text' },
    miss:       { label: 'Miss',       color: '#ee6b59', text: '',   glyph: 'cross' },
    blunder:    { label: 'Blunder',    color: '#ca3431', text: '??', glyph: 'text' },
    checkmate:  { label: 'Checkmate',  color: '#f59e0b', text: '#',  glyph: 'text' }
  };
  function renderBadgeSVG(kind) {
    var m = BADGE_META[kind] || BADGE_META.good, inner = '';
    if (m.glyph === 'text') inner = '<text x="16" y="21.5" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="900" font-size="' + (m.text.length > 1 ? '14' : '17') + '">' + m.text + '</text>';
    else if (m.glyph === 'bolt') inner = '<path d="M18 6l-7 11h5l-2 9 7-11h-5l2-9z" fill="#ffffff"/>';
    else if (m.glyph === 'book') inner = '<path d="M9 10.5c2.2-1 4.8-.8 7 .8 2.2-1.6 4.8-1.8 7-.8V22c-2.2-.9-4.8-.7-7 .9-2.2-1.6-4.8-1.8-7-.9V10.5zm7 .8v11.6" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    else if (m.glyph === 'star') inner = '<path d="M16 7.5l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L16 7.5z" fill="#ffffff"/>';
    else if (m.glyph === 'thumb') inner = '<path d="M11 15h3v8h-3v-8zm4 0l2.5-6c1 0 1.8.8 1.8 1.8V14h3.2c1.1 0 1.9 1 1.7 2.1l-.9 5.2c-.2 1-.9 1.7-1.9 1.7H15v-8z" fill="#ffffff"/>';
    else if (m.glyph === 'check') inner = '<path d="M9.5 16.5l4.2 4.2 8.8-9.2" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>';
    else if (m.glyph === 'arrow') inner = '<path d="M9 16h12m0 0l-4.5-4.5M21 16l-4.5 4.5" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    else if (m.glyph === 'cross') inner = '<path d="M11 11l10 10M21 11L11 21" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="' + m.color + '" stroke="#ffffff" stroke-width="2"/>' + inner + '</svg>';
  }

  /* =========================================================
     5. EMBEDDED SimpleChess RULES ENGINE
     ========================================================= */
  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var FILES = 'abcdefgh';
  function sqToRC(sq) { return [8 - parseInt(sq[1], 10), FILES.indexOf(sq[0])]; }
  function rcToSq(r, c) { return FILES[c] + (8 - r); }
  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

  function SimpleChess(fen) {
    this.board = new Array(64).fill(null);
    this.turn = 'w';
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.ep = -1; this.halfmove = 0; this.fullmove = 1;
    this.load(fen || START_FEN);
  }
  SimpleChess.prototype.load = function (fen) {
    if (typeof fen !== 'string') return false;
    var parts = fen.trim().split(/\s+/); if (parts.length < 2) return false;
    var rows = parts[0].split('/'); if (rows.length !== 8) return false;
    var nb = new Array(64).fill(null), wk = 0, bk = 0;
    for (var r = 0; r < 8; r++) {
      var col = 0;
      for (var i = 0; i < rows[r].length; i++) {
        var ch = rows[r][i];
        if (ch >= '1' && ch <= '8') col += parseInt(ch, 10);
        else {
          var low = ch.toLowerCase(); if ('prnbqk'.indexOf(low) === -1 || col >= 8) return false;
          var color = ch === ch.toUpperCase() ? 'w' : 'b';
          if (low === 'k') { if (color === 'w') wk++; else bk++; }
          nb[r * 8 + col] = color + low.toUpperCase(); col++;
        }
      }
      if (col !== 8) return false;
    }
    if (wk !== 1 || bk !== 1 || (parts[1] !== 'w' && parts[1] !== 'b')) return false;
    var cs = parts[2] || '-', epS = parts[3] || '-', epI = -1;
    if (epS !== '-' && /^[a-h][36]$/.test(epS)) { var erc = sqToRC(epS); epI = erc[0] * 8 + erc[1]; }
    this.board = nb; this.turn = parts[1];
    this.castling = { wK: cs.indexOf('K') !== -1, wQ: cs.indexOf('Q') !== -1, bK: cs.indexOf('k') !== -1, bQ: cs.indexOf('q') !== -1 };
    this.ep = epI; this.halfmove = parseInt(parts[4], 10) || 0; this.fullmove = parseInt(parts[5], 10) || 1;
    return true;
  };
  SimpleChess.prototype.fen = function () {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var empty = 0, rs = '';
      for (var c = 0; c < 8; c++) {
        var p = this.board[r * 8 + c];
        if (!p) empty++; else { if (empty) { rs += empty; empty = 0; } rs += p[0] === 'w' ? p[1].toUpperCase() : p[1].toLowerCase(); }
      }
      if (empty) rs += empty; rows.push(rs);
    }
    var cs = (this.castling.wK ? 'K' : '') + (this.castling.wQ ? 'Q' : '') + (this.castling.bK ? 'k' : '') + (this.castling.bQ ? 'q' : '') || '-';
    var epS = this.ep >= 0 ? rcToSq(Math.floor(this.ep / 8), this.ep % 8) : '-';
    return rows.join('/') + ' ' + this.turn + ' ' + cs + ' ' + epS + ' ' + this.halfmove + ' ' + this.fullmove;
  };
  SimpleChess.prototype.posKey = function () {
    var s = '', b = this.board;
    for (var i = 0; i < 64; i++) {
      var p = b[i];
      s += p ? (p[0] === 'w' ? p[1] : p[1].toLowerCase()) : '.';
    }
    return s + this.turn + (this.castling.wK ? 1 : 0) + (this.castling.wQ ? 1 : 0) + (this.castling.bK ? 1 : 0) + (this.castling.bQ ? 1 : 0) + ':' + this.ep;
  };
  SimpleChess.prototype.pieceAt = function (sq) { var rc = sqToRC(sq); return inBounds(rc[0], rc[1]) ? this.board[rc[0] * 8 + rc[1]] : null; };
  SimpleChess.prototype.findKing = function (col) { var k = col + 'K'; for (var i = 0; i < 64; i++) if (this.board[i] === k) return i; return -1; };
  SimpleChess.prototype.isAttacked = function (idx, by) {
    var r = Math.floor(idx / 8), c = idx % 8, b = this.board, i, nr, nc, p;
    var pr = by === 'w' ? r + 1 : r - 1;
    if (inBounds(pr, c - 1) && b[pr * 8 + c - 1] === by + 'P') return true;
    if (inBounds(pr, c + 1) && b[pr * 8 + c + 1] === by + 'P') return true;
    var nD = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (i = 0; i < 8; i++) { nr = r + nD[i][0]; nc = c + nD[i][1]; if (inBounds(nr, nc) && b[nr * 8 + nc] === by + 'N') return true; }
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; nr = r + dr; nc = c + dc; if (inBounds(nr, nc) && b[nr * 8 + nc] === by + 'K') return true; }
    var bD = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (i = 0; i < 4; i++) { nr = r + bD[i][0]; nc = c + bD[i][1]; while (inBounds(nr, nc)) { p = b[nr * 8 + nc]; if (p) { if (p === by + 'B' || p === by + 'Q') return true; break; } nr += bD[i][0]; nc += bD[i][1]; } }
    var rD = [[-1,0],[1,0],[0,-1],[0,1]];
    for (i = 0; i < 4; i++) { nr = r + rD[i][0]; nc = c + rD[i][1]; while (inBounds(nr, nc)) { p = b[nr * 8 + nc]; if (p) { if (p === by + 'R' || p === by + 'Q') return true; break; } nr += rD[i][0]; nc += rD[i][1]; } }
    return false;
  };
  SimpleChess.prototype.inCheck = function (col) { var c = col || this.turn, k = this.findKing(c); return k >= 0 && this.isAttacked(k, c === 'w' ? 'b' : 'w'); };
  SimpleChess.prototype.pseudoMoves = function () {
    var moves = [], t = this.turn, opp = t === 'w' ? 'b' : 'w', b = this.board;
    for (var idx = 0; idx < 64; idx++) {
      var p = b[idx]; if (!p || p[0] !== t) continue;
      var type = p[1], r = Math.floor(idx / 8), c = idx % 8;
      if (type === 'P') {
        var dir = t === 'w' ? -1 : 1, startR = t === 'w' ? 6 : 1, promoR = t === 'w' ? 0 : 7, nr = r + dir;
        if (inBounds(nr, c) && !b[nr * 8 + c]) {
          if (nr === promoR) ['Q','R','B','N'].forEach(function (pr) { moves.push({ from: idx, to: nr * 8 + c, piece: p, captured: null, promo: pr, ep: false, castle: null }); });
          else { moves.push({ from: idx, to: nr * 8 + c, piece: p, captured: null, promo: null, ep: false, castle: null }); var nr2 = r + dir * 2; if (r === startR && !b[nr2 * 8 + c]) moves.push({ from: idx, to: nr2 * 8 + c, piece: p, captured: null, promo: null, ep: false, castle: null }); }
        }
        for (var ci = -1; ci <= 1; ci += 2) {
          var nc = c + ci; if (!inBounds(nr, nc)) continue; var ti = nr * 8 + nc, tg = b[ti];
          if (tg && tg[0] === opp) { if (nr === promoR) ['Q','R','B','N'].forEach(function (pr) { moves.push({ from: idx, to: ti, piece: p, captured: tg, promo: pr, ep: false, castle: null }); }); else moves.push({ from: idx, to: ti, piece: p, captured: tg, promo: null, ep: false, castle: null }); }
          else if (ti === this.ep) moves.push({ from: idx, to: ti, piece: p, captured: opp + 'P', promo: null, ep: true, castle: null });
        }
      } else if (type === 'N') {
        var nD = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (var i = 0; i < 8; i++) { var nrn = r + nD[i][0], ncn = c + nD[i][1]; if (!inBounds(nrn, ncn)) continue; var tgn = b[nrn * 8 + ncn]; if (!tgn || tgn[0] === opp) moves.push({ from: idx, to: nrn * 8 + ncn, piece: p, captured: tgn, promo: null, ep: false, castle: null }); }
      } else if (type === 'B' || type === 'R' || type === 'Q') {
        var dirs = []; if (type === 'B' || type === 'Q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]); if (type === 'R' || type === 'Q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (var d = 0; d < dirs.length; d++) { var sr = r + dirs[d][0], sc = c + dirs[d][1]; while (inBounds(sr, sc)) { var si = sr * 8 + sc, sp = b[si]; if (!sp) moves.push({ from: idx, to: si, piece: p, captured: null, promo: null, ep: false, castle: null }); else { if (sp[0] === opp) moves.push({ from: idx, to: si, piece: p, captured: sp, promo: null, ep: false, castle: null }); break; } sr += dirs[d][0]; sc += dirs[d][1]; } }
      } else if (type === 'K') {
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; var kr = r + dr, kc = c + dc; if (!inBounds(kr, kc)) continue; var kp = b[kr * 8 + kc]; if (!kp || kp[0] === opp) moves.push({ from: idx, to: kr * 8 + kc, piece: p, captured: kp, promo: null, ep: false, castle: null }); }
        var hr = t === 'w' ? 7 : 0;
        if (r === hr && c === 4 && !this.isAttacked(idx, opp)) {
          if (this.castling[t + 'K'] && !b[hr * 8 + 5] && !b[hr * 8 + 6] && b[hr * 8 + 7] === t + 'R' && !this.isAttacked(hr * 8 + 5, opp) && !this.isAttacked(hr * 8 + 6, opp)) moves.push({ from: idx, to: hr * 8 + 6, piece: p, captured: null, promo: null, ep: false, castle: 'K' });
          if (this.castling[t + 'Q'] && !b[hr * 8 + 3] && !b[hr * 8 + 2] && !b[hr * 8 + 1] && b[hr * 8 + 0] === t + 'R' && !this.isAttacked(hr * 8 + 3, opp) && !this.isAttacked(hr * 8 + 2, opp)) moves.push({ from: idx, to: hr * 8 + 2, piece: p, captured: null, promo: null, ep: false, castle: 'Q' });
        }
      }
    }
    return moves;
  };
  SimpleChess.prototype.applyRaw = function (m) {
    var undo = { from: m.from, to: m.to, piece: m.piece, captured: this.board[m.to], ep: this.ep, halfmove: this.halfmove, fullmove: this.fullmove, castling: { wK: this.castling.wK, wQ: this.castling.wQ, bK: this.castling.bK, bQ: this.castling.bQ }, epCapIdx: -1, epCapPiece: null, castle: m.castle };
    var b = this.board, t = this.turn; b[m.to] = m.promo ? t + m.promo : m.piece; b[m.from] = null;
    if (m.ep) { var ci = t === 'w' ? m.to + 8 : m.to - 8; undo.epCapIdx = ci; undo.epCapPiece = b[ci]; b[ci] = null; }
    if (m.castle === 'K') { var hr = Math.floor(m.from / 8); b[hr * 8 + 5] = b[hr * 8 + 7]; b[hr * 8 + 7] = null; }
    else if (m.castle === 'Q') { var hrq = Math.floor(m.from / 8); b[hrq * 8 + 3] = b[hrq * 8 + 0]; b[hrq * 8 + 0] = null; }
    if (m.piece === 'wK') { this.castling.wK = false; this.castling.wQ = false; }
    if (m.piece === 'bK') { this.castling.bK = false; this.castling.bQ = false; }
    if (m.from === 63 || m.to === 63) this.castling.wK = false; if (m.from === 56 || m.to === 56) this.castling.wQ = false;
    if (m.from === 7 || m.to === 7) this.castling.bK = false; if (m.from === 0 || m.to === 0) this.castling.bQ = false;
    this.ep = (m.piece[1] === 'P' && Math.abs(m.to - m.from) === 16) ? (m.from + m.to) / 2 : -1;
    this.halfmove = (m.piece[1] === 'P' || m.captured) ? 0 : this.halfmove + 1;
    if (t === 'b') this.fullmove++; this.turn = t === 'w' ? 'b' : 'w';
    return undo;
  };
  SimpleChess.prototype.undoRaw = function (u) {
    var b = this.board; this.turn = this.turn === 'w' ? 'b' : 'w'; b[u.from] = u.piece; b[u.to] = u.captured;
    if (u.epCapIdx >= 0) b[u.epCapIdx] = u.epCapPiece;
    if (u.castle === 'K') { var hr = Math.floor(u.from / 8); b[hr * 8 + 7] = b[hr * 8 + 5]; b[hr * 8 + 5] = null; }
    else if (u.castle === 'Q') { var hrq = Math.floor(u.from / 8); b[hrq * 8 + 0] = b[hrq * 8 + 3]; b[hrq * 8 + 3] = null; }
    this.castling = u.castling; this.ep = u.ep; this.halfmove = u.halfmove; this.fullmove = u.fullmove;
  };
  SimpleChess.prototype.legalMoves = function () {
    var t = this.turn, pm = this.pseudoMoves(), out = [];
    for (var i = 0; i < pm.length; i++) { var u = this.applyRaw(pm[i]); if (!this.inCheck(t)) out.push(pm[i]); this.undoRaw(u); }
    return out;
  };
  SimpleChess.prototype.moveToUCI = function (m) { return rcToSq(Math.floor(m.from / 8), m.from % 8) + rcToSq(Math.floor(m.to / 8), m.to % 8) + (m.promo ? m.promo.toLowerCase() : ''); };
  SimpleChess.prototype.formatSAN = function (m, allLegal) {
    if (m.castle === 'K' || m.castle === 'Q') { var uc = this.applyRaw(m), sf = this.isCheckmate() ? '#' : (this.inCheck() ? '+' : ''); this.undoRaw(uc); return (m.castle === 'K' ? 'O-O' : 'O-O-O') + sf; }
    var pT = m.piece[1], fS = rcToSq(Math.floor(m.from / 8), m.from % 8), tS = rcToSq(Math.floor(m.to / 8), m.to % 8), san = '';
    if (pT === 'P') { if (m.captured) san += fS[0] + 'x'; san += tS; if (m.promo) san += '=' + m.promo; }
    else {
      san += pT; var leg = allLegal || this.legalMoves(), sF = false, sR = false, cf = false;
      for (var i = 0; i < leg.length; i++) { var o = leg[i]; if (o.from === m.from) continue; if (o.piece === m.piece && o.to === m.to) { cf = true; if ((o.from % 8) === (m.from % 8)) sF = true; if (Math.floor(o.from / 8) === Math.floor(m.from / 8)) sR = true; } }
      if (cf) { if (!sF) san += fS[0]; else if (!sR) san += fS[1]; else san += fS; }
      if (m.captured) san += 'x'; san += tS;
    }
    var u = this.applyRaw(m); if (this.isCheckmate()) san += '#'; else if (this.inCheck()) san += '+'; this.undoRaw(u);
    return san;
  };
  SimpleChess.prototype.moveByUCI = function (uci) {
    if (!uci || uci.length < 4) return null;
    var f = uci.slice(0,2), t = uci.slice(2,4), pr = uci[4] ? uci[4].toUpperCase() : null, leg = this.legalMoves();
    for (var i = 0; i < leg.length; i++) {
      var m = leg[i], mf = rcToSq(Math.floor(m.from / 8), m.from % 8), mt = rcToSq(Math.floor(m.to / 8), m.to % 8);
      if (mf === f && mt === t && (!pr || m.promo === pr)) {
        var san = this.formatSAN(m, leg); this.applyRaw(m);
        return { move: m, from: mf, to: mt, uci: this.moveToUCI(m), san: san, captured: m.captured, promo: m.promo, piece: m.piece, castle: m.castle };
      }
    }
    return null;
  };
  SimpleChess.prototype.moveBySAN = function (tok) {
    var cl = tok.replace(/[+#!?]+$/g, '').trim(); if (cl === '0-0') cl = 'O-O'; if (cl === '0-0-0') cl = 'O-O-O';
    var leg = this.legalMoves();
    for (var i = 0; i < leg.length; i++) {
      var m = leg[i], s = this.formatSAN(m, leg).replace(/[+#]+$/g, '');
      if (s === cl) {
        var full = this.formatSAN(m, leg), mf = rcToSq(Math.floor(m.from / 8), m.from % 8), mt = rcToSq(Math.floor(m.to / 8), m.to % 8);
        this.applyRaw(m);
        return { move: m, from: mf, to: mt, uci: this.moveToUCI(m), san: full, captured: m.captured, promo: m.promo, piece: m.piece, castle: m.castle };
      }
    }
    return null;
  };
  SimpleChess.prototype.isCheckmate = function () { return this.inCheck() && this.legalMoves().length === 0; };
  SimpleChess.prototype.isInsufficientMaterial = function () {
    var nk = []; for (var i = 0; i < 64; i++) { var p = this.board[i]; if (p && p[1] !== 'K') nk.push(p[1]); }
    return nk.length === 0 || (nk.length === 1 && (nk[0] === 'B' || nk[0] === 'N'));
  };
  SimpleChess.prototype.isGameOver = function () { return this.legalMoves().length === 0 || this.halfmove >= 100 || this.isInsufficientMaterial(); };

  /* =========================================================
     6. OP CHESS ENGINE (Tapered Eval, TT, Killers, History,
        Iterative Deepening, Multi-Move PV, Opening Detector)
     ========================================================= */
  var MAT_VAL = { P: 100, N: 320, B: 335, R: 500, Q: 910, K: 0 };
  var PHASE_W = { P: 0, N: 1, B: 1, R: 2, Q: 4, K: 0 };

  var PST_P_MG = [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,12,12,22,32,32,22,12,12,5,5,12,28,28,12,5,5,0,0,2,26,26,2,0,0,5,-4,-8,2,2,-8,-4,5,5,10,10,-22,-22,10,10,5,0,0,0,0,0,0,0,0];
  var PST_P_EG = [0,0,0,0,0,0,0,0,85,85,85,85,85,85,85,85,55,55,55,55,55,55,55,55,32,32,32,32,32,32,32,32,16,16,16,16,16,16,16,16,6,6,6,6,6,6,6,6,2,2,2,2,2,2,2,2,0,0,0,0,0,0,0,0];
  var PST_N = [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,4,4,0,-20,-40,-30,4,14,18,18,14,4,-30,-30,6,18,24,24,18,6,-30,-30,4,16,22,22,16,4,-30,-30,6,12,16,16,12,6,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50];
  var PST_B = [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,2,10,12,12,10,2,-10,-10,6,10,14,14,10,6,-10,-10,2,12,14,14,12,2,-10,-10,10,12,12,12,12,10,-10,-10,6,0,0,0,0,6,-10,-20,-10,-10,-10,-10,-10,-10,-20];
  var PST_R = [0,0,0,2,2,0,0,0,8,14,14,14,14,14,14,8,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,2,8,8,2,0,0];
  var PST_Q = [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,6,6,6,6,0,-10,-5,0,6,6,6,6,0,-5,0,0,6,6,6,6,0,-5,-10,5,6,6,6,6,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20];
  var PST_K_MG = [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,34,12,0,0,12,34,20];
  var PST_K_EG = [-40,-30,-20,-20,-20,-20,-30,-40,-30,-10,0,5,5,0,-10,-30,-20,0,16,22,22,16,0,-20,-20,5,22,30,30,22,5,-20,-20,5,22,30,30,22,5,-20,-20,0,16,22,22,16,0,-20,-30,-10,0,5,5,0,-10,-30,-40,-30,-20,-20,-20,-20,-30,-40];
  var PST_MAP = { N: PST_N, B: PST_B, R: PST_R, Q: PST_Q };

  var OPENING_BOOK = {
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4','d2d4','g1f3','c2c4'],
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e7e5','c7c5','e7e6','c7c6','d7d5'],
    'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['d7d5','g8f6','e7e6','c7c5'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['g1f3','f1c4','b1c3','d2d4','f2f4'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['b8c6','g8f6','d7d6'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['f1c4','f1b5','d2d4','b1c3'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['f8c5','g8f6','d7d6'],
    'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['a7a6','g8f6','d7d6'],
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6': ['g1f3','b1c3','c2c3'],
    'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['c2c4','g1f3','c1f4'],
    'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4','d2d3','g1f3'],
    'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['d2d4','b1c3','g1f3'],
    'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': ['c2c4','g1f3','c1f4']
  };
  var ECO_OPENINGS = [
    { seq: 'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4', name: 'Philidor: Opera Game' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 f6d5 g5f7', name: 'Fried Liver Attack' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5', name: 'Two Knights Attack' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', name: 'Two Knights Defense' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', name: 'Giuoco Piano (Italian)' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1', name: 'Ruy Lopez: Morphy Defense' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', name: 'Ruy Lopez: Morphy Defense' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6', name: 'Ruy Lopez: Berlin Defense' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1b5', name: 'Ruy Lopez (Spanish)' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 f1c4', name: 'Italian Game' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 d2d4', name: 'Scotch Game' },
    { seq: 'e2e4 e7e5 g1f3 b8c6 b1c3 g8f6', name: 'Four Knights Game' },
    { seq: 'e2e4 e7e5 g1f3 g8f6', name: "Petrov's Defense" },
    { seq: 'e2e4 e7e5 g1f3 d7d6', name: 'Philidor Defense' },
    { seq: 'e2e4 e7e5 f2f4', name: "King's Gambit" },
    { seq: 'e2e4 e7e5 b1c3', name: 'Vienna Game' },
    { seq: 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', name: 'Sicilian Najdorf' },
    { seq: 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6', name: 'Sicilian Dragon' },
    { seq: 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4', name: 'Open Sicilian' },
    { seq: 'e2e4 c7c5 b1c3', name: 'Closed Sicilian' },
    { seq: 'e2e4 c7c5 c2c3', name: 'Sicilian Alapin' },
    { seq: 'e2e4 c7c5', name: 'Sicilian Defense' },
    { seq: 'e2e4 e7e6 d2d4 d7d5', name: 'French Defense' },
    { seq: 'e2e4 e7e6', name: 'French Defense' },
    { seq: 'e2e4 c7c6 d2d4 d7d5', name: 'Caro-Kann Defense' },
    { seq: 'e2e4 c7c6', name: 'Caro-Kann Defense' },
    { seq: 'e2e4 d7d5', name: 'Scandinavian Defense' },
    { seq: 'd2d4 d7d5 c2c4 e7e6', name: "Queen's Gambit Declined" },
    { seq: 'd2d4 d7d5 c2c4 d5c4', name: "Queen's Gambit Accepted" },
    { seq: 'd2d4 d7d5 c2c4 c7c6', name: 'Slav Defense' },
    { seq: 'd2d4 d7d5 c2c4', name: "Queen's Gambit" },
    { seq: 'd2d4 d7d5 c1f4', name: 'London System' },
    { seq: 'd2d4 g8f6 c1f4', name: 'London System' },
    { seq: 'd2d4 g8f6 c2c4 g7g6', name: "King's Indian Defense" },
    { seq: 'd2d4 g8f6 c2c4 e7e6', name: 'Nimzo / Queen\'s Indian' },
    { seq: 'c2c4', name: 'English Opening' },
    { seq: 'g1f3', name: 'Reti Opening' },
    { seq: 'e2e4 e7e5', name: "King's Pawn Game" },
    { seq: 'e2e4', name: "King's Pawn Opening" },
    { seq: 'd2d4 d7d5', name: "Queen's Pawn Game" },
    { seq: 'd2d4', name: "Queen's Pawn Opening" }
  ];

  function detectOpeningName() {
    if (state.positions[0] !== START_FEN) return 'Custom Position';
    if (state.currentPly === 0) return 'Starting Position';
    var seq = state.moveHistory.slice(0, state.currentPly).map(function (m) { return m.uci; }).join(' ');
    for (var i = 0; i < ECO_OPENINGS.length; i++) {
      var target = ECO_OPENINGS[i].seq;
      if (seq === target || seq.indexOf(target + ' ') === 0) return ECO_OPENINGS[i].name;
    }
    return 'Open Game';
  }

  function bookKey(fen) { return fen.split(/\s+/).slice(0, 4).join(' '); }
  function isBookMove(fen, uci) { var l = OPENING_BOOK[bookKey(fen)]; return Array.isArray(l) && l.indexOf(uci) !== -1; }

  function clampWhiteCp(cp) {
    if (!Number.isFinite(cp)) return 0;
    return Math.max(-12000, Math.min(12000, Math.round(cp)));
  }
  function cpToEP(whiteCp) {
    var c = clampWhiteCp(whiteCp);
    var ep = 1 / (1 + Math.exp(-0.00368208 * c));
    if (!Number.isFinite(ep)) return 0.5;
    return Math.max(0.01, Math.min(0.99, ep));
  }
  function formatEvalText(whiteCp) {
    var cp = clampWhiteCp(whiteCp);
    if (Math.abs(cp) >= 9000) {
      var dist = Math.max(1, Math.ceil((10000 - Math.abs(cp)) / 20));
      return (cp > 0 ? 'W #M' : 'B #M') + dist;
    }
    var pawns = cp / 100;
    if (Math.abs(pawns) < 0.05) return '0.0';
    return (pawns > 0 ? 'W +' : 'B +') + Math.abs(pawns).toFixed(1);
  }

  /* Tapered Middlegame + Endgame Evaluation (White Perspective) */
  function evaluateWhitePerspective(chess) {
    if (chess.isCheckmate()) return chess.turn === 'w' ? -10000 : 10000;
    var mg = 0, eg = 0, phase = 0;
    var wB = 0, bB = 0, b = chess.board;
    var wPF = [0,0,0,0,0,0,0,0], bPF = [0,0,0,0,0,0,0,0];
    var wPawns = [], bPawns = [], wRooks = [], bRooks = [];
    var wKingIdx = -1, bKingIdx = -1;

    for (var i = 0; i < 64; i++) {
      var p = b[i]; if (!p) continue;
      var col = p[0], type = p[1], r = Math.floor(i / 8), c = i % 8;
      var pstIdx = col === 'w' ? i : (7 - r) * 8 + c;
      var mat = MAT_VAL[type];
      phase += PHASE_W[type];

      if (type === 'P') {
        var pMg = mat + PST_P_MG[pstIdx], pEg = mat + PST_P_EG[pstIdx];
        if (col === 'w') { mg += pMg; eg += pEg; wPF[c]++; wPawns.push(i); }
        else { mg -= pMg; eg -= pEg; bPF[c]++; bPawns.push(i); }
      } else if (type === 'K') {
        if (col === 'w') { mg += PST_K_MG[pstIdx]; eg += PST_K_EG[pstIdx]; wKingIdx = i; }
        else { mg -= PST_K_MG[pstIdx]; eg -= PST_K_EG[pstIdx]; bKingIdx = i; }
      } else {
        var pv = mat + (PST_MAP[type][pstIdx] || 0);
        if (col === 'w') {
          mg += pv; eg += pv;
          if (type === 'B') wB++;
          if (type === 'R') wRooks.push(i);
        } else {
          mg -= pv; eg -= pv;
          if (type === 'B') bB++;
          if (type === 'R') bRooks.push(i);
        }
      }
    }

    // Bishop pair
    if (wB >= 2) { mg += 34; eg += 48; }
    if (bB >= 2) { mg -= 34; eg -= 48; }

    // Pawn structure: doubled & isolated
    for (var f = 0; f < 8; f++) {
      if (wPF[f] > 1) { mg -= 12 * (wPF[f] - 1); eg -= 18 * (wPF[f] - 1); }
      if (bPF[f] > 1) { mg += 12 * (bPF[f] - 1); eg += 18 * (bPF[f] - 1); }
      if (wPF[f] > 0 && (f === 0 || !wPF[f - 1]) && (f === 7 || !wPF[f + 1])) { mg -= 12; eg -= 16; }
      if (bPF[f] > 0 && (f === 0 || !bPF[f - 1]) && (f === 7 || !bPF[f + 1])) { mg += 12; eg += 16; }
    }

    // Passed pawn bonuses (scaled heavily in endgame)
    var passedBonusMg = [0, 60, 38, 22, 12, 6, 4, 0];
    var passedBonusEg = [0, 125, 82, 48, 26, 14, 8, 0];
    for (var wp = 0; wp < wPawns.length; wp++) {
      var wr = Math.floor(wPawns[wp] / 8), wc = wPawns[wp] % 8, blocked = false;
      for (var bp = 0; bp < bPawns.length; bp++) {
        var br = Math.floor(bPawns[bp] / 8), bc = bPawns[bp] % 8;
        if (br < wr && Math.abs(bc - wc) <= 1) { blocked = true; break; }
      }
      if (!blocked) { mg += passedBonusMg[wr]; eg += passedBonusEg[wr]; }
    }
    for (var bp2 = 0; bp2 < bPawns.length; bp2++) {
      var br2 = Math.floor(bPawns[bp2] / 8), bc2 = bPawns[bp2] % 8, blocked2 = false;
      for (var wp2 = 0; wp2 < wPawns.length; wp2++) {
        var wr2 = Math.floor(wPawns[wp2] / 8), wc2 = wPawns[wp2] % 8;
        if (wr2 > br2 && Math.abs(wc2 - bc2) <= 1) { blocked2 = true; break; }
      }
      if (!blocked2) { mg -= passedBonusMg[7 - br2]; eg -= passedBonusEg[7 - br2]; }
    }

    // Rooks on open/semi-open files + 7th rank
    for (var ri = 0; ri < wRooks.length; ri++) {
      var rr = Math.floor(wRooks[ri] / 8), rc = wRooks[ri] % 8;
      if (wPF[rc] === 0) { var opB = bPF[rc] === 0 ? 22 : 11; mg += opB; eg += opB; }
      if (rr === 1) { mg += 22; eg += 30; }
    }
    for (var ri2 = 0; ri2 < bRooks.length; ri2++) {
      var rr2 = Math.floor(bRooks[ri2] / 8), rc2 = bRooks[ri2] % 8;
      if (bPF[rc2] === 0) { var opB2 = wPF[rc2] === 0 ? 22 : 11; mg -= opB2; eg -= opB2; }
      if (rr2 === 6) { mg -= 22; eg -= 30; }
    }

    // Middlegame King pawn shield
    if (wKingIdx >= 0 && Math.floor(wKingIdx / 8) === 7) {
      var wkc = wKingIdx % 8;
      if (wkc >= 5 || wkc <= 2) {
        for (var sc = Math.max(0, wkc - 1); sc <= Math.min(7, wkc + 1); sc++) {
          if (b[6 * 8 + sc] === 'wP') mg += 11;
          else if (b[5 * 8 + sc] === 'wP') mg += 5;
        }
      }
    }
    if (bKingIdx >= 0 && Math.floor(bKingIdx / 8) === 0) {
      var bkc = bKingIdx % 8;
      if (bkc >= 5 || bkc <= 2) {
        for (var sc2 = Math.max(0, bkc - 1); sc2 <= Math.min(7, bkc + 1); sc2++) {
          if (b[1 * 8 + sc2] === 'bP') mg -= 11;
          else if (b[2 * 8 + sc2] === 'bP') mg -= 5;
        }
      }
    }

    var mgWeight = Math.min(24, phase);
    var egWeight = 24 - mgWeight;
    var blended = (mg * mgWeight + eg * egWeight) / 24;
    return clampWhiteCp(blended);
  }

  function evalForSide(chess) {
    var w = evaluateWhitePerspective(chess);
    return chess.turn === 'w' ? w : -w;
  }

  /* Transposition Table, Killers, History & Search Engine */
  var MATE_SCORE = 10000;
  var TT_EXACT = 0, TT_LOWER = 1, TT_UPPER = 2;
  var tt = new Map();
  var killers = [];
  var historyTable = {};
  var searchNodes = 0;
  var searchDeadline = 0;
  var searchAborted = false;

  function clearSearchHeuristics() {
    killers = [];
    for (var i = 0; i < 32; i++) killers.push([null, null]);
    historyTable = {};
  }
  clearSearchHeuristics();

  function mvvScore(m) {
    if (!m.captured) return m.promo ? 9000 : 0;
    return 10 * MAT_VAL[m.captured[1]] - MAT_VAL[m.piece[1]] + (m.promo ? 8000 : 0);
  }

  function scoreMoveForOrdering(chess, m, ttMoveUci, ply) {
    var uci = chess.moveToUCI(m);
    if (ttMoveUci && uci === ttMoveUci) return 1000000;
    if (m.promo) return 900000 + (m.promo === 'Q' ? 900 : 300);
    if (m.captured) return 500000 + mvvScore(m);
    var k = killers[ply];
    if (k) {
      if (k[0] === uci) return 300000;
      if (k[1] === uci) return 290000;
    }
    return historyTable[m.piece + m.to] || 0;
  }

  function orderMoves(chess, moves, ttMoveUci, ply) {
    var scored = new Array(moves.length);
    for (var i = 0; i < moves.length; i++) {
      scored[i] = { m: moves[i], s: scoreMoveForOrdering(chess, moves[i], ttMoveUci, ply) };
    }
    scored.sort(function (a, b) { return b.s - a.s; });
    for (var j = 0; j < moves.length; j++) moves[j] = scored[j].m;
    return moves;
  }

  function qSearch(chess, alpha, beta, qd) {
    searchNodes++;
    if ((searchNodes & 1023) === 0 && searchDeadline && Date.now() > searchDeadline) {
      searchAborted = true;
      return alpha;
    }
    var stand = evalForSide(chess);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (qd <= 0) return alpha;

    var moves = chess.legalMoves().filter(function (m) { return !!m.captured || !!m.promo; });
    if (!moves.length) return alpha;
    moves.sort(function (a, b) { return mvvScore(b) - mvvScore(a); });

    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      // Delta pruning
      var gain = (m.captured ? MAT_VAL[m.captured[1]] : 0) + (m.promo ? 800 : 0);
      if (stand + gain + 180 < alpha) continue;
      var u = chess.applyRaw(m);
      var sc = -qSearch(chess, -beta, -alpha, qd - 1);
      chess.undoRaw(u);
      if (searchAborted) return alpha;
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function alphaBeta(chess, depth, alpha, beta, ply) {
    searchNodes++;
    if ((searchNodes & 1023) === 0 && searchDeadline && Date.now() > searchDeadline) {
      searchAborted = true;
      return alpha;
    }

    if (chess.halfmove >= 100 || chess.isInsufficientMaterial()) return 0;

    var origAlpha = alpha;
    var key = chess.posKey();
    var entry = tt.get(key);
    var ttMoveUci = entry ? entry.bestUci : null;
    if (entry && entry.depth >= depth) {
      var ttScore = entry.score;
      if (ttScore > 9000) ttScore -= ply * 10;
      else if (ttScore < -9000) ttScore += ply * 10;
      if (entry.flag === TT_EXACT) return ttScore;
      if (entry.flag === TT_LOWER && ttScore > alpha) alpha = ttScore;
      else if (entry.flag === TT_UPPER && ttScore < beta) beta = ttScore;
      if (alpha >= beta) return ttScore;
    }

    if (depth <= 0) return qSearch(chess, alpha, beta, 5);

    var inChk = chess.inCheck();
    // Null Move Pruning (R=2) when not in check and enough depth
    if (!inChk && depth >= 3 && beta < 9000 && alpha > -9000 && ply > 0) {
      var savedEp = chess.ep;
      chess.ep = -1;
      chess.turn = chess.turn === 'w' ? 'b' : 'w';
      var nmpScore = -alphaBeta(chess, depth - 3, -beta, -beta + 1, ply + 1);
      chess.turn = chess.turn === 'w' ? 'b' : 'w';
      chess.ep = savedEp;
      if (searchAborted) return alpha;
      if (nmpScore >= beta) return beta;
    }

    var legal = chess.legalMoves();
    if (!legal.length) return inChk ? -(MATE_SCORE - ply * 10) : 0;

    orderMoves(chess, legal, ttMoveUci, ply);

    var best = -MATE_SCORE - 200;
    var bestUci = null;

    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      var u = chess.applyRaw(m);
      var sc;
      // Principal Variation Search (PVS) + Late Move Reductions (LMR)
      if (i === 0) {
        sc = -alphaBeta(chess, depth - 1, -beta, -alpha, ply + 1);
      } else {
        var reduction = 0;
        if (i >= 4 && depth >= 3 && !inChk && !m.captured && !m.promo && !chess.inCheck()) {
          reduction = (i >= 10 && depth >= 5) ? 2 : 1;
        }
        sc = -alphaBeta(chess, depth - 1 - reduction, -alpha - 1, -alpha, ply + 1);
        if (sc > alpha && reduction > 0 && !searchAborted) {
          sc = -alphaBeta(chess, depth - 1, -alpha - 1, -alpha, ply + 1);
        }
        if (sc > alpha && sc < beta && !searchAborted) {
          sc = -alphaBeta(chess, depth - 1, -beta, -alpha, ply + 1);
        }
      }
      chess.undoRaw(u);
      if (searchAborted) return best > -MATE_SCORE - 150 ? best : alpha;

      if (sc > best) {
        best = sc;
        bestUci = chess.moveToUCI(m);
      }
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) {
        if (!m.captured && !m.promo) {
          var k = killers[ply];
          if (k && k[0] !== bestUci) { k[1] = k[0]; k[0] = bestUci; }
          var hk = m.piece + m.to;
          historyTable[hk] = (historyTable[hk] || 0) + depth * depth * 16;
        }
        break;
      }
    }

    if (tt.size > 100000) tt.clear();
    var storeScore = best;
    if (storeScore > 9000) storeScore += ply * 10;
    else if (storeScore < -9000) storeScore -= ply * 10;
    var flag = best <= origAlpha ? TT_UPPER : (best >= beta ? TT_LOWER : TT_EXACT);
    tt.set(key, { depth: depth, score: storeScore, flag: flag, bestUci: bestUci });
    return best;
  }

  function extractPVLine(fen, firstUci, maxPlies) {
    var ch = new SimpleChess(fen);
    var res = ch.moveByUCI(firstUci);
    if (!res) return [];
    var line = [res.san];
    var seen = {};
    seen[ch.posKey()] = true;
    for (var i = 1; i < (maxPlies || 5); i++) {
      var entry = tt.get(ch.posKey());
      if (!entry || !entry.bestUci) break;
      var nxt = ch.moveByUCI(entry.bestUci);
      if (!nxt) break;
      line.push(nxt.san);
      var k = ch.posKey();
      if (seen[k]) break;
      seen[k] = true;
    }
    return line;
  }

  /* Iterative Deepening Root Search (Up to Depth 8 / 5000 Max Mode) */
  function searchAllLegalMoves(chess, depth, timeBudgetMs) {
    var legal = chess.legalMoves();
    if (!legal.length) return [];
    var fen = chess.fen();
    var targetD = Math.max(1, Math.min(8, depth || 6));
    var t0 = Date.now();
    var budget = timeBudgetMs || (
      targetD <= 2 ? 160 :
      targetD === 3 ? 320 :
      targetD === 4 ? 580 :
      targetD === 5 ? 950 :
      targetD === 6 ? 1500 :
      targetD === 7 ? 2200 : 3200
    );

    searchNodes = 0;
    searchDeadline = t0 + budget;
    searchAborted = false;
    clearSearchHeuristics();

    var results = legal.map(function (m) {
      var san = chess.formatSAN(m, legal);
      var uci = chess.moveToUCI(m);
      return {
        move: m, uci: uci, san: san,
        from: rcToSq(Math.floor(m.from / 8), m.from % 8),
        to: rcToSq(Math.floor(m.to / 8), m.to % 8),
        whiteCp: 0, moverCp: 0, givesCheck: san.indexOf('+') !== -1 || san.indexOf('#') !== -1,
        isMate: san.indexOf('#') !== -1, isBook: isBookMove(fen, uci), pv: [san]
      };
    });

    var completedDepth = 0;
    for (var d = 1; d <= targetD; d++) {
      searchAborted = false;
      var iterScores = [];
      for (var i = 0; i < results.length; i++) {
        var item = results[i];
        var u = chess.applyRaw(item.move);
        var moverWasWhite = chess.turn === 'b';
        var raw;
        if (chess.isCheckmate()) {
          raw = MATE_SCORE - 10;
        } else {
          raw = -alphaBeta(chess, d - 1, -MATE_SCORE - 50, MATE_SCORE + 50, 1);
        }
        chess.undoRaw(u);
        if (searchAborted && d > 1) break;
        iterScores.push({ item: item, raw: raw, whiteCp: clampWhiteCp(moverWasWhite ? raw : -raw) });
      }
      if (searchAborted && d > 1) break;
      for (var j = 0; j < iterScores.length; j++) {
        iterScores[j].item.moverCp = iterScores[j].raw;
        iterScores[j].item.whiteCp = iterScores[j].whiteCp;
      }
      results.sort(function (a, b) { return b.moverCp - a.moverCp; });
      completedDepth = d;
      if (Date.now() > searchDeadline - 20) break;
    }

    // Extract multi-move PV continuation for top 3 lines
    var topCount = Math.min(3, results.length);
    for (var p = 0; p < topCount; p++) {
      results[p].pv = extractPVLine(fen, results[p].uci, 7);
    }

    state.lastTelemetry = {
      depth: completedDepth,
      nodes: searchNodes,
      ms: Math.max(1, Date.now() - t0)
    };
    return results;
  }

  /* Compute Opponent Threat Arrow (Null-Move Check) */
  function computeThreatMove(chess) {
    if (chess.inCheck() || chess.isGameOver()) return null;
    var parts = chess.fen().split(/\s+/);
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    var flippedTurn = new SimpleChess();
    if (!flippedTurn.load(parts.join(' '))) return null;
    if (flippedTurn.inCheck()) return null;
    var moves = searchAllLegalMoves(flippedTurn, 2, 120);
    if (!moves.length) return null;
    var top = moves[0];
    return { from: top.from, to: top.to, san: top.san, isN: top.move.piece[1] === 'N' };
  }

  /* =========================================================
     6B. REAL STOCKFISH 19 NNUE WEB WORKER ENGINE (OP CORE)
         Auto-cascade: SF19 WASM NNUE -> SF19 ASM -> SF10 -> Local
     ========================================================= */
  var SF_CANDIDATES = [
    {
      name: 'Stockfish 19 NNUE',
      type: 'wasm',
      jsUrl: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/stockfish-19-lite-single.js',
      wasmUrl: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/stockfish-19-lite-single.wasm'
    },
    {
      name: 'Stockfish 19 NNUE',
      type: 'wasm',
      jsUrl: 'https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-lite-single.js',
      wasmUrl: 'https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-lite-single.wasm'
    },
    {
      name: 'Stockfish 19 ASM',
      type: 'asm',
      jsUrl: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/stockfish-19-asm.js'
    },
    {
      name: 'Stockfish 10',
      type: 'asm',
      jsUrl: 'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js'
    }
  ];

  var SF = {
    worker: null,
    ready: false,
    booting: false,
    label: 'Local Turbo JS',
    searching: false,
    jobSeq: 0,
    activeJob: null,
    pendingJob: null,
    lastOptMultiPV: -1,
    lastOptLimit: null,
    lastOptElo: -1,
    lastOptSkill: -1,
    bootIndex: 0,

    setCoreBadge: function (text, modeClass) {
      var nm = document.getElementById('engine-core-name');
      var dot = document.getElementById('engine-core-dot');
      if (nm) nm.textContent = text;
      if (dot) {
        dot.classList.remove('sf-ready', 'sf-thinking', 'local-mode');
        if (modeClass) dot.classList.add(modeClass);
      }
    },

    send: function (cmd) {
      if (this.worker) {
        try { this.worker.postMessage(cmd); } catch (e) {}
      }
    },

    terminate: function () {
      if (this.worker) {
        try { this.worker.terminate(); } catch (e) {}
        this.worker = null;
      }
      this.ready = false;
      this.searching = false;
      this.activeJob = null;
      this.pendingJob = null;
    },

    boot: function () {
      if (this.booting || this.ready) return;
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
        this.fallbackLocal('Web Worker unavailable');
        return;
      }
      this.booting = true;
      this.bootIndex = 0;
      this.tryNextCandidate();
    },

    fallbackLocal: function (reason) {
      this.terminate();
      this.booting = false;
      this.ready = false;
      this.label = 'Local Turbo JS';
      state.engineCore = 'local';
      this.setCoreBadge('Local Turbo JS (Offline)', 'local-mode');
      var cSf = document.getElementById('core-sf');
      var cLoc = document.getElementById('core-local');
      if (cSf) cSf.classList.remove('active');
      if (cLoc) cLoc.classList.add('active');
      if (reason) showToast('Using Local Turbo JS (' + reason + ')');
      requestAnalysis();
    },

    tryNextCandidate: function () {
      var self = this;
      if (self.bootIndex >= SF_CANDIDATES.length) {
        self.fallbackLocal('Offline / CDN blocked');
        return;
      }
      var cand = SF_CANDIDATES[self.bootIndex++];
      self.setCoreBadge('Loading ' + cand.name + '\u2026', '');

      function launchWorkerFromBlob(blobText) {
        var blob = new Blob([blobText], { type: 'application/javascript' });
        var blobUrl = URL.createObjectURL(blob);
        var w;
        try {
          w = new Worker(blobUrl);
        } catch (err) {
          URL.revokeObjectURL(blobUrl);
          self.tryNextCandidate();
          return;
        }
        var settled = false;
        var timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          try { w.terminate(); } catch (e) {}
          URL.revokeObjectURL(blobUrl);
          self.tryNextCandidate();
        }, 6500);

        w.onerror = function () {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try { w.terminate(); } catch (e) {}
          URL.revokeObjectURL(blobUrl);
          self.tryNextCandidate();
        };

        w.onmessage = function (ev) {
          var line = typeof ev.data === 'string' ? ev.data : '';
          if (!settled) {
            if (line.indexOf('uciok') !== -1) {
              w.postMessage('setoption name Hash value 32');
              w.postMessage('setoption name MultiPV value 3');
              w.postMessage('isready');
            } else if (line.indexOf('readyok') !== -1) {
              settled = true;
              clearTimeout(timer);
              URL.revokeObjectURL(blobUrl);
              self.worker = w;
              self.ready = true;
              self.booting = false;
              self.label = cand.name;
              self.lastOptMultiPV = 3;
              self.lastOptLimit = false;
              self.lastOptElo = 5000;
              self.lastOptSkill = 20;
              w.onmessage = function (e2) { self.handleLine(typeof e2.data === 'string' ? e2.data : ''); };
              w.onerror = function () { self.fallbackLocal('Worker error'); };
              self.setCoreBadge('\u26A1 ' + cand.name + ' Ready', 'sf-ready');
              showToast('\u26A1 ' + cand.name + ' OP Engine Online!');
              if (state.engineCore === 'stockfish') requestAnalysis();
            }
          }
        };

        w.postMessage('uci');
      }

      if (cand.type === 'wasm' && typeof fetch === 'function') {
        fetch(cand.jsUrl).then(function (resp) {
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          return resp.text();
        }).then(function (jsText) {
          var wasmUrlEsc = JSON.stringify(cand.wasmUrl);
          var hook =
            'var __SF_WASM_URL = ' + wasmUrlEsc + ';\n' +
            'var __origFetch = self.fetch;\n' +
            'if (typeof __origFetch === "function") {\n' +
            '  self.fetch = function(inp, init) {\n' +
            '    var u = typeof inp === "string" ? inp : (inp && inp.url ? inp.url : "");\n' +
            '    if (u.indexOf(".wasm") !== -1) return __origFetch(__SF_WASM_URL, init);\n' +
            '    return __origFetch(inp, init);\n' +
            '  };\n' +
            '}\n' +
            'if (typeof XMLHttpRequest !== "undefined") {\n' +
            '  var __origOpen = XMLHttpRequest.prototype.open;\n' +
            '  XMLHttpRequest.prototype.open = function(m, u) {\n' +
            '    if (typeof u === "string" && u.indexOf(".wasm") !== -1) u = __SF_WASM_URL;\n' +
            '    return __origOpen.apply(this, [m, u].concat(Array.prototype.slice.call(arguments, 2)));\n' +
            '  };\n' +
            '}\n' +
            'self.Module = self.Module || {};\n' +
            'self.Module.locateFile = function(p) { return p.indexOf(".wasm") !== -1 ? __SF_WASM_URL : p; };\n';
          var patched = jsText.replace(/stockfish-19-lite-single\.wasm/g, cand.wasmUrl);
          launchWorkerFromBlob(hook + '\n' + patched);
        }).catch(function () {
          self.tryNextCandidate();
        });
      } else {
        launchWorkerFromBlob('importScripts(' + JSON.stringify(cand.jsUrl) + ');');
      }
    },

    cancel: function () {
      this.jobSeq++;
      this.pendingJob = null;
      if (this.activeJob) {
        this.activeJob.canceled = true;
        this.activeJob = null;
      }
      if (this.ready && this.searching) {
        this.send('stop');
      }
    },

    startJob: function (job) {
      if (!this.ready) return false;
      job.id = ++this.jobSeq;
      job.linesMap = {};
      job.lastEmit = 0;
      job.t0 = Date.now();
      job.telemetry = { depth: 0, nodes: 0, nps: 0, ms: 0 };
      if (this.activeJob) {
        this.activeJob.canceled = true;
        this.activeJob = null;
      }
      this.pendingJob = job;
      if (this.searching) {
        this.send('stop');
      }
      this.send('isready');
      return true;
    },

    launchPending: function () {
      var job = this.pendingJob;
      if (!job || job.id !== this.jobSeq) return;
      this.pendingJob = null;
      this.activeJob = job;
      this.searching = true;

      var mpv = job.multiPV || 3;
      if (this.lastOptMultiPV !== mpv) {
        this.send('setoption name MultiPV value ' + mpv);
        this.lastOptMultiPV = mpv;
      }

      var limit = !!job.limitStrength;
      var targetElo = job.elo || 5000;
      var skill = limit ? Math.max(0, Math.min(20, Math.round(((targetElo - 800) / 2200) * 20))) : 20;
      var uciElo = Math.max(1320, Math.min(3190, targetElo));

      if (this.lastOptLimit !== limit) {
        this.send('setoption name UCI_LimitStrength value ' + (limit ? 'true' : 'false'));
        this.lastOptLimit = limit;
      }
      if (limit && this.lastOptElo !== uciElo) {
        this.send('setoption name UCI_Elo value ' + uciElo);
        this.lastOptElo = uciElo;
      }
      if (this.lastOptSkill !== skill) {
        this.send('setoption name Skill Level value ' + skill);
        this.lastOptSkill = skill;
      }

      this.setCoreBadge('\u26A1 ' + this.label + ' Thinking', 'sf-thinking');
      this.send('position fen ' + job.fen);
      var goCmd = 'go depth ' + (job.depth || 16);
      if (job.movetime) goCmd += ' movetime ' + job.movetime;
      this.send(goCmd);
    },

    parseUciPvToLine: function (fen, pvUcis, moverCp, mateIn, depth) {
      var ch = new SimpleChess(fen);
      var legal = ch.legalMoves();
      var firstUci = pvUcis[0];
      if (!firstUci || firstUci.length < 4) return null;
      var firstMoveObj = null;
      for (var i = 0; i < legal.length; i++) {
        if (ch.moveToUCI(legal[i]) === firstUci) { firstMoveObj = legal[i]; break; }
      }
      if (!firstMoveObj) return null;
      var turnIsWhite = ch.turn === 'w';
      var whiteCp = clampWhiteCp(turnIsWhite ? moverCp : -moverCp);
      var sanLine = [];
      var firstRes = ch.moveByUCI(firstUci);
      if (!firstRes) return null;
      sanLine.push(firstRes.san);
      var maxPlies = Math.min(7, pvUcis.length);
      for (var j = 1; j < maxPlies; j++) {
        var r = ch.moveByUCI(pvUcis[j]);
        if (!r) break;
        sanLine.push(r.san);
      }
      return {
        move: firstMoveObj,
        uci: firstRes.uci,
        san: firstRes.san,
        from: firstRes.from,
        to: firstRes.to,
        whiteCp: whiteCp,
        moverCp: moverCp,
        mateIn: mateIn,
        depth: depth,
        givesCheck: firstRes.san.indexOf('+') !== -1 || firstRes.san.indexOf('#') !== -1,
        isMate: firstRes.san.indexOf('#') !== -1,
        isBook: isBookMove(fen, firstRes.uci),
        pv: sanLine
      };
    },

    buildOrderedLines: function (job) {
      var keys = Object.keys(job.linesMap).map(Number).sort(function (a, b) { return a - b; });
      var arr = [];
      for (var i = 0; i < keys.length; i++) {
        var item = job.linesMap[keys[i]];
        if (item) arr.push(item);
      }
      return arr;
    },

    handleLine: function (line) {
      if (!line) return;

      if (line === 'readyok') {
        if (this.pendingJob) {
          this.launchPending();
        }
        return;
      }

      var job = this.activeJob;
      if (!job || job.canceled || job.id !== this.jobSeq) {
        if (line.indexOf('bestmove') === 0) this.searching = false;
        return;
      }

      if (line.indexOf('info ') === 0 && line.indexOf(' pv ') !== -1) {
        var dMatch = line.match(/\bdepth\s+(\d+)/);
        var mpvMatch = line.match(/\bmultipv\s+(\d+)/);
        var cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
        var mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
        var nodesMatch = line.match(/\bnodes\s+(\d+)/);
        var npsMatch = line.match(/\bnps\s+(\d+)/);
        var timeMatch = line.match(/\btime\s+(\d+)/);
        var pvIdx = line.indexOf(' pv ');
        if (pvIdx === -1 || (!cpMatch && !mateMatch)) return;

        var depth = dMatch ? parseInt(dMatch[1], 10) : 1;
        var mpv = mpvMatch ? parseInt(mpvMatch[1], 10) : 1;
        var moverCp = 0, mateIn = null;
        if (mateMatch) {
          mateIn = parseInt(mateMatch[1], 10);
          moverCp = mateIn > 0 ? (10000 - Math.abs(mateIn) * 20) : -(10000 - Math.abs(mateIn) * 20);
        } else {
          moverCp = parseInt(cpMatch[1], 10);
        }
        var pvUcis = line.slice(pvIdx + 4).trim().split(/\s+/);
        var parsed = this.parseUciPvToLine(job.fen, pvUcis, moverCp, mateIn, depth);
        if (parsed) {
          job.linesMap[mpv] = parsed;
        }
        job.telemetry = {
          depth: depth,
          nodes: nodesMatch ? parseInt(nodesMatch[1], 10) : job.telemetry.nodes,
          nps: npsMatch ? parseInt(npsMatch[1], 10) : job.telemetry.nps,
          ms: timeMatch ? Math.max(1, parseInt(timeMatch[1], 10)) : Math.max(1, Date.now() - job.t0)
        };

        var now = Date.now();
        if (job.onProgress && (now - job.lastEmit >= 75 || depth <= 6)) {
          job.lastEmit = now;
          job.onProgress(this.buildOrderedLines(job), job.telemetry);
        }
      } else if (line.indexOf('bestmove') === 0) {
        this.searching = false;
        this.activeJob = null;
        if (!this.pendingJob) {
          this.setCoreBadge('\u26A1 ' + this.label + ' Ready', 'sf-ready');
        }
        var parts = line.trim().split(/\s+/);
        var bm = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
        var finalLines = this.buildOrderedLines(job);
        if (job.onDone) job.onDone(finalLines, job.telemetry, bm);
      }
    }
  };

  /* =========================================================
     7. HUMAN ELO PROFILE & BLUNDER SIMULATOR
     ========================================================= */
  function getHumanTier(elo) {
    if (elo < 700) return 'Beginner'; if (elo < 1100) return 'Novice'; if (elo < 1500) return 'Casual Club';
    if (elo < 1900) return 'Intermediate'; if (elo < 2300) return 'Expert'; if (elo < 2650) return 'Master'; return 'Super GM';
  }
  function getHumanProfile(elo, cfg) {
    var e = Math.max(400, Math.min(3000, elo)), ab, am, ai, temp;
    if (e <= 600) { ab = 38 - ((e - 400) / 200) * 6; am = 27 - ((e - 400) / 200) * 2; ai = 20; temp = 240; }
    else if (e <= 1000) { ab = 26 - ((e - 600) / 400) * 8; am = 24 - ((e - 600) / 400) * 4; ai = 20; temp = 175; }
    else if (e <= 1400) { ab = 15 - ((e - 1000) / 400) * 5; am = 19 - ((e - 1000) / 400) * 4; ai = 20; temp = 125; }
    else if (e <= 1800) { ab = 9 - ((e - 1400) / 400) * 4; am = 14 - ((e - 1400) / 400) * 4; ai = 16; temp = 85; }
    else if (e <= 2200) { ab = 4 - ((e - 1800) / 400) * 2; am = 8 - ((e - 1800) / 400) * 3; ai = 11.5; temp = 58; }
    else if (e <= 2600) { ab = 1.5 - ((e - 2200) / 400) * 1; am = 4 - ((e - 2200) / 400) * 2; ai = 7.5; temp = 40; }
    else { ab = Math.max(0, 0.5 - ((e - 2600) / 400) * 0.4); am = Math.max(0.5, 2 - ((e - 2600) / 400) * 1.4); ai = 4; temp = 28; }
    var blunder = (cfg && cfg.blunderMode === 'custom') ? Math.max(0, Math.min(70, Number(cfg.blunderChance) || 0)) : ab;
    var rem = Math.max(0, 100 - blunder), baseRem = Math.max(1, 100 - ab);
    var mistake = (am / baseRem) * rem, inacc = (ai / baseRem) * rem;
    var bR = Math.round(blunder), mR = Math.round(mistake), iR = Math.round(inacc), sR = 100 - bR - mR - iR;
    if (sR < 0) { mR = Math.max(0, mR + sR); sR = 0; }
    return { elo: e, tier: getHumanTier(e), blunderPct: bR, mistakePct: mR, inaccPct: iR, solidPct: sR, temp: temp };
  }
  function detectHumanBlunderReason(chess, c, cpLoss) {
    var m = c.move, u = chess.applyRaw(m), opp = chess.turn, my = opp === 'w' ? 'b' : 'w';
    var att = chess.isAttacked(m.to, opp), def = chess.isAttacked(m.to, my); chess.undoRaw(u);
    if (c.moverCp < -9000) return 'Allows mate';
    if (c.givesCheck && cpLoss >= 180) return 'Tunnel vision';
    if (m.captured && att && cpLoss >= 150) return 'Poisoned pawn';
    if (m.piece[1] !== 'P' && att && !def && cpLoss >= 180) return 'Hangs piece';
    if (m.piece[1] === 'P' && (c.to[0] === 'f' || c.to[0] === 'g' || c.to[0] === 'h') && chess.fullmove < 18) return 'Weakens king';
    return cpLoss >= 200 ? 'Misses threat' : 'Big slip';
  }
  function classifyHumanCandidates(chess, allMoves, cfg) {
    if (!allMoves.length) return [];
    var prof = getHumanProfile(cfg.elo, cfg), bestCp = allMoves[0].moverCp, preW = allMoves[0].whiteCp, fen = chess.fen(), col = chess.turn;
    var epPreW = cpToEP(preW), epBefore = col === 'w' ? epPreW : 1 - epPreW;
    var ann = allMoves.map(function (c) {
      var cpLoss = Math.max(0, bestCp - c.moverCp), epPostW = cpToEP(c.whiteCp), epAfter = col === 'w' ? epPostW : 1 - epPostW, epLoss = Math.max(0, epBefore - epAfter);
      var bucket = 'solid', badge = 'good', reason = 'Solid', m = c.move, nat = 0;
      if (isBookMove(fen, c.uci)) { nat += 42; reason = 'Book move'; badge = 'book'; }
      if (m.castle) { nat += 34; reason = 'King safety'; }
      var trc = sqToRC(c.to); if ((trc[0] === 3 || trc[0] === 4) && (trc[1] === 3 || trc[1] === 4)) { nat += 18; if (reason === 'Solid') reason = 'Center'; }
      if ((m.piece[1] === 'N' || m.piece[1] === 'B') && (c.from[1] === '1' || c.from[1] === '8')) { nat += 20; if (reason === 'Solid') reason = 'Natural dev'; }
      if (c.givesCheck) nat += 14; if (m.captured) nat += 12;
      if (c.isMate) { bucket = 'solid'; badge = 'checkmate'; reason = 'Checkmate!'; }
      else if (epLoss >= 0.20 || cpLoss >= 200 || c.moverCp < -9000) {
        bucket = 'blunder'; badge = 'blunder'; reason = detectHumanBlunderReason(chess, c, cpLoss);
        if (cfg.tunnelVision && (reason === 'Hangs piece' || reason === 'Poisoned pawn' || reason === 'Tunnel vision' || reason === 'Allows mate')) nat += 28;
      } else if (epLoss >= 0.10) { bucket = 'mistake'; badge = 'mistake'; reason = 'Positional slip'; }
      else if (epLoss >= 0.05) { bucket = 'inacc'; badge = 'inaccuracy'; reason = 'Passive / slip'; }
      else { badge = cpLoss <= 12 && !isBookMove(fen, c.uci) ? 'best' : (isBookMove(fen, c.uci) ? 'book' : 'good'); }
      var rawL = (nat - cpLoss * 0.35) / Math.max(20, prof.temp * 0.45);
      return Object.assign({}, c, { cpLoss: cpLoss, epLoss: epLoss, bucket: bucket, badge: badge, reason: reason, rawLogit: Number.isFinite(rawL) ? Math.max(-8, Math.min(8, rawL)) : 0 });
    });
    var maxL = -999; ann.forEach(function (a) { if (a.rawLogit > maxL) maxL = a.rawLogit; });
    var sumE = 0; ann.forEach(function (a) { a._exp = Math.exp(a.rawLogit - maxL); sumE += a._exp; }); if (!sumE || !Number.isFinite(sumE)) sumE = 1;
    ann.forEach(function (a) { a.humanPct = Math.round((a._exp / sumE) * 100); });
    return ann;
  }
  function buildTop3HumanLines(chess, allMoves, cfg) {
    var prof = getHumanProfile(cfg.elo, cfg), list = classifyHumanCandidates(chess, allMoves, cfg); if (!list.length) return [];
    var solids = list.filter(function (x) { return x.bucket === 'solid' || x.bucket === 'inacc'; }).sort(function (a, b) { return b.rawLogit - a.rawLogit; });
    var blunders = list.filter(function (x) { return x.bucket === 'blunder'; }).sort(function (a, b) { return b.rawLogit - a.rawLogit; });
    var mistakes = list.filter(function (x) { return x.bucket === 'mistake'; }).sort(function (a, b) { return b.rawLogit - a.rawLogit; });
    var chosen = []; function add(it) { if (it && chosen.length < 3 && !chosen.some(function (x) { return x.uci === it.uci; })) chosen.push(it); }
    var bc = blunders[0] || mistakes[0] || null;
    if (cfg.showBlunderSlot && bc && prof.blunderPct >= 5) {
      if (prof.blunderPct >= 30 || prof.elo <= 600) { add(bc); add(solids[0]); add(solids[1] || mistakes[1]); }
      else { add(solids[0]); add(solids[1]); add(bc); }
    } else solids.concat(mistakes, blunders).forEach(add);
    list.forEach(add);
    var ws = chosen.reduce(function (a, x) { return a + Math.max(1, x.humanPct); }, 0);
    chosen.forEach(function (x) { x.humanPct = Math.round((Math.max(1, x.humanPct) / ws) * 100); });
    var diff = 100 - chosen.reduce(function (a, x) { return a + x.humanPct; }, 0);
    if (chosen.length && diff !== 0) chosen[0].humanPct = Math.max(1, chosen[0].humanPct + diff);
    return chosen.slice(0, 3);
  }
  function sampleHumanMove(chess, allMoves, cfg) {
    var prof = getHumanProfile(cfg.elo, cfg), list = classifyHumanCandidates(chess, allMoves, cfg); if (!list.length) return null;
    var roll = Math.random() * 100, tb = 'solid';
    if (roll < prof.blunderPct) tb = 'blunder'; else if (roll < prof.blunderPct + prof.mistakePct) tb = 'mistake'; else if (roll < prof.blunderPct + prof.mistakePct + prof.inaccPct) tb = 'inacc';
    var pool = list.filter(function (x) { return x.bucket === tb; });
    if (!pool.length && tb === 'blunder') pool = list.filter(function (x) { return x.bucket === 'mistake'; });
    if (!pool.length) pool = list.slice(0, Math.min(3, list.length));
    var sum = pool.reduce(function (a, x) { return a + Math.max(0.1, x._exp); }, 0), r = Math.random() * sum;
    for (var i = 0; i < pool.length; i++) { r -= Math.max(0.1, pool[i]._exp); if (r <= 0) return pool[i]; }
    return pool[0];
  }

  /* =========================================================
     8. GLOBAL STATE
     ========================================================= */
  var state = {
    positions: [START_FEN],
    moveHistory: [],
    currentPly: 0,
    flipped: false,
    playerSide: 'w',
    playMode: 'analyze',
    selectedSq: null,
    legalFromSelected: [],
    elo: 5000,
    depth: 16,
    engineCore: 'stockfish',
    showArrows: true,
    showThreat: false,
    currentThreat: null,
    soundOn: safeGet(KEYS.sound, true),
    theme: safeGet(KEYS.theme, 'blue'),
    arrowMode: safeGet(KEYS.arrowMode, 'engine'),
    humanCfg: safeGet(KEYS.humanCfg, { elo: 1200, blunderMode: 'auto', blunderChance: 14, showBlunderSlot: true, tunnelVision: true }),
    arrowPrefs: safeGet(KEYS.arrowPrefs, { colors: ['#22c55e', '#0ea5e9', '#f59e0b'], enabled: [true, true, true], opacity: 0.92 }),
    bookmarks: safeGet(KEYS.bookmarks, [
      { id: 'bm-opera-book', label: 'Opera Game Opening (Book)', san: '1. e4', badge: 'book', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1' },
      { id: 'bm-opera-nxb5', label: 'Morphy 10. Nxb5!! (Knight Sac)', san: '10. Nxb5', badge: 'brilliant', fen: 'r3kb1r/pp1nqppp/2p2n2/1N2p1B1/4P3/1Q6/PPP2PPP/R3KB1R b KQkq - 0 10' },
      { id: 'bm-opera-qb8', label: 'Morphy 16. Qb8+!! (Queen Sac)', san: '16. Qb8+', badge: 'brilliant', fen: '1Q2kb1r/p2n1ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 b k - 1 16' },
      { id: 'bm-opera-mate', label: 'Morphy 17. Rd8# (Checkmate)', san: '17. Rd8#', badge: 'checkmate', fen: '1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17' },
      { id: 'bm-smothered', label: 'Puzzle: Smothered Mate (#M2)', san: '1. Qg8+!!', badge: 'brilliant', fen: '5r1k/6pp/7N/8/8/1Q6/5PPP/6K1 w - - 0 1' }
    ]),
    currentLines: [],
    lastTelemetry: { depth: 0, nodes: 0, ms: 0 },
    analysisToken: 0,
    activeAnalysisFen: START_FEN,
    autoTimer: null,
    lastMoveTime: Date.now(),
    pendingPromo: null,
    isAuditing: false,
    auditDone: false,
    blunderCursor: -1,
    brilliantCursor: -1,
    rvDotsMode: 'key',
    rvShowMiniBoard: false,
    rvLastJump: {},
    editBoard: new SimpleChess(START_FEN),
    editBrush: 'wQ'
  };

  function currentChess() { return new SimpleChess(state.positions[state.currentPly] || START_FEN); }
  function squareToGrid(sq, flipped) { var rc = sqToRC(sq); return { col: flipped ? 7 - rc[1] : rc[1], row: flipped ? 7 - rc[0] : rc[0] }; }
  function squareCenterPct(sq, flipped) { var g = squareToGrid(sq, flipped); return { x: (g.col + 0.5) * 12.5, y: (g.row + 0.5) * 12.5 }; }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function openModal(id) { var el = document.getElementById(id); if (el) el.classList.add('open'); }
  function closeModal(id) { var el = document.getElementById(id); if (el) el.classList.remove('open'); }

  function copyTextToClipboard(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast(okMsg); }).catch(function () { fallbackCopy(text, okMsg); });
    } else {
      fallbackCopy(text, okMsg);
    }
  }
  function fallbackCopy(text, okMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(okMsg);
    } catch (e) { showToast('Copy failed'); }
  }

  function exportCurrentPGN() {
    if (!state.moveHistory.length) return '';
    var parts = [];
    for (var i = 0; i < state.moveHistory.length; i++) {
      if (i % 2 === 0) parts.push((Math.floor(i / 2) + 1) + '.');
      parts.push(state.moveHistory[i].san);
    }
    return parts.join(' ');
  }

  /* =========================================================
     9. RENDERING: BOARD, CAPTURED PIECES, ARROWS, BADGES, BAR
     ========================================================= */
  function applyTheme(themeId) {
    state.theme = themeId || 'blue';
    document.body.setAttribute('data-theme', state.theme);
    safeSet(KEYS.theme, state.theme);
  }

  function renderThemeModal() {
    document.getElementById('theme-grid').innerHTML = BOARD_THEMES.map(function (t) {
      var act = state.theme === t.id ? ' active' : '';
      return '<button class="theme-swatch' + act + '" data-theme-pick="' + t.id + '">' +
        '<div class="theme-preview">' +
          '<div style="background:' + t.light + '"></div><div style="background:' + t.dark + '"></div>' +
          '<div style="background:' + t.dark + '"></div><div style="background:' + t.light + '"></div>' +
        '</div><span>' + t.name + '</span></button>';
    }).join('');
  }

  function syncSoundButton() {
    var b = document.getElementById('btn-sound');
    if (b) {
      b.innerHTML = state.soundOn ? '&#128266;' : '&#128263;';
      b.title = state.soundOn ? 'Sound On (tap to mute)' : 'Sound Muted (tap to enable)';
    }
  }

  function syncHumanUI() {
    var cfg = state.humanCfg, prof = getHumanProfile(cfg.elo, cfg);
    document.getElementById('human-elo-card').classList.toggle('open', state.arrowMode === 'human' || state.playMode === 'human');
    var bVal = cfg.blunderMode === 'custom' ? cfg.blunderChance : prof.blunderPct;
    var mix = 'Solid ' + prof.solidPct + '% \u2022 Inacc ' + prof.inaccPct + '% \u2022 Mistake ' + prof.mistakePct + '% \u2022 Blunder ' + prof.blunderPct + '%';
    ['hum-elo-slider','hm-elo-slider'].forEach(function (id) { document.getElementById(id).value = String(cfg.elo); });
    ['hum-elo-val','hm-elo-val'].forEach(function (id) { document.getElementById(id).textContent = String(cfg.elo); });
    document.getElementById('fs-btn-helo').textContent = String(cfg.elo);
    document.getElementById('human-tier-pill').textContent = prof.tier;
    document.getElementById('hm-tier-label').textContent = 'Tier: ' + prof.tier + ' (' + cfg.elo + ' ELO)';
    ['hum-bmode-auto','hm-bmode-auto'].forEach(function (id) { document.getElementById(id).classList.toggle('active-hum', cfg.blunderMode === 'auto'); });
    ['hum-bmode-custom','hm-bmode-custom'].forEach(function (id) { document.getElementById(id).classList.toggle('active-hum', cfg.blunderMode === 'custom'); });
    ['hum-blunder-slider','hm-blunder-slider'].forEach(function (id) { var e = document.getElementById(id); e.value = String(bVal); e.disabled = cfg.blunderMode === 'auto'; });
    ['hum-blunder-val','hm-blunder-val'].forEach(function (id) { document.getElementById(id).textContent = bVal + '%'; });
    ['hum-tog-slot','hm-tog-slot'].forEach(function (id) { document.getElementById(id).classList.toggle('on', !!cfg.showBlunderSlot); });
    ['hum-tog-oversight','hm-tog-oversight'].forEach(function (id) { document.getElementById(id).classList.toggle('on', !!cfg.tunnelVision); });
    ['hum-mix-pill','hm-mix-pill'].forEach(function (id) { document.getElementById(id).textContent = mix; });
    document.querySelectorAll('.hum-preset').forEach(function (b) { b.classList.toggle('active-purple', parseInt(b.dataset.helo, 10) === cfg.elo); });
  }

  function renderCapturedMaterial(ch) {
    var startCounts = { Q: 1, R: 2, B: 2, N: 2, P: 8 };
    var valMap = { Q: 9, R: 5, B: 3, N: 3, P: 1 };
    var onBoardW = { Q: 0, R: 0, B: 0, N: 0, P: 0 };
    var onBoardB = { Q: 0, R: 0, B: 0, N: 0, P: 0 };
    var matW = 0, matB = 0;

    for (var i = 0; i < 64; i++) {
      var p = ch.board[i];
      if (!p || p[1] === 'K') continue;
      if (p[0] === 'w') { onBoardW[p[1]]++; matW += valMap[p[1]]; }
      else { onBoardB[p[1]]++; matB += valMap[p[1]]; }
    }

    var order = ['Q', 'R', 'B', 'N', 'P'];
    var capByW = [], capByB = [];
    order.forEach(function (t) {
      var missingB = Math.max(0, startCounts[t] - onBoardB[t]);
      for (var a = 0; a < missingB; a++) capByW.push('b' + t);
      var missingW = Math.max(0, startCounts[t] - onBoardW[t]);
      for (var b = 0; b < missingW; b++) capByB.push('w' + t);
    });

    var topSide = state.flipped ? 'w' : 'b';
    var botSide = state.flipped ? 'b' : 'w';

    document.getElementById('cap-top-name').textContent = topSide === 'w' ? 'White' : 'Black';
    document.getElementById('cap-bot-name').textContent = botSide === 'w' ? 'White' : 'Black';

    var topDot = document.getElementById('cap-top-dot');
    var botDot = document.getElementById('cap-bot-dot');
    topDot.style.background = topSide === 'w' ? '#ffffff' : '#33302b';
    botDot.style.background = botSide === 'w' ? '#ffffff' : '#33302b';
    topDot.classList.toggle('active-turn', ch.turn === topSide);
    botDot.classList.toggle('active-turn', ch.turn === botSide);

    var topCaps = topSide === 'w' ? capByW : capByB;
    var botCaps = botSide === 'w' ? capByW : capByB;
    document.getElementById('cap-top-pieces').innerHTML = topCaps.map(function (k) { return '<span class="cap-piece-mini">' + getPieceSVG(k) + '</span>'; }).join('');
    document.getElementById('cap-bot-pieces').innerHTML = botCaps.map(function (k) { return '<span class="cap-piece-mini">' + getPieceSVG(k) + '</span>'; }).join('');

    var diff = matW - matB;
    var topAdv = document.getElementById('cap-top-adv');
    var botAdv = document.getElementById('cap-bot-adv');
    var topDiff = topSide === 'w' ? diff : -diff;
    var botDiff = botSide === 'w' ? diff : -diff;
    if (topDiff > 0) { topAdv.textContent = '+' + topDiff; topAdv.style.display = 'inline-block'; } else { topAdv.style.display = 'none'; }
    if (botDiff > 0) { botAdv.textContent = '+' + botDiff; botAdv.style.display = 'inline-block'; } else { botAdv.style.display = 'none'; }

    document.getElementById('opening-pill').textContent = detectOpeningName();
  }

  function renderBoard() {
    var grid = document.getElementById('board-grid'); if (!grid) return;
    var ch = currentChess(), activeMove = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    var kingIdx = ch.inCheck() ? ch.findKing(ch.turn) : -1, kingSq = kingIdx >= 0 ? rcToSq(Math.floor(kingIdx / 8), kingIdx % 8) : null;
    var legalTargets = {}; state.legalFromSelected.forEach(function (lm) { legalTargets[rcToSq(Math.floor(lm.to / 8), lm.to % 8)] = !!lm.captured; });
    var html = '';
    for (var vr = 0; vr < 8; vr++) {
      for (var vc = 0; vc < 8; vc++) {
        var r = state.flipped ? 7 - vr : vr, c = state.flipped ? 7 - vc : vc, sq = rcToSq(r, c);
        var cls = 'sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        if (activeMove && (activeMove.from === sq || activeMove.to === sq)) cls += ' last-move';
        if (state.selectedSq === sq) cls += ' selected';
        if (kingSq === sq) cls += ' in-check';
        html += '<div class="' + cls + '" data-sq="' + sq + '">';
        if (vc === 0) html += '<span class="coord coord-rank">' + (8 - r) + '</span>';
        if (vr === 7) html += '<span class="coord coord-file">' + FILES[c] + '</span>';
        var p = ch.board[r * 8 + c]; if (p) html += '<div class="piece-wrap">' + getPieceSVG(p) + '</div>';
        if (Object.prototype.hasOwnProperty.call(legalTargets, sq)) html += legalTargets[sq] ? '<div class="legal-ring"></div>' : '<div class="legal-dot"></div>';
        html += '</div>';
      }
    }
    grid.innerHTML = html;
    renderCapturedMaterial(ch);
    renderDestinationBadge(activeMove, 'badge-overlay', state.flipped);
    renderArrows();
    renderEvalBar();
    renderActiveMoveStrip(activeMove, ch);
    renderMoveChips();
    syncFullscreenHUD(activeMove, ch);
  }

  function renderDestinationBadge(activeMove, overlayId, flipped) {
    var ov = document.getElementById(overlayId); if (!ov) return;
    if (!activeMove || !activeMove.badge) { ov.innerHTML = ''; return; }
    var g = squareToGrid(activeMove.to, flipped);
    var left = Math.max(6, Math.min(94, (g.col + 0.88) * 12.5));
    var top = Math.max(6, Math.min(94, (g.row + 0.14) * 12.5));
    ov.innerHTML = '<div class="board-badge" style="left:' + left + '%;top:' + top + '%;">' + renderBadgeSVG(activeMove.badge) + '</div>';
  }

  function contrastTextColor(hex) {
    var c = (hex || '#22c55e').replace('#', ''); if (c.length !== 6) return '#0f172a';
    return ((0.299 * parseInt(c.slice(0,2),16) + 0.587 * parseInt(c.slice(2,4),16) + 0.114 * parseInt(c.slice(4,6),16)) / 255) > 0.58 ? '#0f172a' : '#ffffff';
  }
  function buildArrowPath(fromSq, toSq, isN, color, rankLabel, opacity, dashed) {
    var p1 = squareCenterPct(fromSq, state.flipped), p2 = squareCenterPct(toSq, state.flipped), dx = p2.x - p1.x, dy = p2.y - p1.y;
    var dash = dashed ? 'stroke-dasharray="2.6 1.5"' : '', dStr, angle, midX, midY;
    if (isN) {
      var ex = Math.abs(dx) > Math.abs(dy) ? p2.x : p1.x, ey = Math.abs(dx) > Math.abs(dy) ? p1.y : p2.y;
      angle = Math.atan2(p2.y - ey, p2.x - ex);
      dStr = 'M ' + p1.x + ' ' + p1.y + ' L ' + ex + ' ' + ey + ' L ' + (p2.x - Math.cos(angle) * 3.1) + ' ' + (p2.y - Math.sin(angle) * 3.1);
      midX = (ex + p2.x) * 0.5; midY = (ey + p2.y) * 0.5;
    } else {
      angle = Math.atan2(dy, dx);
      dStr = 'M ' + p1.x + ' ' + p1.y + ' L ' + (p2.x - Math.cos(angle) * 3.1) + ' ' + (p2.y - Math.sin(angle) * 3.1);
      midX = p1.x + dx * 0.45; midY = p1.y + dy * 0.45;
    }
    var bL = 3.8, w = 2.4;
    var lx = p2.x - Math.cos(angle) * bL + Math.sin(angle) * w, ly = p2.y - Math.sin(angle) * bL - Math.cos(angle) * w;
    var rx = p2.x - Math.cos(angle) * bL - Math.sin(angle) * w, ry = p2.y - Math.sin(angle) * bL + Math.cos(angle) * w;
    return '<g opacity="' + opacity + '"><path d="' + dStr + '" fill="none" stroke="#0f172a" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" opacity="0.65"/><path d="' + dStr + '" fill="none" stroke="' + color + '" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round" ' + dash + '/><polygon points="' + p2.x + ',' + p2.y + ' ' + lx + ',' + ly + ' ' + rx + ',' + ry + '" fill="' + color + '" stroke="#0f172a" stroke-width="0.65" stroke-linejoin="round"/><circle cx="' + midX + '" cy="' + midY + '" r="3.1" fill="' + color + '" stroke="#0f172a" stroke-width="0.7"/><text x="' + midX + '" y="' + (midY + 1.15) + '" text-anchor="middle" fill="' + contrastTextColor(color) + '" font-size="3.5" font-weight="900" font-family="Arial,sans-serif">' + rankLabel + '</text></g>';
  }
  function renderArrows() {
    var svg = document.getElementById('arrow-overlay'); if (!svg) return;
    var out = '';
    if (state.showThreat && state.currentThreat) {
      var th = state.currentThreat;
      out += buildArrowPath(th.from, th.to, th.isN, '#ef4444', '!', 0.85, true);
    }
    if (state.showArrows && state.currentLines.length) {
      var isH = state.arrowMode === 'human';
      for (var i = state.currentLines.length - 1; i >= 0; i--) {
        if (!state.arrowPrefs.enabled[i]) continue;
        var l = state.currentLines[i];
        out += buildArrowPath(l.from, l.to, l.move && l.move.piece && l.move.piece[1] === 'N', state.arrowPrefs.colors[i] || '#22c55e', String(i + 1), state.arrowPrefs.opacity, isH);
      }
    }
    svg.innerHTML = out;
  }

  function renderEvalBar() {
    var track = document.getElementById('eval-bar-track'), fill = document.getElementById('eval-bar-white'), deltaEl = document.getElementById('eval-bar-delta');
    var wLbl = document.getElementById('eval-w-lbl'), bLbl = document.getElementById('eval-b-lbl'), midLbl = document.getElementById('eval-mid-lbl'), swing = document.getElementById('eval-swing-pill');
    var am = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    var whitePct = 50, midText = '50:50 \u2022 0.0';
    if (state.currentPly === 0 && state.positions[0] === START_FEN) { whitePct = 50; midText = '50:50 \u2022 0.0'; }
    else if (state.currentLines.length && state.activeAnalysisFen === state.positions[state.currentPly]) {
      var topCp = state.currentLines[0].whiteCp;
      whitePct = Math.round(cpToEP(topCp) * 100);
      midText = formatEvalText(topCp);
    } else if (am && Number.isFinite(am.whiteCp)) {
      whitePct = Math.round(cpToEP(am.whiteCp) * 100); midText = formatEvalText(am.whiteCp);
    } else {
      var cp = evaluateWhitePerspective(currentChess()); whitePct = Math.round(cpToEP(cp) * 100); midText = formatEvalText(cp);
    }
    whitePct = Math.max(4, Math.min(96, whitePct));
    fill.style.width = whitePct + '%'; wLbl.textContent = 'W ' + whitePct + '%'; bLbl.textContent = 'B ' + (100 - whitePct) + '%'; midLbl.textContent = midText;
    track.classList.remove('glow-blunder','glow-brilliant','glow-tricky','glow-checkmate'); deltaEl.style.opacity = '0'; swing.style.display = 'none';
    if (am && am.badge) {
      if (am.badge === 'blunder') track.classList.add('glow-blunder');
      else if (am.badge === 'brilliant') track.classList.add('glow-brilliant');
      else if (am.badge === 'tricky') track.classList.add('glow-tricky');
      else if (am.badge === 'checkmate') track.classList.add('glow-checkmate');
      if (Number.isFinite(am.epBefore) && Number.isFinite(am.epAfter)) {
        var preW = am.color === 'w' ? am.epBefore : 1 - am.epBefore, postW = am.color === 'w' ? am.epAfter : 1 - am.epAfter;
        var p1 = Math.round(preW * 100), p2 = Math.round(postW * 100), df = p2 - p1;
        if (Math.abs(df) >= 4) {
          var bm = BADGE_META[am.badge] || BADGE_META.good;
          deltaEl.style.left = Math.min(p1, p2) + '%'; deltaEl.style.width = Math.abs(df) + '%'; deltaEl.style.background = bm.color; deltaEl.style.opacity = '0.62';
          swing.textContent = (df > 0 ? '+' : '') + df + '%'; swing.style.background = bm.color; swing.style.display = 'inline-block';
        }
      }
    }
  }

  function renderActiveMoveStrip(m, ch) {
    var bEl = document.getElementById('ams-badge'), tEl = document.getElementById('ams-title'), sEl = document.getElementById('ams-sub');
    var bdCard = document.getElementById('blunder-details');
    var bdNote = document.getElementById('bd-brilliant-note');
    if (!m) {
      bEl.innerHTML = renderBadgeSVG('book');
      tEl.textContent = ch.isGameOver() ? 'Game Over' : 'Starting Position';
      sEl.textContent = '50:50 \u2022 Drag or tap any piece, or load Demo';
      bdCard.classList.remove('brilliant-mode');
      bdNote.style.display = 'none';
      return;
    }
    var meta = BADGE_META[m.badge] || BADGE_META.good;
    bEl.innerHTML = renderBadgeSVG(m.badge || 'good');
    tEl.textContent = (m.sourceLabel ? m.sourceLabel + ' \u2022 ' : '') + Math.ceil(state.currentPly / 2) + (m.color === 'w' ? '. ' : '... ') + m.san + ' \u2022 ' + meta.label;
    sEl.textContent = (m.color === 'w' ? 'White' : 'Black') + (m.reason ? ' \u2022 ' + m.reason : '');
    var bs = document.getElementById('bd-safety');
    if (m.badge === 'brilliant') {
      bdCard.classList.add('brilliant-mode');
      document.getElementById('bd-mover').textContent = 'Brilliant Move Proof (!!): ' + m.san;
      bs.textContent = 'Sound Sacrifice';
      bs.className = 'flag-chip safe';
      document.getElementById('bd-lbl-1').textContent = 'Sacrifice';
      document.getElementById('bd-lbl-2').textContent = 'Soundness';
      document.getElementById('bd-lbl-3').textContent = 'Game Shift';
      document.getElementById('bd-lbl-4').textContent = 'Tough to Spot';
      var sacInfo = m.sacInfo || {};
      var sacLbl = sacInfo.sacrificedPiece ? (sacInfo.sacrificedPiece + (sacInfo.materialRisk ? ' (-' + sacInfo.materialRisk + ')' : '')) : 'Quiet Breakthrough';
      document.getElementById('bd-ep-pre').textContent = sacLbl;
      document.getElementById('bd-ep-post').textContent = Number.isFinite(m.epLoss) ? (Math.round(m.epLoss * 100) + '% loss') : '0% loss';
      document.getElementById('bd-ep-loss').textContent = sacInfo.isForcedMateAfter ? 'Forces Mate' : (Number.isFinite(m.epBefore) && Number.isFinite(m.epAfter) ? ((m.epAfter >= m.epBefore ? '+' : '') + Math.round((m.epAfter - m.epBefore) * 100) + '% EP') : 'Decisive');
      document.getElementById('bd-cp-loss').textContent = sacInfo.gapLabel || 'Unique';
      bdNote.textContent = (m.reason ? m.reason + ' — ' : '') + BADGE_META.brilliant.desc;
      bdNote.style.display = 'block';
    } else {
      bdCard.classList.remove('brilliant-mode');
      bdNote.style.display = 'none';
      document.getElementById('bd-mover').textContent = 'Mover: ' + (m.color === 'w' ? 'White' : 'Black') + ' (' + m.san + ')';
      bs.textContent = m.badge === 'blunder' ? (m.unsoundSacrifice ? 'Unsound Sacrifice' : 'Blunder Gate Triggered') : 'Safe (' + meta.label + ')';
      bs.className = 'flag-chip ' + (m.badge === 'blunder' ? 'bad' : 'safe');
      document.getElementById('bd-lbl-1').textContent = 'EP Pre';
      document.getElementById('bd-lbl-2').textContent = 'EP Post';
      document.getElementById('bd-lbl-3').textContent = 'EP Loss';
      document.getElementById('bd-lbl-4').textContent = 'CP Loss';
      document.getElementById('bd-ep-pre').textContent = Number.isFinite(m.epBefore) ? Math.round(m.epBefore * 100) + '%' : '50%';
      document.getElementById('bd-ep-post').textContent = Number.isFinite(m.epAfter) ? Math.round(m.epAfter * 100) + '%' : '50%';
      document.getElementById('bd-ep-loss').textContent = Number.isFinite(m.epLoss) ? Math.round(m.epLoss * 100) + '%' : '0%';
      document.getElementById('bd-cp-loss').textContent = Number.isFinite(m.cpLoss) ? Math.round(m.cpLoss) : '0';
    }
    var fl = m.flags || {};
    var fH = document.getElementById('flag-hang'), fA = document.getElementById('flag-allow-mate'), fL = document.getElementById('flag-lose-mate');
    fH.textContent = 'Hanging: ' + (fl.hanging ? 'Yes' : 'No'); fH.className = 'flag-chip ' + (fl.hanging ? 'bad' : '');
    fA.textContent = 'Allows Mate: ' + (fl.allowsMate ? 'Yes' : 'No'); fA.className = 'flag-chip ' + (fl.allowsMate ? 'bad' : '');
    fL.textContent = 'Loses Mate: ' + (fl.losesMate ? 'Yes' : 'No'); fL.className = 'flag-chip ' + (fl.losesMate ? 'bad' : '');
  }

  function renderMoveChips() {
    var strip = document.getElementById('moves-strip');
    if (!state.moveHistory.length) { strip.innerHTML = '<span class="muted small">No moves yet</span>'; return; }
    strip.innerHTML = state.moveHistory.map(function (m, i) {
      return '<button class="move-chip' + (i + 1 === state.currentPly ? ' current' : '') + '" data-ply="' + (i + 1) + '">' + (i % 2 === 0 ? (Math.floor(i / 2) + 1) + '. ' : '') + m.san + (m.badge ? ' ' + renderBadgeSVG(m.badge) : '') + '</button>';
    }).join('');
    var ac = strip.querySelector('.move-chip.current'); if (ac && ac.scrollIntoView) ac.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  function renderPVList() {
    var el = document.getElementById('pv-list');
    if (!state.currentLines.length) { el.innerHTML = '<div class="muted small" style="padding:6px;text-align:center;">No legal moves / Game Over</div>'; return; }
    var isH = state.arrowMode === 'human';
    el.innerHTML = state.currentLines.map(function (line, i) {
      var col = state.arrowPrefs.colors[i] || '#22c55e', tc = contrastTextColor(col);
      var cont = (!isH && line.pv && line.pv.length > 1) ? '<span class="pv-cont">' + line.pv.slice(1).join(' ') + '</span>' : '';
      return '<button class="pv-item" data-uci="' + line.uci + '"><span class="pv-rank" style="background:' + col + ';color:' + tc + ';">' + (i + 1) + '</span><span class="pv-score">' + formatEvalText(line.whiteCp) + '</span>' +
        (isH ? '<span class="pv-human-pill">&#128100; ' + line.humanPct + '%</span>' : '') +
        (isH && line.badge ? '<span class="pv-badge-mini">' + renderBadgeSVG(line.badge) + '</span>' : '') +
        '<span class="pv-san"><strong>' + line.san + '</strong>' + (line.isBook && !isH ? ' <span class="muted small">(Book)</span>' : cont) + '</span>' +
        (isH && line.reason ? '<span class="pv-reason' + (line.badge === 'blunder' || line.badge === 'mistake' ? ' is-blunder' : '') + '">' + line.reason + '</span>' : '') + '</button>';
    }).join('');

    var t = state.lastTelemetry || { depth: 0, nodes: 0, nps: 0, ms: 0 };
    var nps = t.nps || (t.ms > 0 ? Math.round((t.nodes / t.ms) * 1000) : 0);
    var npsStr = nps >= 1000000 ? (nps / 1000000).toFixed(2) + 'M/s' : (nps >= 1000 ? (nps / 1000).toFixed(1) + 'k/s' : nps + '/s');
    var tag = (state.engineCore === 'stockfish' && SF.ready && state.arrowMode === 'engine') ? 'SF' : 'JS';
    document.getElementById('tel-depth').textContent = tag + ' D' + t.depth;
    document.getElementById('tel-nodes').textContent = t.nodes.toLocaleString() + ' (' + npsStr + ')';
    document.getElementById('tel-time').textContent = t.ms + ' ms';
  }

  function syncFullscreenHUD(am, ch) {
    document.getElementById('fs-turn-dot').style.background = ch.turn === 'w' ? '#ffffff' : '#333330';
    document.getElementById('fs-badge-slot').innerHTML = am && am.badge ? renderBadgeSVG(am.badge) : '';
    document.getElementById('fs-move-text').textContent = am ? am.san : 'Start';
    var bb = document.getElementById('fs-best-btn');
    bb.textContent = state.currentLines.length ? 'Best: ' + state.currentLines[0].san : 'Best: —';
    bb.dataset.uci = state.currentLines.length ? state.currentLines[0].uci : '';
    document.getElementById('fs-btn-mode').textContent = state.arrowMode === 'human' ? '\uD83D\uDC64 Hum' : '\uD83E\uDD16 Eng';
    document.getElementById('fs-btn-helo').textContent = String(state.humanCfg.elo);
  }

  /* =========================================================
     10. BRILLIANT MOVE (!!) SACRIFICE DETECTOR & CLASSIFIER
     ========================================================= */
  var SAC_VAL = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  var SAC_NAME = { P: 'Pawn', N: 'Knight', B: 'Bishop', R: 'Rook', Q: 'Queen', K: 'King' };

  function getMinAttackerVal(chess, sqIdx, byColor) {
    var best = 99;
    var legal = chess.turn === byColor ? chess.legalMoves() : null;
    if (legal) {
      for (var i = 0; i < legal.length; i++) {
        if (legal[i].to === sqIdx) {
          var v = SAC_VAL[legal[i].piece[1]];
          if (v < best) best = v;
        }
      }
      return best < 99 ? best : 0;
    }
    return chess.isAttacked(sqIdx, byColor) ? 3 : 0;
  }

  function calcSEE(chessAfter, sqIdx, movedPieceType, capturedType) {
    var opp = chessAfter.turn;
    var capturedVal = capturedType ? SAC_VAL[capturedType] : 0;
    var moverVal = SAC_VAL[movedPieceType] || 0;
    var attackerVal = getMinAttackerVal(chessAfter, sqIdx, opp);
    if (!attackerVal) return { netLoss: 0, isAttacked: false };
    var netLoss = Math.max(0, moverVal - capturedVal);
    return { netLoss: netLoss, isAttacked: true, attackerVal: attackerVal };
  }

  function detectSacrifice(chessBefore, moveObj, chessAfter) {
    var moverCol = chessBefore.turn;
    var oppCol = moverCol === 'w' ? 'b' : 'w';
    var movedType = moveObj.piece ? moveObj.piece[1] : 'P';
    var capType = moveObj.captured ? (typeof moveObj.captured === 'string' ? moveObj.captured[1] : moveObj.captured) : null;
    var toIdx = moveObj.to;
    var toSq = rcToSq(Math.floor(toIdx / 8), toIdx % 8);
    var isEqualTrade = !!capType && SAC_VAL[movedType] === SAC_VAL[capType];
    var isFreeCapture = !!capType && !chessAfter.isAttacked(toIdx, oppCol);
    var isSimplePromotion = !!moveObj.promo;

    var see = calcSEE(chessAfter, toIdx, movedType, capType);
    var materialRisk = 0, sacrificedPiece = '', sacrificedSquare = toSq;

    if (see.isAttacked && see.netLoss >= 1 && !isEqualTrade && !isFreeCapture) {
      materialRisk = see.netLoss;
      sacrificedPiece = (movedType === 'R' && capType && (capType === 'N' || capType === 'B')) ? 'Exchange' : SAC_NAME[movedType];
    } else if (!chessAfter.inCheck(oppCol)) {
      for (var i = 0; i < 64; i++) {
        var p = chessAfter.board[i];
        if (!p || p[0] !== moverCol || p[1] === 'P' || p[1] === 'K') continue;
        if (i === toIdx) continue;
        var att = getMinAttackerVal(chessAfter, i, oppCol);
        if (att > 0 && !chessAfter.isAttacked(i, moverCol)) {
          var pv = SAC_VAL[p[1]];
          if (pv > materialRisk) {
            materialRisk = pv;
            sacrificedPiece = SAC_NAME[p[1]];
            sacrificedSquare = rcToSq(Math.floor(i / 8), i % 8);
          }
        }
      }
    }
    return {
      materialRisk: materialRisk,
      sacrificedPiece: sacrificedPiece,
      sacrificedSquare: sacrificedSquare,
      isEqualTrade: isEqualTrade,
      isFreeCapture: isFreeCapture,
      isSimplePromotion: isSimplePromotion
    };
  }

  function verifySacrificeTactics(fenBefore, moveObj, depth) {
    var ch = new SimpleChess(fenBefore);
    ch.applyRaw(moveObj);
    var legalOpp = ch.legalMoves();
    if (!legalOpp.length) {
      return { postCaptureMoverCp: ch.inCheck() ? MATE_SCORE : 0, isForcedMateAfter: ch.inCheck() };
    }
    var caps = legalOpp.filter(function (m) { return m.to === moveObj.to; });
    var checkList = caps.length ? caps.slice(0, 2) : legalOpp.slice(0, 2);
    var d = Math.max(1, Math.min(2, depth || 2));
    var worstMoverCp = MATE_SCORE + 50;
    var forcedMate = true;
    searchDeadline = Date.now() + 90;
    searchAborted = false;
    for (var i = 0; i < checkList.length; i++) {
      var u = ch.applyRaw(checkList[i]);
      var sc = -alphaBeta(ch, d, -MATE_SCORE - 50, MATE_SCORE + 50, 1);
      var mNow = ch.isCheckmate() || sc >= 9000;
      if (!mNow) forcedMate = false;
      if (sc < worstMoverCp) worstMoverCp = sc;
      ch.undoRaw(u);
    }
    return { postCaptureMoverCp: clampWhiteCp(worstMoverCp), isForcedMateAfter: forcedMate };
  }

  function evaluateBrilliant(preWhiteCp, postWhiteCp, color, fenBefore, moveObj, san, chAfter, gapToSecondCp, gapToSecondEp, depth) {
    var chBefore = new SimpleChess(fenBefore);
    var legalBefore = chBefore.legalMoves();
    var epPreW = cpToEP(preWhiteCp), epPostW = cpToEP(postWhiteCp);
    var epBefore = color === 'w' ? epPreW : 1 - epPreW;
    var epAfter = color === 'w' ? epPostW : 1 - epPostW;
    var epLoss = Math.max(0, epBefore - epAfter);
    var moverPre = color === 'w' ? preWhiteCp : -preWhiteCp;
    var moverPost = color === 'w' ? postWhiteCp : -postWhiteCp;
    var sac = detectSacrifice(chBefore, moveObj, chAfter);
    if (legalBefore.length <= 1 || isBookMove(fenBefore, chBefore.moveToUCI(moveObj))) {
      return { ok: false, unsound: false, sacInfo: sac };
    }
    var ver = sac.materialRisk >= 1 ? verifySacrificeTactics(fenBefore, moveObj, depth) : { postCaptureMoverCp: moverPost, isForcedMateAfter: moverPost >= 9000 };
    sac.isForcedMateAfter = ver.isForcedMateAfter;
    sac.gapLabel = gapToSecondCp >= 80 ? ('+' + (gapToSecondCp / 100).toFixed(1) + ' gap') : 'Unique';
    if (epBefore < 0.08 && moverPost < 0) return { ok: false, unsound: false, sacInfo: sac };
    var isSound = epLoss <= 0.03 && moverPost >= -50 && (sac.materialRisk < 2 || ver.postCaptureMoverCp >= -30 || ver.isForcedMateAfter);
    if (sac.materialRisk >= 2 && !ver.isForcedMateAfter && ver.postCaptureMoverCp < -30) {
      return { ok: false, unsound: true, sacInfo: sac };
    }
    var notTriviallyWon = epBefore <= 0.90 || ver.isForcedMateAfter;
    var shiftsInFavor = ver.isForcedMateAfter || (moverPre < 150 && moverPost >= 150) || (epAfter - epBefore >= 0.04) || gapToSecondCp >= 80 || gapToSecondEp >= 0.05;
    var pathA = sac.materialRisk >= 2 && !sac.isEqualTrade && !sac.isFreeCapture;
    var pathB = sac.materialRisk < 2 && (sac.materialRisk >= 1 || !moveObj.captured) && epLoss <= 0.015 && (gapToSecondEp >= 0.14 || gapToSecondCp >= 220) && (moverPost >= 250 || ver.isForcedMateAfter);
    if (isSound && notTriviallyWon && shiftsInFavor && (pathA || pathB)) {
      var reason = ver.isForcedMateAfter
        ? ('Offers the ' + (sac.sacrificedPiece || 'piece') + ' on ' + sac.sacrificedSquare + ' — forced mate!')
        : (pathA ? ('Sound ' + sac.sacrificedPiece + ' sacrifice on ' + sac.sacrificedSquare) : 'Non-obvious quiet breakthrough');
      return { ok: true, unsound: false, sacInfo: sac, reason: reason };
    }
    return { ok: false, unsound: false, sacInfo: sac };
  }

  function classifyMove(preWhiteCp, postWhiteCp, color, fenBefore, uci, san, chAfter, optGapCp, optGapEp) {
    var pW = clampWhiteCp(preWhiteCp), qW = clampWhiteCp(postWhiteCp);
    var chBefore = new SimpleChess(fenBefore);
    var legalBefore = chBefore.legalMoves();
    var moveObj = null;
    for (var li = 0; li < legalBefore.length; li++) { if (chBefore.moveToUCI(legalBefore[li]) === uci) { moveObj = legalBefore[li]; break; } }
    if (legalBefore.length === 1) return { badge: 'forced', epBefore: 0.5, epAfter: 0.5, epLoss: 0, cpLoss: 0, flags: {}, reason: 'Only legal move' };
    if (chAfter.isCheckmate()) return { badge: 'checkmate', epBefore: 0.5, epAfter: 1, epLoss: 0, cpLoss: 0, flags: {}, reason: 'Checkmate!' };
    var epPreW = cpToEP(pW), epPostW = cpToEP(qW);
    var epBefore = color === 'w' ? epPreW : 1 - epPreW, epAfter = color === 'w' ? epPostW : 1 - epPostW;
    var epLoss = Math.max(0, epBefore - epAfter);
    var moverPre = color === 'w' ? pW : -pW, moverPost = color === 'w' ? qW : -qW;
    var cpLoss = Math.max(0, moverPre - moverPost);
    var allowsMate = moverPost < -9000 && moverPre > -9000, losesMate = moverPre > 9000 && moverPost < 9000, hanging = cpLoss >= 250;
    var flags = { hanging: hanging, allowsMate: allowsMate, losesMate: losesMate };
    if (isBookMove(fenBefore, uci) && epLoss < 0.08) return { badge: 'book', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Opening Book' };
    var br = moveObj ? evaluateBrilliant(pW, qW, color, fenBefore, moveObj, san, chAfter, optGapCp || 0, optGapEp || 0, 2) : { ok: false, unsound: false };
    var gate = state.elo >= 2600 ? 0.15 : 0.20;
    if (epBefore >= 0.15 && epLoss >= gate && (hanging || allowsMate || losesMate)) {
      return { badge: 'blunder', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, unsoundSacrifice: br.unsound, reason: br.unsound ? 'Unsound sacrifice — opponent wins after accepting' : (allowsMate ? 'Allows mate' : (losesMate ? 'Loses mate' : 'Hangs material')) };
    }
    if (epLoss >= 0.10) return { badge: 'mistake', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, unsoundSacrifice: br.unsound, reason: br.unsound ? 'Unsound sacrifice — opponent wins after accepting' : 'Mistake' };
    if (epLoss >= 0.05) return { badge: 'inaccuracy', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Slight slip' };
    if (br.ok) return { badge: 'brilliant', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, sacInfo: br.sacInfo, reason: br.reason };
    if (epLoss <= 0.015 && (optGapCp || 0) >= 120) return { badge: 'great', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Unique best move' };
    if (epLoss >= 0.02 && epLoss < 0.10 && san.indexOf('+') !== -1) return { badge: 'tricky', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Tricky try' };
    if (cpLoss <= 15) return { badge: 'best', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Top engine choice' };
    if (epLoss < 0.03) return { badge: 'excellent', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Very strong' };
    return { badge: 'good', epBefore: epBefore, epAfter: epAfter, epLoss: epLoss, cpLoss: cpLoss, flags: flags, reason: 'Playable' };
  }

  function commitMove(fromSq, toSq, promo, overrideMeta) {
    var ch = currentChess(), preFen = ch.fen();
    var preCp = (state.currentLines.length && state.activeAnalysisFen === preFen) ? state.currentLines[0].whiteCp : evaluateWhitePerspective(ch);
    var res = ch.moveByUCI(fromSq + toSq + (promo ? promo.toLowerCase() : ''));
    if (!res) return false;
    var now = Date.now(), elapsedSec = Math.max(0.2, Math.min(180, (now - state.lastMoveTime) / 1000)); state.lastMoveTime = now;
    state.positions = state.positions.slice(0, state.currentPly + 1);
    state.moveHistory = state.moveHistory.slice(0, state.currentPly);
    var postCp = evaluateWhitePerspective(ch), color = res.piece[0];
    var cls = classifyMove(preCp, postCp, color, preFen, res.uci, res.san, ch);
    if (overrideMeta) { if (overrideMeta.badge) cls.badge = overrideMeta.badge; if (overrideMeta.reason) cls.reason = overrideMeta.reason; }
    state.positions.push(ch.fen());
    state.moveHistory.push({
      from: res.from, to: res.to, uci: res.uci, san: res.san, color: color, badge: cls.badge,
      epBefore: cls.epBefore, epAfter: cls.epAfter, epLoss: cls.epLoss, cpLoss: cls.cpLoss,
      whiteCp: postCp, whiteEP: cpToEP(postCp), flags: cls.flags, reason: cls.reason,
      sacInfo: cls.sacInfo || null, unsoundSacrifice: !!cls.unsoundSacrifice,
      sourceLabel: overrideMeta ? overrideMeta.sourceLabel : '', timeSec: elapsedSec,
      top1Match: false, top3Match: false, audited: false
    });
    state.currentPly++; state.auditDone = false; state.selectedSq = null; state.legalFromSelected = [];
    state.currentThreat = null;

    // Play contextual sound effect
    if (cls.badge === 'checkmate') playSound('checkmate');
    else if (cls.badge === 'brilliant') playSound('brilliant');
    else if (cls.badge === 'blunder') playSound('blunder');
    else if (ch.inCheck()) playSound('check');
    else if (res.castle) playSound('castle');
    else if (res.captured) playSound('capture');
    else playSound('move');

    renderBoard(); requestAnalysis(); maybeAIReply();
    return true;
  }

  function undoLastMove() {
    stopAuto(); cancelAIReply();
    if (state.currentPly <= 0) { showToast('Already at start'); return; }
    var steps = (state.playMode !== 'analyze' && state.currentPly >= 2 && currentChess().turn === state.playerSide) ? 2 : 1;
    var targetPly = Math.max(0, state.currentPly - steps);
    state.positions = state.positions.slice(0, targetPly + 1);
    state.moveHistory = state.moveHistory.slice(0, targetPly);
    state.currentPly = targetPly;
    state.auditDone = false;
    state.selectedSq = null;
    state.legalFromSelected = [];
    state.currentThreat = null;
    renderBoard();
    requestAnalysis();
    showToast('Undid ' + steps + ' move' + (steps > 1 ? 's' : ''));
  }

  function flashHintMove() {
    if (!state.currentLines.length) { showToast('No legal moves available'); return; }
    var best = state.currentLines[0];
    var grid = document.getElementById('board-grid');
    [best.from, best.to].forEach(function (sq) {
      var el = grid.querySelector('[data-sq="' + sq + '"]');
      if (el) {
        el.classList.remove('hint-flash');
        void el.offsetWidth;
        el.classList.add('hint-flash');
      }
    });
    playSound('brilliant');
    showToast('Hint: ' + best.san + ' (' + formatEvalText(best.whiteCp) + ')');
  }

  function simulateHumanMoveNow() {
    var ch = currentChess(); if (ch.isGameOver()) { showToast('Game is over!'); return; }
    var all = searchAllLegalMoves(ch, 2, 180), pick = sampleHumanMove(ch, all, state.humanCfg);
    if (!pick) return;
    commitMove(pick.from, pick.to, pick.move.promo, { badge: pick.badge, reason: pick.reason, sourceLabel: 'Human (' + state.humanCfg.elo + ')' });
    showToast('Human (' + state.humanCfg.elo + '): ' + pick.san + ' \u2022 ' + pick.reason);
  }

  var aiReplyTimer = null;
  function cancelAIReply() { if (aiReplyTimer) { clearTimeout(aiReplyTimer); aiReplyTimer = null; } }
  function maybeAIReply() {
    cancelAIReply(); if (state.playMode === 'analyze') return;
    var ch = currentChess(); if (ch.isGameOver() || ch.turn === state.playerSide) return;
    var tok = state.analysisToken, delay = state.playMode === 'human' ? (420 + Math.floor(Math.random() * 420)) : 220;
    aiReplyTimer = setTimeout(function () {
      if (tok !== state.analysisToken) return;
      var cur = currentChess(); if (cur.isGameOver() || cur.turn === state.playerSide) return;

      if (state.playMode === 'engine' && state.engineCore === 'stockfish' && SF.ready) {
        var isMax = state.elo >= 3200;
        var sfDepth = isMax ? Math.max(12, Math.min(20, state.depth)) : Math.max(6, Math.min(14, state.depth));
        var sfTime = isMax ? (state.elo >= 4500 ? 1800 : 1100) : 550;
        var statusEl = document.getElementById('engine-status');
        if (statusEl) statusEl.textContent = SF.label + ' thinking...';
        SF.startJob({
          fen: cur.fen(),
          depth: sfDepth,
          movetime: sfTime,
          multiPV: 1,
          limitStrength: !isMax,
          elo: state.elo,
          onDone: function (lines, tel, bestUci) {
            if (tok !== state.analysisToken) return;
            var latest = currentChess();
            if (latest.isGameOver() || latest.turn === state.playerSide) return;
            if (bestUci && bestUci.length >= 4) {
              var pr = bestUci[4] ? bestUci[4].toUpperCase() : null;
              var lbl = isMax ? (SF.label + ' (' + (state.elo >= 5000 ? 'MAX' : state.elo) + ')') : (SF.label + ' (' + state.elo + ')');
              commitMove(bestUci.slice(0, 2), bestUci.slice(2, 4), pr, { sourceLabel: lbl });
            }
          }
        });
        return;
      }

      var localDepth = Math.min(6, state.depth);
      var all = searchAllLegalMoves(cur, localDepth); if (!all.length) return;
      if (state.playMode === 'human') {
        var hp = sampleHumanMove(cur, all, state.humanCfg);
        if (hp) commitMove(hp.from, hp.to, hp.move.promo, { badge: hp.badge, reason: hp.reason, sourceLabel: 'Human (' + state.humanCfg.elo + ')' });
      } else {
        var ep = all[0];
        if (state.elo < 1600 && all.length > 2 && Math.random() < 0.35) ep = all[Math.floor(Math.random() * Math.min(4, all.length))];
        else if (state.elo < 2200 && all.length > 1 && Math.random() < 0.20) ep = all[1];
        commitMove(ep.from, ep.to, ep.move.promo, { sourceLabel: 'Engine (' + state.elo + ')' });
      }
    }, delay);
  }

  function runFullAudit(onComplete) {
    if (state.isAuditing || !state.moveHistory.length) return;
    state.isAuditing = true;
    SF.cancel();
    var useSF = state.engineCore === 'stockfish' && SF.ready;
    var wrap = document.getElementById('audit-progress-wrap'), fill = document.getElementById('audit-fill');
    var txt = document.getElementById('audit-status-text'), pctEl = document.getElementById('audit-pct');
    var gStrip = document.getElementById('graph-auto-strip'), gTxt = document.getElementById('graph-auto-text'), gPct = document.getElementById('graph-auto-pct');
    wrap.classList.add('active'); gStrip.classList.add('active');
    var total = state.moveHistory.length, idx = 0;

    function finishAudit() {
      state.isAuditing = false;
      state.auditDone = true;
      renderBoard(); renderGameReviewAll();
      if (onComplete) onComplete();
      showToast((useSF ? SF.label : 'Local') + ' audit complete (' + total + ' moves)');
      setTimeout(function () { wrap.classList.remove('active'); gStrip.classList.remove('active'); }, 500);
      if (document.getElementById('view-analyzer').classList.contains('active')) requestAnalysis();
    }

    function applyMoveAudit(m, fenBefore, chPost, allPre, postW) {
      var preW = allPre.length ? allPre[0].whiteCp : evaluateWhitePerspective(new SimpleChess(fenBefore));
      var gapCp = allPre.length >= 2 ? Math.max(0, allPre[0].moverCp - allPre[1].moverCp) : 0;
      var gapEp = allPre.length >= 2 ? Math.abs(cpToEP(allPre[0].whiteCp) - cpToEP(allPre[1].whiteCp)) : 0;
      var cls = classifyMove(preW, postW, m.color, fenBefore, m.uci, m.san, chPost, gapCp, gapEp);
      m.badge = cls.badge; m.epBefore = cls.epBefore; m.epAfter = cls.epAfter;
      m.epLoss = cls.epLoss; m.cpLoss = cls.cpLoss; m.flags = cls.flags; m.reason = cls.reason;
      m.sacInfo = cls.sacInfo || null; m.unsoundSacrifice = !!cls.unsoundSacrifice;
      m.whiteCp = clampWhiteCp(postW); m.whiteEP = cpToEP(postW); m.audited = true;
      m.top1Match = allPre.length > 0 && allPre[0].uci === m.uci;
      m.top3Match = allPre.slice(0, 3).some(function (t) { return t.uci === m.uci; });
      idx++;
      var pct = Math.round((idx / total) * 100);
      fill.style.width = pct + '%'; pctEl.textContent = pct + '%'; txt.textContent = (useSF ? 'SF ' : '') + 'Checking ' + idx + '/' + total;
      gTxt.textContent = (useSF ? 'SF19 ' : '') + 'Analyzing ' + idx + ' / ' + total + '\u2026'; gPct.textContent = pct + '%';
      if (document.getElementById('view-review').classList.contains('active')) renderGameReviewGraph();
    }

    function step() {
      try {
        if (idx >= total) { finishAudit(); return; }
        var fenBefore = state.positions[idx], fenAfter = state.positions[idx + 1], m = state.moveHistory[idx];
        var chPost = new SimpleChess(fenAfter);

        if (useSF && SF.ready) {
          SF.startJob({
            fen: fenBefore,
            depth: 12,
            movetime: 170,
            multiPV: 3,
            limitStrength: false,
            onDone: function (allPre) {
              var playedItem = allPre.find(function (x) { return x.uci === m.uci; });
              if (playedItem) {
                applyMoveAudit(m, fenBefore, chPost, allPre, playedItem.whiteCp);
                setTimeout(step, 0);
              } else if (chPost.isGameOver()) {
                applyMoveAudit(m, fenBefore, chPost, allPre, evaluateWhitePerspective(chPost));
                setTimeout(step, 0);
              } else {
                SF.startJob({
                  fen: fenAfter,
                  depth: 11,
                  movetime: 110,
                  multiPV: 1,
                  limitStrength: false,
                  onDone: function (postLines) {
                    var postW = postLines.length ? postLines[0].whiteCp : evaluateWhitePerspective(chPost);
                    applyMoveAudit(m, fenBefore, chPost, allPre, postW);
                    setTimeout(step, 0);
                  }
                });
              }
            }
          });
          return;
        }

        var chPre = new SimpleChess(fenBefore);
        var allPreLocal = searchAllLegalMoves(chPre, 2, 110);
        var playedLocal = allPreLocal.find(function (x) { return x.uci === m.uci; });
        var postWLocal = playedLocal ? playedLocal.whiteCp : evaluateWhitePerspective(chPost);
        applyMoveAudit(m, fenBefore, chPost, allPreLocal, postWLocal);
        setTimeout(step, 0);
      } catch (e) {
        state.isAuditing = false; wrap.classList.remove('active'); gStrip.classList.remove('active');
        showToast('Audit stopped safely');
      }
    }
    step();
  }

  /* =========================================================
     11. GAME REVIEW GRAPH ENGINE
     ========================================================= */
  function getSafeGraphSeries() {
    var series = [{ ply: 0, whiteCp: 0, whiteEP: 0.5, audited: true, badge: null, san: 'Start', color: 'w', isStart: true }];
    var lastEP = 0.5, lastCp = 0;
    for (var i = 0; i < state.moveHistory.length; i++) {
      var m = state.moveHistory[i];
      var cp = Number.isFinite(m.whiteCp) ? clampWhiteCp(m.whiteCp) : lastCp;
      var ep = Number.isFinite(m.whiteEP) ? Math.max(0.01, Math.min(0.99, m.whiteEP)) : cpToEP(cp);
      if (m.audited === false && !Number.isFinite(m.whiteCp)) { ep = lastEP; cp = lastCp; }
      lastEP = ep; lastCp = cp;
      series.push({ ply: i + 1, whiteCp: cp, whiteEP: ep, audited: !!m.audited, badge: m.badge || 'good', san: m.san || '', color: m.color || 'w', isStart: false });
    }
    return series;
  }

  var graphLayout = { W: 340, H: 168, padL: 28, padR: 14, padT: 18, padB: 18 };

  function renderGameReviewGraph() {
    var wrap = document.getElementById('review-graph-wrap');
    var svg = document.getElementById('review-graph-svg');
    if (!wrap || !svg) return;
    var viewEl = document.getElementById('view-review');
    if (!viewEl || !viewEl.classList.contains('active')) return;

    var W = Math.max(240, Math.round(wrap.clientWidth || 340));
    var H = 168;
    var padL = 28, padR = 14, padT = 18, padB = 18;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    graphLayout = { W: W, H: H, padL: padL, padR: padR, padT: padT, padB: padB };

    svg.setAttribute('width', String(W));
    svg.setAttribute('height', String(H));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.removeAttribute('preserveAspectRatio');

    var series = getSafeGraphSeries();
    var maxPly = series.length - 1;
    var midY = padT + 0.5 * plotH;

    var refs = [
      { cp: 500, lbl: '+5' }, { cp: 200, lbl: '+2' },
      { cp: 0, lbl: '0.0', center: true },
      { cp: -200, lbl: '-2' }, { cp: -500, lbl: '-5' }
    ];
    var gridSVG = '';
    refs.forEach(function (rf) {
      var ry = padT + (1 - cpToEP(rf.cp)) * plotH;
      if (rf.center) {
        gridSVG += '<line x1="' + padL + '" y1="' + ry.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ry.toFixed(1) + '" stroke="#9ca3af" stroke-width="1.2" opacity="0.75"/>';
      } else {
        gridSVG += '<line x1="' + padL + '" y1="' + ry.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ry.toFixed(1) + '" stroke="#6b7280" stroke-width="0.7" stroke-dasharray="3 3" opacity="0.4"/>';
      }
      gridSVG += '<text x="' + (padL - 5) + '" y="' + (ry + 3.2).toFixed(1) + '" text-anchor="end" fill="#a8a29e" font-size="9" font-weight="700">' + rf.lbl + '</text>';
    });
    gridSVG += '<text x="11" y="' + (padT + 10) + '" text-anchor="middle" fill="#f8fafc" font-size="9.5" font-weight="900">W</text>';
    gridSVG += '<text x="11" y="' + (H - padB - 3) + '" text-anchor="middle" fill="#a8a29e" font-size="9.5" font-weight="900">B</text>';

    if (maxPly === 0) {
      svg.innerHTML = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#2e2c29"/>' +
        '<rect x="' + padL + '" y="' + midY + '" width="' + plotW + '" height="' + (H - padB - midY) + '" fill="#f1f5f9"/>' +
        gridSVG +
        '<text x="' + (padL + plotW / 2) + '" y="' + (midY - 12) + '" text-anchor="middle" fill="#d6d3d1" font-size="11.5" font-weight="700">Play moves, load a Demo, or tap Check All Moves</text>';
      updateGraphTooltip(series[0], padL + plotW / 2, W);
      return;
    }

    var pts = series.map(function (pt) {
      return {
        ply: pt.ply,
        x: padL + (pt.ply / maxPly) * plotW,
        y: padT + (1 - pt.whiteEP) * plotH,
        pt: pt
      };
    });

    var poly = padL.toFixed(1) + ',' + (H - padB).toFixed(1) + ' ';
    var lineStr = '';
    for (var i = 0; i < pts.length; i++) {
      var coord = pts[i].x.toFixed(1) + ',' + pts[i].y.toFixed(1) + ' ';
      poly += coord; lineStr += coord;
    }
    poly += (padL + plotW).toFixed(1) + ',' + (H - padB).toFixed(1);

    var dotsSVG = '';
    for (var j = 1; j < pts.length; j++) {
      var p = pts[j], bKey = p.pt.badge;
      var show = state.rvDotsMode === 'all' || !!KEY_DOT_BADGES[bKey];
      if (!show) continue;
      var meta = BADGE_META[bKey] || BADGE_META.good;
      dotsSVG += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.2" fill="' + meta.color + '" stroke="#161512" stroke-width="1.2"/>';
    }

    var curIdx = Math.max(0, Math.min(maxPly, state.currentPly));
    var curP = pts[curIdx];
    var scrubSVG = '<line x1="' + curP.x.toFixed(1) + '" y1="' + padT + '" x2="' + curP.x.toFixed(1) + '" y2="' + (H - padB) + '" stroke="#facc15" stroke-width="2" opacity="0.9"/>' +
      '<circle cx="' + curP.x.toFixed(1) + '" cy="' + curP.y.toFixed(1) + '" r="7" fill="rgba(250,204,21,0.28)" stroke="#facc15" stroke-width="2"/>' +
      '<circle cx="' + curP.x.toFixed(1) + '" cy="' + curP.y.toFixed(1) + '" r="3.2" fill="#facc15"/>';

    svg.innerHTML =
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#2e2c29"/>' +
      '<polygon points="' + poly + '" fill="#f1f5f9"/>' +
      gridSVG +
      '<polyline points="' + lineStr + '" fill="none" stroke="#18181b" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>' +
      dotsSVG + scrubSVG;

    updateGraphTooltip(curP.pt, curP.x, W);
  }

  function updateGraphTooltip(pt, xPx, W) {
    var tip = document.getElementById('graph-tooltip'); if (!tip) return;
    if (!pt || pt.isStart) {
      tip.innerHTML = 'Start (50:50)';
    } else {
      var wPct = Math.round(pt.whiteEP * 100), bPct = 100 - wPct;
      var moveNum = Math.ceil(pt.ply / 2) + (pt.color === 'w' ? '. ' : '... ');
      var meta = BADGE_META[pt.badge] || BADGE_META.good;
      tip.innerHTML = moveNum + pt.san + ' \u2022 ' + renderBadgeSVG(pt.badge || 'good') + ' ' + meta.label + ' \u2022 ' + formatEvalText(pt.whiteCp) + ' (' + wPct + '%/' + bPct + '%)';
    }
    var halfW = Math.min((tip.offsetWidth || 120) / 2, W / 2 - 8);
    var clampedX = Math.max(halfW + 6, Math.min(W - halfW - 6, xPx));
    tip.style.left = clampedX + 'px';
  }

  function renderMiniBoard() {
    var wrap = document.getElementById('rv-mini-board-wrap');
    wrap.classList.toggle('open', state.rvShowMiniBoard);
    if (!state.rvShowMiniBoard) return;
    var grid = document.getElementById('rv-mini-grid');
    var ch = currentChess(), am = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    var html = '';
    for (var vr = 0; vr < 8; vr++) {
      for (var vc = 0; vc < 8; vc++) {
        var r = state.flipped ? 7 - vr : vr, c = state.flipped ? 7 - vc : vc, sq = rcToSq(r, c);
        var cls = 'sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        if (am && (am.from === sq || am.to === sq)) cls += ' last-move';
        var p = ch.board[r * 8 + c];
        html += '<div class="' + cls + '">' + (p ? '<div class="piece-wrap">' + getPieceSVG(p) + '</div>' : '') + '</div>';
      }
    }
    grid.innerHTML = html;
    renderDestinationBadge(am, 'rv-mini-badge-overlay', state.flipped);
  }

  function calcAccuracy(moves) {
    if (!moves.length) return '—';
    var acpl = moves.reduce(function (a, m) { return a + (m.cpLoss || 0); }, 0) / moves.length;
    return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * acpl) - 3.1669)).toFixed(1);
  }

  function renderGameReviewAll() {
    document.getElementById('rv-acc-w').textContent = calcAccuracy(state.moveHistory.filter(function (m) { return m.color === 'w'; }));
    document.getElementById('rv-acc-b').textContent = calcAccuracy(state.moveHistory.filter(function (m) { return m.color === 'b'; }));

    var am = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    var wp = am ? Math.max(4, Math.min(96, Math.round(cpToEP(am.whiteCp) * 100))) : 50;
    document.getElementById('rv-bar-white').style.width = wp + '%';
    document.getElementById('rv-w-lbl').textContent = 'W ' + wp + '%';
    document.getElementById('rv-b-lbl').textContent = 'B ' + (100 - wp) + '%';
    document.getElementById('rv-mid-lbl').textContent = am ? formatEvalText(am.whiteCp) : '50:50';

    var rvTrack = document.getElementById('rv-bar-track');
    rvTrack.classList.remove('glow-blunder','glow-brilliant','glow-tricky','glow-checkmate');
    if (am && am.badge && (am.badge === 'blunder' || am.badge === 'brilliant' || am.badge === 'tricky' || am.badge === 'checkmate')) {
      rvTrack.classList.add('glow-' + am.badge);
    }

    var ab = document.getElementById('rv-ams-badge'), at = document.getElementById('rv-ams-title'), as = document.getElementById('rv-ams-sub');
    if (!am) { ab.innerHTML = renderBadgeSVG('book'); at.textContent = 'Start (50:50)'; as.textContent = 'Tap or drag the graph to inspect any move'; }
    else {
      var meta = BADGE_META[am.badge] || BADGE_META.good;
      ab.innerHTML = renderBadgeSVG(am.badge);
      at.textContent = Math.ceil(state.currentPly / 2) + (am.color === 'w' ? '. ' : '... ') + am.san + ' \u2022 ' + meta.label;
      as.textContent = (am.color === 'w' ? 'White' : 'Black') + (am.reason ? ' \u2022 ' + am.reason : '') + ' \u2022 ' + formatEvalText(am.whiteCp);
    }

    var cw = {}, cb = {}, blunders = 0;
    BADGE_ORDER.forEach(function (k) { cw[k] = 0; cb[k] = 0; });
    state.moveHistory.forEach(function (m) {
      if (m.badge && cw[m.badge] !== undefined) { if (m.color === 'w') cw[m.badge]++; else cb[m.badge]++; if (m.badge === 'blunder') blunders++; }
    });
    document.getElementById('rv-audit-summary').textContent = (state.auditDone ? 'Verified: ' : 'Live: ') + blunders + ' blunder(s)';
    var activeBadge = am ? am.badge : null;
    document.getElementById('rv-table').innerHTML = BADGE_ORDER.map(function (k) {
      var meta = BADGE_META[k], hl = activeBadge === k ? ' highlighted' : '';
      return '<div class="review-row' + hl + '">' +
        '<span style="color:' + meta.color + ';">' + meta.label + '</span>' +
        '<span class="r-cnt" data-jump-side="w" data-jump-badge="' + k + '">' + cw[k] + '</span>' +
        '<span class="r-icon">' + renderBadgeSVG(k) + '</span>' +
        '<span class="r-cnt" data-jump-side="b" data-jump-badge="' + k + '">' + cb[k] + '</span></div>';
    }).join('');

    renderMiniBoard();
    renderGameReviewGraph();
  }

  /* =========================================================
     12. NAVIGATION, DEMOS & PGN IMPORT
     ========================================================= */
  function goToPly(ply) {
    stopAuto(); cancelAIReply();
    state.currentPly = Math.max(0, Math.min(state.positions.length - 1, ply));
    state.selectedSq = null; state.legalFromSelected = [];
    state.currentThreat = null;
    renderBoard();
    if (document.getElementById('view-review').classList.contains('active')) renderGameReviewAll();
    else requestAnalysis();
  }
  function stopAuto() {
    if (state.autoTimer) { clearInterval(state.autoTimer); state.autoTimer = null; }
    document.getElementById('nav-auto').textContent = '\u25B6 Auto';
    document.getElementById('fs-nav-auto').textContent = '\u25B6 Auto';
  }
  function toggleAuto() {
    if (state.autoTimer) { stopAuto(); return; }
    if (state.currentPly >= state.positions.length - 1) state.currentPly = 0;
    document.getElementById('nav-auto').textContent = '\u23F8 Pause';
    document.getElementById('fs-nav-auto').textContent = '\u23F8 Pause';
    state.autoTimer = setInterval(function () {
      if (state.currentPly >= state.positions.length - 1) { stopAuto(); return; }
      state.currentPly++;
      playSound('move');
      renderBoard();
    }, 950);
  }

  var SHOWCASE_DEMO = {
    ucis: [
      'e2e4','e7e5','g1f3','d7d6','d2d4','c8g4','d4e5','g4f3','d1f3','d6e5','f1c4','g8f6',
      'f3b3','d8e7','b1c3','c7c6','c1g5','b7b5','c3b5','c6b5','c4b5','b8d7','e1c1','a8d8',
      'd1d7','d8d7','h1d1','e7e6','b5d7','f6d7','b3b8','d7b8','d1d8'
    ],
    badges: [
      'book','book','book','book','book','good','best','mistake','best','good','best','good',
      'best','mistake','best','good','best','mistake','brilliant','good','great','good','best','mistake',
      'great','good','best','mistake','best','good','brilliant','forced','checkmate'
    ],
    reasons: {
      18: 'Offers the Knight on b5 — crushing attack on the pinned d7/f6 pieces',
      24: 'Sound Exchange sacrifice on d7 keeping the absolute pin',
      30: 'Offers the Queen on b8 — forced mate in 1 after 16...Nxb8',
      32: 'Checkmate! 17. Rd8# finishes the Opera Game'
    },
    sacInfo: {
      18: { sacrificedPiece: 'Knight', materialRisk: 3, sacrificedSquare: 'b5', isForcedMateAfter: false, gapLabel: '+2.4 gap' },
      30: { sacrificedPiece: 'Queen', materialRisk: 9, sacrificedSquare: 'b8', isForcedMateAfter: true, gapLabel: 'Forced #M1' }
    }
  };
  var TACTICAL_DEMO = {
    ucis: ['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','f3g5','d7d5','e4d5','f6d5','g5f7','e8f7','d1f3','f7e6','b1c3','c6b4','a2a3','b4c2','e1d1','c2a1','c3d5'],
    badges: ['book','book','book','book','book','book','tricky','best','best','mistake','brilliant','forced','best','forced','best','good','good','mistake','best','blunder','great'],
    reasons: {
      10: 'Fried Liver Knight Sacrifice on f7 — drags Black\'s King into the center!'
    },
    sacInfo: {
      10: { sacrificedPiece: 'Knight', materialRisk: 3, sacrificedSquare: 'f7', isForcedMateAfter: false, gapLabel: '+3.1 gap' }
    }
  };
  var HUMAN_DEMO = {
    ucis: ['e2e4','e7e5','g1f3','b8c6','f1b5','a7a6','b5a4','g8f6','e1g1','f8e7','d2d3','b7b5','a4b3','d7d6','a2a4','b5b4','b1d2','e8g8','f1e1','c8e6'],
    times: [2.1,3.4,1.8,4.2,5.1,2.9,1.6,6.3,2.2,3.7,7.1,4.5,1.9,3.2,6.8,5.4,2.8,2.3,4.1,8.2]
  };
  var BOT_DEMO = {
    ucis: ['e2e4','c7c5','g1f3','d7d6','d2d4','c5d4','f3d4','g8f6','b1c3','a7a6','f1e2','e7e5','d4b3','f8e7','e1g1','e8g8','c1e3','c8e6'],
    times: [2.4,1.2,2.1,1.2,2.3,1.2,2.2,1.2,2.5,1.2,2.4,1.2,2.6,1.2,2.1,1.2,2.3,1.2]
  };

  function loadUCIList(ucis, presetBadges, presetTimes, label, extraMeta) {
    stopAuto(); cancelAIReply();
    var ch = new SimpleChess(START_FEN);
    state.positions = [START_FEN]; state.moveHistory = [];
    for (var i = 0; i < ucis.length; i++) {
      var preFen = ch.fen(), preCp = evaluateWhitePerspective(ch);
      var res = ch.moveByUCI(ucis[i]); if (!res) break;
      var postCp = evaluateWhitePerspective(ch), color = res.piece[0];
      var cls = classifyMove(preCp, postCp, color, preFen, res.uci, res.san, ch);
      if (presetBadges && presetBadges[i]) cls.badge = presetBadges[i];
      if (extraMeta && extraMeta.reasons && extraMeta.reasons[i]) cls.reason = extraMeta.reasons[i];
      var sInfo = (extraMeta && extraMeta.sacInfo && extraMeta.sacInfo[i]) ? extraMeta.sacInfo[i] : cls.sacInfo;
      state.positions.push(ch.fen());
      state.moveHistory.push({
        from: res.from, to: res.to, uci: res.uci, san: res.san, color: color, badge: cls.badge,
        epBefore: cls.epBefore, epAfter: cls.epAfter, epLoss: cls.epLoss, cpLoss: cls.cpLoss,
        whiteCp: clampWhiteCp(postCp), whiteEP: cpToEP(postCp), flags: cls.flags, reason: cls.reason,
        sacInfo: sInfo || null,
        unsoundSacrifice: !!cls.unsoundSacrifice,
        timeSec: (presetTimes && presetTimes[i]) ? presetTimes[i] : 2.5,
        top1Match: label === 'Bot Demo' && color === 'b',
        top3Match: label === 'Bot Demo' && color === 'b',
        audited: true
      });
    }
    state.currentPly = 0; state.auditDone = true; state.selectedSq = null; state.legalFromSelected = [];
    state.currentThreat = null;
    renderBoard(); requestAnalysis();
    if (document.getElementById('view-review').classList.contains('active')) renderGameReviewAll();
    showToast('Loaded ' + label);
  }

  function importPGN(pgnText) {
    if (!pgnText || !pgnText.trim()) { showToast('Paste a PGN first'); return; }
    stopAuto(); cancelAIReply();
    var cleaned = pgnText
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/;[^\n]*/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\b(1-0|0-1|1\/2-1\/2|\*)\b/g, ' ')
      .replace(/\d+\.(\.\.)?/g, ' ')
      .trim();
    var tokens = cleaned.split(/\s+/).filter(Boolean);
    var ch = new SimpleChess(START_FEN);
    var np = [START_FEN], nm = [];
    for (var i = 0; i < tokens.length; i++) {
      var preFen = ch.fen(), preCp = evaluateWhitePerspective(ch);
      var res = ch.moveBySAN(tokens[i]);
      if (!res) break;
      var postCp = evaluateWhitePerspective(ch), color = res.piece[0];
      var cls = classifyMove(preCp, postCp, color, preFen, res.uci, res.san, ch);
      np.push(ch.fen());
      nm.push({
        from: res.from, to: res.to, uci: res.uci, san: res.san, color: color, badge: cls.badge,
        epBefore: cls.epBefore, epAfter: cls.epAfter, epLoss: cls.epLoss, cpLoss: cls.cpLoss,
        whiteCp: clampWhiteCp(postCp), whiteEP: cpToEP(postCp), flags: cls.flags, reason: cls.reason,
        sacInfo: cls.sacInfo || null, unsoundSacrifice: !!cls.unsoundSacrifice,
        timeSec: 2.5, top1Match: false, top3Match: false, audited: false
      });
    }
    if (!nm.length) { showToast('No valid PGN moves found'); return; }
    state.positions = np; state.moveHistory = nm; state.currentPly = 0; state.auditDone = false;
    state.selectedSq = null; state.legalFromSelected = []; state.currentThreat = null;
    closeModal('picture-modal'); renderBoard(); requestAnalysis(); showToast('Imported ' + nm.length + ' moves!');
  }

  /* =========================================================
     13. BOT DETECTOR, BOOKMARKS, EDIT BOARD, COLORS, LEGEND
     ========================================================= */
  function analyzePlayerForBot(moves) {
    if (!moves.length) return { score: 0, verdict: 'No Data', conf: 'Low', color: '#6b7280', top1: 0, top3: 0, acpl: 0, varSd: 0, sharp: 0, cadence: '—', findings: ['Play or import a game first.'] };
    var t1 = Math.round((moves.filter(function (m) { return m.top1Match; }).length / moves.length) * 100);
    var t3 = Math.round((moves.filter(function (m) { return m.top3Match; }).length / moves.length) * 100);
    var avgCp = moves.reduce(function (a, m) { return a + (m.cpLoss || 0); }, 0) / moves.length;
    var sd = Math.round(Math.sqrt(moves.reduce(function (a, m) { return a + Math.pow((m.cpLoss || 0) - avgCp, 2); }, 0) / moves.length));
    var times = moves.map(function (m) { return m.timeSec || 2.5; }), avgT = times.reduce(function (a, b) { return a + b; }, 0) / times.length;
    var tSd = Math.sqrt(times.reduce(function (a, b) { return a + Math.pow(b - avgT, 2); }, 0) / times.length);
    var score = Math.max(0, Math.min(100, Math.round(t1 * 0.45 + t3 * 0.25 + Math.max(0, 30 - avgCp * 0.35) + (tSd < 0.8 && moves.length >= 6 ? 18 : 0))));
    var verdict = score >= 78 ? 'Likely Bot / Engine' : (score >= 58 ? 'Very Engine-Like' : (score >= 38 ? 'Strong / Mixed' : 'Likely Human'));
    var col = score >= 78 ? '#ef4444' : (score >= 58 ? '#f97316' : (score >= 38 ? '#eab308' : '#22c55e'));
    var f = []; if (avgCp < 22) f.push('Very low ACPL (' + Math.round(avgCp) + ').'); if (tSd < 0.8 && moves.length >= 5) f.push('Uniform move timing (\u03C3=' + tSd.toFixed(1) + 's).');
    if (!f.length) f.push('Move quality and cadence look naturally human.');
    return { score: score, verdict: verdict, conf: moves.length >= 16 ? 'High' : (moves.length >= 8 ? 'Medium' : 'Low'), color: col, top1: t1, top3: t3, acpl: Math.round(avgCp), varSd: sd, sharp: Math.min(100, Math.round(100 - avgCp)), cadence: avgT.toFixed(1) + 's (\u03C3' + tSd.toFixed(1) + ')', findings: f };
  }
  function renderBotDetector() {
    var box = document.getElementById('bot-content');
    function card(n, r) {
      return '<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:9px;"><div class="row-between"><strong>' + n + '</strong><span class="flag-chip" style="color:' + r.color + ';border-color:' + r.color + ';">' + r.verdict + ' (' + r.score + '%)</span></div><div class="bot-meter-track"><div class="bot-meter-fill" style="width:' + r.score + '%;background:' + r.color + ';"></div></div><div class="proof-grid"><div class="proof-cell"><div class="proof-lbl">Top-1</div><div class="proof-val">' + r.top1 + '%</div></div><div class="proof-cell"><div class="proof-lbl">Top-3</div><div class="proof-val">' + r.top3 + '%</div></div><div class="proof-cell"><div class="proof-lbl">ACPL</div><div class="proof-val">' + r.acpl + '</div></div><div class="proof-cell"><div class="proof-lbl">Conf</div><div class="proof-val">' + r.conf + '</div></div></div><div class="small muted" style="margin-top:6px;">Var: \u03C3' + r.varSd + ' \u2022 Sharp: ' + r.sharp + '% \u2022 Cadence: ' + r.cadence + '</div><div class="small" style="margin-top:3px;">' + r.findings.join(' ') + '</div></div>';
    }
    box.innerHTML = card('White', analyzePlayerForBot(state.moveHistory.filter(function (m) { return m.color === 'w'; }))) + card('Black', analyzePlayerForBot(state.moveHistory.filter(function (m) { return m.color === 'b'; })));
  }

  function renderBookmarks() {
    document.getElementById('bm-badge').textContent = String(state.bookmarks.length);
    var list = document.getElementById('bm-list');
    if (!state.bookmarks.length) { list.innerHTML = '<div class="muted small" style="text-align:center;padding:12px;">No saved bookmarks yet.</div>'; return; }
    list.innerHTML = state.bookmarks.map(function (bm, i) {
      return '<div class="bm-item">' + renderBadgeSVG(bm.badge || 'book') + '<div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + bm.label + '</div><div class="small muted">' + (bm.san || 'FEN') + '</div></div><button class="primary" style="min-height:30px;padding:4px 9px;font-size:11.5px;" data-bm-jump="' + i + '">Load</button><button class="danger-btn" style="min-height:30px;padding:4px 8px;font-size:11.5px;" data-bm-del="' + i + '">&#10005;</button></div>';
    }).join('');
  }
  function addCurrentBookmark() {
    var m = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    state.bookmarks.unshift({ id: 'bm-' + Date.now(), label: m ? ('Move ' + m.san + ' (' + (BADGE_META[m.badge] ? BADGE_META[m.badge].label : 'Saved') + ')') : 'Saved Position', san: m ? m.san : 'Start', badge: m ? (m.badge || 'book') : 'book', fen: state.positions[state.currentPly] });
    safeSet(KEYS.bookmarks, state.bookmarks); renderBookmarks(); showToast('Position bookmarked!');
  }

  function renderEditBoardModal() {
    var items = ['wK','wQ','wR','wB','wN','wP','ERASE','bK','bQ','bR','bB','bN','bP','CLEAR'];
    document.getElementById('edit-palette').innerHTML = items.map(function (it) {
      var sel = state.editBrush === it ? ' selected' : '';
      if (it === 'ERASE') return '<button class="pal-btn' + sel + '" data-brush="ERASE" style="font-size:14px;">&#9003;</button>';
      if (it === 'CLEAR') return '<button class="pal-btn" data-brush="CLEAR" style="font-size:11px;">Clr</button>';
      return '<button class="pal-btn' + sel + '" data-brush="' + it + '">' + getPieceSVG(it) + '</button>';
    }).join('');
    var h = ''; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var p = state.editBoard.board[r * 8 + c]; h += '<div class="sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark') + '" data-edit-idx="' + (r * 8 + c) + '">' + (p ? '<div class="piece-wrap">' + getPieceSVG(p) + '</div>' : '') + '</div>'; }
    document.getElementById('edit-board-grid').innerHTML = h;
    document.getElementById('edit-turn-w').classList.toggle('active', state.editBoard.turn === 'w');
    document.getElementById('edit-turn-b').classList.toggle('active', state.editBoard.turn === 'b');
  }
  function renderColorsModal() {
    var sw = ['#22c55e','#0ea5e9','#f59e0b','#ef4444','#a855f7','#ec4899'], h = '';
    for (var i = 0; i < 3; i++) {
      var c = state.arrowPrefs.colors[i], on = state.arrowPrefs.enabled[i];
      h += '<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px;"><div class="row-between"><strong>Arrow ' + (i + 1) + '</strong><div class="row" style="gap:6px;"><input type="color" data-acolor="' + i + '" value="' + c + '" style="width:28px;height:24px;border:none;background:transparent;cursor:pointer;"/><button data-atoggle="' + i + '" class="' + (on ? 'active-pill' : '') + '" style="min-height:26px;padding:2px 8px;font-size:11px;">' + (on ? 'On' : 'Off') + '</button></div></div><div class="row" style="gap:5px;">' + sw.map(function (s) { return '<button data-aswatch="' + i + ':' + s + '" style="width:24px;height:24px;min-height:24px;padding:0;border-radius:50%;background:' + s + ';border:2px solid ' + (s === c ? '#fff' : 'transparent') + ';"></button>'; }).join('') + '</div></div>';
    }
    document.getElementById('colors-controls').innerHTML = h;
    document.getElementById('arrow-opacity').value = String(Math.round(state.arrowPrefs.opacity * 100));
    document.getElementById('arrow-opacity-val').textContent = Math.round(state.arrowPrefs.opacity * 100) + '%';
  }
  function syncInlineArrowSwatches() { ['inline-c1','inline-c2','inline-c3'].forEach(function (id, i) { document.getElementById(id).value = state.arrowPrefs.colors[i]; }); }
  function renderBadgeLegend() {
    document.getElementById('badge-legend-grid').innerHTML = BADGE_ORDER.map(function (k) { return '<button class="legend-btn" data-stamp="' + k + '">' + renderBadgeSVG(k) + '<span>' + BADGE_META[k].label + '</span></button>'; }).join('');
  }
  function toggleFullscreen(force) {
    var want = typeof force === 'boolean' ? force : !document.body.classList.contains('board-fullscreen');
    document.body.classList.toggle('board-fullscreen', want);
    if (want && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
    else if (!want && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
  }

  /* =========================================================
     14. ANALYSIS DISPATCH & VIEW SWITCHING
     ========================================================= */
  function saveHumanCfg() {
    safeSet(KEYS.humanCfg, state.humanCfg); syncHumanUI();
    if (state.arrowMode === 'human') requestAnalysis();
    else syncFullscreenHUD(state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null, currentChess());
  }
  function setPlayMode(m) {
    cancelAIReply(); state.playMode = m;
    document.getElementById('mode-analyze').className = m === 'analyze' ? 'active' : '';
    document.getElementById('mode-engine').className = m === 'engine' ? 'active' : '';
    document.getElementById('mode-human').className = m === 'human' ? 'active-hum' : '';
    syncHumanUI(); maybeAIReply();
  }
  function setArrowMode(m) {
    state.arrowMode = m; safeSet(KEYS.arrowMode, m);
    document.getElementById('arrow-mode-engine').className = m === 'engine' ? 'active' : '';
    document.getElementById('arrow-mode-human').className = m === 'human' ? 'active-hum' : '';
    syncHumanUI(); requestAnalysis();
  }

  function requestThreatAsync(fen, tok) {
    if (!state.showThreat) { state.currentThreat = null; renderArrows(); return; }
    var ch = new SimpleChess(fen);
    if (ch.inCheck() || ch.isGameOver()) { state.currentThreat = null; renderArrows(); return; }
    var parts = fen.split(/\s+/);
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    var flippedFen = parts.join(' ');
    var testCh = new SimpleChess();
    if (!testCh.load(flippedFen) || testCh.inCheck()) { state.currentThreat = null; renderArrows(); return; }

    if (state.engineCore === 'stockfish' && SF.ready) {
      SF.startJob({
        fen: flippedFen,
        depth: 10,
        movetime: 160,
        multiPV: 1,
        limitStrength: false,
        onDone: function (lines) {
          if (tok !== state.analysisToken || !state.showThreat) return;
          if (lines.length) {
            var t = lines[0];
            state.currentThreat = { from: t.from, to: t.to, san: t.san, isN: t.move && t.move.piece[1] === 'N' };
          } else {
            state.currentThreat = null;
          }
          renderArrows();
        }
      });
    } else {
      state.currentThreat = computeThreatMove(ch);
      renderArrows();
    }
  }

  function requestAnalysis() {
    if (state.isAuditing) return;
    var tok = ++state.analysisToken;
    var statusEl = document.getElementById('engine-status');
    var ch = currentChess();
    var fen = ch.fen();
    state.activeAnalysisFen = fen;

    if (ch.isGameOver()) {
      SF.cancel();
      state.currentLines = [];
      state.currentThreat = null;
      renderArrows(); renderEvalBar(); renderPVList();
      syncFullscreenHUD(state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null, ch);
      if (statusEl) statusEl.textContent = 'Game Over';
      return;
    }

    if (state.playMode === 'engine' && ch.turn !== state.playerSide && state.engineCore === 'stockfish' && SF.ready) {
      return;
    }

    if (state.engineCore === 'stockfish' && SF.ready && state.arrowMode === 'engine') {
      if (statusEl) statusEl.textContent = 'SF Thinking\u2026';
      var sfDepth = Math.max(1, Math.min(20, state.depth));
      var sfMaxMs = sfDepth <= 10 ? 450 : (sfDepth <= 14 ? 1200 : (sfDepth <= 17 ? 2400 : 4200));
      SF.startJob({
        fen: fen,
        depth: sfDepth,
        movetime: sfMaxMs,
        multiPV: 3,
        limitStrength: false,
        onProgress: function (lines, tel) {
          if (tok !== state.analysisToken || !lines.length) return;
          state.currentLines = lines.slice(0, 3);
          state.lastTelemetry = tel;
          renderArrows();
          renderEvalBar();
          renderPVList();
          syncFullscreenHUD(state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null, currentChess());
          if (statusEl) statusEl.textContent = 'D' + tel.depth + '\u2026';
        },
        onDone: function (lines, tel) {
          if (tok !== state.analysisToken) return;
          if (lines.length) state.currentLines = lines.slice(0, 3);
          state.lastTelemetry = tel;
          renderArrows();
          renderEvalBar();
          renderPVList();
          syncFullscreenHUD(state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null, currentChess());
          if (statusEl) statusEl.textContent = 'Ready';
          if (state.showThreat) requestThreatAsync(fen, tok);
        }
      });
      return;
    }

    if (statusEl) statusEl.textContent = 'Thinking...';
    setTimeout(function () {
      if (tok !== state.analysisToken) return;
      var cur = currentChess();
      state.activeAnalysisFen = cur.fen();
      var localDepth = Math.min(5, state.depth);
      var all = searchAllLegalMoves(cur, localDepth);
      if (state.arrowMode === 'human') {
        state.currentLines = buildTop3HumanLines(cur, all, state.humanCfg);
      } else {
        state.currentLines = all.slice(0, 3);
      }
      state.currentThreat = state.showThreat ? computeThreatMove(cur) : null;
      renderArrows();
      renderEvalBar();
      renderPVList();
      syncFullscreenHUD(state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null, cur);
      if (statusEl) statusEl.textContent = 'Ready';
    }, 12);
  }

  function showReview() {
    stopAuto(); cancelAIReply();
    document.getElementById('view-analyzer').classList.remove('active');
    document.getElementById('view-review').classList.add('active');
    renderGameReviewAll();
    if (state.moveHistory.length && !state.auditDone && !state.isAuditing) {
      runFullAudit();
    }
  }
  function showAnalyzer() {
    document.getElementById('view-review').classList.remove('active');
    document.getElementById('view-analyzer').classList.add('active');
    renderBoard(); requestAnalysis();
  }

  /* =========================================================
     15. DRAG-AND-DROP + CLICK-TO-MOVE BOARD INTERACTION
     ========================================================= */
  function attemptMoveOrPromo(fromSq, toSq) {
    var ch = currentChess();
    var matches = ch.legalMoves().filter(function (m) {
      return rcToSq(Math.floor(m.from / 8), m.from % 8) === fromSq &&
             rcToSq(Math.floor(m.to / 8), m.to % 8) === toSq;
    });
    if (!matches.length) return false;
    if (matches.length > 1 && matches[0].promo) {
      state.pendingPromo = { from: fromSq, to: toSq, color: ch.turn };
      document.getElementById('promo-grid').innerHTML = ['Q','R','B','N'].map(function (pr) {
        return '<button class="promo-btn" data-promo="' + pr + '">' + getPieceSVG(ch.turn + pr) + '</button>';
      }).join('');
      openModal('promo-modal');
      return true;
    }
    return commitMove(fromSq, toSq, null);
  }

  function bindBoardPointerInteraction() {
    var grid = document.getElementById('board-grid');
    var ghost = document.getElementById('drag-ghost');
    var drag = null;

    function getSqFromPoint(clientX, clientY) {
      var rect = grid.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
      var vc = Math.floor(((clientX - rect.left) / rect.width) * 8);
      var vr = Math.floor(((clientY - rect.top) / rect.height) * 8);
      if (vc < 0 || vc > 7 || vr < 0 || vr > 7) return null;
      var r = state.flipped ? 7 - vr : vr;
      var c = state.flipped ? 7 - vc : vc;
      return rcToSq(r, c);
    }

    grid.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      var sq = getSqFromPoint(e.clientX, e.clientY);
      if (!sq) return;
      var ch = currentChess();

      // If a piece is already selected and user taps a legal target square
      if (state.selectedSq) {
        var isLegalTarget = state.legalFromSelected.some(function (m) {
          return rcToSq(Math.floor(m.to / 8), m.to % 8) === sq;
        });
        if (isLegalTarget) {
          attemptMoveOrPromo(state.selectedSq, sq);
          return;
        }
      }

      var p = ch.pieceAt(sq);
      if (p && p[0] === ch.turn && (state.playMode === 'analyze' || ch.turn === state.playerSide)) {
        state.selectedSq = sq;
        state.legalFromSelected = ch.legalMoves().filter(function (m) {
          return rcToSq(Math.floor(m.from / 8), m.from % 8) === sq;
        });
        renderBoard();
        drag = {
          fromSq: sq,
          piece: p,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          pointerId: e.pointerId
        };
        try { grid.setPointerCapture(e.pointerId); } catch (err) {}
      } else {
        state.selectedSq = null;
        state.legalFromSelected = [];
        renderBoard();
      }
    });

    grid.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        var sqSize = grid.getBoundingClientRect().width / 8;
        ghost.style.width = sqSize + 'px';
        ghost.style.height = sqSize + 'px';
        ghost.innerHTML = getPieceSVG(drag.piece);
        ghost.style.display = 'block';
        var origEl = grid.querySelector('[data-sq="' + drag.fromSq + '"] .piece-wrap');
        if (origEl) origEl.classList.add('dragging-origin');
      }
      if (drag.moved) {
        ghost.style.left = e.clientX + 'px';
        ghost.style.top = e.clientY + 'px';
      }
    });

    function finishDrag(e) {
      if (!drag) return;
      var d = drag;
      drag = null;
      try { grid.releasePointerCapture(d.pointerId); } catch (err) {}
      ghost.style.display = 'none';
      ghost.innerHTML = '';
      var origEl = grid.querySelector('[data-sq="' + d.fromSq + '"] .piece-wrap');
      if (origEl) origEl.classList.remove('dragging-origin');

      if (d.moved) {
        var targetSq = getSqFromPoint(e.clientX, e.clientY);
        if (targetSq && targetSq !== d.fromSq) {
          if (!attemptMoveOrPromo(d.fromSq, targetSq)) {
            renderBoard();
          }
        } else {
          renderBoard();
        }
      }
    }

    grid.addEventListener('pointerup', finishDrag);
    grid.addEventListener('pointercancel', finishDrag);
  }

  /* =========================================================
     16. GRAPH SCRUB & ALL EVENT WIRING
     ========================================================= */
  function bindGraphPointerScrub() {
    var wrap = document.getElementById('review-graph-wrap');
    var dragging = false;
    function scrubFromEvent(e) {
      var maxPly = state.moveHistory.length;
      if (maxPly <= 0) return;
      var rect = wrap.getBoundingClientRect();
      var relX = (e.clientX - rect.left) - graphLayout.padL;
      var plotW = Math.max(1, graphLayout.W - graphLayout.padL - graphLayout.padR);
      var ply = Math.round(Math.max(0, Math.min(1, relX / plotW)) * maxPly);
      if (ply !== state.currentPly) {
        state.currentPly = ply;
        renderGameReviewAll();
        renderBoard();
      }
    }
    wrap.addEventListener('pointerdown', function (e) {
      dragging = true;
      try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
      scrubFromEvent(e);
    });
    wrap.addEventListener('pointermove', function (e) { if (dragging) scrubFromEvent(e); });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      try { wrap.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        if (document.getElementById('view-review').classList.contains('active')) renderGameReviewGraph();
      });
      ro.observe(wrap);
    }
    var rTimer = null;
    window.addEventListener('resize', function () {
      if (rTimer) clearTimeout(rTimer);
      rTimer = setTimeout(function () {
        if (document.getElementById('view-review').classList.contains('active')) renderGameReviewGraph();
      }, 100);
    });
  }

  function bindEvents() {
    bindBoardPointerInteraction();

    document.getElementById('promo-grid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-promo]'); if (!b || !state.pendingPromo) return;
      var p = state.pendingPromo; state.pendingPromo = null; closeModal('promo-modal'); commitMove(p.from, p.to, b.dataset.promo);
    });
    document.getElementById('moves-strip').addEventListener('click', function (e) { var c = e.target.closest('[data-ply]'); if (c) goToPly(parseInt(c.dataset.ply, 10)); });
    document.getElementById('pv-list').addEventListener('click', function (e) { var it = e.target.closest('[data-uci]'); if (it && it.dataset.uci.length >= 4) commitMove(it.dataset.uci.slice(0,2), it.dataset.uci.slice(2,4), it.dataset.uci[4] ? it.dataset.uci[4].toUpperCase() : null); });

    // Header actions
    document.getElementById('btn-sound').addEventListener('click', function () {
      state.soundOn = !state.soundOn;
      safeSet(KEYS.sound, state.soundOn);
      syncSoundButton();
      if (state.soundOn) playSound('move');
      showToast(state.soundOn ? 'Sound On' : 'Sound Muted');
    });
    document.getElementById('btn-theme').addEventListener('click', function () { renderThemeModal(); openModal('theme-modal'); });
    document.getElementById('theme-grid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-pick]'); if (!b) return;
      applyTheme(b.dataset.themePick); renderThemeModal(); showToast('Theme: ' + b.textContent.trim());
    });

    document.getElementById('btn-flip').addEventListener('click', function () { state.flipped = !state.flipped; renderBoard(); if (document.getElementById('view-review').classList.contains('active')) renderMiniBoard(); });
    document.getElementById('fs-btn-flip').addEventListener('click', function () { state.flipped = !state.flipped; renderBoard(); });
    document.getElementById('btn-fs').addEventListener('click', function () { toggleFullscreen(); });
    document.getElementById('fs-btn-exit').addEventListener('click', function () { toggleFullscreen(false); });
    document.getElementById('fs-btn-arrows').addEventListener('click', function () {
      state.showArrows = !state.showArrows;
      document.getElementById('btn-arrows-toggle').classList.toggle('active-pill', state.showArrows);
      renderArrows();
    });
    document.getElementById('btn-arrows-toggle').addEventListener('click', function () {
      state.showArrows = !state.showArrows;
      this.classList.toggle('active-pill', state.showArrows);
      renderArrows();
    });
    document.getElementById('fs-btn-colors').addEventListener('click', function () { renderColorsModal(); openModal('colors-modal'); });
    document.getElementById('fs-btn-mode').addEventListener('click', function () { setArrowMode(state.arrowMode === 'engine' ? 'human' : 'engine'); });
    document.getElementById('fs-btn-helo').addEventListener('click', function () { openModal('human-modal'); });
    document.getElementById('fs-best-btn').addEventListener('click', function () { var u = this.dataset.uci; if (u && u.length >= 4) commitMove(u.slice(0,2), u.slice(2,4), u[4] ? u[4].toUpperCase() : null); });

    // OP Quick Tools: Undo, Hint, Threat, Copy FEN/PGN
    document.getElementById('btn-undo').addEventListener('click', undoLastMove);
    document.getElementById('btn-hint').addEventListener('click', flashHintMove);
    document.getElementById('btn-threat').addEventListener('click', function () {
      state.showThreat = !state.showThreat;
      this.classList.toggle('active-red', state.showThreat);
      if (!state.showThreat) {
        state.currentThreat = null;
        renderArrows();
        showToast('Threat arrow OFF');
      } else {
        requestThreatAsync(currentChess().fen(), state.analysisToken);
        showToast('Threat arrow ON');
      }
    });

    document.getElementById('core-sf').addEventListener('click', function () {
      state.engineCore = 'stockfish';
      this.classList.add('active');
      document.getElementById('core-local').classList.remove('active');
      if (!SF.ready && !SF.booting) SF.boot();
      else if (SF.ready) SF.setCoreBadge('\u26A1 ' + SF.label + ' Ready', 'sf-ready');
      requestAnalysis();
    });
    document.getElementById('core-local').addEventListener('click', function () {
      state.engineCore = 'local';
      SF.cancel();
      this.classList.add('active');
      document.getElementById('core-sf').classList.remove('active');
      SF.setCoreBadge('Local Turbo JS', 'local-mode');
      requestAnalysis();
    });
    document.getElementById('btn-copy-fen').addEventListener('click', function () {
      copyTextToClipboard(state.positions[state.currentPly], 'FEN copied to clipboard!');
    });
    document.getElementById('btn-copy-pgn').addEventListener('click', function () {
      var pgn = exportCurrentPGN();
      if (!pgn) { showToast('No moves to export yet'); return; }
      copyTextToClipboard(pgn, 'PGN copied to clipboard!');
    });
    document.getElementById('btn-export-pgn-modal').addEventListener('click', function () {
      var pgn = exportCurrentPGN();
      if (!pgn) { showToast('No moves to export yet'); return; }
      document.getElementById('pgn-input').value = pgn;
      copyTextToClipboard(pgn, 'PGN copied to clipboard!');
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      else if (e.key === 'x' || e.key === 'X') { state.flipped = !state.flipped; renderBoard(); }
      else if (e.key === 'h' || e.key === 'H') flashHintMove();
      else if (e.key === 't' || e.key === 'T') document.getElementById('btn-threat').click();
      else if (e.key === 'z' || e.key === 'Z') undoLastMove();
      else if (e.key === 'Escape') { toggleFullscreen(false); ['theme-modal','human-modal','edit-modal','picture-modal','colors-modal','bookmarks-modal','bot-modal'].forEach(closeModal); }
      else if (e.key === 'ArrowLeft') goToPly(state.currentPly - 1);
      else if (e.key === 'ArrowRight') goToPly(state.currentPly + 1);
    });

    ['nav-first','fs-nav-first','rv-first'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { goToPly(0); }); });
    ['nav-prev','fs-nav-prev','rv-prev'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { goToPly(state.currentPly - 1); }); });
    ['nav-next','fs-nav-next','rv-next'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { goToPly(state.currentPly + 1); }); });
    ['nav-last','fs-nav-last','rv-last'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { goToPly(state.positions.length - 1); }); });
    ['nav-auto','fs-nav-auto'].forEach(function (id) { document.getElementById(id).addEventListener('click', toggleAuto); });
    ['btn-sim-quick','btn-sim-move-card','fs-nav-sim','hm-btn-sim'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () { if (id === 'hm-btn-sim') closeModal('human-modal'); simulateHumanMoveNow(); });
    });

    document.getElementById('mode-analyze').addEventListener('click', function () { setPlayMode('analyze'); });
    document.getElementById('mode-engine').addEventListener('click', function () { setPlayMode('engine'); });
    document.getElementById('mode-human').addEventListener('click', function () { setPlayMode('human'); });
    document.getElementById('side-w').addEventListener('click', function () { state.playerSide = 'w'; state.flipped = false; this.classList.add('active'); document.getElementById('side-b').classList.remove('active'); renderBoard(); maybeAIReply(); });
    document.getElementById('side-b').addEventListener('click', function () { state.playerSide = 'b'; state.flipped = true; this.classList.add('active'); document.getElementById('side-w').classList.remove('active'); renderBoard(); maybeAIReply(); });
    document.getElementById('btn-new').addEventListener('click', function () {
      stopAuto(); cancelAIReply(); state.positions = [START_FEN]; state.moveHistory = []; state.currentPly = 0; state.auditDone = false;
      state.selectedSq = null; state.legalFromSelected = []; state.currentThreat = null;
      renderBoard(); requestAnalysis(); maybeAIReply(); showToast('New game started');
    });

    document.getElementById('active-move-strip').addEventListener('click', function () {
      var op = document.getElementById('blunder-details').classList.toggle('open');
      document.getElementById('ams-chevron').textContent = op ? '\u25B4' : '\u25BE';
    });

    document.getElementById('arrow-mode-engine').addEventListener('click', function () { setArrowMode('engine'); });
    document.getElementById('arrow-mode-human').addEventListener('click', function () { setArrowMode('human'); });
    document.getElementById('btn-human-modal').addEventListener('click', function () { openModal('human-modal'); });
    ['hum-elo-slider','hm-elo-slider'].forEach(function (id) { document.getElementById(id).addEventListener('input', function () { state.humanCfg.elo = parseInt(this.value, 10); saveHumanCfg(); }); });
    document.querySelectorAll('.hum-preset').forEach(function (b) { b.addEventListener('click', function () { state.humanCfg.elo = parseInt(b.dataset.helo, 10); saveHumanCfg(); }); });
    ['hum-bmode-auto','hm-bmode-auto'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { state.humanCfg.blunderMode = 'auto'; saveHumanCfg(); }); });
    ['hum-bmode-custom','hm-bmode-custom'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { state.humanCfg.blunderMode = 'custom'; saveHumanCfg(); }); });
    ['hum-blunder-slider','hm-blunder-slider'].forEach(function (id) { document.getElementById(id).addEventListener('input', function () { state.humanCfg.blunderMode = 'custom'; state.humanCfg.blunderChance = parseInt(this.value, 10); saveHumanCfg(); }); });
    ['hum-tog-slot','hm-tog-slot'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { state.humanCfg.showBlunderSlot = !state.humanCfg.showBlunderSlot; saveHumanCfg(); }); });
    ['hum-tog-oversight','hm-tog-oversight'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { state.humanCfg.tunnelVision = !state.humanCfg.tunnelVision; saveHumanCfg(); }); });

    ['inline-c1','inline-c2','inline-c3'].forEach(function (id, i) { document.getElementById(id).addEventListener('input', function () { state.arrowPrefs.colors[i] = this.value; safeSet(KEYS.arrowPrefs, state.arrowPrefs); renderArrows(); renderPVList(); }); });
    document.getElementById('btn-arrow-colors').addEventListener('click', function () { renderColorsModal(); openModal('colors-modal'); });
    document.getElementById('colors-controls').addEventListener('input', function (e) { if (e.target.dataset.acolor !== undefined) { state.arrowPrefs.colors[parseInt(e.target.dataset.acolor,10)] = e.target.value; safeSet(KEYS.arrowPrefs, state.arrowPrefs); syncInlineArrowSwatches(); renderArrows(); renderPVList(); } });
    document.getElementById('colors-controls').addEventListener('click', function (e) {
      var t = e.target.closest('[data-atoggle]'); if (t) { var i = parseInt(t.dataset.atoggle,10); state.arrowPrefs.enabled[i] = !state.arrowPrefs.enabled[i]; safeSet(KEYS.arrowPrefs, state.arrowPrefs); renderColorsModal(); renderArrows(); return; }
      var s = e.target.closest('[data-aswatch]'); if (s) { var p = s.dataset.aswatch.split(':'); state.arrowPrefs.colors[parseInt(p[0],10)] = p[1]; safeSet(KEYS.arrowPrefs, state.arrowPrefs); syncInlineArrowSwatches(); renderColorsModal(); renderArrows(); renderPVList(); }
    });
    var PRESETS = { distinct: ['#22c55e','#0ea5e9','#f59e0b'], classic: ['#22c55e','#4ade80','#86efac'], neon: ['#00f5d4','#ff007f','#fee440'], royal: ['#a855f7','#f59e0b','#3b82f6'] };
    document.querySelectorAll('.preset-btn').forEach(function (b) { b.addEventListener('click', function () { state.arrowPrefs.colors = PRESETS[b.dataset.preset].slice(); safeSet(KEYS.arrowPrefs, state.arrowPrefs); syncInlineArrowSwatches(); renderColorsModal(); renderArrows(); renderPVList(); }); });
    document.getElementById('arrow-opacity').addEventListener('input', function () { state.arrowPrefs.opacity = parseInt(this.value,10)/100; document.getElementById('arrow-opacity-val').textContent = this.value + '%'; safeSet(KEYS.arrowPrefs, state.arrowPrefs); renderArrows(); });
    document.getElementById('btn-reset-colors').addEventListener('click', function () { state.arrowPrefs = { colors: ['#22c55e','#0ea5e9','#f59e0b'], enabled: [true,true,true], opacity: 0.92 }; safeSet(KEYS.arrowPrefs, state.arrowPrefs); syncInlineArrowSwatches(); renderColorsModal(); renderArrows(); renderPVList(); });

    document.getElementById('elo-slider').addEventListener('input', function () { state.elo = parseInt(this.value,10); document.getElementById('elo-val').textContent = state.elo >= 5000 ? '5000 MAX' : state.elo; document.querySelectorAll('.elo-preset').forEach(function (b) { b.classList.toggle('active-pill', parseInt(b.dataset.elo,10) === state.elo); }); requestAnalysis(); });
    document.querySelectorAll('.elo-preset').forEach(function (b) { b.addEventListener('click', function () { state.elo = parseInt(b.dataset.elo,10); document.getElementById('elo-slider').value = String(state.elo); document.getElementById('elo-val').textContent = state.elo >= 5000 ? '5000 MAX' : state.elo; document.querySelectorAll('.elo-preset').forEach(function (x) { x.classList.remove('active-pill'); }); b.classList.add('active-pill'); requestAnalysis(); }); });
    document.getElementById('depth-slider').addEventListener('input', function () { state.depth = parseInt(this.value,10); document.getElementById('depth-val').textContent = 'Depth ' + state.depth; requestAnalysis(); });
    document.getElementById('btn-audit').addEventListener('click', function () { runFullAudit(); });

    // Demos, FEN & PGN
    document.getElementById('btn-demo').addEventListener('click', function () { loadUCIList(SHOWCASE_DEMO.ucis, SHOWCASE_DEMO.badges, null, 'Opera / Brilliant Demo', SHOWCASE_DEMO); });
    document.getElementById('demo-showcase').addEventListener('click', function () { closeModal('picture-modal'); loadUCIList(SHOWCASE_DEMO.ucis, SHOWCASE_DEMO.badges, null, 'Opera / Brilliant Demo', SHOWCASE_DEMO); });
    document.getElementById('demo-tactical').addEventListener('click', function () { closeModal('picture-modal'); loadUCIList(TACTICAL_DEMO.ucis, TACTICAL_DEMO.badges, null, 'Fried Liver Attack', TACTICAL_DEMO); });
    document.getElementById('btn-try-qb8').addEventListener('click', function () {
      closeModal('picture-modal');
      loadUCIList(SHOWCASE_DEMO.ucis, SHOWCASE_DEMO.badges, null, 'Opera / Brilliant Demo', SHOWCASE_DEMO);
      goToPly(31);
      document.getElementById('blunder-details').classList.add('open');
      document.getElementById('ams-chevron').textContent = '\u25B4';
    });
    document.getElementById('demo-human').addEventListener('click', function () { closeModal('picture-modal'); loadUCIList(HUMAN_DEMO.ucis, null, HUMAN_DEMO.times, 'Human Demo'); });
    document.getElementById('demo-bot').addEventListener('click', function () { closeModal('picture-modal'); loadUCIList(BOT_DEMO.ucis, null, BOT_DEMO.times, 'Bot Demo'); });
    document.getElementById('btn-picture').addEventListener('click', function () { document.getElementById('fen-input').value = state.positions[state.currentPly]; renderBadgeLegend(); openModal('picture-modal'); });
    document.getElementById('btn-load-fen').addEventListener('click', function () { var t = new SimpleChess(); if (!t.load(document.getElementById('fen-input').value.trim())) { showToast('Invalid FEN'); return; } state.positions = [t.fen()]; state.moveHistory = []; state.currentPly = 0; state.currentThreat = null; closeModal('picture-modal'); renderBoard(); requestAnalysis(); showToast('FEN loaded'); });
    document.getElementById('btn-load-pgn').addEventListener('click', function () { importPGN(document.getElementById('pgn-input').value); });
    document.getElementById('badge-legend-grid').addEventListener('click', function (e) { var b = e.target.closest('[data-stamp]'); if (!b) return; if (state.currentPly === 0) { showToast('Make a move first'); return; } state.moveHistory[state.currentPly - 1].badge = b.dataset.stamp; closeModal('picture-modal'); renderBoard(); showToast('Previewing ' + BADGE_META[b.dataset.stamp].label); });

    document.getElementById('btn-bookmarks').addEventListener('click', function () { renderBookmarks(); openModal('bookmarks-modal'); });
    document.getElementById('btn-bm-save').addEventListener('click', addCurrentBookmark);
    document.getElementById('btn-bm-add-drawer').addEventListener('click', addCurrentBookmark);
    document.getElementById('bm-list').addEventListener('click', function (e) {
      var j = e.target.closest('[data-bm-jump]'); if (j) { var bm = state.bookmarks[parseInt(j.dataset.bmJump,10)]; if (bm && bm.fen) { var tc = new SimpleChess(); if (tc.load(bm.fen)) { state.positions = [tc.fen()]; state.moveHistory = []; state.currentPly = 0; state.currentThreat = null; closeModal('bookmarks-modal'); renderBoard(); requestAnalysis(); showToast('Loaded: ' + bm.label); } } return; }
      var d = e.target.closest('[data-bm-del]'); if (d) { state.bookmarks.splice(parseInt(d.dataset.bmDel,10), 1); safeSet(KEYS.bookmarks, state.bookmarks); renderBookmarks(); }
    });

    document.getElementById('btn-edit').addEventListener('click', function () { state.editBoard = currentChess(); renderEditBoardModal(); openModal('edit-modal'); });
    document.getElementById('edit-palette').addEventListener('click', function (e) { var b = e.target.closest('[data-brush]'); if (!b) return; if (b.dataset.brush === 'CLEAR') { state.editBoard.board.fill(null); renderEditBoardModal(); return; } state.editBrush = b.dataset.brush; renderEditBoardModal(); });
    document.getElementById('edit-board-grid').addEventListener('click', function (e) { var sq = e.target.closest('[data-edit-idx]'); if (!sq) return; state.editBoard.board[parseInt(sq.dataset.editIdx,10)] = state.editBrush === 'ERASE' ? null : state.editBrush; renderEditBoardModal(); });
    document.getElementById('edit-turn-w').addEventListener('click', function () { state.editBoard.turn = 'w'; renderEditBoardModal(); });
    document.getElementById('edit-turn-b').addEventListener('click', function () { state.editBoard.turn = 'b'; renderEditBoardModal(); });
    document.getElementById('edit-clear').addEventListener('click', function () { state.editBoard.board.fill(null); renderEditBoardModal(); });
    document.getElementById('edit-reset').addEventListener('click', function () { state.editBoard.load(START_FEN); renderEditBoardModal(); });
    document.getElementById('edit-apply').addEventListener('click', function () { var fen = state.editBoard.fen(), t = new SimpleChess(); if (!t.load(fen)) { showToast('Need 1 White King & 1 Black King'); return; } state.positions = [fen]; state.moveHistory = []; state.currentPly = 0; state.currentThreat = null; closeModal('edit-modal'); renderBoard(); requestAnalysis(); showToast('Board updated'); });

    // Game Review controls
    document.getElementById('btn-review-toggle').addEventListener('click', showReview);
    document.getElementById('btn-back-analyzer').addEventListener('click', showAnalyzer);
    document.getElementById('btn-continue-review').addEventListener('click', showAnalyzer);
    document.getElementById('btn-rv-recheck').addEventListener('click', function () { runFullAudit(); });
    document.getElementById('rv-dots-key').addEventListener('click', function () {
      state.rvDotsMode = 'key';
      this.classList.add('active');
      document.getElementById('rv-dots-all').classList.remove('active');
      renderGameReviewGraph();
    });
    document.getElementById('rv-dots-all').addEventListener('click', function () {
      state.rvDotsMode = 'all';
      this.classList.add('active');
      document.getElementById('rv-dots-key').classList.remove('active');
      renderGameReviewGraph();
    });
    document.getElementById('rv-toggle-miniboard').addEventListener('click', function () {
      state.rvShowMiniBoard = !state.rvShowMiniBoard;
      this.textContent = state.rvShowMiniBoard ? '\u265C Hide Board' : '\u265C Show Board';
      renderMiniBoard();
    });
    document.getElementById('btn-jump-brilliant').addEventListener('click', function () {
      var idxs = []; state.moveHistory.forEach(function (m, i) { if (m.badge === 'brilliant') idxs.push(i + 1); });
      if (!idxs.length) { showToast('No brilliant moves found — try Opera Demo!'); return; }
      state.brilliantCursor = (state.brilliantCursor + 1) % idxs.length;
      goToPly(idxs[state.brilliantCursor]); showToast('Brilliant (!!) at ply ' + idxs[state.brilliantCursor]);
    });
    document.getElementById('btn-jump-blunder').addEventListener('click', function () {
      var idxs = []; state.moveHistory.forEach(function (m, i) { if (m.badge === 'blunder') idxs.push(i + 1); });
      if (!idxs.length) { showToast('No blunders found'); return; }
      state.blunderCursor = (state.blunderCursor + 1) % idxs.length;
      goToPly(idxs[state.blunderCursor]); showToast('Blunder at ply ' + idxs[state.blunderCursor]);
    });
    document.getElementById('rv-table').addEventListener('click', function (e) {
      var cell = e.target.closest('[data-jump-badge]'); if (!cell) return;
      var side = cell.dataset.jumpSide, badge = cell.dataset.jumpBadge, key = side + ':' + badge;
      var idxs = []; state.moveHistory.forEach(function (m, i) { if (m.color === side && m.badge === badge) idxs.push(i + 1); });
      if (!idxs.length) return;
      var nextIdx = ((state.rvLastJump[key] === undefined ? -1 : state.rvLastJump[key]) + 1) % idxs.length;
      state.rvLastJump[key] = nextIdx;
      goToPly(idxs[nextIdx]);
    });

    document.getElementById('btn-bot').addEventListener('click', function () { renderBotDetector(); openModal('bot-modal'); });
    document.getElementById('btn-review-bot').addEventListener('click', function () { renderBotDetector(); openModal('bot-modal'); });
    document.getElementById('bot-run-now').addEventListener('click', renderBotDetector);
    document.getElementById('bot-demo-human').addEventListener('click', function () { loadUCIList(HUMAN_DEMO.ucis, null, HUMAN_DEMO.times, 'Human Demo'); renderBotDetector(); });
    document.getElementById('bot-demo-bot').addEventListener('click', function () { loadUCIList(BOT_DEMO.ucis, null, BOT_DEMO.times, 'Bot Demo'); renderBotDetector(); });

    document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { closeModal(b.dataset.close); }); });
    document.querySelectorAll('.modal-backdrop').forEach(function (bd) { bd.addEventListener('click', function (e) { if (e.target === bd && bd.id !== 'promo-modal') bd.classList.remove('open'); }); });

    bindGraphPointerScrub();
  }

  function init() {
    applyTheme(state.theme);
    syncSoundButton();
    syncInlineArrowSwatches();
    document.getElementById('arrow-mode-engine').className = state.arrowMode === 'engine' ? 'active' : '';
    document.getElementById('arrow-mode-human').className = state.arrowMode === 'human' ? 'active-hum' : '';
    syncHumanUI();
    renderBookmarks();
    bindEvents();
    renderBoard();
    requestAnalysis();
    SF.boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
