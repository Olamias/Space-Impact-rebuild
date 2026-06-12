const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const startButton = document.getElementById("start-button");

const state = {
  running: false,
  gameOver: false,
  victory: false,
  paused: false,
  time: 0,
  score: 0,
  distance: 0,
  waveIndex: 0,
  pendingBoss: false,
  bossSpawned: false,
  flashTime: 0,
  message: "",
  starsFar: [],
  starsNear: [],
  bullets: [],
  enemyBullets: [],
  enemies: [],
  particles: [],
  pickups: [],
  keys: new Set(),
};

const player = {
  x: 120,
  y: canvas.height / 2,
  width: 42,
  height: 22,
  speed: 285,
  fireCooldown: 0,
  fireRate: 0.16,
  projectileSpeed: 530,
  weaponLevel: 1,
  lives: 3,
  maxHealth: 100,
  health: 100,
  invulnerable: 0,
};

const wavePlan = [
  { distance: 220, label: "Raiders incoming", count: 6, kind: "drone" },
  { distance: 700, label: "Interceptor squad", count: 8, kind: "zigzag" },
  { distance: 1280, label: "Heavy carriers", count: 5, kind: "tank" },
  { distance: 1800, label: "Mixed formation", count: 10, kind: "mixed" },
];

function resetGame() {
  state.running = true;
  state.gameOver = false;
  state.victory = false;
  state.paused = false;
  state.time = 0;
  state.score = 0;
  state.distance = 0;
  state.waveIndex = 0;
  state.pendingBoss = false;
  state.bossSpawned = false;
  state.flashTime = 0;
  state.message = "Entering hostile space";
  state.bullets = [];
  state.enemyBullets = [];
  state.enemies = [];
  state.particles = [];
  state.pickups = [];
  player.x = 120;
  player.y = canvas.height / 2;
  player.fireCooldown = 0;
  player.weaponLevel = 1;
  player.lives = 3;
  player.maxHealth = 100;
  player.health = 100;
  player.invulnerable = 0;
  buildStars();
  hideOverlay();
}

function buildStars() {
  state.starsFar = Array.from({ length: 70 }, () => makeStar(0.2, 1.3));
  state.starsNear = Array.from({ length: 36 }, () => makeStar(0.7, 2.5));
}

function makeStar(speedFactor, size) {
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    speedFactor,
    size: Math.random() * size + 0.5,
    alpha: Math.random() * 0.6 + 0.2,
  };
}

function showOverlay(title, text, buttonText) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function intersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function spawnPlayerShots() {
  const baseY = player.y + player.height / 2;
  const shots = [];
  if (player.weaponLevel === 1) {
    shots.push({ x: player.x + player.width, y: baseY, vx: player.projectileSpeed, vy: 0, width: 16, height: 4, damage: 12, color: "#8df2ff" });
  } else if (player.weaponLevel === 2) {
    shots.push({ x: player.x + player.width, y: baseY - 5, vx: player.projectileSpeed, vy: -40, width: 16, height: 4, damage: 12, color: "#8df2ff" });
    shots.push({ x: player.x + player.width, y: baseY + 5, vx: player.projectileSpeed, vy: 40, width: 16, height: 4, damage: 12, color: "#7aa2ff" });
  } else {
    shots.push({ x: player.x + player.width, y: baseY, vx: player.projectileSpeed + 40, vy: 0, width: 18, height: 5, damage: 15, color: "#c58dff" });
    shots.push({ x: player.x + player.width - 2, y: baseY - 10, vx: player.projectileSpeed, vy: -90, width: 14, height: 4, damage: 10, color: "#8df2ff" });
    shots.push({ x: player.x + player.width - 2, y: baseY + 10, vx: player.projectileSpeed, vy: 90, width: 14, height: 4, damage: 10, color: "#8df2ff" });
  }
  state.bullets.push(...shots);
}

function spawnWave(wave) {
  state.message = wave.label;
  for (let i = 0; i < wave.count; i += 1) {
    const gap = 70 + Math.random() * 55;
    const y = 50 + Math.random() * (canvas.height - 100);
    let enemy;
    const kind = wave.kind === "mixed"
      ? ["drone", "zigzag", "tank"][Math.floor(Math.random() * 3)]
      : wave.kind;

    if (kind === "drone") {
      enemy = {
        kind,
        x: canvas.width + i * gap,
        y,
        width: 34,
        height: 18,
        health: 22,
        maxHealth: 22,
        speed: 170 + Math.random() * 30,
        score: 120,
        fireCooldown: 1.2 + Math.random() * 1.1,
      };
    } else if (kind === "zigzag") {
      enemy = {
        kind,
        x: canvas.width + i * gap,
        y,
        width: 30,
        height: 20,
        health: 20,
        maxHealth: 20,
        speed: 210,
        score: 160,
        phase: Math.random() * Math.PI * 2,
        amplitude: 55 + Math.random() * 18,
        fireCooldown: 1.7 + Math.random() * 0.8,
      };
    } else {
      enemy = {
        kind,
        x: canvas.width + i * (gap + 35),
        y: clamp(y, 40, canvas.height - 70),
        width: 54,
        height: 28,
        health: 52,
        maxHealth: 52,
        speed: 110,
        score: 300,
        fireCooldown: 1 + Math.random() * 0.7,
      };
    }
    state.enemies.push(enemy);
  }
}

function spawnBoss() {
  state.bossSpawned = true;
  state.message = "Boss approaching";
  state.enemies.push({
    kind: "boss",
    x: canvas.width + 120,
    y: 150,
    width: 190,
    height: 120,
    health: 520,
    maxHealth: 520,
    speed: 62,
    score: 3000,
    fireCooldown: 0.6,
    phase: 0,
    anchorX: canvas.width - 250,
  });
}

function spawnPickup(x, y) {
  state.pickups.push({
    x,
    y,
    width: 18,
    height: 18,
    speed: 130,
    bob: Math.random() * Math.PI * 2,
  });
}

function burst(x, y, color, amount = 12) {
  for (let i = 0; i < amount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 180;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.5,
      maxLife: 0.4 + Math.random() * 0.5,
      size: 2 + Math.random() * 4,
      color,
    });
  }
}

function damagePlayer(amount) {
  if (player.invulnerable > 0 || state.gameOver || state.victory) {
    return;
  }
  player.health -= amount;
  player.invulnerable = 1.1;
  state.flashTime = 0.14;
  burst(player.x + player.width / 2, player.y + player.height / 2, "#ff6b8b", 18);

  if (player.health <= 0) {
    player.lives -= 1;
    if (player.lives > 0) {
      player.health = player.maxHealth;
      player.x = 120;
      player.y = canvas.height / 2;
      state.message = "Hull breach. Ship restored.";
    } else {
      state.running = false;
      state.gameOver = true;
      showOverlay("Mission failed", `Score: ${state.score}. Press restart and try again.`, "Restart");
    }
  }
}

function defeatEnemy(enemy) {
  state.score += enemy.score;
  burst(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, enemy.kind === "boss" ? "#ffcf5c" : "#63e6ff", enemy.kind === "boss" ? 40 : 16);

  if (enemy.kind !== "boss" && Math.random() < 0.18) {
    spawnPickup(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
  }

  if (enemy.kind === "boss") {
    state.running = false;
    state.victory = true;
    showOverlay("Sector cleared", `Final score: ${state.score}. You beat the upgraded Space Impact boss.`, "Play again");
  }
}

function updatePlayer(dt) {
  let dx = 0;
  let dy = 0;

  if (state.keys.has("ArrowUp") || state.keys.has("KeyW")) dy -= 1;
  if (state.keys.has("ArrowDown") || state.keys.has("KeyS")) dy += 1;
  if (state.keys.has("ArrowLeft") || state.keys.has("KeyA")) dx -= 1;
  if (state.keys.has("ArrowRight") || state.keys.has("KeyD")) dx += 1;

  const length = Math.hypot(dx, dy) || 1;
  player.x += (dx / length) * player.speed * dt;
  player.y += (dy / length) * player.speed * dt;

  player.x = clamp(player.x, 28, canvas.width - player.width - 60);
  player.y = clamp(player.y, 28, canvas.height - player.height - 28);
  player.fireCooldown -= dt;
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  if (state.keys.has("Space") && player.fireCooldown <= 0) {
    spawnPlayerShots();
    player.fireCooldown = player.fireRate;
  }
}

function updateStars(dt) {
  const layers = [state.starsFar, state.starsNear];
  layers.forEach((stars, index) => {
    const speed = index === 0 ? 30 : 80;
    stars.forEach((star) => {
      star.x -= speed * star.speedFactor * dt;
      if (star.x < -4) {
        star.x = canvas.width + Math.random() * 40;
        star.y = Math.random() * canvas.height;
      }
    });
  });
}

function updateShots(dt) {
  state.bullets.forEach((bullet) => {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  });
  state.enemyBullets.forEach((bullet) => {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  });

  state.bullets = state.bullets.filter((bullet) => bullet.x < canvas.width + 40 && bullet.y > -40 && bullet.y < canvas.height + 40);
  state.enemyBullets = state.enemyBullets.filter((bullet) => bullet.x > -60 && bullet.y > -40 && bullet.y < canvas.height + 40);
}

function enemyShoot(enemy) {
  if (enemy.kind === "boss") {
    for (let i = -1; i <= 1; i += 1) {
      state.enemyBullets.push({
        x: enemy.x,
        y: enemy.y + enemy.height / 2 + i * 24,
        vx: -260,
        vy: i * 50,
        width: 10,
        height: 10,
        damage: 10,
        color: "#ff8ab4",
      });
    }
    return;
  }

  state.enemyBullets.push({
    x: enemy.x,
    y: enemy.y + enemy.height / 2,
    vx: enemy.kind === "tank" ? -220 : -260,
    vy: enemy.kind === "zigzag" ? Math.sin(state.time * 8 + enemy.phase) * 40 : 0,
    width: enemy.kind === "tank" ? 10 : 8,
    height: enemy.kind === "tank" ? 10 : 8,
    damage: enemy.kind === "tank" ? 14 : 10,
    color: enemy.kind === "tank" ? "#ffcf5c" : "#ff7b9f",
  });
}

function updateEnemies(dt) {
  if (state.waveIndex < wavePlan.length && state.distance >= wavePlan[state.waveIndex].distance) {
    spawnWave(wavePlan[state.waveIndex]);
    state.waveIndex += 1;
  } else if (!state.pendingBoss && state.waveIndex >= wavePlan.length && state.enemies.length === 0) {
    state.pendingBoss = true;
    state.message = "Deep space quiet... too quiet.";
  } else if (state.pendingBoss && !state.bossSpawned && state.time > 28) {
    spawnBoss();
  }

  state.enemies.forEach((enemy) => {
    enemy.fireCooldown -= dt;

    if (enemy.kind === "drone") {
      enemy.x -= enemy.speed * dt;
    } else if (enemy.kind === "zigzag") {
      enemy.x -= enemy.speed * dt;
      enemy.y += Math.sin(state.time * 4 + enemy.phase) * enemy.amplitude * dt;
    } else if (enemy.kind === "tank") {
      enemy.x -= enemy.speed * dt;
    } else if (enemy.kind === "boss") {
      enemy.phase += dt;
      enemy.x += (enemy.anchorX - enemy.x) * dt * 1.5;
      enemy.y = 150 + Math.sin(enemy.phase * 1.8) * 90;
    }

    if (enemy.fireCooldown <= 0 && enemy.x < canvas.width - 40) {
      enemyShoot(enemy);
      enemy.fireCooldown = enemy.kind === "boss" ? 0.65 : 1 + Math.random() * 1.2;
    }

    if (enemy.kind !== "boss" && enemy.x + enemy.width < -40) {
      enemy.health = 0;
    }
  });

  for (const bullet of state.bullets) {
    for (const enemy of state.enemies) {
      if (intersects(bullet, enemy)) {
        bullet.x = canvas.width + 999;
        enemy.health -= bullet.damage;
        burst(bullet.x, bullet.y, bullet.color, 4);
        if (enemy.health <= 0) {
          defeatEnemy(enemy);
        }
        break;
      }
    }
  }

  const playerBox = { x: player.x, y: player.y, width: player.width, height: player.height };
  for (const bullet of state.enemyBullets) {
    if (intersects(bullet, playerBox)) {
      bullet.x = -999;
      damagePlayer(bullet.damage);
    }
  }

  for (const enemy of state.enemies) {
    if (intersects(enemy, playerBox)) {
      enemy.health = 0;
      damagePlayer(enemy.kind === "boss" ? 25 : 18);
      burst(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, "#ff8ab4", 12);
    }
  }

  state.enemies = state.enemies.filter((enemy) => enemy.health > 0);
}

function updatePickups(dt) {
  state.pickups.forEach((pickup) => {
    pickup.x -= pickup.speed * dt;
    pickup.bob += dt * 3;
    pickup.y += Math.sin(pickup.bob) * 20 * dt;
    if (intersects(pickup, { x: player.x, y: player.y, width: player.width, height: player.height })) {
      pickup.x = -999;
      player.weaponLevel = clamp(player.weaponLevel + 1, 1, 3);
      player.health = clamp(player.health + 18, 0, player.maxHealth);
      state.score += 80;
      state.message = `Weapon upgraded to level ${player.weaponLevel}`;
      burst(pickup.x, pickup.y, "#7aa2ff", 14);
    }
  });
  state.pickups = state.pickups.filter((pickup) => pickup.x + pickup.width > -40);
}

function updateParticles(dt) {
  state.particles.forEach((particle) => {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
    particle.vx *= 0.98;
    particle.vy *= 0.98;
  });
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function update(dt) {
  if (!state.running || state.paused) {
    return;
  }
  state.time += dt;
  state.distance += 105 * dt;
  state.flashTime = Math.max(0, state.flashTime - dt);
  updateStars(dt);
  updatePlayer(dt);
  updateShots(dt);
  updateEnemies(dt);
  updatePickups(dt);
  updateParticles(dt);
}

function drawStars() {
  state.starsFar.forEach((star) => {
    ctx.fillStyle = `rgba(255,255,255,${star.alpha})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  });

  state.starsNear.forEach((star) => {
    ctx.fillStyle = `rgba(99,230,255,${star.alpha})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  });
}

function drawNebula() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "rgba(98, 66, 255, 0.13)");
  gradient.addColorStop(0.45, "rgba(12, 21, 48, 0.05)");
  gradient.addColorStop(1, "rgba(35, 214, 255, 0.12)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(90, 138, 255, 0.08)";
  ctx.beginPath();
  ctx.ellipse(250, 100, 180, 70, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(99, 230, 255, 0.07)";
  ctx.beginPath();
  ctx.ellipse(780, 400, 220, 90, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer() {
  const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 12) % 2 === 0;
  if (blink) return;

  const x = player.x;
  const y = player.y;

  ctx.save();
  ctx.shadowColor = "rgba(99,230,255,0.45)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#b9f8ff";
  ctx.beginPath();
  ctx.moveTo(x, y + player.height / 2);
  ctx.lineTo(x + 12, y);
  ctx.lineTo(x + player.width, y + player.height / 2);
  ctx.lineTo(x + 12, y + player.height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#6ad4ff";
  ctx.fillRect(x + 8, y + 4, 16, player.height - 8);

  ctx.fillStyle = "#7a8cff";
  ctx.fillRect(x - 7, y + 7, 10, 4);
  ctx.fillRect(x - 7, y + player.height - 11, 10, 4);

  ctx.fillStyle = "#ffb45d";
  ctx.fillRect(x - 10, y + 8, 8, 3);
  ctx.fillRect(x - 10, y + player.height - 11, 8, 3);
  ctx.restore();
}

function drawEnemies() {
  state.enemies.forEach((enemy) => {
    ctx.save();
    if (enemy.kind === "boss") {
      ctx.shadowColor = "rgba(255, 105, 152, 0.45)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = "#2f3c77";
      ctx.fillRect(enemy.x, enemy.y + 20, enemy.width, enemy.height - 40);
      ctx.fillStyle = "#ff6b8b";
      ctx.fillRect(enemy.x + 24, enemy.y, enemy.width - 48, enemy.height);
      ctx.fillStyle = "#ffd36b";
      ctx.fillRect(enemy.x - 12, enemy.y + 26, 22, 16);
      ctx.fillRect(enemy.x - 12, enemy.y + enemy.height - 42, 22, 16);
    } else if (enemy.kind === "tank") {
      ctx.shadowColor = "rgba(255, 207, 92, 0.3)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ffd36b";
      ctx.fillRect(enemy.x, enemy.y + 6, enemy.width, enemy.height - 12);
      ctx.fillStyle = "#9b5cff";
      ctx.fillRect(enemy.x + 12, enemy.y, enemy.width - 20, enemy.height);
    } else if (enemy.kind === "zigzag") {
      ctx.shadowColor = "rgba(122, 140, 255, 0.34)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#7a8cff";
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y + enemy.height / 2);
      ctx.lineTo(enemy.x + 10, enemy.y);
      ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height / 2);
      ctx.lineTo(enemy.x + 10, enemy.y + enemy.height);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.shadowColor = "rgba(99, 230, 255, 0.3)";
      ctx.shadowBlur = 15;
      ctx.fillStyle = "#63e6ff";
      ctx.fillRect(enemy.x, enemy.y + 3, enemy.width, enemy.height - 6);
      ctx.fillStyle = "#d0fbff";
      ctx.fillRect(enemy.x + 8, enemy.y, enemy.width - 12, enemy.height);
    }
    ctx.restore();

    if (enemy.kind === "boss") {
      const healthRatio = Math.max(0, enemy.health / enemy.maxHealth);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(canvas.width - 260, 24, 220, 10);
      ctx.fillStyle = "#ff6b8b";
      ctx.fillRect(canvas.width - 260, 24, 220 * healthRatio, 10);
      ctx.font = "12px Segoe UI";
      ctx.fillStyle = "#ffd7e2";
      ctx.fillText("BOSS", canvas.width - 260, 19);
    }
  });
}

function drawShots() {
  state.bullets.forEach((bullet) => {
    ctx.save();
    ctx.fillStyle = bullet.color;
    ctx.shadowColor = bullet.color;
    ctx.shadowBlur = 14;
    ctx.fillRect(bullet.x, bullet.y - bullet.height / 2, bullet.width, bullet.height);
    ctx.restore();
  });

  state.enemyBullets.forEach((bullet) => {
    ctx.save();
    ctx.fillStyle = bullet.color;
    ctx.shadowColor = bullet.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawPickups() {
  state.pickups.forEach((pickup) => {
    ctx.save();
    ctx.translate(pickup.x + pickup.width / 2, pickup.y + pickup.height / 2);
    ctx.rotate(state.time * 2);
    ctx.shadowColor = "rgba(122,140,255,0.6)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#7a8cff";
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = "#d6e0ff";
    ctx.fillRect(-4, -12, 8, 24);
    ctx.fillRect(-12, -4, 24, 8);
    ctx.restore();
  });
}

function drawParticles() {
  state.particles.forEach((particle) => {
    const alpha = particle.life / particle.maxLife;
    ctx.save();
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = alpha;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    ctx.restore();
  });
}

function drawHud() {
  ctx.fillStyle = "rgba(4, 10, 22, 0.52)";
  ctx.fillRect(16, 16, 280, 86);
  ctx.strokeStyle = "rgba(99,230,255,0.18)";
  ctx.strokeRect(16, 16, 280, 86);

  ctx.fillStyle = "#eff4ff";
  ctx.font = "700 16px Segoe UI";
  ctx.fillText(`Score ${state.score}`, 28, 40);
  ctx.fillText(`Lives ${player.lives}`, 28, 63);
  ctx.fillText(`Weapon L${player.weaponLevel}`, 28, 86);

  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.fillRect(132, 52, 140, 12);
  ctx.fillStyle = player.health > 35 ? "#63e6ff" : "#ff6b8b";
  ctx.fillRect(132, 52, 140 * (player.health / player.maxHealth), 12);
  ctx.font = "12px Segoe UI";
  ctx.fillStyle = "#bcd0f5";
  ctx.fillText("Hull", 132, 47);

  ctx.font = "12px Segoe UI";
  ctx.fillStyle = "#9eb3da";
  ctx.fillText(state.message, 28, 112);

  if (state.paused) {
    ctx.fillStyle = "rgba(2, 6, 18, 0.5)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = "700 36px Segoe UI";
    ctx.fillStyle = "#eff4ff";
    ctx.fillText("Paused", canvas.width / 2 - 60, canvas.height / 2);
  }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawNebula();
  drawStars();

  if (state.flashTime > 0) {
    ctx.fillStyle = "rgba(255, 88, 128, 0.12)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  drawPickups();
  drawShots();
  drawEnemies();
  drawParticles();
  drawPlayer();
  drawHud();
}

let lastTime = 0;
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.032);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

function handleStart() {
  resetGame();
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyW", "KeyA", "KeyS", "KeyD", "KeyP", "KeyR"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === "KeyP" && (state.running || state.paused) && !state.gameOver && !state.victory) {
    state.paused = !state.paused;
    return;
  }

  if (event.code === "KeyR") {
    resetGame();
    return;
  }

  state.keys.add(event.code);
});

window.addEventListener("keyup", (event) => {
  state.keys.delete(event.code);
});

startButton.addEventListener("click", handleStart);

buildStars();
showOverlay(
  "Space Impact Reboot",
  "A browser remake inspired by the classic Nokia shooter, upgraded with parallax stars, neon effects, pickups, and a boss encounter.",
  "Start mission"
);
requestAnimationFrame(gameLoop);
