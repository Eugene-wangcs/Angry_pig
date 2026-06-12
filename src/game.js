const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const startScreen = document.querySelector("#startScreen");
const gameScreen = document.querySelector("#gameScreen");
const completeScreen = document.querySelector("#completeScreen");
const startButton = document.querySelector("#startButton");
const resetButton = document.querySelector("#resetButton");
const playAgainButton = document.querySelector("#playAgainButton");
const nextLevelButton = document.querySelector("#nextLevelButton");
const levelLabel = document.querySelector("#levelLabel");
const levelName = document.querySelector("#levelName");
const attemptCounter = document.querySelector("#attemptCounter");
const finalAttempts = document.querySelector("#finalAttempts");
const ratingBadge = document.querySelector("#ratingBadge");
const powerFill = document.querySelector("#powerFill");
const powerValue = document.querySelector("#powerValue");

const WORLD_WIDTH = 1000;
const WORLD_HEIGHT = 560;
const GROUND_Y = 480;
const PIG_RADIUS = 31;
const MAX_CHARGE_MS = 1400;
const MIN_POWER = 310;
const MAX_POWER = 760;
const MIN_ANGLE = 21;
const MAX_ANGLE = 63;
const GRAVITY = 980;

const levels = [
  {
    name: "Warm-up Wallop",
    target: { x: 455, y: GROUND_Y - 90, w: 82, h: 90 },
    blocks: [],
  },
  {
    name: "Long Meadow Shot",
    target: { x: 735, y: GROUND_Y - 90, w: 76, h: 90 },
    blocks: [{ x: 665, y: GROUND_Y - 30, w: 82, h: 30, kind: "hay" }],
  },
  {
    name: "Blocky Barn Guard",
    target: { x: 820, y: GROUND_Y - 84, w: 76, h: 84 },
    blocks: [
      { x: 748, y: GROUND_Y - 92, w: 26, h: 92, kind: "wood" },
      { x: 780, y: GROUND_Y - 118, w: 96, h: 22, kind: "wood" },
      { x: 902, y: GROUND_Y - 96, w: 24, h: 96, kind: "wood" },
    ],
  },
];

// Replace these generated Web Audio hooks with files in assets/audio/sfx when ready.
const soundHooks = {
  charge: null,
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
  particles: [],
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
  resetPig();
  resetLevelBlocks();
  updateHud();
  setScreen("game");
  playSound("button");
}

function resetLevel() {
  state.attempts = 0;
  state.completing = false;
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
  setPowerPercent(0);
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
  state.shake = 2;
  setPowerPercent(0);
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
  setPowerPercent(percent);
}

function setPowerPercent(percent) {
  const display = Math.round(clamp(percent, 0, 1) * 100);
  powerFill.style.width = `${display}%`;
  powerValue.textContent = `${display}%`;
}

function updateGame(deltaSeconds) {
  updateCharge();
  updateParticles(deltaSeconds);
  state.shake = Math.max(0, state.shake - deltaSeconds * 18);

  if (!state.launched || state.completing) {
    state.pig.squash *= 0.88;
    return;
  }

  const pig = state.pig;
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
    state.pig.vx *= 0.78;
    state.pig.vy *= 0.72;
    state.pig.squash = 0.22;
    state.shake = 7;
    spawnBurst(block.x + block.w / 2, block.y + block.h / 2, "#d99b57", 15);
    playSound("hit");
  }
}

function handleTargetHit() {
  if (!circleRectCollision(state.pig, getLevel().target)) return;
  state.completing = true;
  state.launched = false;
  state.shake = 12;
  spawnBurst(state.pig.x, state.pig.y, "#ff5f98", 34);
  playSound("hit");
  window.setTimeout(showCompleteScreen, 650);
}

function handleGroundAndMiss(deltaSeconds) {
  const pig = state.pig;
  if (pig.y + pig.r >= GROUND_Y) {
    pig.y = GROUND_Y - pig.r;
    if (Math.abs(pig.vy) > 80) {
      pig.vy = -Math.abs(pig.vy) * 0.28;
      pig.vx *= 0.76;
      pig.squash = 0.18;
      spawnBurst(pig.x, GROUND_Y - 8, "#8bd05d", 7);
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
  finalAttempts.textContent = state.attempts;
  ratingBadge.textContent = getRating(state.attempts);
  nextLevelButton.hidden = state.levelIndex >= levels.length - 1;
  setScreen("complete");
  playSound("success");
}

function getRating(attempts) {
  if (attempts === 1) return "王者 King";
  if (attempts <= 3) return "高手 Expert";
  return "菜鸡 Noob";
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
    });
  }
}

function updateParticles(deltaSeconds) {
  state.particles = state.particles.filter((particle) => {
    particle.life -= deltaSeconds;
    particle.vy += 520 * deltaSeconds;
    particle.x += particle.vx * deltaSeconds;
    particle.y += particle.vy * deltaSeconds;
    return particle.life > 0;
  });
}

function draw() {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.save();

  if (state.shake > 0) {
    const amount = state.shake;
    ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
  }

  drawBackground();
  drawLevel();
  drawAimGuide();
  drawPig();
  drawParticles();
  ctx.restore();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, "#9addff");
  sky.addColorStop(1, "#dff6ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  drawCloud(138, 94, 0.92);
  drawCloud(426, 72, 0.7);
  drawCloud(780, 118, 0.82);

  ctx.fillStyle = "#b8e8a0";
  drawHill(-80, GROUND_Y + 10, 340, 132);
  ctx.fillStyle = "#9fdd86";
  drawHill(220, GROUND_Y + 16, 430, 154);
  ctx.fillStyle = "#b7e7a2";
  drawHill(650, GROUND_Y + 12, 430, 138);

  ctx.fillStyle = "#82cf61";
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
  ctx.fillStyle = "#6fbd51";
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 14);

  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  for (let x = 20; x < WORLD_WIDTH; x += 58) {
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 30, 18, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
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
  ctx.fillStyle = "#d99259";
  roundRect(74, GROUND_Y - 18, 116, 22, 11);
  ctx.fill();
  ctx.fillStyle = "#bb7440";
  roundRect(86, GROUND_Y - 30, 92, 18, 9);
  ctx.fill();
}

function drawBlock(block) {
  const fill = block.kind === "hay" ? "#f1c85b" : "#c98a50";
  const stroke = block.kind === "hay" ? "#c89b2f" : "#9a5e31";
  ctx.fillStyle = fill;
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
  ctx.fillStyle = "#fff7d6";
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
  const guideLength = 78 + powerPercent * 80;
  const endX = pig.x + Math.cos(radians) * guideLength;
  const endY = pig.y - Math.sin(radians) * guideLength;

  ctx.save();
  ctx.strokeStyle = "rgba(255, 80, 145, 0.72)";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pig.x, pig.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 80, 145, 0.9)";
  ctx.beginPath();
  ctx.arc(endX, endY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPig() {
  const pig = state.pig;
  ctx.save();
  ctx.translate(pig.x, pig.y);
  ctx.rotate(pig.rotation);

  const stretchX = 1 + pig.squash;
  const stretchY = 1 - pig.squash * 0.55;
  ctx.scale(stretchX, stretchY);

  ctx.fillStyle = "rgba(108, 55, 67, 0.18)";
  ctx.beginPath();
  ctx.ellipse(8, PIG_RADIUS + 10, 35, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ff91b3";
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.quadraticCurveTo(-28, -50, -3, -36);
  ctx.quadraticCurveTo(-12, -20, -18, -22);
  ctx.moveTo(18, -22);
  ctx.quadraticCurveTo(28, -50, 3, -36);
  ctx.quadraticCurveTo(12, -20, 18, -22);
  ctx.fill();

  ctx.fillStyle = "#ff78a8";
  ctx.beginPath();
  ctx.arc(0, 0, PIG_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(232, 70, 131, 0.28)";
  ctx.beginPath();
  ctx.arc(10, 6, PIG_RADIUS * 0.9, -0.5, 1.45);
  ctx.lineTo(0, 0);
  ctx.fill();

  ctx.fillStyle = "#33253a";
  ctx.beginPath();
  ctx.arc(-10, -7, 3.9, 0, Math.PI * 2);
  ctx.arc(10, -7, 3.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffd0de";
  roundRect(-14, 3, 28, 18, 9);
  ctx.fill();

  ctx.fillStyle = "#d84d84";
  ctx.beginPath();
  ctx.arc(-5, 12, 2.6, 0, Math.PI * 2);
  ctx.arc(5, 12, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
  ctx.beginPath();
  ctx.arc(-12, -17, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles() {
  for (const particle of state.particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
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

function playSound(name) {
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
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  const settings = {
    charge: { start: 220, end: 360, type: "sine", volume: 0.035, duration: 0.12 },
    launch: { start: 180, end: 88, type: "triangle", volume: 0.08, duration: 0.18 },
    hit: { start: 96, end: 54, type: "square", volume: 0.055, duration: 0.11 },
    success: { start: 420, end: 720, type: "sine", volume: 0.08, duration: 0.28 },
    button: { start: 520, end: 640, type: "sine", volume: 0.045, duration: 0.08 },
  }[name];

  if (!settings) return;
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
