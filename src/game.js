const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const canvasWrap = document.querySelector("#canvasWrap");
const startScreen = document.querySelector("#startScreen");
const gameScreen = document.querySelector("#gameScreen");
const completeScreen = document.querySelector("#completeScreen");
const startButton = document.querySelector("#startButton");
const resetButton = document.querySelector("#resetButton");
const muteButton = document.querySelector("#muteButton");
const playAgainButton = document.querySelector("#playAgainButton");
const nextLevelButton = document.querySelector("#nextLevelButton");
const levelLabel = document.querySelector("#levelLabel");
const levelName = document.querySelector("#levelName");
const attemptCounter = document.querySelector("#attemptCounter");
const finalAttempts = document.querySelector("#finalAttempts");
const ratingBadge = document.querySelector("#ratingBadge");
const ceremonyLine = document.querySelector("#ceremonyLine");
const completeSigil = document.querySelector("#completeSigil");
const completeCard = document.querySelector(".complete-card");
const powerPanel = document.querySelector(".power-panel");
const powerFill = document.querySelector("#powerFill");
const powerValue = document.querySelector("#powerValue");

const WORLD_WIDTH = 1000;
const WORLD_HEIGHT = 560;
const GROUND_Y = 480;
const PIG_RADIUS = 31;
const MAX_CHARGE_MS = 1400;
const MIN_POWER = 310;
const MAX_POWER = 790;
const MIN_ANGLE = 21;
const MAX_ANGLE = 63;
const GRAVITY = 980;
const CAMERA_MAX_X = 34;

const levels = [
  {
    name: "Warm-up Shrine",
    target: { x: 455, y: GROUND_Y - 90, w: 82, h: 90 },
    blocks: [],
  },
  {
    name: "Long Meadow Rite",
    target: { x: 710, y: GROUND_Y - 90, w: 74, h: 90 },
    blocks: [{ x: 632, y: GROUND_Y - 32, w: 88, h: 32, kind: "hay" }],
  },
  {
    name: "Barn Gate Trial",
    target: { x: 800, y: GROUND_Y - 82, w: 70, h: 82 },
    blocks: [
      { x: 724, y: GROUND_Y - 104, w: 24, h: 104, kind: "wood" },
      { x: 756, y: GROUND_Y - 128, w: 120, h: 22, kind: "wood" },
      { x: 894, y: GROUND_Y - 98, w: 24, h: 98, kind: "wood" },
    ],
  },
  {
    name: "Moonlit Needle",
    target: { x: 815, y: GROUND_Y - 112, w: 64, h: 78 },
    blocks: [
      { x: 680, y: GROUND_Y - 48, w: 82, h: 48, kind: "stone" },
      { x: 780, y: GROUND_Y - 138, w: 22, h: 138, kind: "wood" },
      { x: 902, y: GROUND_Y - 120, w: 22, h: 120, kind: "wood" },
    ],
  },
  {
    name: "Crown Smash Finale",
    target: { x: 825, y: GROUND_Y - 98, w: 60, h: 76 },
    blocks: [
      { x: 696, y: GROUND_Y - 42, w: 88, h: 42, kind: "stone" },
      { x: 784, y: GROUND_Y - 116, w: 20, h: 116, kind: "wood" },
      { x: 818, y: GROUND_Y - 138, w: 82, h: 20, kind: "wood" },
      { x: 918, y: GROUND_Y - 106, w: 22, h: 106, kind: "wood" },
    ],
  },
];

const ratingDetails = {
  king: {
    label: "王者 King",
    ceremony: "Crowned in One Strike",
    sigil: "♕",
    className: "rating-king",
  },
  expert: {
    label: "高手 Expert",
    ceremony: "A Skilled Smash",
    sigil: "★",
    className: "rating-expert",
  },
  noob: {
    label: "菜鸡 Noob",
    ceremony: "Brave Pig, Try Again",
    sigil: "!",
    className: "rating-noob",
  },
};

// Replace these generated Web Audio hooks with files in assets/audio/sfx when ready.
const soundHooks = {
  charge: null,
  chargeTick: null,
  launch: null,
  hit: null,
  success: null,
  button: null,
};

const state = {
  screen: "start",
  levelIndex: 0,
  attempts: 0,
  pig: createPig(),
  charging: false,
  chargeStart: 0,
  chargePower: 0,
  aimAngle: 38,
  pointerStart: { x: 0, y: 0 },
  launched: false,
  completing: false,
  failTimer: 0,
  shake: 0,
  hitStop: 0,
  targetFlash: 0,
  cameraX: 0,
  cameraY: 0,
  time: 0,
  muted: false,
  chargeParticleTimer: 0,
  chargeToneTimer: 0,
  trailTimer: 0,
  particles: [],
  shockwaves: [],
  floatingTexts: [],
  afterimages: [],
  lastTime: 0,
  audioContext: null,
};

function createPig() {
  return {
    x: 124,
    y: GROUND_Y - PIG_RADIUS,
    vx: 0,
    vy: 0,
    r: PIG_RADIUS,
    rotation: 0,
    squash: 0,
  };
}

function getLevel() {
  return levels[state.levelIndex];
}

function setScreen(screen) {
  state.screen = screen;
  startScreen.classList.toggle("is-active", screen === "start");
  gameScreen.classList.toggle("is-active", screen === "game");
  completeScreen.classList.toggle("is-active", screen === "complete");
}

function startGame(levelIndex = 0) {
  state.levelIndex = levelIndex;
  state.attempts = 0;
  state.completing = false;
  clearVisualEffects();
  resetPig();
  resetLevelBlocks();
  updateHud();
  setScreen("game");
  playSound("button");
}

function resetLevel() {
  state.attempts = 0;
  state.completing = false;
  clearVisualEffects();
  resetPig();
  resetLevelBlocks();
  updateHud();
  playSound("button");
}

function resetPig() {
  state.pig = createPig();
  state.charging = false;
  state.launched = false;
  state.failTimer = 0;
  state.chargePower = 0;
  state.aimAngle = 38;
  state.hitStop = 0;
  state.targetFlash = 0;
  state.cameraX = 0;
  state.cameraY = 0;
  state.chargeParticleTimer = 0;
  state.chargeToneTimer = 0;
  state.trailTimer = 0;
  state.afterimages = [];
  powerPanel.classList.remove("is-charging");
  canvasWrap.classList.remove("is-charging");
  setPowerPercent(0);
}

function clearVisualEffects() {
  state.shake = 0;
  state.targetFlash = 0;
  state.hitStop = 0;
  state.particles = [];
  state.shockwaves = [];
  state.floatingTexts = [];
  state.afterimages = [];
}

function resetLevelBlocks() {
  getLevel().blocks.forEach((block) => {
    block.broken = false;
  });
}

function updateHud() {
  levelLabel.textContent = `Level ${state.levelIndex + 1}`;
  levelName.textContent = getLevel().name;
  attemptCounter.textContent = state.attempts;
  muteButton.textContent = state.muted ? "Muted" : "Sound On";
  muteButton.setAttribute("aria-label", state.muted ? "Unmute sound" : "Mute sound");
  powerPanel.classList.toggle("is-charging", state.charging);
  canvasWrap.classList.toggle("is-charging", state.charging);
}

function beginCharge(event) {
  if (state.screen !== "game" || state.launched || state.completing) return;
  const point = getPointerPosition(event);
  state.pointerStart = point;
  state.charging = true;
  state.chargeStart = performance.now();
  state.chargePower = MIN_POWER;
  state.aimAngle = 38;
  state.pig.squash = 0.14;
  state.chargeParticleTimer = 0;
  state.chargeToneTimer = 0;
  spawnChargeBurst(10);
  updateHud();
  canvas.setPointerCapture?.(event.pointerId);
  playSound("charge");
}

function updateAim(event) {
  if (!state.charging) return;
  const point = getPointerPosition(event);
  const dragY = state.pointerStart.y - point.y;
  state.aimAngle = clamp(38 + dragY * 0.12, MIN_ANGLE, MAX_ANGLE);
}

function releaseLaunch(event) {
  if (!state.charging) return;
  updateAim(event);
  state.charging = false;
  state.launched = true;
  state.failTimer = 0;
  state.attempts += 1;
  updateHud();

  const radians = (state.aimAngle * Math.PI) / 180;
  state.pig.vx = Math.cos(radians) * state.chargePower;
  state.pig.vy = -Math.sin(radians) * state.chargePower;
  state.pig.squash = -0.18;
  state.shake = 4;
  state.cameraY = -5;
  spawnBurst(state.pig.x - 18, state.pig.y + 26, "#ffcf5f", 20);
  setPowerPercent(0);
  updateHud();
  playSound("launch");
}

function getPointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

function updateCharge() {
  if (!state.charging) return;
  const elapsed = performance.now() - state.chargeStart;
  const percent = clamp(elapsed / MAX_CHARGE_MS, 0, 1);
  state.chargePower = MIN_POWER + (MAX_POWER - MIN_POWER) * easeOutCubic(percent);
  state.pig.squash = 0.12 + Math.sin(performance.now() / 90) * 0.035;
  state.chargeParticleTimer -= 1 / 60;
  state.chargeToneTimer -= 1 / 60;
  if (state.chargeParticleTimer <= 0) {
    state.chargeParticleTimer = 0.045;
    spawnChargeBurst(2 + Math.floor(percent * 4));
  }
  if (state.chargeToneTimer <= 0 && percent > 0.18) {
    state.chargeToneTimer = 0.34;
    playSound("chargeTick");
  }
  setPowerPercent(percent);
}

function setPowerPercent(percent) {
  const display = Math.round(clamp(percent, 0, 1) * 100);
  powerFill.style.width = `${display}%`;
  powerValue.textContent = `${display}%`;
}

function updateGame(deltaSeconds) {
  state.time += deltaSeconds;
  updateCharge();
  updateParticles(deltaSeconds);
  updateShockwaves(deltaSeconds);
  updateFloatingTexts(deltaSeconds);
  updateAfterimages(deltaSeconds);
  state.shake = Math.max(0, state.shake - deltaSeconds * 18);
  state.targetFlash = Math.max(0, state.targetFlash - deltaSeconds * 2.8);
  state.cameraY *= 0.88;
  updateCamera(deltaSeconds);

  if (state.hitStop > 0) {
    state.hitStop -= deltaSeconds;
    return;
  }

  if (!state.launched || state.completing) {
    state.pig.squash *= 0.88;
    return;
  }

  const pig = state.pig;
  state.trailTimer -= deltaSeconds;
  if (state.trailTimer <= 0) {
    state.trailTimer = 0.035;
    spawnTrailParticle();
    addAfterimage();
  }

  pig.vy += GRAVITY * deltaSeconds;
  pig.x += pig.vx * deltaSeconds;
  pig.y += pig.vy * deltaSeconds;
  pig.rotation += pig.vx * deltaSeconds * 0.014;
  pig.squash *= 0.9;

  handleBlockHits();
  handleTargetHit();
  handleGroundAndMiss(deltaSeconds);
}

function handleBlockHits() {
  const level = getLevel();
  for (const block of level.blocks) {
    if (block.broken || !circleRectCollision(state.pig, block)) continue;
    block.broken = true;
    const damp = block.kind === "stone" ? 0.64 : 0.78;
    state.pig.vx *= damp;
    state.pig.vy *= block.kind === "stone" ? 0.58 : 0.72;
    state.pig.squash = 0.22;
    state.shake = block.kind === "stone" ? 10 : 7;
    spawnShockwave(block.x + block.w / 2, block.y + block.h / 2, block.kind === "stone" ? "#b7bdcf" : "#d99b57");
    spawnBurst(block.x + block.w / 2, block.y + block.h / 2, block.kind === "stone" ? "#b7bdcf" : "#d99b57", 18);
    playSound("hit");
  }
}

function handleTargetHit() {
  if (!circleRectCollision(state.pig, getLevel().target)) return;
  state.completing = true;
  state.launched = false;
  state.hitStop = 0.14;
  state.targetFlash = 1;
  state.shake = 24;
  state.cameraY = -9;
  spawnShockwave(state.pig.x, state.pig.y, "#ff5f98", 2.2);
  spawnBurst(state.pig.x, state.pig.y, "#ff5f98", 48);
  spawnBurst(state.pig.x, state.pig.y, "#ffe27a", 28);
  spawnFloatingText(state.pig.x + 18, state.pig.y - 34, state.attempts === 1 ? "PERFECT HIT!" : "SMASH!");
  playSound("hit");
  window.setTimeout(showCompleteScreen, 900);
}

function handleGroundAndMiss(deltaSeconds) {
  const pig = state.pig;
  if (pig.y + pig.r >= GROUND_Y) {
    pig.y = GROUND_Y - pig.r;
    if (Math.abs(pig.vy) > 80) {
      pig.vy = -Math.abs(pig.vy) * 0.28;
      pig.vx *= 0.76;
      pig.squash = 0.18;
      state.shake = Math.max(state.shake, 3);
      spawnBurst(pig.x, GROUND_Y - 8, "#8bd05d", 9);
    } else {
      pig.vy = 0;
      pig.vx *= 0.84;
      state.failTimer += deltaSeconds;
    }
  }

  const isSlow = Math.abs(pig.vx) < 26 && Math.abs(pig.vy) < 26;
  const outOfBounds = pig.x > WORLD_WIDTH + 90 || pig.x < -90 || pig.y > WORLD_HEIGHT + 90;
  if (outOfBounds || (isSlow && state.failTimer > 0.55)) {
    scheduleFailedAttemptReset();
  }
}

function scheduleFailedAttemptReset() {
  if (!state.launched || state.completing) return;
  state.launched = false;
  window.setTimeout(() => {
    if (state.screen === "game" && !state.completing) resetPig();
  }, 430);
}

function showCompleteScreen() {
  const rating = getRatingDetails(state.attempts);
  finalAttempts.textContent = state.attempts;
  ratingBadge.textContent = rating.label;
  ceremonyLine.textContent = rating.ceremony;
  completeSigil.textContent = rating.sigil;
  completeCard.classList.remove("rating-king", "rating-expert", "rating-noob");
  completeCard.classList.add(rating.className);
  nextLevelButton.hidden = state.levelIndex >= levels.length - 1;
  setScreen("complete");
  playSound("success");
}

function getRating(attempts) {
  if (attempts === 1) return "王者 King";
  if (attempts <= 3) return "高手 Expert";
  return "菜鸡 Noob";
}

function getRatingDetails(attempts) {
  if (attempts === 1) return ratingDetails.king;
  if (attempts <= 3) return ratingDetails.expert;
  return ratingDetails.noob;
}

function updateCamera(deltaSeconds) {
  const targetX = state.launched ? clamp((state.pig.x - 430) * 0.09, 0, CAMERA_MAX_X) : 0;
  state.cameraX += (targetX - state.cameraX) * Math.min(deltaSeconds * 4.5, 1);
}

function spawnBurst(x, y, color, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 260;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.48 + Math.random() * 0.3,
      maxLife: 0.78,
      radius: 3 + Math.random() * 6,
      color,
      drag: 0.98,
      gravity: 520,
    });
  }
}

function spawnChargeBurst(count) {
  const percent = clamp((state.chargePower - MIN_POWER) / (MAX_POWER - MIN_POWER), 0, 1);
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 38 + Math.random() * 34 + percent * 20;
    const speed = 28 + Math.random() * 54 + percent * 80;
    state.particles.push({
      x: state.pig.x + Math.cos(angle) * distance,
      y: state.pig.y + Math.sin(angle) * distance,
      vx: -Math.cos(angle) * speed,
      vy: -Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.22,
      maxLife: 0.58,
      radius: 2 + Math.random() * 3.5,
      color: Math.random() > 0.45 ? "#ffe27a" : "#ff68a5",
      drag: 0.94,
      gravity: -70,
    });
  }
}

function spawnTrailParticle() {
  const pig = state.pig;
  state.particles.push({
    x: pig.x - Math.sign(pig.vx || 1) * (PIG_RADIUS * 0.55),
    y: pig.y + 6 + (Math.random() - 0.5) * 16,
    vx: -pig.vx * 0.1 + (Math.random() - 0.5) * 35,
    vy: -pig.vy * 0.08 + (Math.random() - 0.5) * 28,
    life: 0.42,
    maxLife: 0.42,
    radius: 8 + Math.random() * 10,
    color: Math.random() > 0.5 ? "#ff8ab6" : "#8adfff",
    drag: 0.92,
    gravity: 40,
  });
}

function spawnShockwave(x, y, color, scale = 1) {
  state.shockwaves.push({
    x,
    y,
    color,
    radius: 18,
    maxRadius: 86 * scale,
    life: 0.42,
    maxLife: 0.42,
  });
}

function spawnFloatingText(x, y, text) {
  state.floatingTexts.push({
    x,
    y,
    text,
    life: 0.95,
    maxLife: 0.95,
  });
}

function addAfterimage() {
  state.afterimages.push({
    x: state.pig.x,
    y: state.pig.y,
    rotation: state.pig.rotation,
    squash: state.pig.squash,
    life: 0.22,
    maxLife: 0.22,
  });
  if (state.afterimages.length > 8) state.afterimages.shift();
}

function updateParticles(deltaSeconds) {
  state.particles = state.particles.filter((particle) => {
    particle.life -= deltaSeconds;
    particle.vx *= particle.drag ?? 0.98;
    particle.vy *= particle.drag ?? 0.98;
    particle.vy += (particle.gravity ?? 520) * deltaSeconds;
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    return particle.life > 0;
  });
}

function updateShockwaves(deltaSeconds) {
  state.shockwaves = state.shockwaves.filter((shockwave) => {
    shockwave.life -= deltaSeconds;
    const progress = 1 - clamp(shockwave.life / shockwave.maxLife, 0, 1);
    shockwave.radius = shockwave.maxRadius * easeOutCubic(progress);
    return shockwave.life > 0;
  });
}

function updateFloatingTexts(deltaSeconds) {
  state.floatingTexts = state.floatingTexts.filter((text) => {
    text.life -= deltaSeconds;
    text.y -= 44 * deltaSeconds;
    return text.life > 0;
  });
}

function updateAfterimages(deltaSeconds) {
  state.afterimages = state.afterimages.filter((afterimage) => {
    afterimage.life -= deltaSeconds;
    return afterimage.life > 0;
  });
}

function draw() {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawBackground();

  ctx.save();
  if (state.shake > 0) {
    const amount = state.shake;
    ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
  }
  ctx.translate(-state.cameraX, state.cameraY);

  drawLevel();
  drawAimGuide();
  drawShockwaves();
  drawParticles();
  drawPig();
  drawFloatingTexts();
  drawForeground();
  ctx.restore();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, "#8fdcff");
  sky.addColorStop(0.48, "#e9f8ff");
  sky.addColorStop(1, "#fff1bd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  drawSunRays();
  drawFloatingRunes(0.16, "#ffffff", 0.42);

  drawCloud(wrapX(138 - state.cameraX * 0.12 + state.time * 7, -160, 1160), 94, 0.92);
  drawCloud(wrapX(426 - state.cameraX * 0.1 + state.time * 4.4, -160, 1160), 72, 0.7);
  drawCloud(wrapX(780 - state.cameraX * 0.14 + state.time * 5.5, -160, 1160), 118, 0.82);
  drawCloud(wrapX(980 - state.cameraX * 0.08 + state.time * 3.6, -160, 1160), 58, 0.58);

  ctx.save();
  ctx.translate(-state.cameraX * 0.18, 0);
  ctx.fillStyle = "#d2eab2";
  drawHill(-170, GROUND_Y + 26, 450, 142);
  ctx.fillStyle = "#b9e79b";
  drawHill(170, GROUND_Y + 30, 520, 166);
  ctx.fillStyle = "#c9eca9";
  drawHill(640, GROUND_Y + 24, 520, 146);
  ctx.restore();

  ctx.save();
  ctx.translate(-state.cameraX * 0.36, 0);
  ctx.fillStyle = "#9bdd83";
  drawHill(-120, GROUND_Y + 20, 430, 118);
  ctx.fillStyle = "#87d86f";
  drawHill(290, GROUND_Y + 28, 520, 144);
  ctx.fillStyle = "#9ee18b";
  drawHill(720, GROUND_Y + 18, 440, 120);
  ctx.restore();

  ctx.fillStyle = "#7fcb5e";
  ctx.fillRect(-80, GROUND_Y, WORLD_WIDTH + 160, WORLD_HEIGHT - GROUND_Y);
  const groundGlow = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
  groundGlow.addColorStop(0, "rgba(255, 244, 185, 0.55)");
  groundGlow.addColorStop(1, "rgba(87, 171, 78, 0.08)");
  ctx.fillStyle = groundGlow;
  ctx.fillRect(-80, GROUND_Y, WORLD_WIDTH + 160, WORLD_HEIGHT - GROUND_Y);
  ctx.fillStyle = "#66b84d";
  ctx.fillRect(-80, GROUND_Y, WORLD_WIDTH + 160, 16);

  drawFloatingRunes(0.7, "#ff8ab6", 0.22);

  ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
  for (let x = -40; x < WORLD_WIDTH + 80; x += 58) {
    ctx.beginPath();
    ctx.ellipse(x - state.cameraX * 0.65, GROUND_Y + 30, 18, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSunRays() {
  ctx.save();
  ctx.translate(824, 82);
  const pulse = 1 + Math.sin(state.time * 1.2) * 0.035;
  ctx.scale(pulse, pulse);
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 210);
  glow.addColorStop(0, "rgba(255, 240, 146, 0.86)");
  glow.addColorStop(0.32, "rgba(255, 218, 122, 0.34)");
  glow.addColorStop(1, "rgba(255, 218, 122, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 2;
  for (let index = 0; index < 18; index += 1) {
    const angle = index * 0.72 + state.time * 0.08;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 58, Math.sin(angle) * 58);
    ctx.lineTo(Math.cos(angle) * 168, Math.sin(angle) * 168);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloatingRunes(depth, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let index = 0; index < 16; index += 1) {
    const baseX = (index * 137 + 80) % 1060;
    const x = wrapX(baseX - state.cameraX * depth + Math.sin(state.time * 0.55 + index) * 14, -60, 1060);
    const y = 78 + ((index * 59) % 270) + Math.sin(state.time * 0.8 + index * 0.6) * 8;
    const size = 5 + (index % 4) * 2.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.time * 0.35 + index);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawShockwaves() {
  for (const shockwave of state.shockwaves) {
    const alpha = clamp(shockwave.life / shockwave.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = shockwave.color;
    ctx.lineWidth = 6 * alpha;
    ctx.beginPath();
    ctx.arc(shockwave.x, shockwave.y, shockwave.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.lineWidth = 2 * alpha;
    ctx.beginPath();
    ctx.arc(shockwave.x, shockwave.y, shockwave.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFloatingTexts() {
  for (const text of state.floatingTexts) {
    const progress = 1 - clamp(text.life / text.maxLife, 0, 1);
    const alpha = clamp(text.life / text.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(text.x, text.y);
    ctx.scale(1 + Math.sin(progress * Math.PI) * 0.18, 1 + Math.sin(progress * Math.PI) * 0.18);
    ctx.font = "900 34px Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(94, 43, 79, 0.56)";
    ctx.strokeText(text.text, 0, 0);
    ctx.fillStyle = "#fff4a8";
    ctx.fillText(text.text, 0, 0);
    ctx.restore();
  }
}

function drawForeground() {
  ctx.save();
  ctx.translate(-state.cameraX * 0.22, 0);
  ctx.fillStyle = "rgba(66, 139, 65, 0.18)";
  for (let x = -30; x < WORLD_WIDTH + 120; x += 30) {
    const height = 16 + ((x * 7) % 13);
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 58, 5, height, -0.24, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function wrapX(value, min, max) {
  const span = max - min;
  return ((((value - min) % span) + span) % span) + min;
}

function drawCloud(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
  ctx.beginPath();
  ctx.arc(0, 18, 28, 0, Math.PI * 2);
  ctx.arc(34, 8, 36, 0, Math.PI * 2);
  ctx.arc(72, 18, 30, 0, Math.PI * 2);
  ctx.arc(38, 30, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHill(x, y, width, height) {
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y, width / 2, height, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawLevel() {
  const level = getLevel();
  drawLaunchPad();

  for (const block of level.blocks) {
    if (!block.broken) drawBlock(block);
  }

  drawTarget(level.target);
}

function drawLaunchPad() {
  const chargePercent = state.charging ? clamp((state.chargePower - MIN_POWER) / (MAX_POWER - MIN_POWER), 0, 1) : 0;
  const pulse = state.charging ? 1 + Math.sin(state.time * 14) * 0.08 + chargePercent * 0.16 : 1;
  ctx.save();
  ctx.translate(132, GROUND_Y - 13);
  ctx.scale(pulse, 1);
  if (state.charging) {
    const glow = ctx.createRadialGradient(0, -8, 8, 0, -8, 96 + chargePercent * 44);
    glow.addColorStop(0, "rgba(255, 220, 99, 0.42)");
    glow.addColorStop(1, "rgba(255, 107, 160, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -8, 126, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawObjectShadow(132, GROUND_Y - 4, 128, 18, 0.3);
  ctx.fillStyle = "#d99259";
  roundRect(74, GROUND_Y - 18, 116, 22, 11);
  ctx.fill();
  ctx.fillStyle = "#bb7440";
  roundRect(86, GROUND_Y - 30, 92, 18, 9);
  ctx.fill();
  ctx.strokeStyle = state.charging ? "rgba(255, 239, 162, 0.92)" : "rgba(255, 255, 255, 0.36)";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawBlock(block) {
  const fill = block.kind === "hay" ? "#f1c85b" : "#c98a50";
  const stroke = block.kind === "hay" ? "#c89b2f" : block.kind === "stone" ? "#7e879e" : "#9a5e31";
  const blockFill = block.kind === "stone" ? "#aeb8cb" : fill;
  drawObjectShadow(block.x + block.w / 2, block.y + block.h + 4, block.w * 0.92, 16, 0.23);
  const blockGradient = ctx.createLinearGradient(block.x, block.y, block.x, block.y + block.h);
  blockGradient.addColorStop(0, lighten(blockFill, 0.16));
  blockGradient.addColorStop(1, blockFill);
  ctx.fillStyle = blockGradient;
  roundRect(block.x, block.y, block.w, block.h, 7);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(block.x + 10, block.y + block.h * 0.28);
  ctx.lineTo(block.x + block.w - 10, block.y + block.h * 0.28);
  ctx.moveTo(block.x + 10, block.y + block.h * 0.68);
  ctx.lineTo(block.x + block.w - 10, block.y + block.h * 0.68);
  ctx.stroke();
}

function drawTarget(target) {
  ctx.save();
  ctx.translate(target.x + target.w / 2, target.y + target.h / 2);
  drawObjectShadow(0, target.h / 2 + 10, target.w * 1.2, 18, 0.28);
  if (state.targetFlash > 0) {
    const flash = ctx.createRadialGradient(0, 0, 4, 0, 0, 130);
    flash.addColorStop(0, `rgba(255, 255, 255, ${state.targetFlash * 0.76})`);
    flash.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = flash;
    ctx.beginPath();
    ctx.arc(0, 0, 130, 0, Math.PI * 2);
    ctx.fill();
  }
  const wobble = state.targetFlash > 0 ? Math.sin(state.time * 70) * state.targetFlash * 0.05 : 0;
  ctx.rotate(wobble);
  const targetGradient = ctx.createLinearGradient(0, -target.h / 2, 0, target.h / 2);
  targetGradient.addColorStop(0, "#fffdf0");
  targetGradient.addColorStop(1, "#ffe7ac");
  ctx.fillStyle = targetGradient;
  roundRect(-target.w / 2, -target.h / 2, target.w, target.h, 11);
  ctx.fill();
  ctx.strokeStyle = "#db745a";
  ctx.lineWidth = 5;
  ctx.stroke();

  const radius = Math.min(target.w, target.h) * 0.34;
  ctx.fillStyle = "#ff7b68";
  ctx.beginPath();
  ctx.arc(0, -4, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(0, -4, radius * 0.64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#eb4f8d";
  ctx.beginPath();
  ctx.arc(0, -4, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAimGuide() {
  if (!state.charging) return;
  const pig = state.pig;
  const radians = (state.aimAngle * Math.PI) / 180;
  const powerPercent = (state.chargePower - MIN_POWER) / (MAX_POWER - MIN_POWER);
  const velocityX = Math.cos(radians) * state.chargePower;
  const velocityY = -Math.sin(radians) * state.chargePower;

  ctx.save();
  ctx.shadowColor = "rgba(255, 82, 150, 0.72)";
  ctx.shadowBlur = 18 + powerPercent * 18;
  ctx.lineCap = "round";
  for (let step = 1; step <= 18; step += 1) {
    const t = step * 0.082;
    const x = pig.x + velocityX * t;
    const y = pig.y + velocityY * t + 0.5 * GRAVITY * t * t;
    if (y > GROUND_Y + 14) break;
    const alpha = 1 - step / 22;
    ctx.fillStyle = `rgba(255, 244, 168, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, 5 + powerPercent * 4 * alpha, 0, Math.PI * 2);
    ctx.fill();
  }

  const guideLength = 86 + powerPercent * 104;
  const endX = pig.x + Math.cos(radians) * guideLength;
  const endY = pig.y - Math.sin(radians) * guideLength;
  const guideGradient = ctx.createLinearGradient(pig.x, pig.y, endX, endY);
  guideGradient.addColorStop(0, "rgba(255, 255, 255, 0.15)");
  guideGradient.addColorStop(0.35, "rgba(255, 226, 122, 0.9)");
  guideGradient.addColorStop(1, "rgba(255, 93, 153, 0.8)");
  ctx.strokeStyle = guideGradient;
  ctx.lineWidth = 7 + powerPercent * 5;
  ctx.beginPath();
  ctx.moveTo(pig.x, pig.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.arc(endX, endY, 8 + powerPercent * 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPig() {
  for (const afterimage of state.afterimages) {
    const alpha = clamp(afterimage.life / afterimage.maxLife, 0, 1) * 0.34;
    drawPigBody(afterimage.x, afterimage.y, afterimage.rotation, afterimage.squash, alpha, true);
  }

  const pig = state.pig;
  drawObjectShadow(pig.x + 6, GROUND_Y + 6, 64, 15, pig.y > GROUND_Y - 60 ? 0.27 : 0.12);

  if (state.charging) {
    const percent = clamp((state.chargePower - MIN_POWER) / (MAX_POWER - MIN_POWER), 0, 1);
    const pulse = 1 + Math.sin(state.time * 13) * 0.08;
    ctx.save();
    ctx.translate(pig.x, pig.y);
    const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, 82 + percent * 38);
    aura.addColorStop(0, `rgba(255, 245, 172, ${0.24 + percent * 0.2})`);
    aura.addColorStop(0.5, "rgba(255, 112, 169, 0.22)");
    aura.addColorStop(1, "rgba(255, 112, 169, 0)");
    ctx.scale(pulse, pulse);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPigBody(pig.x, pig.y, pig.rotation, pig.squash, 1, false);
}

function drawPigBody(x, y, rotation, squash, alpha, ghost) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);

  const stretchX = 1 + squash;
  const stretchY = 1 - squash * 0.55;
  ctx.scale(stretchX, stretchY);

  if (ghost) {
    ctx.shadowColor = "rgba(255, 142, 191, 0.7)";
    ctx.shadowBlur = 18;
  }

  ctx.fillStyle = ghost ? "#ffc6d8" : "#ff91b3";
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.quadraticCurveTo(-28, -50, -3, -36);
  ctx.quadraticCurveTo(-12, -20, -18, -22);
  ctx.moveTo(18, -22);
  ctx.quadraticCurveTo(28, -50, 3, -36);
  ctx.quadraticCurveTo(12, -20, 18, -22);
  ctx.fill();

  const bodyGradient = ctx.createRadialGradient(-11, -15, 6, 4, 8, 42);
  bodyGradient.addColorStop(0, ghost ? "#ffe1ea" : "#ffb5ca");
  bodyGradient.addColorStop(0.52, ghost ? "#ff9fbe" : "#ff78a8");
  bodyGradient.addColorStop(1, ghost ? "#ff6aa0" : "#e95191");
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.arc(0, 0, PIG_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.beginPath();
  ctx.arc(-7, -10, PIG_RADIUS * 0.84, 3.45, 5.3);
  ctx.lineTo(0, 0);
  ctx.fill();

  ctx.fillStyle = ghost ? "rgba(51, 37, 58, 0.52)" : "#33253a";
  ctx.beginPath();
  ctx.arc(-10, -7, 3.9, 0, Math.PI * 2);
  ctx.arc(10, -7, 3.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ghost ? "#ffe3ec" : "#ffd0de";
  roundRect(-14, 3, 28, 18, 9);
  ctx.fill();

  ctx.fillStyle = ghost ? "rgba(216, 77, 132, 0.62)" : "#d84d84";
  ctx.beginPath();
  ctx.arc(-5, 12, 2.6, 0, Math.PI * 2);
  ctx.arc(5, 12, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
  ctx.beginPath();
  ctx.arc(-12, -17, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const particle of state.particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    const size = particle.radius * (0.65 + alpha * 0.45);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function circleRectCollision(circle, rect) {
  const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
  const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy <= circle.r * circle.r;
}

function roundRect(x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawObjectShadow(x, y, width, height, alpha) {
  ctx.save();
  ctx.fillStyle = `rgba(61, 41, 54, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, width / 2, height / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function lighten(hex, amount) {
  const value = hex.replace("#", "");
  const r = Math.round(Math.min(255, parseInt(value.slice(0, 2), 16) + 255 * amount));
  const g = Math.round(Math.min(255, parseInt(value.slice(2, 4), 16) + 255 * amount));
  const b = Math.round(Math.min(255, parseInt(value.slice(4, 6), 16) + 255 * amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function playSound(name) {
  if (state.muted) return;
  const hook = soundHooks[name];
  if (hook) {
    hook.currentTime = 0;
    hook.play();
    return;
  }

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  state.audioContext ??= new AudioContext();
  const audio = state.audioContext;
  audio.resume?.().catch?.(() => {});

  const patterns = {
    charge: [
      { start: 170, end: 310, type: "sine", volume: 0.035, duration: 0.18, delay: 0 },
      { start: 340, end: 560, type: "triangle", volume: 0.018, duration: 0.16, delay: 0.03 },
    ],
    chargeTick: [{ start: 440, end: 620, type: "sine", volume: 0.022, duration: 0.08, delay: 0 }],
    launch: [
      { start: 240, end: 88, type: "sawtooth", volume: 0.075, duration: 0.2, delay: 0 },
      { start: 520, end: 220, type: "triangle", volume: 0.035, duration: 0.14, delay: 0.03 },
    ],
    hit: [
      { start: 86, end: 43, type: "square", volume: 0.07, duration: 0.13, delay: 0 },
      { start: 640, end: 160, type: "sawtooth", volume: 0.035, duration: 0.16, delay: 0.02 },
      { start: 1200, end: 520, type: "triangle", volume: 0.026, duration: 0.1, delay: 0.04 },
    ],
    success: [
      { start: 392, end: 523, type: "sine", volume: 0.055, duration: 0.18, delay: 0 },
      { start: 523, end: 659, type: "sine", volume: 0.055, duration: 0.2, delay: 0.12 },
      { start: 659, end: 880, type: "triangle", volume: 0.062, duration: 0.26, delay: 0.26 },
    ],
    button: [{ start: 520, end: 680, type: "sine", volume: 0.045, duration: 0.08, delay: 0 }],
  }[name];

  if (!patterns) return;
  patterns.forEach((settings) => playTone(audio, settings));
}

function playTone(audio, settings) {
  const now = audio.currentTime + settings.delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = settings.type;
  oscillator.frequency.setValueAtTime(settings.start, now);
  oscillator.frequency.exponentialRampToValueAtTime(settings.end, now + settings.duration);
  gain.gain.setValueAtTime(settings.volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + settings.duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + settings.duration);
}

function toggleMute() {
  state.muted = !state.muted;
  updateHud();
  if (!state.muted) playSound("button");
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WORLD_WIDTH * dpr;
  canvas.height = WORLD_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function gameLoop(timestamp) {
  const deltaSeconds = Math.min((timestamp - state.lastTime) / 1000 || 0, 0.033);
  state.lastTime = timestamp;
  updateGame(deltaSeconds);
  draw();
  window.requestAnimationFrame(gameLoop);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function easeOutCubic(value) {
  return 1 - Math.pow(1 - value, 3);
}

startButton.addEventListener("click", () => startGame(0));
resetButton.addEventListener("click", resetLevel);
muteButton.addEventListener("click", toggleMute);
playAgainButton.addEventListener("click", () => startGame(state.levelIndex));
nextLevelButton.addEventListener("click", () => startGame(state.levelIndex + 1));
canvas.addEventListener("pointerdown", beginCharge);
canvas.addEventListener("pointermove", updateAim);
canvas.addEventListener("pointerup", releaseLaunch);
canvas.addEventListener("pointercancel", releaseLaunch);
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
updateHud();
window.requestAnimationFrame(gameLoop);
