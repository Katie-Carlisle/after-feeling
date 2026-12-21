
/*
    DATA GARDEN — MANIFESTATION

    Four deterministic, animated generative artwork families.

    Artwork is controlled exclusively through setArtworkSpec(),
    allowing the Svelte application to supply the user's answers.

    Application communication:
    setArtworkSpec(next)
*/

const W = 900;
const H = 900;
const TWO_PI_ = Math.PI * 2;

let spec = {
  type: 'confluence', // confluence | undulation | orbit | bloom
  intensity: 0.9,
  openness: 0.1,
  flow: 0.1,
  fold: 0.42,
  complexity: 0.62,
  warmth: 0.72,
  seed: 38484
};

let palette = [];
let phaseOffset = 0;
let baseLayer;
let geometry = { paths: [], movingPaths: [] };

let artworkScale = 1;
let artworkCentreX = 0;
let artworkCentreY = 0;

let animationStartMs = 0;


function setup() {
  pixelDensity(1);
  createCanvas(W, H);
  frameRate(30);
  angleMode(RADIANS);
  colorMode(RGB, 255, 255, 255, 255);

  // Static artwork is rendered once into this offscreen buffer.
  baseLayer = createGraphics(W, H);
  baseLayer.pixelDensity(1);

  animationStartMs = millis();

  setSeed(spec.seed);
  rebuildArtwork();
}


function draw() {
  const t = animationPhase();

  clear();

  const breathingScale = 1 + 0.0025 * sin(t + phaseOffset);

  push();

  translate(width / 2, height / 2);

  scale(breathingScale * artworkScale);
  translate(-artworkCentreX, -artworkCentreY);

  // The cached layer contains the atmosphere and background only.
  image(baseLayer, -width / 2, -height / 2, width, height);

  // Re-render the linework with its animated movement.
  drawAnimatedArtwork(t);

  // Sparks follow the same animated transformations.
  drawMovingHighlights(t);

  pop();

  applyEdgeFade();
}



function applyEdgeFade() {
  const ctx = drawingContext;

  // Distance the fade extends inward from each edge.
  const fadeWidth = 220;

  // Controls how aggressively the artwork disappears.
  // These values represent how much opacity is ERASED.
  const fadeStops = [
    [0.00, 1.00],
    [0.20, 0.98],
    [0.45, 0.82],
    [0.70, 0.32],
    [0.90, 0.05],
    [1.00, 0.00]
  ];

  function createFadeGradient(x1, y1, x2, y2) {
    const gradient = ctx.createLinearGradient(
      x1, y1, x2, y2
    );

    for (const [position, alpha] of fadeStops) {
      gradient.addColorStop(
        position,
        `rgba(0, 0, 0, ${alpha})`
      );
    }

    return gradient;
  }

  ctx.save();

  // Erase existing artwork according to the gradient opacity.
  ctx.globalCompositeOperation = 'destination-out';

  // LEFT
  ctx.fillStyle = createFadeGradient(
    0, 0,
    fadeWidth, 0
  );
  ctx.fillRect(0, 0, fadeWidth, H);

  // RIGHT
  ctx.fillStyle = createFadeGradient(
    W, 0,
    W - fadeWidth, 0
  );
  ctx.fillRect(W - fadeWidth, 0, fadeWidth, H);

  // TOP
  ctx.fillStyle = createFadeGradient(
    0, 0,
    0, fadeWidth
  );
  ctx.fillRect(0, 0, W, fadeWidth);

  // BOTTOM
  ctx.fillStyle = createFadeGradient(
    0, H,
    0, H - fadeWidth
  );
  ctx.fillRect(0, H - fadeWidth, W, fadeWidth);

  ctx.restore();
}



// All animation uses whole-number harmonics of this phase,
// so the animation loop joins cleanly.
function animationPhase() {
  const cycleMs = 18000;
  const elapsed = Math.max(0, millis() - animationStartMs);

  return ((elapsed % cycleMs) / cycleMs) * TWO_PI_;
}


function setSeed(seed) {
  const parsed = Math.floor(Math.abs(Number(seed)));

  spec.seed = Number.isFinite(parsed) && parsed > 0
    ? parsed
    : 1;

  randomSeed(spec.seed);
  noiseSeed(spec.seed);

  phaseOffset = random(TWO_PI_); // Deterministic for a given seed.

  palette = makePalette(spec.warmth);
}


function makePalette(warmth) {
  const cool = [
    [105, 190, 218],
    [144, 174, 231],
    [184, 197, 235],
    [205, 220, 226]
  ];

  const warm = [
    [224, 151, 105],
    [231, 183, 125],
    [235, 211, 166],
    [245, 231, 207]
  ];

  return cool.map((c, i) =>
    mixRGB(c, warm[i], constrain(warmth, 0, 1))
  );
}


function mixRGB(a, b, amount) {
  return [
    lerp(a[0], b[0], amount),
    lerp(a[1], b[1], amount),
    lerp(a[2], b[2], amount)
  ];
}


function colourCSS(index, alpha = 1) {
  const c = palette[
    (index % palette.length + palette.length) % palette.length
  ];

  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
}


function smoothPath(fn, start, end, steps) {
  const points = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const p = fn(lerp(start, end, u), u);

    points.push({ x: p.x, y: p.y });
  }

  return points;
}


function drawBackgroundToBuffer(ctx) {
  ctx.clearRect(0, 0, W, H);

  const bg = ctx.createRadialGradient(
    W * 0.49, H * 0.47, 15,
    W * 0.5, H * 0.5, W * 0.72
  );

  bg.addColorStop(0, '#292a31');
  bg.addColorStop(0.42, '#171820');
  bg.addColorStop(1, '#08090e');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const ambient = ctx.createRadialGradient(
    W * 0.5, H * 0.49, 5,
    W * 0.5, H * 0.49, W * 0.4
  );

  ambient.addColorStop(0, 'rgba(177,157,145,0.075)');
  ambient.addColorStop(0.6, 'rgba(126,145,157,0.025)');
  ambient.addColorStop(1, 'rgba(126,145,157,0)');

  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, W, H);
}


function drawVignetteToBuffer(ctx) {
  const g = ctx.createRadialGradient(
    W / 2, H / 2, W * 0.22,
    W / 2, H / 2, W * 0.72
  );

  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.38)');

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}


function addPath(points, options = {}) {
  if (!points || points.length < 2) return null;

  const path = {
    points,
    colourIndex: options.colourIndex ?? 0,
    alpha: options.alpha ?? 0.48,
    weight: options.weight ?? 0.7,
    glow: options.glow ?? 0,
    closed: options.closed ?? false,
    highlight: options.highlight ?? false,
    motionOffset: options.motionOffset ?? 0,
    motionMode: options.motionMode ?? 'along'
  };

  geometry.paths.push(path);

  if (path.highlight) {
    geometry.movingPaths.push(path);
  }

  return path;
}


function renderPathToBuffer(ctx, path) {
  const pts = path.points;

  if (pts.length < 2) return;

  ctx.beginPath();
  ctx.moveTo(pts[0].x + W / 2, pts[0].y + H / 2);

  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x + W / 2, pts[i].y + H / 2);
  }

  if (path.closed) ctx.closePath();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = path.weight;
  ctx.strokeStyle = colourCSS(path.colourIndex, path.alpha);
  ctx.shadowColor = colourCSS(path.colourIndex, path.glow > 0 ? 0.3 : 0);
  ctx.shadowBlur = path.glow;

  ctx.stroke();
  ctx.shadowBlur = 0;
}


function rebuildArtwork() {
  geometry = { paths: [], movingPaths: [] };

  // Geometry generation happens only when artwork inputs change.
  randomSeed(spec.seed + familySeedOffset(spec.type));

  if (spec.type === 'undulation') {
    buildUndulation();
  } else if (spec.type === 'orbit') {
    buildOrbit();
  } else if (spec.type === 'bloom') {
    buildBloom();
  } else {
    buildConfluence();
  }

  fitArtworkToCanvas();

  const ctx = baseLayer.drawingContext;
  ctx.clearRect(0, 0, W, H);
}

function fitArtworkToCanvas() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  // Find the outer boundaries of all generated paths.
  for (const path of geometry.paths) {
    for (const point of path.points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);

      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
  }

  // Fallback if no geometry was generated.
  if (!Number.isFinite(minX)) {
    artworkScale = 1;
    artworkCentreX = 0;
    artworkCentreY = 0;
    return;
  }

  // Calculate the centre of the artwork's bounding box.
  artworkCentreX = (minX + maxX) / 2;
  artworkCentreY = (minY + maxY) / 2;

  // Find the artwork's largest dimension.
  const artworkWidth = maxX - minX;
  const artworkHeight = maxY - minY;

  const largestDimension = Math.max(
    artworkWidth,
    artworkHeight
  );

  // Target size: 78% of the available canvas.
  const targetDimension = Math.min(W, H) * 0.78;

  // Calculate the scale needed to fit the artwork.
  artworkScale = largestDimension > 0
    ? targetDimension / largestDimension
    : 1;
}


function drawGrainToBuffer(ctx) {
  // Fine, deterministic texture is drawn once with the artwork.
  randomSeed(spec.seed + 701);

  ctx.save();

  for (let i = 0; i < 280; i++) {
    const x = random(W);
    const y = random(H);
    const size = random(0.45, 1.15);
    const grainAlpha = random(0.025, 0.065);

    ctx.fillStyle = `rgba(218,223,224,${grainAlpha})`;
    ctx.fillRect(x, y, size, size);
  }

  ctx.restore();
}


function familySeedOffset(type) {
  if (type === 'undulation') return 101;
  if (type === 'orbit') return 211;
  if (type === 'bloom') return 307;

  return 17;
}


// --------------------------------------------------
// 01 — CONFLUENCE
// Interconnected streamlines around two counter-rotating centres.
// Intensity = vortex dominance / reach.
// Fold = secondary eddies / rippling.
// --------------------------------------------------

function buildConfluence() {
  const intensity = Math.pow(spec.intensity, 1.35);
  const fold = Math.pow(spec.fold, 1.2);

  const openness = map(spec.openness, 0, 1, 85, 225);
  const axis = map(spec.flow, 0, 1, -0.58, 0.58);

  const vortexStrength = lerp(0.08, 1.55, intensity);
  const vortexRadius = lerp(125, 300, intensity);
  const drift = map(spec.flow, 0, 1, -0.44, 0.44);

  const count = floor(
    map(spec.complexity, 0, 1, 65, 130)
  );

  const ax = cos(axis);
  const ay = sin(axis);

  const left = {
    x: -openness * ax,
    y: -openness * ay,
    spin: 1
  };

  const right = {
    x: openness * ax,
    y: openness * ay,
    spin: -0.88
  };

  const vortices = [left, right];

  // Fold introduces additional, offset eddies.
  const satelliteCount =
    fold < 0.16 ? 0 :
    fold < 0.43 ? 1 :
    fold < 0.72 ? 2 : 3;

  for (let i = 0; i < satelliteCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const ringDistance = 95 + i * 32;
    const angle = axis + side * (0.95 + i * 0.34);

    vortices.push({
      x: cos(angle) * ringDistance,
      y: sin(angle) * ringDistance,
      spin: (i % 2 === 0 ? -1 : 1) * (0.22 + fold * 0.72),
      satellite: true
    });
  }

  function field(x, y) {
    let vx = 0.24 + drift * 0.72;
    let vy = -drift * 0.36;

    for (const vortex of vortices) {
      const dx = (x - vortex.x) / 230;
      const dy = (y - vortex.y) / 230;
      const r2 = dx * dx + dy * dy;

      const radiusNorm = vortex.satellite
        ? 0.48
        : vortexRadius / 230;

      const influence = Math.exp(
        -r2 / (radiusNorm * radiusNorm)
      );

      const strength = vortexStrength * vortex.spin;

      const swirl =
        strength * influence / (r2 + 0.10);

      const radialPull =
        -(0.035 + intensity * 0.20) *
        influence / (r2 + 0.16);

      vx += -dy * swirl * 0.32 + dx * radialPull;
      vy += dx * swirl * 0.32 + dy * radialPull;
    }

    const ripple = fold * 0.52;

    vx += ripple * (
      0.55 * sin(y * 0.018 + phaseOffset) +
      0.25 * sin((x + y) * 0.012)
    );

    vy += ripple * (
      0.65 * cos(x * 0.016 - phaseOffset) +
      0.22 * sin((x - y) * 0.021)
    );

    return { x: vx, y: vy };
  }

  const stepSize = 2.15;
  const maxSteps = 390;

  for (let i = 0; i < count; i++) {
    const edge = (i / count) * TWO_PI_;

    const radius =
      265 +
      35 * sin(i * 12.989 + phaseOffset) +
      random(-3.5, 3.5);

    let x = cos(edge) * radius;
    let y = sin(edge) * radius * 0.82;

    const points = [];

    for (let j = 0; j < maxSteps; j++) {
      points.push({ x, y });

      const a = field(x, y);
      const magnitudeA = Math.hypot(a.x, a.y) || 1;

      const mx = x + a.x / magnitudeA * stepSize * 0.5;
      const my = y + a.y / magnitudeA * stepSize * 0.5;

      const b = field(mx, my);
      const magnitudeB = Math.hypot(b.x, b.y) || 1;

      x += b.x / magnitudeB * stepSize;
      y += b.y / magnitudeB * stepSize;

      if (Math.abs(x) > 405 || Math.abs(y) > 390) {
        break;
      }
    }

    const accent = i % 13 === 4;

    addPath(points, {
      colourIndex: i,
      alpha: accent ? 0.66 : 0.34 + (i % 5) * 0.025,
      weight: accent ? 1.05 : 0.55 + (i % 4) * 0.075,
      glow: accent ? 7 : 1.2,
      highlight: i % 19 === 2,
      motionOffset: (i * 0.173) % 1
    });
  }
}


// --------------------------------------------------
// 02 — UNDULATION
// Layered parallel wave ribbons.
// --------------------------------------------------

function buildUndulation() {
  const intensity = Math.pow(spec.intensity, 1.25);
  const fold = Math.pow(spec.fold, 1.15);

  const bands = floor(
    map(spec.complexity, 0, 1, 42, 105)
  );

  const amplitude = lerp(14, 132, intensity);
  const spread = map(spec.openness, 0, 1, 115, 320);
  const frequency = lerp(0.0038, 0.020, fold);
  const fineRatio = lerp(0.035, 0.34, fold);
  const sweep = map(spec.flow, 0, 1, -0.82, 0.82);

  for (let i = 0; i < bands; i++) {
    const v = i / Math.max(1, bands - 1);
    const baseY = map(v, 0, 1, -spread, spread);
    const phase = v * 3.8 + phaseOffset;

    const pts = smoothPath((x) => {
      const envelope =
        0.62 + 0.38 * cos((x / 370) * HALF_PI);

      const broad =
        sin(x * frequency + phase) * amplitude;

      const secondary =
        sin(x * frequency * 2.65 + phase * 1.7) *
        amplitude * fineRatio;

      const tertiary =
        sin(x * frequency * 4.1 - phase * 0.8) *
        amplitude * fold * 0.055;

      const y =
        baseY +
        (broad + secondary + tertiary) * envelope +
        sweep * x * 0.19;

      return { x, y };
    }, -390, 390, 190);

    const accent = i % 12 === 3;

    addPath(pts, {
      colourIndex: i,
      alpha: accent ? 0.76 : 0.34 + (i % 6) * 0.025,
      weight: accent ? 1.0 : 0.55 + (i % 3) * 0.09,
      glow: accent ? 7 : 1.4,
      highlight: i % 12 === 3,
      motionOffset: (i * 0.113) % 1
    });
  }

  // A small number of stronger crest lines establish visual hierarchy.
  for (let k = 0; k < 7; k++) {
    const y0 = map(
      k, 0, 6,
      -spread * 0.76,
      spread * 0.76
    );

    const pts = smoothPath((x) => ({
      x,
      y:
        y0 +
        sin(x * frequency + k * 0.58 + phaseOffset) *
        amplitude * 1.02 +
        sweep * x * 0.19
    }), -390, 390, 190);

    addPath(pts, {
      colourIndex: k + 2,
      alpha: 0.72,
      weight: 1.05,
      glow: 8,
      highlight: k % 2 === 0,
      motionOffset: (k * 0.157) % 1
    });
  }
}


// --------------------------------------------------
// 03 — ORBIT
// Interlocking elliptical paths with controlled orbital distortion.
// Intensity = radial reach and orbital tension.
// --------------------------------------------------

function buildOrbit() {
  const intensity = Math.pow(spec.intensity, 1.2);
  const fold = Math.pow(spec.fold, 1.1);

  const rings = floor(
    map(spec.complexity, 0, 1, 35, 88)
  );

  const spread = map(spec.openness, 0, 1, 90, 275);
  const radialReach = lerp(0.68, 1.42, intensity);
  const eccentricity = lerp(1.12, 0.53, fold);
  const distortion = lerp(0.008, 0.105, fold);
  const orbitalTension = lerp(3, 43, intensity);

  const orientation = map(spec.flow, 0, 1, -0.72, 0.72);
  const twist = map(spec.flow, 0, 1, -0.36, 0.62);
  const centreGap = map(spec.openness, 0, 1, 25, 115);

  for (let i = 0; i < rings; i++) {
    const u = i / Math.max(1, rings - 1);
    const baseRadius = lerp(32, spread, u) * radialReach;

    const side =
      i % 3 === 0 ? -1 :
      i % 3 === 1 ? 1 : 0;

    const centreX = side * centreGap * 0.48;
    const centreY = side === 0 ? 0 : side * centreGap * 0.10;
    const localTilt = orientation + side * 0.10;

    const pts = smoothPath((a) => {
      const lobe =
        sin(a * 2 + i * 0.13 + phaseOffset) *
        orbitalTension;

      const folded =
        sin(a * 3 + phaseOffset * 0.7 + i * 0.07) *
        baseRadius * distortion;

      const radius = baseRadius + lobe + folded;

      const angle =
        a +
        twist * sin(a + i * 0.035) * 0.24 +
        localTilt;

      const x = centreX + cos(angle) * radius;
      const y = centreY + sin(angle) * radius * eccentricity;

      return { x, y };
    }, 0, TWO_PI_, 230);

    const accent = i % 10 === 2;

    addPath(pts, {
      colourIndex: i,
      alpha: accent ? 0.78 : 0.32 + (i % 5) * 0.027,
      weight: accent ? 1.0 : 0.55 + (i % 4) * 0.07,
      glow: accent ? 7 : 1.5,
      closed: true,
      highlight: i % 9 === 2,
      motionOffset: (i * 0.137) % 1
    });
  }

  // Two offset orbital families make the overall system interlock.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 15; j++) {
      const base = 62 + j * 9.0 * radialReach;

      const pts = smoothPath((a) => {
        const wobble =
          1 +
          distortion * 0.45 *
          sin(a * 3 + j * 0.18 + phaseOffset);

        const radius =
          base * wobble +
          orbitalTension * 0.26 *
          sin(a * 2 + j * 0.11);

        const angle =
          a +
          orientation * 0.55 +
          twist * 0.12 * sin(a * 2 + phaseOffset);

        return {
          x: side * centreGap * 0.52 + cos(angle) * radius,
          y: side * centreGap * 0.08 +
             sin(angle) * radius * (0.72 + 0.18 * eccentricity)
        };
      }, 0, TWO_PI_, 170);

      addPath(pts, {
        colourIndex: j + (side > 0 ? 1 : 3),
        alpha: 0.25,
        weight: 0.52,
        glow: 1.2,
        closed: true,
        highlight: j % 7 === 2,
        motionOffset: (j * 0.193 + (side > 0 ? 0.25 : 0)) % 1
      });
    }
  }
}


// --------------------------------------------------
// 04 — BLOOM
// Radial, petalled contour structures with fine inner filaments.
// --------------------------------------------------

function buildBloom() {
  const intensity = Math.pow(spec.intensity, 1.18);
  const fold = Math.pow(spec.fold, 1.12);

  const petals = floor(
    map(spec.complexity, 0, 1, 5, 13)
  );

  const radius = map(spec.openness, 0, 1, 125, 270);
  const petalDepth = lerp(10, 125, intensity);
  const asymmetry = map(spec.flow, 0, 1, 0.015, 0.34);
  const ripple = lerp(0.002, 0.145, fold);

  const layers = floor(
    map(spec.complexity, 0, 1, 30, 75)
  );

  const orientation = map(spec.flow, 0, 1, -0.42, 0.42);

  for (let i = 0; i < layers; i++) {
    const u = i / Math.max(1, layers - 1);
    const scaleR = lerp(0.17, 1, u);

    const pts = smoothPath((a) => {
      const petal = cos(
        petals * (a + orientation) + phaseOffset * 0.15
      );

      const secondary =
        cos(petals * 2 * a - phaseOffset) * ripple;

      const tertiary =
        sin((petals + 2) * a + phaseOffset * 0.6) *
        ripple * 0.42;

      const lopsided =
        sin(a * 2 + phaseOffset) * asymmetry;

      const radiusAtAngle =
        radius * scaleR +
        petal * petalDepth * scaleR +
        secondary * radius +
        tertiary * radius +
        lopsided * radius;

      return {
        x: cos(a) * radiusAtAngle,
        y: sin(a) * radiusAtAngle *
           (0.92 + 0.06 * sin(a * 2 + phaseOffset))
      };
    }, 0, TWO_PI_, 260);

    addPath(pts, {
      colourIndex: i,
      alpha: 0.34 + (i % 6) * 0.025,
      weight: 0.58 + (i % 4) * 0.075,
      glow: i % 9 === 2 ? 6 : 1.2,
      closed: true,
      highlight: i % 13 === 4,
      motionOffset: (i * 0.127) % 1
    });
  }

  // Delicate fibres connect the inner region to the petal edges.
  const filaments = petals * 9;

  for (let i = 0; i < filaments; i++) {
    const angle0 = i / filaments * TWO_PI_;

    const pts = smoothPath((u) => {
      const bend =
        0.07 * sin(u * PI + phaseOffset + i * 0.19);

      const angle = angle0 + bend;

      const r = lerp(
        16,
        radius * (0.86 + 0.14 * cos(petals * angle0 + phaseOffset)),
        u
      );

      return {
        x: cos(angle) * r,
        y: sin(angle) * r
      };
    }, 0, 1, 54);

    addPath(pts, {
      colourIndex: i,
      alpha: 0.23,
      weight: 0.48,
      glow: 0.8,
      highlight: i % 5 === 1,
      motionOffset: (i * 0.083) % 1
    });
  }
}


function animatePoint(point, t) {
  let x = point.x;
  let y = point.y;

  if (spec.type === 'confluence') {
    // Two opposing centres create a gentle counter-rotating current.
    const openness = map(spec.openness, 0, 1, 85, 225);
    const axis = map(spec.flow, 0, 1, -0.58, 0.58);

    const centreLeft = {
      x: -openness * cos(axis),
      y: -openness * sin(axis)
    };

    const centreRight = {
      x: openness * cos(axis),
      y: openness * sin(axis)
    };

    const dxL = x - centreLeft.x;
    const dyL = y - centreLeft.y;
    const dxR = x - centreRight.x;
    const dyR = y - centreRight.y;

    const influenceL = Math.exp(
      -(dxL * dxL + dyL * dyL) / (2 * 205 * 205)
    );

    const influenceR = Math.exp(
      -(dxR * dxR + dyR * dyR) / (2 * 205 * 205)
    );

    const rotation = 0.16 * sin(t + phaseOffset);

    const leftAngle = rotation * influenceL;
    const rightAngle = -rotation * influenceR;

    const leftX =
      dxL * cos(leftAngle) - dyL * sin(leftAngle);

    const leftY =
      dxL * sin(leftAngle) + dyL * cos(leftAngle);

    const rightX =
      dxR * cos(rightAngle) - dyR * sin(rightAngle);

    const rightY =
      dxR * sin(rightAngle) + dyR * cos(rightAngle);

    x += (leftX - dxL) * influenceL;
    y += (leftY - dyL) * influenceL;

    x += (rightX - dxR) * influenceR;
    y += (rightY - dyR) * influenceR;

    const ripple = spec.fold * 3.5;

    y += ripple * sin(
      x * 0.012 - t + phaseOffset
    );
  }

  else if (spec.type === 'undulation') {
    // The entire ribbon system travels through a slow wave.
    const amplitude = map(spec.intensity, 0, 1, 5, 23);

    const broadWave =
      sin(x * 0.006 + t + phaseOffset) * amplitude;

    const fineWave =
      sin(x * 0.013 - t + phaseOffset * 1.7) *
      amplitude * 0.22;

    y += broadWave + fineWave;
  }

  else if (spec.type === 'orbit') {
    // Slow rotation, accompanied by a gentle radial pulse.
    const rotation = 0.17 * sin(t + phaseOffset);
    const pulse = 1 + 0.025 * sin(t + phaseOffset);

    const originalX = x;
    const originalY = y;

    x = (originalX * cos(rotation) - originalY * sin(rotation)) * pulse;
    y = (originalX * sin(rotation) + originalY * cos(rotation)) * pulse;
  }

  else if (spec.type === 'bloom') {
    // A breathing silhouette with a subtle change in orientation.
    const rotation = 0.025 * sin(t + phaseOffset);
    const pulse = 1 + 0.035 * sin(t + phaseOffset);

    const originalX = x;
    const originalY = y;

    x = (originalX * cos(rotation) - originalY * sin(rotation)) * pulse;
    y = (originalX * sin(rotation) + originalY * cos(rotation)) * pulse;
  }

  return { x, y };
}


function drawAnimatedArtwork(t) {
  const ctx = drawingContext;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const path of geometry.paths) {
    const points = path.points;

    if (points.length < 2) continue;

    const first = animatePoint(points[0], t);

    ctx.beginPath();
    ctx.moveTo(first.x, first.y);

    for (let i = 1; i < points.length; i++) {
      const point = animatePoint(points[i], t);
      ctx.lineTo(point.x, point.y);
    }

    if (path.closed) {
      ctx.closePath();
    }

    ctx.lineWidth = path.weight;
    ctx.strokeStyle = colourCSS(path.colourIndex, path.alpha);
    ctx.shadowColor = colourCSS(
      path.colourIndex,
      path.glow > 0 ? 0.3 : 0
    );
    ctx.shadowBlur = path.glow;

    ctx.stroke();
  }

  ctx.restore();
}


// --------------------------------------------------
// ANIMATION
// Moving highlights follow cached geometry.
// The underlying artwork is not recalculated every frame.
// --------------------------------------------------

function pointOnPath(points, progress) {
  const maxIndex = points.length - 1;
  const position = constrain(progress, 0, 1) * maxIndex;
  const index = Math.min(maxIndex - 1, Math.floor(position));
  const amount = position - index;

  return {
    x: lerp(points[index].x, points[index + 1].x, amount),
    y: lerp(points[index].y, points[index + 1].y, amount)
  };
}


function drawMovingHighlights(t) {
  const ctx = drawingContext;
  ctx.save();

  for (let i = 0; i < geometry.movingPaths.length; i++) {
    const path = geometry.movingPaths[i];

    const cycle = (
      (t / TWO_PI_ + path.motionOffset) % 1 + 1
    ) % 1;

    const progress = path.closed
      ? cycle
      : 0.08 + cycle * 0.84;

    const originalPoint = pointOnPath(path.points, progress);
    const point = animatePoint(originalPoint, t);

    // Open paths fade at both ends; closed paths loop continuously.
    const fade = path.closed
      ? 1
      : Math.pow(Math.sin(Math.PI * cycle), 2);

    const c = palette[path.colourIndex % palette.length];

    const css =
      `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${0.72 * fade})`;

    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.0, 0, TWO_PI_);
    ctx.fillStyle = css;
    ctx.shadowColor = css;
    ctx.shadowBlur = 10;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(point.x, point.y, 0.75, 0, TWO_PI_);
    ctx.fillStyle = `rgba(255,248,235,${0.88 * fade})`;
    ctx.shadowBlur = 0;
    ctx.fill();
  }

  ctx.restore();
}


// --------------------------------------------------
// APPLICATION UPDATE HOOK
// --------------------------------------------------

// Called by Canvas.svelte when the questionnaire has
// produced an ArtworkSpec.
//
// Example:
// setArtworkSpec({
//   type: 'bloom',
//   intensity: 0.8,
//   fold: 0.65,
//   seed: 12345
// });
//
// The geometry is rebuilt only when the application
// supplies a new artwork specification.

function setArtworkSpec(next) {
  spec = { ...spec, ...next };

  const numericKeys = [
    'intensity',
    'openness',
    'flow',
    'fold',
    'complexity',
    'warmth'
  ];

  for (const key of numericKeys) {
    const value = Number(spec[key]);

    spec[key] = Number.isFinite(value)
      ? constrain(value, 0, 1)
      : 0.5;
  }

  if (!['confluence', 'undulation', 'orbit', 'bloom'].includes(spec.type)) {
    spec.type = 'confluence';
  }

  setSeed(spec.seed);
  rebuildArtwork();
}
