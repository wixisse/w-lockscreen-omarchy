.pragma library

// Ported from https://omarchy.org/ (HeroPixelField + wordmark-bitmap + theme tokens),
// optimized for low CPU/GPU/memory usage in Quickshell.

var BAYER_8X8 = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21
];

var VALUE_SIZE = 128;
var VALUE_SEED = 10407530;
var HASH_SEED = 663316;

var NOISE_SCALE = 9;
var ORB_REACH_CELLS = 12;
var ORB_BASE_STRENGTH = 0.7;
var ORB_SECOND_STRENGTH = 0.45;
var ORB_RIPPLE_STRENGTH = 0.4;
var ORB_WAIT_MIN = 1.0;
var ORB_WAIT_MAX = 2.0;
var ORB_COOLDOWN_MIN = 2.0;
var ORB_COOLDOWN_MAX = 3.0;
var ORB_CHARGE_MIN = 0.0;
var ORB_CHARGE_MAX = 0.2;

var RIPPLE_SIZE = 15;
var RIPPLE_RING = [
  "111111111111111",
  "100000010000001",
  "101111110001101",
  "101000000000101",
  "101000000000101",
  "101000000000101",
  "101000000000101",
  "111000000000101",
  "101000000000101",
  "101000000000101",
  "101000000000101",
  "101000000000101",
  "101111111111101",
  "100000010000001",
  "111111110111111"
];

var RIPPLE_CHARGE_DURATION = 1.1;
var RIPPLE_FROM_BASE = 0.45;
var RIPPLE_FROM_CHARGE = 1.6;

var WORDMARK_WIDTH = 81;
var WORDMARK_HEIGHT = 19;
var WORDMARK_ROWS = [
  "000000000000000001110000000000000000000000000000000000000000000000000000000000000",
  "001111100000011111111111000000111111100001111111000011111110000100010000001000100",
  "011111110000111111111111100001111111100011111111000111111110001100011000011000110",
  "111000111001110001110001110011100011100111000111001110001110011100011100111000111",
  "111000111001110001110001110011100011100111000111001110001110011100011100111000111",
  "111000111001110001110001110011100011100111000111001110001100011100011100111000111",
  "111000111001110001110001110011100011100111000111001110001000011100011100111000111",
  "111000111001110001110001110011100011100111000111001110000000011100011100111000111",
  "111000111001110001110001110111111111101111111110001110000000111111111110111111111",
  "111000111001110001110001110111111111101111111100001110000001111111111100111111111",
  "111000111001110001110001110011100011100111000000001110000000011100011100000000111",
  "111000111001110001110001110011100011101111111111001110001000011100011100011000111",
  "111000111001110001110001110011100011101111111111001110001100011100011100111000111",
  "111000111001110001110001110011100011100111000111001110001110011100011100111000111",
  "111000111001110001110001110011100011100111000111001110001110011100011100111000111",
  "011111110000110001110001100011100011000111000111001111111100011100011000011111110",
  "001111100000010001110001000011100010000111000111001111111000011100010000001111100",
  "000000000000000000000000000000000000000111000110000000000000000000000000000000000",
  "000000000000000000000000000000000000000111000100000000000000000000000000000000000"
];

var WORDMARK_PALETTE_ROWS = [
  "crest", "crest", "crest", "crest", "crest",
  "hover", "hover",
  "lit", "lit", "lit", "lit",
  "mid", "mid", "mid",
  "dim", "dim", "dim", "dim", "dim"
];

var WORDMARK_WIDTH_RATIO = 0.88;
var WORDMARK_WIDTH_MARGIN = 48;
var WORDMARK_MAX_WIDTH = 896;

var QUIET_RADIUS = 150;
var QUIET_POWER = 3;

var INTRO_DURATION_SEC = 0.65;
var ETCH_DURATION_SEC = 1.25;
var ETCH_SETTLE_SEC = 0.22;
var ETCH_MODES = ["laseretch", "beams", "decrypt", "middleout", "sweep"];
var SHIMMER_PERIOD_SEC = 5.5;
var FRAME_INTERVAL_IDLE_MS = 12;   // VSync-aligned 60 FPS (with 120Hz+ cap)
var FRAME_INTERVAL_ACTIVE_MS = 12; // VSync-aligned 60 FPS (with 120Hz+ cap)

var SIN_LUT_SIZE = 256;

// Exact field color palettes from https://omarchy.org/ per stock theme slug.
var THEME_PALETTES = {
  "tokyo-night":      { bg: "#0e0e14", dim: "#39482e", mid: "#678549", lit: "#9ece6a", hover: "#bbdd97", crest: "#daecc6" },
  "white":            { bg: "#e8e8e8", dim: "#c3c3c3", mid: "#9c9c9c", lit: "#6e6e6e", hover: "#565656", crest: "#3c3c3c" },
  "catppuccin":       { bg: "#101019", dim: "#34415c", mid: "#5b76a4", lit: "#89b4fa", hover: "#accafc", crest: "#d2e2fd" },
  "gruvbox":          { bg: "#161616", dim: "#354440", mid: "#56746d", lit: "#7daea3", hover: "#a4c6bf", crest: "#cee0dc" },
  "matte-black":      { bg: "#090909", dim: "#4b310a", mid: "#925b0b", lit: "#e68e0d", hover: "#eeb056", crest: "#f6d4a3" },
  "rose-pine":        { bg: "#e1dbd5", dim: "#b7c6c5", mid: "#8bafb4", lit: "#56949f", hover: "#43737c", crest: "#2f5157" },
  "catppuccin-latte": { bg: "#d7d8dc", dim: "#a0b6e4", mid: "#6491ec", lit: "#1e66f5", hover: "#1750bf", crest: "#103887" },
  "ethereal":         { bg: "#030610", dim: "#282b4c", mid: "#4f538d", lit: "#7d82d9", hover: "#a4a8e4", crest: "#ced0f1" },
  "everforest":       { bg: "#181d20", dim: "#374c4c", mid: "#587f7b", lit: "#7fbbb3", hover: "#a5cfca", crest: "#cee5e2" },
  "flexoki-light":    { bg: "#e5e2d8", dim: "#aabac9", mid: "#6b90b9", lit: "#205ea6", hover: "#194981", crest: "#12345b" },
  "hackerman":        { bg: "#06060c", dim: "#2b5037", mid: "#539e65", lit: "#82fb9c", hover: "#a8fcba", crest: "#d0fdd9" },
  "kanagawa":         { bg: "#111116", dim: "#4e4c47", mid: "#8f8c7c", lit: "#dcd7ba", hover: "#e6e3cf", crest: "#f2f0e5" },
  "last-horizon":     { bg: "#060606", dim: "#3a322f", mid: "#72605c", lit: "#b59790", hover: "#cbb6b1", crest: "#e3d7d5" },
  "lumon":            { bg: "#0b1216", dim: "#314956", mid: "#5a839a", lit: "#8bc9eb", hover: "#aed9f1", crest: "#d3eaf7" },
  "lupine":           { bg: "#dedede", dim: "#aab9e2", mid: "#7392e6", lit: "#3264eb", hover: "#274eb7", crest: "#1c3781" },
  "miasma":           { bg: "#121212", dim: "#313423", mid: "#515735", lit: "#78824b", hover: "#a0a881", crest: "#ccd0bb" },
  "nord":             { bg: "#191c23", dim: "#384452", mid: "#596e85", lit: "#81a1c1", hover: "#a7bdd4", crest: "#cfdbe7" },
  "osaka-jade":       { bg: "#090f0d", dim: "#1e372c", mid: "#35614d", lit: "#509475", hover: "#84b49e", crest: "#bcd6cb" },
  "retro-82":         { bg: "#020c17", dim: "#4c3b2f", mid: "#9c6d49", lit: "#faa968", hover: "#fcc395", crest: "#fddec6" },
  "ristretto":        { bg: "#181414", dim: "#5a3830", mid: "#a05f4d", lit: "#f38d70", hover: "#f7af9b", crest: "#fad4c9" },
  "solitude":         { bg: "#080a0b", dim: "#2a2e30", mid: "#4e5457", lit: "#798186", hover: "#a1a7aa", crest: "#cccfd1" },
  "vantablack":       { bg: "#070707", dim: "#2f2f2f", mid: "#5a5a5a", lit: "#8d8d8d", hover: "#afafaf", crest: "#d4d4d4" }
};

function parseHexRgb(hex) {
  var s = String(hex || "").trim();
  if (s.charAt(0) === "#") s = s.slice(1);
  if (s.length === 3) {
    s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
  }
  if (s.length !== 6) return [0, 0, 0];
  var v = parseInt(s, 16);
  if (isNaN(v)) return [0, 0, 0];
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function colorObjToRgb(c) {
  if (!c) return [0, 0, 0];
  if (typeof c === "string") return parseHexRgb(c);
  return [
    Math.max(0, Math.min(255, Math.round(c.r * 255))),
    Math.max(0, Math.min(255, Math.round(c.g * 255))),
    Math.max(0, Math.min(255, Math.round(c.b * 255)))
  ];
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

function rgbCss(rgb) {
  return "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
}

function resolvePalette(themeName, bgColor, accentColor, fgColor, errorColor) {
  var slug = String(themeName || "").trim().toLowerCase().replace(/\s+/g, "-");
  var preset = THEME_PALETTES[slug];
  var bg, dim, mid, lit, hover, crest;

  if (preset) {
    var presetBg = parseHexRgb(preset.bg);
    var presetLum = (presetBg[0] * 299 + presetBg[1] * 587 + presetBg[2] * 114) / 255000;
    bg = presetLum > 0.5 ? [255, 255, 255] : [0, 0, 0];
    dim = parseHexRgb(preset.dim);
    mid = parseHexRgb(preset.mid);
    lit = parseHexRgb(preset.lit);
    hover = parseHexRgb(preset.hover);
    crest = parseHexRgb(preset.crest);
  } else {
    var baseBg = colorObjToRgb(bgColor);
    lit = colorObjToRgb(accentColor);
    var fg = colorObjToRgb(fgColor);
    var bgLum = (baseBg[0] * 299 + baseBg[1] * 587 + baseBg[2] * 114) / 255000;
    bg = bgLum > 0.5 ? [255, 255, 255] : [0, 0, 0];
    var crestTarget = bgLum > 0.5 ? [24, 24, 30] : [255, 255, 255];
    var crestBase = mixRgb(lit, fg, 0.35);
    dim = mixRgb(bg, lit, 0.28);
    mid = mixRgb(bg, lit, 0.62);
    hover = mixRgb(lit, crestTarget, 0.32);
    crest = mixRgb(crestBase, crestTarget, 0.58);
  }

  var err = colorObjToRgb(errorColor);
  return {
    bg: bg,
    bgCss: rgbCss(bg),
    // Flat RGB table (index * 3) for zero-alloc ImageData writes
    rgb: [
      bg[0], bg[1], bg[2],
      dim[0], dim[1], dim[2],
      mid[0], mid[1], mid[2],
      lit[0], lit[1], lit[2],
      hover[0], hover[1], hover[2],
      crest[0], crest[1], crest[2],
      err[0], err[1], err[2]
    ],
    // Palette index 1..6 in CSS strings for zero-alloc lookup
    css: [
      rgbCss(bg),
      rgbCss(dim),
      rgbCss(mid),
      rgbCss(lit),
      rgbCss(hover),
      rgbCss(crest),
      rgbCss(err)
    ]
  };
}

function buildSinLut() {
  var lut = new Array(SIN_LUT_SIZE);
  for (var i = 0; i < SIN_LUT_SIZE; i++) {
    lut[i] = 0.5 + 0.5 * Math.sin((i / SIN_LUT_SIZE) * Math.PI * 2);
  }
  return lut;
}

function buildValueNoise(seed) {
  var size = VALUE_SIZE;
  var n = seed >>> 0;
  function rand() {
    n = (n * 1664525 + 1013904223) >>> 0;
    return n / 4294967296;
  }

  var len = size * size;
  var arr = new Array(len);
  for (var i = 0; i < len; i++) arr[i] = rand();

  for (var pass = 0; pass < 2; pass++) {
    var next = new Array(len);
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var sum = 0;
        for (var dy = -1; dy <= 1; dy++) {
          var ny = (y + dy + size) % size;
          var rowOffset = ny * size;
          for (var dx = -1; dx <= 1; dx++) {
            var nx = (x + dx + size) % size;
            sum += arr[rowOffset + nx];
          }
        }
        next[y * size + x] = sum / 9;
      }
    }
    arr = next;
  }

  var minVal = Infinity;
  var maxVal = -Infinity;
  for (var k = 0; k < len; k++) {
    if (arr[k] < minVal) minVal = arr[k];
    if (arr[k] > maxVal) maxVal = arr[k];
  }
  var span = maxVal - minVal || 1;
  for (var m = 0; m < len; m++) {
    arr[m] = (arr[m] - minVal) / span;
  }
  return arr;
}

function buildHashNoise(seed) {
  var n = seed >>> 0;
  var arr = new Array(4096);
  for (var i = 0; i < 4096; i++) {
    n = (n * 1664525 + 1013904223) >>> 0;
    arr[i] = n / 4294967296;
  }
  return arr;
}

function sampleValueNoise(grid, x, y) {
  var size = VALUE_SIZE;
  var ix = Math.floor(x);
  var iy = Math.floor(y);
  var fx = x - ix;
  var fy = y - iy;
  var cx0 = ix & 127;
  var cy0 = iy & 127;
  var cx1 = (cx0 + 1) & 127;
  var cy1 = (cy0 + 1) & 127;
  var sx = fx * fx * (3 - 2 * fx);
  var sy = fy * fy * (3 - 2 * fy);
  var r0 = cy0 << 7;
  var r1 = cy1 << 7;
  var v00 = grid[r0 + cx0];
  var v10 = grid[r0 + cx1];
  var v01 = grid[r1 + cx0];
  var v11 = grid[r1 + cx1];
  return (v00 + (v10 - v00) * sx) * (1 - sy) + (v01 + (v11 - v01) * sx) * sy;
}

function buildWordmarkMask() {
  var mask = new Array(WORDMARK_WIDTH * WORDMARK_HEIGHT);
  for (var r = 0; r < WORDMARK_HEIGHT; r++) {
    var row = WORDMARK_ROWS[r];
    for (var c = 0; c < WORDMARK_WIDTH; c++) {
      mask[r * WORDMARK_WIDTH + c] = row.charAt(c) === "1" ? 1 : 0;
    }
  }
  return mask;
}

function buildWordmarkRowRoles() {
  var map = { bg: 0, dim: 1, mid: 2, lit: 3, hover: 4, crest: 5 };
  var roles = new Array(WORDMARK_HEIGHT);
  for (var r = 0; r < WORDMARK_HEIGHT; r++) {
    var idx = Math.floor((r / WORDMARK_HEIGHT) * WORDMARK_PALETTE_ROWS.length);
    roles[r] = map[WORDMARK_PALETTE_ROWS[idx]] || 3;
  }
  return roles;
}

// Flat packed list of lit wordmark cells [col, row, baseRole, hashVal] for fast etch & glow.
function buildWordmarkPixels(hashNoise) {
  var roles = buildWordmarkRowRoles();
  var list = [];
  for (var r = 0; r < WORDMARK_HEIGHT; r++) {
    var rowStr = WORDMARK_ROWS[r];
    var role = roles[r];
    for (var c = 0; c < WORDMARK_WIDTH; c++) {
      if (rowStr.charAt(c) === "1") {
        var hv = hashNoise[(r * 97 + c * 31) & 4095];
        list.push({
          col: c,
          row: r,
          role: role,
          hash: hv,
          hash256: Math.floor(hv * SIN_LUT_SIZE) & (SIN_LUT_SIZE - 1),
          diag: (c / WORDMARK_WIDTH) * 0.78 + (r / WORDMARK_HEIGHT) * 0.22
        });
      }
    }
  }
  return list;
}

function buildRippleBitmap() {
  var mask = new Array(RIPPLE_SIZE * RIPPLE_SIZE);
  for (var r = 0; r < RIPPLE_SIZE; r++) {
    var row = RIPPLE_RING[r];
    for (var c = 0; c < RIPPLE_SIZE; c++) {
      mask[r * RIPPLE_SIZE + c] = row.charAt(c) === "1" ? 1 : 0;
    }
  }
  return mask;
}

function randInRange(minVal, maxVal) {
  return minVal + Math.random() * (maxVal - minVal);
}

function paintField(ctx, state, tSec, introNorm, palette, vNoise, sLut, rBitmap,
                    lightCount, lx, ly, ls, lr, lrs,
                    rCount, rX, rY, rPx, rAmp, rErr) {
  var cols = state.cols;
  var rows = state.rows;
  var total = state.total;

  if (!state.imgData || state.imgData.width !== cols || state.imgData.height !== rows) {
    state.imgData = ctx.createImageData(cols, rows);
    state.lastBgKey = "";
  }

  var data = state.imgData.data;
  var rgb = palette.rgb;
  var bgR = rgb[0], bgG = rgb[1], bgB = rgb[2];
  var dimR = rgb[3], dimG = rgb[4], dimB = rgb[5];
  var prevPal = state.prevPal;

  if (state.lastBgKey !== palette.bgCss) {
    state.lastBgKey = palette.bgCss;
    for (var bi = 0, dp = 0; bi < total; bi++, dp += 4) {
      data[dp] = bgR;
      data[dp + 1] = bgG;
      data[dp + 2] = bgB;
      data[dp + 3] = 255;
      prevPal[bi] = 0;
    }
    state.prevDirtyLen = 0;
  }

  var sLutMask = SIN_LUT_SIZE - 1;
  var rSize = RIPPLE_SIZE;
  var rHalf = rSize * 0.5;
  var showIntro = introNorm < 1.0;

  var wmMask = state.cellWmMask;
  var touchedStamp = state.touchedStamp;
  var stamp = state.frameStamp + 1;
  if (stamp > 1000000000) {
    for (var ti = 0; ti < total; ti++) touchedStamp[ti] = 0;
    stamp = 1;
  }
  state.frameStamp = stamp;

  var curDirty = state.curDirty;
  var curDirtyLen = 0;
  var fx = state.fx;
  var fy = state.fy;
  var invL = 1 / state.L;
  var z = state.z;
  var b = state.b;

  for (var li = 0; li < lightCount; li++) {
    var rad = lr[li];
    var minC = Math.floor((lx[li] - rad - fx) * invL - z - 0.5) - 1;
    var maxC = Math.ceil((lx[li] + rad - fx) * invL - z - 0.5) + 1;
    var minR = Math.floor((ly[li] - rad - fy) * invL - b - 0.5) - 1;
    var maxR = Math.ceil((ly[li] + rad - fy) * invL - b - 0.5) + 1;
    if (minC < 0) minC = 0;
    if (maxC >= cols) maxC = cols - 1;
    if (minR < 0) minR = 0;
    if (maxR >= rows) maxR = rows - 1;
    for (var r = minR; r <= maxR; r++) {
      var rb = r * cols;
      for (var c = minC; c <= maxC; c++) {
        var idx = rb + c;
        if (wmMask[idx] === 0 && touchedStamp[idx] !== stamp) {
          touchedStamp[idx] = stamp;
          curDirty[curDirtyLen++] = idx;
        }
      }
    }
  }

  for (var rpi = 0; rpi < rCount; rpi++) {
    var halfSpan = rHalf * rPx[rpi] + rPx[rpi];
    var rMinC = Math.floor((rX[rpi] - halfSpan - fx) * invL - z - 0.5) - 1;
    var rMaxC = Math.ceil((rX[rpi] + halfSpan - fx) * invL - z - 0.5) + 1;
    var rMinR = Math.floor((rY[rpi] - halfSpan - fy) * invL - b - 0.5) - 1;
    var rMaxR = Math.ceil((rY[rpi] + halfSpan - fy) * invL - b - 0.5) + 1;
    if (rMinC < 0) rMinC = 0;
    if (rMaxC >= cols) rMaxC = cols - 1;
    if (rMinR < 0) rMinR = 0;
    if (rMaxR >= rows) rMaxR = rows - 1;
    for (var rr = rMinR; rr <= rMaxR; rr++) {
      var rrb = rr * cols;
      for (var rc = rMinC; rc <= rMaxC; rc++) {
        var ridx = rrb + rc;
        if (wmMask[ridx] === 0 && touchedStamp[ridx] !== stamp) {
          touchedStamp[ridx] = stamp;
          curDirty[curDirtyLen++] = ridx;
        }
      }
    }
  }

  // Restore cells that left the active light/ripple footprint back to background
  // before the ambient pass updates any ambient-eligible cells among them.
  var prevDirty = state.prevDirty;
  var prevDirtyLen = state.prevDirtyLen;
  for (var pk = 0; pk < prevDirtyLen; pk++) {
    var pidx = prevDirty[pk];
    if (touchedStamp[pidx] !== stamp && prevPal[pidx] !== 0) {
      prevPal[pidx] = 0;
      var pp = pidx << 2;
      data[pp] = bgR;
      data[pp + 1] = bgG;
      data[pp + 2] = bgB;
    }
  }

  // Precompute separable X and Y value-noise tables for this frame.
  var offX1 = tSec * 0.14;
  var offY1 = -tSec * 0.055;
  var offX2 = -tSec * 0.08;
  var offY2 = tSec * 0.06;
  var timePhase = Math.floor((tSec * 1.1 / (Math.PI * 2)) * SIN_LUT_SIZE) & sLutMask;

  var u1 = state.u1Arr;
  var u2 = state.u2Arr;
  var v1 = state.v1Arr;
  var v2 = state.v2Arr;
  var cCx0 = state.cCx0;
  var cSx1 = state.cSx1;
  var cDx0 = state.cDx0;
  var cSx2 = state.cSx2;
  var rowN1 = state.rowN1;
  var rowN2 = state.rowN2;
  var rowStride = state.rowStride;

  var minIx1 = Math.floor(u1[0] + offX1);
  var maxIx1 = Math.floor(u1[cols - 1] + offX1) + 1;
  var span1 = maxIx1 - minIx1 + 1;

  var minIx2 = Math.floor(u2[0] + offX2);
  var maxIx2 = Math.floor(u2[cols - 1] + offX2) + 1;
  var span2 = maxIx2 - minIx2 + 1;

  for (var colI = 0; colI < cols; colI++) {
    var x1 = u1[colI] + offX1;
    var ix1 = x1 | 0;
    if (x1 < ix1) ix1 -= 1;
    var fx1 = x1 - ix1;
    cCx0[colI] = ix1 - minIx1;
    cSx1[colI] = fx1 * fx1 * (3 - 2 * fx1);

    var x2 = u2[colI] + offX2;
    var ix2 = x2 | 0;
    if (x2 < ix2) ix2 -= 1;
    var fx2 = x2 - ix2;
    cDx0[colI] = ix2 - minIx2;
    cSx2[colI] = fx2 * fx2 * (3 - 2 * fx2);
  }

  for (var rowI = 0; rowI < rows; rowI++) {
    var y1 = v1[rowI] + offY1;
    var iy1 = y1 | 0;
    if (y1 < iy1) iy1 -= 1;
    var fy1 = y1 - iy1;
    var sy1 = fy1 * fy1 * (3 - 2 * fy1);
    var omsy1 = 1 - sy1;
    var r0 = (iy1 & 127) << 7;
    var r1 = ((iy1 + 1) & 127) << 7;
    var rBase = rowI * rowStride;
    for (var k1 = 0; k1 < span1; k1++) {
      var gx1 = (minIx1 + k1) & 127;
      rowN1[rBase + k1] = vNoise[r0 + gx1] * omsy1 + vNoise[r1 + gx1] * sy1;
    }

    var y2 = v2[rowI] + offY2;
    var iy2 = y2 | 0;
    if (y2 < iy2) iy2 -= 1;
    var fy2 = y2 - iy2;
    var sy2 = fy2 * fy2 * (3 - 2 * fy2);
    var omsy2 = 1 - sy2;
    var q0 = (iy2 & 127) << 7;
    var q1 = ((iy2 + 1) & 127) << 7;
    for (var k2 = 0; k2 < span2; k2++) {
      var gx2 = (minIx2 + k2) & 127;
      rowN2[rBase + k2] = vNoise[q0 + gx2] * omsy2 + vNoise[q1 + gx2] * sy2;
    }
  }

  // Ambient pass: only cells where fade * 0.62 > thresh can ever light from noise.
  var ambIdx = state.ambIdx;
  var ambRow = state.ambRow;
  var ambCol = state.ambCol;
  var ambFade = state.ambFade;
  var ambThr = state.ambThr;
  var ambSp = state.ambSp;
  var ambIntro = state.ambIntro;
  var ambLen = state.ambLen;

  for (var ai = 0; ai < ambLen; ai++) {
    var aidx = ambIdx[ai];
    if (touchedStamp[aidx] === stamp) continue;

    var pal = 0;
    if (!showIntro || introNorm >= ambIntro[ai]) {
      var aBase = ambRow[ai] * rowStride;
      var ac = ambCol[ai];
      var s1 = aBase + cCx0[ac];
      var a0 = rowN1[s1];
      var nv1 = a0 + (rowN1[s1 + 1] - a0) * cSx1[ac];
      var s2 = aBase + cDx0[ac];
      var b0 = rowN2[s2];
      var nv2 = b0 + (rowN2[s2 + 1] - b0) * cSx2[ac];
      var nVal = 0.6 * nv1 + 0.4 * nv2;
      var h = ambFade[ai] * (0.3 + 0.52 * nVal * nVal + 0.18 * sLut[(timePhase + ambSp[ai]) & sLutMask]) * 0.62;
      if (h > ambThr[ai]) pal = 1;
    }

    if (prevPal[aidx] !== pal) {
      prevPal[aidx] = pal;
      var ap = aidx << 2;
      if (pal === 1) {
        data[ap] = dimR; data[ap + 1] = dimG; data[ap + 2] = dimB;
      } else {
        data[ap] = bgR; data[ap + 1] = bgG; data[ap + 2] = bgB;
      }
    }
  }

  // Light & ripple pass over the stamped bounding-box cells.
  var cellFade = state.cellFade;
  var cellThresh = state.cellThresh;
  var cellSp = state.cellSp;
  var cellIntro = state.cellIntro;
  var cxArr = state.cxArr;
  var cyArr = state.cyArr;

  for (var di = 0; di < curDirtyLen; di++) {
    var cidx = curDirty[di];
    var dPal = 0;

    if (!showIntro || introNorm >= cellIntro[cidx]) {
      var dr = (cidx / cols) | 0;
      var dc = cidx - dr * cols;
      var cx = cxArr[dc];
      var cy = cyArr[dr];

      var rippleBoost = 0;
      var rippleIsErr = false;
      for (var ri = 0; ri < rCount; ri++) {
        var rx = Math.floor((cx - rX[ri]) / rPx[ri] + rHalf);
        var ry = Math.floor((cy - rY[ri]) / rPx[ri] + rHalf);
        if (rx >= 0 && ry >= 0 && rx < rSize && ry < rSize) {
          if (rBitmap[ry * rSize + rx] === 1 && rAmp[ri] > rippleBoost) {
            rippleBoost = rAmp[ri];
            rippleIsErr = rErr[ri] === 1;
          }
        }
      }

      var lightBoost = 0;
      for (var lIdx = 0; lIdx < lightCount; lIdx++) {
        var ldx = cx - lx[lIdx];
        var ldy = cy - ly[lIdx];
        var dSq = ldx * ldx + ldy * ldy;
        if (dSq < lrs[lIdx]) {
          var lf = 1 - Math.sqrt(dSq) / lr[lIdx];
          var lstr = lf * lf * ls[lIdx];
          if (lstr > lightBoost) lightBoost = lstr;
        }
      }

      var cf = cellFade[cidx];
      var dh = 0;
      if (cf > 0.002) {
        var dBase = dr * rowStride;
        var ds1 = dBase + cCx0[dc];
        var da0 = rowN1[ds1];
        var dnv1 = da0 + (rowN1[ds1 + 1] - da0) * cSx1[dc];
        var ds2 = dBase + cDx0[dc];
        var db0 = rowN2[ds2];
        var dnv2 = db0 + (rowN2[ds2 + 1] - db0) * cSx2[dc];
        var dnVal = 0.6 * dnv1 + 0.4 * dnv2;
        var sparkle = sLut[(timePhase + cellSp[cidx]) & sLutMask];
        dh = cf * (0.3 + 0.52 * dnVal * dnVal + 0.18 * sparkle) * 0.62;
      }

      dh += lightBoost * 0.6 + rippleBoost * 1.15;
      if (dh > cellThresh[cidx]) {
        if (rippleIsErr && rippleBoost > 0.2) {
          dPal = 6;
        } else {
          var level = lightBoost > rippleBoost ? lightBoost : rippleBoost;
          dPal = level > 0.34 ? 3 : (level > 0.1 ? 2 : 1);
        }
      }
    }

    if (prevPal[cidx] !== dPal) {
      prevPal[cidx] = dPal;
      var cp = cidx << 2;
      var rgbOff = dPal * 3;
      data[cp] = rgb[rgbOff];
      data[cp + 1] = rgb[rgbOff + 1];
      data[cp + 2] = rgb[rgbOff + 2];
    }
  }

  state.prevDirty = curDirty;
  state.curDirty = prevDirty;
  state.prevDirtyLen = curDirtyLen;

  ctx.putImageData(state.imgData, 0, 0);
}

function paintWordmark(ctx, width, height, wmGeo, palette, sLut, tSec, reduce,
                       etchElapsed, modeIndex, rBitmap,
                       lightCount, lx, ly, ls, lr, lrs,
                       rCount, rX, rY, rPx, rAmp, rErr) {
  ctx.clearRect(0, 0, width, height);

  var count = wmGeo.count;
  var x0Arr = wmGeo.x0;
  var y0Arr = wmGeo.y0;
  var cwArr = wmGeo.cw;
  var chArr = wmGeo.ch;
  var cxArr = wmGeo.cx;
  var cyArr = wmGeo.cy;
  var roleArr = wmGeo.role;
  var hashArr = wmGeo.hash;
  var hash256Arr = wmGeo.hash256;
  var diagArr = wmGeo.diag;
  var trigArr = wmGeo.triggers[modeIndex];

  var cssTable = palette.css;
  var sLutMask = SIN_LUT_SIZE - 1;
  var rSize = RIPPLE_SIZE;
  var rHalf = rSize * 0.5;

  var etchProg = Math.min(1, etchElapsed / ETCH_DURATION_SEC);
  var settleProg = etchElapsed > ETCH_DURATION_SEC
    ? Math.min(1, (etchElapsed - ETCH_DURATION_SEC) / ETCH_SETTLE_SEC)
    : 0;
  var etching = !reduce && settleProg < 1;

  var shimmerPhase = (tSec % SHIMMER_PERIOD_SEC) / SHIMMER_PERIOD_SEC;
  var shimmerActive = !reduce && !etching && shimmerPhase < 0.24;
  var shimmerPos = shimmerActive ? (shimmerPhase / 0.24) * 1.4 - 0.2 : -10;

  var lineThick = wmGeo.lineThick;
  var dotSzArr = wmGeo.dotSz;
  var dotOffXArr = wmGeo.dotOffX;
  var dotOffYArr = wmGeo.dotOffY;
  var halfHArr = wmGeo.halfH;
  var lineYOffArr = wmGeo.lineYOff;
  var barXOffArr = wmGeo.barXOff;
  var lastFill = "";
  var twTime = Math.floor(tSec * 22);

  for (var i = 0; i < count; i++) {
    var x0 = x0Arr[i];
    var y0 = y0Arr[i];
    var cw = cwArr[i];
    var ch = chArr[i];
    var cx = cxArr[i];
    var cy = cyArr[i];

    var boost = 0;
    var errHit = false;
    for (var rpi = 0; rpi < rCount; rpi++) {
      var rx = Math.floor((cx - rX[rpi]) / rPx[rpi] + rHalf);
      var ry = Math.floor((cy - rY[rpi]) / rPx[rpi] + rHalf);
      if (rx >= 0 && ry >= 0 && rx < rSize && ry < rSize) {
        if (rBitmap[ry * rSize + rx] === 1 && rAmp[rpi] > boost) {
          boost = rAmp[rpi];
          errHit = rErr[rpi] === 1;
        }
      }
    }
    for (var li = 0; li < lightCount; li++) {
      var ldx = cx - lx[li];
      var ldy = cy - ly[li];
      var dSq = ldx * ldx + ldy * ldy;
      if (dSq < lrs[li]) {
        var lf = 1 - Math.sqrt(dSq) / lr[li];
        var lstr = lf * lf * ls[li];
        if (lstr > boost) boost = lstr;
      }
    }

    if (shimmerActive) {
      var dShim = Math.abs(diagArr[i] - shimmerPos);
      if (dShim < 0.14) {
        var sVal = (1 - dShim / 0.14) * 0.52;
        if (sVal > boost) boost = sVal;
      }
    }

    if (!reduce && !etching && boost < 0.12) {
      if (sLut[(twTime + hash256Arr[i]) & sLutMask] > 0.965) boost = 0.16;
    }

    var finalRole = (errHit && boost > 0.22)
      ? 6
      : (boost > 0.45 ? 5 : (boost > 0.12 ? 4 : roleArr[i]));

    if (!etching) {
      var baseCss = cssTable[finalRole];
      if (baseCss !== lastFill) {
        ctx.fillStyle = baseCss;
        lastFill = baseCss;
      }
      ctx.fillRect(x0, y0, cw, ch);
      continue;
    }

    var localT = (etchProg - trigArr[i] * 0.78) / 0.28;
    if (localT <= 0) {
      if (modeIndex === 2 && etchProg > 0.05) {
        var dCss = cssTable[1];
        if (dCss !== lastFill) { ctx.fillStyle = dCss; lastFill = dCss; }
        ctx.fillRect(dotOffXArr[i], dotOffYArr[i], dotSzArr[i], dotSzArr[i]);
      }
      continue;
    }

    if (localT >= 1.0) {
      var sRole = (localT < 1.35 && settleProg < 0.7) ? 5 : finalRole;
      var sCss = cssTable[sRole];
      if (sCss !== lastFill) { ctx.fillStyle = sCss; lastFill = sCss; }
      ctx.fillRect(x0, y0, cw, ch);
      continue;
    }

    var headPhase = localT < 0 ? 0 : (localT > 1 ? 1 : localT);
    var headRole = headPhase > 0.65 ? 5 : (headPhase > 0.3 ? 4 : 3);
    var hCss = cssTable[headRole];
    if (hCss !== lastFill) { ctx.fillStyle = hCss; lastFill = hCss; }

    var glyphPick = Math.floor((hashArr[i] * 17 + etchProg * 23) * 10) % 5;
    if (glyphPick === 0) {
      ctx.fillRect(x0, lineYOffArr[i], cw, lineThick);
    } else if (glyphPick === 1) {
      ctx.fillRect(barXOffArr[i], y0, lineThick, ch);
    } else if (glyphPick === 2) {
      ctx.fillRect(x0, y0, cw, halfHArr[i]);
    } else {
      var wSide = Math.max(1, Math.round(cw * (0.35 + 0.55 * headPhase)));
      ctx.fillRect(x0 + Math.round((cw - wSide) * 0.5), y0 + Math.round((ch - wSide) * 0.5), wSide, wSide);
    }
  }
}
