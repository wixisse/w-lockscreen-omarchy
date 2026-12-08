import QtQuick
import Quickshell
import Quickshell.Io
import qs.Commons
import qs.Commons as Commons
import "PixelFieldModel.js" as Model

Item {
  id: root

  property bool active: true
  property bool showWordmark: true
  property bool skipIntro: false
  property double initialStartTimeMs: 0
  property var quietRects: []
  property real wordmarkBottomY: Math.round(height * 0.42)

  // Exposed wordmark dimensions (matching omarchy.org: 88% width, max 896px).
  readonly property real computedWordmarkWidth: Math.max(
    1,
    Math.min(Model.WORDMARK_WIDTH_RATIO * (width - Model.WORDMARK_WIDTH_MARGIN), Model.WORDMARK_MAX_WIDTH)
  )
  readonly property real computedCellSize: Math.max(4, computedWordmarkWidth / Model.WORDMARK_WIDTH)
  readonly property real computedWordmarkHeight: computedCellSize * Model.WORDMARK_HEIGHT

  readonly property string stateHome: Quickshell.env("HOME") + "/.local/state"
  property string themeName: ""
  property var palette: Model.resolvePalette(
    themeName,
    Commons.Color.background,
    Commons.Color.accent,
    Commons.Color.foreground,
    Commons.Color.lock.borderError
  )

  readonly property var valueNoise: Model.buildValueNoise(Model.VALUE_SEED)
  readonly property var hashNoise: Model.buildHashNoise(Model.HASH_SEED)
  readonly property var sinLut: Model.buildSinLut()
  readonly property var rippleBitmap: Model.buildRippleBitmap()
  readonly property var wordmarkMask: Model.buildWordmarkMask()
  readonly property var wordmarkPixels: Model.buildWordmarkPixels(hashNoise)

  // Grid geometry and precomputed per-cell buffers (allocated only on resize).
  property real cellSize: 10
  property real wordmarkX: 0
  property real wordmarkY: 0
  property real wordmarkW: 896
  property real wordmarkH: 210
  property int startCol: 0
  property int startRow: 0
  property int gridCols: 1
  property int gridRows: 1

  property var fieldState: null
  property var wmGeo: null
  property string lastGeoKey: ""

  // Interactive pointer, dual wandering orbs, and fixed-size ripple pool.
  property real pointerX: -10000
  property real pointerY: -10000
  property real pointerTargetStrength: 0
  property real pointerStrength: 0

  property real orbX: -10000
  property real orbY: -10000
  property real orbStrength: 0
  property var orbCharging: null
  property double orbNextSpawnMs: Infinity

  property real orb2X: -10000
  property real orb2Y: -10000
  property real orb2Strength: 0

  property var activeHoldRipple: null
  property var ripples: []

  // Wordmark etch animation state (inspired by omarchy.org's etch effects).
  property int etchModeIndex: 0
  property string etchMode: "laseretch"
  property double etchStartMs: 0
  property double lastAutoEtchMs: 0

  // Preallocated scratch structures for zero-GC paint loop (plain JS arrays for fast V4 access).
  readonly property var lightX: [0, 0, 0]
  readonly property var lightY: [0, 0, 0]
  readonly property var lightStrength: [0, 0, 0]
  readonly property var lightReach: [0, 0, 0]
  readonly property var lightReachSq: [0, 0, 0]

  readonly property var rplX: [0, 0, 0, 0, 0, 0, 0, 0]
  readonly property var rplY: [0, 0, 0, 0, 0, 0, 0, 0]
  readonly property var rplCellPx: [0, 0, 0, 0, 0, 0, 0, 0]
  readonly property var rplAmp: [0, 0, 0, 0, 0, 0, 0, 0]
  readonly property var rplError: [0, 0, 0, 0, 0, 0, 0, 0]

  property double startTimeMs: Date.now()
  property double lastPaintMs: 0
  property double lastSimMs: 0
  property double renderNowMs: Date.now()
  property double renderElapsedMs: 0
  property bool hasPaintedOnce: false
  property bool hasPaintedWordmarkOnce: false
  readonly property bool coverPainted: hasPaintedOnce && (!showWordmark || hasPaintedWordmarkOnce)

  function applySkipIntroTiming(now) {
    startTimeMs = initialStartTimeMs > 0 ? initialStartTimeMs : (now - (Model.INTRO_DURATION_SEC + 1) * 1000)
    etchStartMs = now - (Model.ETCH_DURATION_SEC + Model.ETCH_SETTLE_SEC + 1) * 1000
    lastAutoEtchMs = now
  }

  Component.onCompleted: {
    if (active && skipIntro) applySkipIntroTiming(Date.now())
  }

  clip: true

  Rectangle {
    anchors.fill: parent
    color: root.palette.bgCss
  }

  FileView {
    path: root.stateHome + "/omarchy/current/theme.name"
    watchChanges: true
    printErrors: false
    onLoaded: root.themeName = String(text() || "").trim()
    onFileChanged: reload()
    onLoadFailed: root.themeName = ""
  }

  function triggerEtch() {
    var modes = Model.ETCH_MODES
    etchModeIndex = (etchModeIndex + 1) % modes.length
    etchMode = modes[etchModeIndex]
    var now = Date.now()
    etchStartMs = now
    lastAutoEtchMs = now
  }

  function hitTestWordmark(px, py) {
    return showWordmark
      && px >= wordmarkX && px < wordmarkX + wordmarkW
      && py >= wordmarkY && py < wordmarkY + wordmarkH
  }

  function requestRender(elapsedMs, nowMs) {
    renderElapsedMs = elapsedMs
    renderNowMs = nowMs !== undefined ? nowMs : Date.now()
    if (fieldCanvas.available && root.fieldState && root.gridCols > 0 && root.gridRows > 0) {
      fieldCanvas.requestPaint()
    }
    if (root.showWordmark && wordmarkCanvas.available && root.wmGeo && root.wordmarkW > 1 && root.wordmarkH > 1) {
      wordmarkCanvas.requestPaint()
    }
  }

  function refreshPalette() {
    root.palette = Model.resolvePalette(
      root.themeName,
      Commons.Color.background,
      Commons.Color.accent,
      Commons.Color.foreground,
      Commons.Color.lock.borderError
    )
    if (hasPaintedOnce) requestRender(Style.reduceMotion ? 0 : (Date.now() - startTimeMs))
  }

  onThemeNameChanged: refreshPalette()
  Connections {
    target: Commons.Color
    function onBackgroundChanged() { root.refreshPalette() }
    function onAccentChanged() { root.refreshPalette() }
    function onForegroundChanged() { root.refreshPalette() }
    function onLockChanged() { root.refreshPalette() }
  }

  function pointerQuietStrength(px, py) {
    var rects = root.quietRects || []
    if (rects.length === 0) return 1
    var minDist = Infinity
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i]
      if (!r || r.w <= 0 || r.h <= 0) continue
      var dx = Math.max(r.x - px, 0, px - (r.x + r.w))
      var dy = Math.max(r.y - py, 0, py - (r.y + r.h))
      var d = Math.sqrt(dx * dx + dy * dy)
      if (d < minDist) minDist = d
    }
    var radius = Model.QUIET_RADIUS
    if (minDist >= radius) return 1
    var qt = minDist / radius
    return qt * qt * qt
  }

  function scheduleRebuild() {
    Qt.callLater(rebuildGrid)
  }

  function buildWordmarkGeo(L, fx, fy) {
    var pixels = root.wordmarkPixels
    var count = pixels.length
    var x0 = new Array(count)
    var y0 = new Array(count)
    var cw = new Array(count)
    var ch = new Array(count)
    var cx = new Array(count)
    var cy = new Array(count)
    var role = new Array(count)
    var hash = new Array(count)
    var hash256 = new Array(count)
    var diag = new Array(count)
    var lineThick = Math.max(1, Math.round(L / 5))
    var dotSz = new Array(count)
    var dotOffX = new Array(count)
    var dotOffY = new Array(count)
    var halfH = new Array(count)
    var lineYOff = new Array(count)
    var barXOff = new Array(count)

    var wmW = Model.WORDMARK_WIDTH
    var wmH = Model.WORDMARK_HEIGHT
    var tLaser = new Array(count)
    var tBeams = new Array(count)
    var tDecrypt = new Array(count)
    var tMiddle = new Array(count)
    var tSweep = new Array(count)

    for (var i = 0; i < count; i++) {
      var pt = pixels[i]
      var col = pt.col
      var row = pt.row
      var px = col * L
      var py = row * L
      var rx0 = Math.round(px)
      var ry0 = Math.round(py)
      var rcw = Math.round(px + L) - rx0
      var rch = Math.round(py + L) - ry0
      x0[i] = rx0
      y0[i] = ry0
      cw[i] = rcw
      ch[i] = rch
      cx[i] = fx + px + L * 0.5
      cy[i] = fy + py + L * 0.5
      role[i] = pt.role
      hash[i] = pt.hash
      hash256[i] = pt.hash256
      diag[i] = pt.diag

      var dSz = Math.max(1, Math.round(rcw * 0.28))
      dotSz[i] = dSz
      dotOffX[i] = rx0 + Math.round((rcw - dSz) * 0.5)
      dotOffY[i] = ry0 + Math.round((rch - dSz) * 0.5)
      halfH[i] = Math.max(1, Math.round(rch * 0.55))
      lineYOff[i] = ry0 + Math.round((rch - lineThick) * 0.5)
      barXOff[i] = rx0 + Math.round((rcw - lineThick) * 0.5)

      var cn = col / wmW
      var rn = row / wmH
      var hv = pt.hash
      tLaser[i] = cn * 0.72 + rn * 0.14 + hv * 0.08
      var wave = 0.5 + 0.5 * Math.sin(rn * Math.PI * 2)
      tBeams[i] = cn * 0.55 + wave * 0.25 + hv * 0.12
      tDecrypt[i] = hv * 0.65 + cn * 0.2
      tMiddle[i] = Math.abs(cn - 0.5) * 1.45 + hv * 0.18
      tSweep[i] = (cn * 0.6 + rn * 0.4) * 0.85 + hv * 0.08
    }

    return {
      count: count,
      x0: x0, y0: y0, cw: cw, ch: ch, cx: cx, cy: cy,
      role: role, hash: hash, hash256: hash256, diag: diag,
      lineThick: lineThick,
      dotSz: dotSz, dotOffX: dotOffX, dotOffY: dotOffY,
      halfH: halfH, lineYOff: lineYOff, barXOff: barXOff,
      triggers: [tLaser, tBeams, tDecrypt, tMiddle, tSweep]
    }
  }

  function rebuildGrid() {
    if (width < 2 || height < 2) return

    var rects = root.quietRects || []
    var rectKey = ""
    for (var qi = 0; qi < rects.length; qi++) {
      var qr = rects[qi]
      if (!qr || qr.w <= 0 || qr.h <= 0) continue
      rectKey += Math.round(qr.x) + "," + Math.round(qr.y) + "," + Math.round(qr.w) + "," + Math.round(qr.h) + ";"
    }
    var geoKey = Math.round(width) + "|" + Math.round(height) + "|" + Math.round(wordmarkBottomY) + "|" + (showWordmark ? 1 : 0) + "|" + rectKey
    if (geoKey === root.lastGeoKey && root.fieldState) return
    root.lastGeoKey = geoKey

    var wmWidth = root.computedWordmarkWidth
    var L = root.computedCellSize
    var wmHeight = L * Model.WORDMARK_HEIGHT
    var fx = (width - wmWidth) / 2
    var fy = root.showWordmark
      ? Math.max(24, root.wordmarkBottomY - wmHeight)
      : (height - wmHeight) / 2

    var z = -Math.ceil(fx / L) - 1
    var b = -Math.ceil(fy / L) - 1
    var cols = Math.max(1, Math.ceil((width - fx) / L) - z + 1)
    var rows = Math.max(1, Math.ceil((height - fy) / L) - b + 1)
    var total = cols * rows

    root.cellSize = L
    root.wordmarkX = fx
    root.wordmarkY = fy
    root.wordmarkW = wmWidth
    root.wordmarkH = wmHeight
    root.startCol = z
    root.startRow = b
    root.gridCols = cols
    root.gridRows = rows

    var fade = new Array(total)
    var thresh = new Array(total)
    var sparklePhase = new Array(total)
    var wmCellMask = new Array(total)
    var introDelay = new Array(total)
    var cxArr = new Array(cols)
    var cyArr = new Array(rows)
    var u1Arr = new Array(cols)
    var u2Arr = new Array(cols)
    var v1Arr = new Array(rows)
    var v2Arr = new Array(rows)

    var invScale = 1 / Model.NOISE_SCALE
    for (var ci = 0; ci < cols; ci++) {
      var gc = z + ci
      cxArr[ci] = fx + (gc + 0.5) * L
      var u = gc * invScale
      u1Arr[ci] = u
      u2Arr[ci] = u * 0.55
    }
    for (var ri = 0; ri < rows; ri++) {
      var gr = b + ri
      cyArr[ri] = fy + (gr + 0.5) * L
      var v = gr * invScale
      v1Arr[ri] = v
      v2Arr[ri] = v * 0.55
    }

    var bayer = Model.BAYER_8X8
    var hNoise = root.hashNoise
    var wmMask = root.wordmarkMask
    var showWm = root.showWordmark
    var quietR = Model.QUIET_RADIUS
    var halfW = width * 0.5
    var halfH = height * 0.5
    var maxDiag = Math.sqrt(halfW * halfW + halfH * halfH) || 1
    var sinMask = Model.SIN_LUT_SIZE - 1

    var ambIdx = []
    var ambRow = []
    var ambCol = []
    var ambFade = []
    var ambThr = []
    var ambSp = []
    var ambIntro = []

    for (var rowIdx = 0; rowIdx < rows; rowIdx++) {
      var gridR = b + rowIdx
      var cy = cyArr[rowIdx]
      var ny = (cy / height) * 2 - 1
      var bayerRow = (gridR & 7) << 3
      var hashRow = (gridR & 63) << 6
      var isWmRow = showWm && gridR >= 0 && gridR < Model.WORDMARK_HEIGHT

      for (var colIdx = 0; colIdx < cols; colIdx++) {
        var gridC = z + colIdx
        var idx = rowIdx * cols + colIdx
        var cx = cxArr[colIdx]
        var nx = (cx / width) * 2 - 1

        var radial = Math.sqrt(nx * nx + ny * ny * 0.82)
        var vig = Math.min(1, Math.max(0, (radial - 0.42) / 0.85))
        var vigSq = vig * vig

        var quiet = 1
        if (rects.length > 0) {
          var minDist = Infinity
          for (var qri = 0; qri < rects.length; qri++) {
            var q = rects[qri]
            if (!q || q.w <= 0 || q.h <= 0) continue
            var dx = Math.max(q.x - cx, 0, cx - (q.x + q.w))
            var dy = Math.max(q.y - cy, 0, cy - (q.y + q.h))
            var dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < minDist) minDist = dist
          }
          if (minDist < quietR) {
            var qt = minDist / quietR
            quiet = qt * qt * qt
          }
        }
        var fVal = vigSq * quiet
        fade[idx] = fVal

        var hIdx = hashRow + (gridC & 63)
        var tVal = 0.78 * ((bayer[bayerRow + (gridC & 7)] + 0.5) / 64) + 0.22 * hNoise[hIdx]
        thresh[idx] = tVal
        var spVal = Math.floor(hNoise[(gridR * 37 + gridC * 11) & 4095] * Model.SIN_LUT_SIZE) & sinMask
        sparklePhase[idx] = spVal

        if (isWmRow && gridC >= 0 && gridC < Model.WORDMARK_WIDTH && wmMask[gridR * Model.WORDMARK_WIDTH + gridC] === 1) {
          wmCellMask[idx] = 1
          introDelay[idx] = 0
        } else {
          wmCellMask[idx] = 0
          var cdx = cx - halfW
          var cdy = cy - halfH
          var distNorm = Math.sqrt(cdx * cdx + cdy * cdy) / maxDiag
          var iDelay = distNorm * 0.6 + hNoise[hIdx] * 0.35
          introDelay[idx] = iDelay

          if (fVal * 0.62 > tVal) {
            ambIdx.push(idx)
            ambRow.push(rowIdx)
            ambCol.push(colIdx)
            ambFade.push(fVal)
            ambThr.push(tVal)
            ambSp.push(spVal)
            ambIntro.push(iDelay)
          }
        }
      }
    }

    var rowStride = Math.max(32, Math.ceil(cols / Model.NOISE_SCALE) + 4)
    var prevPal = new Array(total)
    var touchedStamp = new Array(total)
    for (var zi = 0; zi < total; zi++) {
      prevPal[zi] = 0
      touchedStamp[zi] = 0
    }

    root.fieldState = {
      cols: cols,
      rows: rows,
      total: total,
      fx: fx,
      fy: fy,
      L: L,
      z: z,
      b: b,
      rowStride: rowStride,
      cellFade: fade,
      cellThresh: thresh,
      cellSp: sparklePhase,
      cellWmMask: wmCellMask,
      cellIntro: introDelay,
      cxArr: cxArr,
      cyArr: cyArr,
      u1Arr: u1Arr,
      u2Arr: u2Arr,
      v1Arr: v1Arr,
      v2Arr: v2Arr,
      ambIdx: ambIdx,
      ambRow: ambRow,
      ambCol: ambCol,
      ambFade: ambFade,
      ambThr: ambThr,
      ambSp: ambSp,
      ambIntro: ambIntro,
      ambLen: ambIdx.length,
      prevPal: prevPal,
      touchedStamp: touchedStamp,
      frameStamp: 0,
      prevDirty: [],
      prevDirtyLen: 0,
      curDirty: [],
      cCx0: new Array(cols),
      cSx1: new Array(cols),
      cDx0: new Array(cols),
      cSx2: new Array(cols),
      rowN1: new Array(rows * rowStride),
      rowN2: new Array(rows * rowStride),
      imgData: null,
      lastBgKey: ""
    }

    root.wmGeo = buildWordmarkGeo(L, fx, fy)

    if (root.active) {
      var now = Date.now()
      requestRender(Style.reduceMotion ? 0 : (now - startTimeMs), now)
    }
  }

  onWidthChanged: scheduleRebuild()
  onHeightChanged: scheduleRebuild()
  onQuietRectsChanged: scheduleRebuild()
  onWordmarkBottomYChanged: scheduleRebuild()
  onShowWordmarkChanged: scheduleRebuild()
  onActiveChanged: {
    if (active) {
      var now = Date.now()
      hasPaintedOnce = false
      hasPaintedWordmarkOnce = false
      if (skipIntro) {
        applySkipIntroTiming(now)
      } else {
        startTimeMs = now
        etchStartMs = now
        lastAutoEtchMs = now
      }
      etchMode = Model.ETCH_MODES[etchModeIndex]
      lastPaintMs = 0
      lastSimMs = 0
      orbNextSpawnMs = Infinity
      orbCharging = null
      ripples = []
      activeHoldRipple = null
      if (!fieldState) rebuildGrid()
      else requestRender(Style.reduceMotion ? 0 : (now - startTimeMs), now)
    }
  }

  function pointerMoved(px, py) {
    pointerX = px
    pointerY = py
    pointerTargetStrength = pointerQuietStrength(px, py)
    if (Style.reduceMotion && active) requestRender(0)
  }

  function pointerPressed(px, py) {
    pointerX = px
    pointerY = py
    if (hitTestWordmark(px, py)) {
      if (!Style.reduceMotion) triggerEtch()
      return
    }
    if (Style.reduceMotion) return
    pointerTargetStrength = 0
    activeHoldRipple = { x: px, y: py, startMs: Date.now() }
  }

  function pointerReleased(px, py) {
    if (!activeHoldRipple) return
    var nowMs = Date.now()
    var charge = Math.min((nowMs - activeHoldRipple.startMs) / 1000 / Model.RIPPLE_CHARGE_DURATION, 1)
    spawnRipple(activeHoldRipple.x, activeHoldRipple.y, charge, nowMs, false)
    activeHoldRipple = null
    pointerTargetStrength = pointerQuietStrength(px, py)
  }

  function pointerExited() {
    pointerTargetStrength = 0
    activeHoldRipple = null
  }

  function pulsePrompt(px, py, isError) {
    if (!active || Style.reduceMotion) return
    var nowMs = Date.now()
    spawnRipple(px, py, isError ? 0.95 : 0.15, nowMs, !!isError)
  }

  function spawnRipple(x, y, charge, nowMs, isError) {
    var fromSize = Model.RIPPLE_FROM_BASE + Model.RIPPLE_FROM_CHARGE * charge
    var next = ripples.slice(-5)
    next.push({
      x: x,
      y: y,
      bornMs: nowMs,
      from: fromSize,
      to: (fromSize + (isError ? 3.5 : 1.0) + 3.2 * charge) * (0.92 + Math.random() * 0.16),
      life: (isError ? 0.85 : (0.55 + 0.55 * charge)) * (0.92 + Math.random() * 0.16),
      err: !!isError
    })
    ripples = next
  }

  // Updates shared lights + active ripples once per tick before Canvas paints.
  function updateSimulation(nowMs) {
    var reduce = Style.reduceMotion
    var tSec = reduce ? 0 : root.renderElapsedMs / 1000
    var L = root.cellSize

    if (!reduce && (nowMs - root.lastAutoEtchMs) >= 16000) {
      root.triggerEtch()
    }

    var orbTarget = 0
    var orb2Target = 0
    if (!reduce) {
      var rx1 = 0.44 * (1 + 0.1 * Math.sin(tSec * 0.11))
      var ry1 = 0.38 * (1 + 0.1 * Math.sin(tSec * 0.09 + 2))
      root.orbX = root.width * (0.5 + rx1 * Math.sin(tSec * 0.65))
      root.orbY = root.height * (0.48 + ry1 * Math.sin(tSec * 0.39 + 1.1))
      orbTarget = root.pointerQuietStrength(root.orbX, root.orbY) * Model.ORB_BASE_STRENGTH

      var rx2 = 0.42 * (1 + 0.08 * Math.cos(tSec * 0.13))
      var ry2 = 0.36 * (1 + 0.08 * Math.sin(tSec * 0.07 + 0.6))
      root.orb2X = root.width * (0.5 - rx2 * Math.sin(tSec * 0.47 + 2.4))
      root.orb2Y = root.height * (0.52 - ry2 * Math.cos(tSec * 0.31 + 0.7))
      orb2Target = root.pointerQuietStrength(root.orb2X, root.orb2Y) * Model.ORB_SECOND_STRENGTH

      if (root.orbNextSpawnMs === Infinity) {
        root.orbNextSpawnMs = nowMs + Model.randInRange(Model.ORB_WAIT_MIN, Model.ORB_WAIT_MAX) * 1000
      }
      if (!root.orbCharging && nowMs >= root.orbNextSpawnMs) {
        root.orbCharging = {
          x: root.orbX,
          y: root.orbY,
          startMs: nowMs,
          charge: Model.randInRange(Model.ORB_CHARGE_MIN, Model.ORB_CHARGE_MAX)
        }
      }
      if (root.orbCharging) {
        root.orbCharging.x = root.orbX
        root.orbCharging.y = root.orbY
        orbTarget *= Model.ORB_RIPPLE_STRENGTH
        var chargeProg = Math.min((nowMs - root.orbCharging.startMs) / 1000 / Model.RIPPLE_CHARGE_DURATION, 1)
        if (chargeProg >= root.orbCharging.charge) {
          root.spawnRipple(root.orbCharging.x, root.orbCharging.y, root.orbCharging.charge, nowMs, false)
          root.orbCharging = null
          root.orbNextSpawnMs = nowMs + Model.randInRange(Model.ORB_COOLDOWN_MIN, Model.ORB_COOLDOWN_MAX) * 1000
        }
      }
    }

    var dtSec = root.lastSimMs > 0 ? Math.max(0.001, Math.min(0.1, (nowMs - root.lastSimMs) / 1000)) : 0.0167
    root.lastSimMs = nowMs

    root.orbStrength += (orbTarget - root.orbStrength) * Math.min(1, 1 - Math.exp(-2.5 * dtSec))
    root.orb2Strength += (orb2Target - root.orb2Strength) * Math.min(1, 1 - Math.exp(-1.9 * dtSec))
    root.pointerStrength += (root.pointerTargetStrength - root.pointerStrength) * Math.min(1, 1 - Math.exp(-11.0 * dtSec))

    var lightCount = 0
    var lx = root.lightX
    var ly = root.lightY
    var ls = root.lightStrength
    var lr = root.lightReach
    var lrs = root.lightReachSq

    if (root.pointerStrength > 0.01) {
      var pReach = Model.ORB_REACH_CELLS * L * (0.45 + 0.55 * root.pointerStrength)
      lx[lightCount] = root.pointerX
      ly[lightCount] = root.pointerY
      ls[lightCount] = root.pointerStrength
      lr[lightCount] = pReach
      lrs[lightCount] = pReach * pReach
      lightCount++
    }
    if (root.orbStrength > 0.01) {
      var o1Reach = Model.ORB_REACH_CELLS * L * (0.45 + 0.55 * root.orbStrength)
      lx[lightCount] = root.orbX
      ly[lightCount] = root.orbY
      ls[lightCount] = root.orbStrength
      lr[lightCount] = o1Reach
      lrs[lightCount] = o1Reach * o1Reach
      lightCount++
    }
    if (root.orb2Strength > 0.01) {
      var o2Reach = Model.ORB_REACH_CELLS * L * (0.45 + 0.55 * root.orb2Strength)
      lx[lightCount] = root.orb2X
      ly[lightCount] = root.orb2Y
      ls[lightCount] = root.orb2Strength
      lr[lightCount] = o2Reach
      lrs[lightCount] = o2Reach * o2Reach
      lightCount++
    }

    var rCount = 0
    var rX = root.rplX
    var rY = root.rplY
    var rPx = root.rplCellPx
    var rAmp = root.rplAmp
    var rErr = root.rplError

    if (root.ripples.length > 0) {
      var anyExpired = false
      for (var ri = 0; ri < root.ripples.length; ri++) {
        var rp = root.ripples[ri]
        var ageSec = (nowMs - rp.bornMs) / 1000
        if (ageSec < rp.life) {
          if (rCount < 8) {
            var p = ageSec / rp.life
            var ease = 1 - Math.pow(1 - p, 3)
            rX[rCount] = rp.x
            rY[rCount] = rp.y
            rPx[rCount] = L * (rp.from + (rp.to - rp.from) * ease)
            rAmp[rCount] = Math.pow(1 - p, 1.7)
            rErr[rCount] = rp.err ? 1 : 0
            rCount++
          }
        } else {
          anyExpired = true
        }
      }
      if (anyExpired) {
        var kept = []
        for (var ki = 0; ki < root.ripples.length; ki++) {
          if ((nowMs - root.ripples[ki].bornMs) / 1000 < root.ripples[ki].life) kept.push(root.ripples[ki])
        }
        root.ripples = kept
      }
    }
    if (root.activeHoldRipple && rCount < 8) {
      var holdCharge = Math.min((nowMs - root.activeHoldRipple.startMs) / 1000 / Model.RIPPLE_CHARGE_DURATION, 1)
      rX[rCount] = root.activeHoldRipple.x
      rY[rCount] = root.activeHoldRipple.y
      rPx[rCount] = L * (Model.RIPPLE_FROM_BASE + Model.RIPPLE_FROM_CHARGE * holdCharge)
      rAmp[rCount] = 0.9
      rErr[rCount] = 0
      rCount++
    }
    if (root.orbCharging && rCount < 8) {
      var orbCharge = Math.min((nowMs - root.orbCharging.startMs) / 1000 / Model.RIPPLE_CHARGE_DURATION, 1)
      rX[rCount] = root.orbCharging.x
      rY[rCount] = root.orbCharging.y
      rPx[rCount] = L * (Model.RIPPLE_FROM_BASE + Model.RIPPLE_FROM_CHARGE * orbCharge)
      rAmp[rCount] = 0.9
      rErr[rCount] = 0
      rCount++
    }

    return { lightCount: lightCount, rCount: rCount, tSec: tSec, reduce: reduce }
  }

  property int frameLightCount: 0
  property int frameRippleCount: 0
  property real frameTSec: 0
  property bool frameReduce: false

  // Low-memory 1px-per-cell Canvas for the background Bayer-dithered noise field.
  Canvas {
    id: fieldCanvas
    x: root.wordmarkX + root.startCol * root.cellSize
    y: root.wordmarkY + root.startRow * root.cellSize
    width: root.gridCols
    height: root.gridRows
    smooth: false
    antialiasing: false
    renderStrategy: Canvas.Cooperative
    transform: Scale {
      origin.x: 0
      origin.y: 0
      xScale: root.cellSize
      yScale: root.cellSize
    }

    onAvailableChanged: {
      if (available && root.active) {
        if (!root.fieldState) root.rebuildGrid()
        else {
          var now = Date.now()
          root.requestRender(Style.reduceMotion ? 0 : (now - root.startTimeMs), now)
        }
      }
    }

    onPaint: {
      if (!root.fieldState || root.gridCols < 1 || root.gridRows < 1) return
      var ctx = getContext("2d")
      if (!ctx) return

      var sim = root.updateSimulation(root.renderNowMs)
      root.frameLightCount = sim.lightCount
      root.frameRippleCount = sim.rCount
      root.frameTSec = sim.tSec
      root.frameReduce = sim.reduce

      var introNorm = (sim.reduce || root.skipIntro) ? 1.0 : Math.min(1.0, sim.tSec / Model.INTRO_DURATION_SEC)

      Model.paintField(
        ctx,
        root.fieldState,
        sim.tSec,
        introNorm,
        root.palette,
        root.valueNoise,
        root.sinLut,
        root.rippleBitmap,
        sim.lightCount,
        root.lightX,
        root.lightY,
        root.lightStrength,
        root.lightReach,
        root.lightReachSq,
        sim.rCount,
        root.rplX,
        root.rplY,
        root.rplCellPx,
        root.rplAmp,
        root.rplError
      )

      root.hasPaintedOnce = true
    }
  }

  // Dedicated lightweight canvas for the animated OMARCHY wordmark (sub-cell etch + glow).
  Canvas {
    id: wordmarkCanvas
    visible: root.showWordmark
    x: root.wordmarkX
    y: root.wordmarkY
    width: Math.max(1, Math.round(root.wordmarkW))
    height: Math.max(1, Math.round(root.wordmarkH))
    smooth: false
    antialiasing: false
    renderStrategy: Canvas.Cooperative

    onAvailableChanged: {
      if (available && root.active && root.showWordmark) {
        if (!root.wmGeo) root.rebuildGrid()
        else wordmarkCanvas.requestPaint()
      }
    }

    onPaint: {
      if (!root.showWordmark || !root.wmGeo || width < 2 || height < 2) return
      var ctx = getContext("2d")
      if (!ctx) return

      var reduce = root.frameReduce || Style.reduceMotion
      var tSec = reduce ? 0 : root.frameTSec
      var etchElapsed = reduce ? 10 : Math.max(0, (root.renderNowMs - root.etchStartMs) / 1000)

      Model.paintWordmark(
        ctx,
        width,
        height,
        root.wmGeo,
        root.palette,
        root.sinLut,
        tSec,
        reduce,
        etchElapsed,
        root.etchModeIndex,
        root.rippleBitmap,
        root.frameLightCount,
        root.lightX,
        root.lightY,
        root.lightStrength,
        root.lightReach,
        root.lightReachSq,
        root.frameRippleCount,
        root.rplX,
        root.rplY,
        root.rplCellPx,
        root.rplAmp,
        root.rplError
      )

      root.hasPaintedWordmarkOnce = true
    }
  }

  FrameAnimation {
    id: animLoop
    running: root.active && !Style.reduceMotion
    onTriggered: {
      var now = Date.now()
      if (root.lastPaintMs > 0 && (now - root.lastPaintMs) < Model.FRAME_INTERVAL_ACTIVE_MS) return
      root.lastPaintMs = now
      root.requestRender(now - root.startTimeMs, now)
    }
  }
}
