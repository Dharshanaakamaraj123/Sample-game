(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudLevel = document.getElementById('hud-level');
  const hudSpores = document.getElementById('hud-spores');
  const hudHealth = document.getElementById('hud-health');

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const overlayBtn = document.getElementById('overlay-btn');

  // Game States
  const STATE = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
  };

  // 5 Playable Levels Architecture
  const LEVELS = [
    {
      id: 1,
      name: 'Topsoil Humus',
      bgTop: '#0d1b16',
      bgBottom: '#132a21',
      sporeCount: 5,
      hazardCount: 3,
      rockCount: 4,
      hazardSpeed: 55,
      visionRadius: 210,
    },
    {
      id: 2,
      name: 'Mycorrhizal Web',
      bgTop: '#0b1818',
      bgBottom: '#102826',
      sporeCount: 6,
      hazardCount: 5,
      rockCount: 6,
      hazardSpeed: 75,
      visionRadius: 190,
    },
    {
      id: 3,
      name: 'Clay Aqueducts',
      bgTop: '#12161f',
      bgBottom: '#1a2230',
      sporeCount: 7,
      hazardCount: 6,
      rockCount: 8,
      hazardSpeed: 95,
      visionRadius: 175,
    },
    {
      id: 4,
      name: 'Basalt Fissures',
      bgTop: '#16111c',
      bgBottom: '#23192d',
      sporeCount: 8,
      hazardCount: 8,
      rockCount: 9,
      hazardSpeed: 115,
      visionRadius: 160,
    },
    {
      id: 5,
      name: 'Abyssal Root Core',
      bgTop: '#1b0f14',
      bgBottom: '#2c1620',
      sporeCount: 10,
      hazardCount: 10,
      rockCount: 10,
      hazardSpeed: 135,
      visionRadius: 150,
    },
  ];

  // Responsive viewport state
  const view = {
    width: 0,
    height: 0,
    dpr: 1,
  };

  // Input state
  const keys = new Set();

  // Game runtime state
  let gameState = STATE.MENU;
  let currentLevelIndex = 0;
  let lastTime = 0;
  let pulseTimer = 0;
  let pulseCooldown = 0;

  let player = null;
  let spores = [];
  let hazards = [];
  let rocks = [];
  let exitNode = null;
  let myceliumThreads = [];

  function resizeCanvas() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.width = window.innerWidth;
    view.height = window.innerHeight;

    canvas.width = Math.floor(view.width * view.dpr);
    canvas.height = Math.floor(view.height * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function initLevel(index) {
    currentLevelIndex = index;
    const cfg = LEVELS[currentLevelIndex];

    const margin = 60;
    const w = Math.max(view.width, 400);
    const h = Math.max(view.height, 400);

    player = {
      x: margin + 20,
      y: h / 2,
      radius: 14,
      speed: 230,
      health: 100,
      invulnTimer: 0,
      collected: 0,
      angle: 0,
    };

    exitNode = {
      x: w - margin - 20,
      y: randRange(margin + 40, h - margin - 40),
      radius: 24,
      unlocked: false,
    };

    // Generate static rock obstacles
    rocks = [];
    for (let i = 0; i < cfg.rockCount; i++) {
      let rock;
      let attempts = 0;
      do {
        rock = {
          x: randRange(margin + 80, w - margin - 80),
          y: randRange(margin + 20, h - margin - 20),
          radius: randRange(20, 38),
        };
        attempts++;
      } while (
        attempts < 25 &&
        (dist(rock, player) < 90 || dist(rock, exitNode) < 90)
      );
      rocks.push(rock);
    }

    // Generate bioluminescent spores
    spores = [];
    for (let i = 0; i < cfg.sporeCount; i++) {
      let spore;
      let attempts = 0;
      do {
        spore = {
          x: randRange(margin + 50, w - margin - 50),
          y: randRange(margin + 30, h - margin - 30),
          radius: 9,
          collected: false,
          phase: randRange(0, Math.PI * 2),
        };
        attempts++;
      } while (
        attempts < 25 &&
        (dist(spore, player) < 70 ||
          rocks.some((r) => dist(spore, r) < r.radius + 18))
      );
      spores.push(spore);
    }

    // Generate moving hazards (acid mites / subterranean threats)
    hazards = [];
    for (let i = 0; i < cfg.hazardCount; i++) {
      const angle = randRange(0, Math.PI * 2);
      hazards.push({
        x: randRange(margin + 100, w - margin - 60),
        y: randRange(margin + 30, h - margin - 30),
        vx: Math.cos(angle) * cfg.hazardSpeed,
        vy: Math.sin(angle) * cfg.hazardSpeed,
        radius: 13,
      });
    }

    // Decorative background mycelium network threads
    myceliumThreads = [];
    for (let i = 0; i < 24; i++) {
      myceliumThreads.push({
        x1: randRange(0, w),
        y1: randRange(0, h),
        x2: randRange(0, w),
        y2: randRange(0, h),
      });
    }

    pulseTimer = 0;
    pulseCooldown = 0;
    updateHUD();
  }

  function updateHUD() {
    const cfg = LEVELS[currentLevelIndex];
    hudLevel.textContent = `${cfg.id} / ${LEVELS.length}`;
    hudSpores.textContent = `${player.collected} / ${cfg.sporeCount}`;
    hudHealth.textContent = `${Math.max(0, Math.ceil(player.health))}%`;
  }

  function showOverlay(title, subtitle, btnText) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    overlayBtn.textContent = btnText;
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function startGame() {
    initLevel(0);
    gameState = STATE.PLAYING;
    hud.classList.remove('hidden');
    hideOverlay();
  }

  function nextLevel() {
    if (currentLevelIndex + 1 < LEVELS.length) {
      initLevel(currentLevelIndex + 1);
      gameState = STATE.PLAYING;
      hideOverlay();
    } else {
      gameState = STATE.VICTORY;
      showOverlay(
        'SURFACE REACHED',
        'You navigated all 5 subterranean strata and linked the Mycellium Periscope to the canopy!',
        'PLAY AGAIN'
      );
    }
  }

  function togglePause() {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      showOverlay('PAUSED', `Stratum ${LEVELS[currentLevelIndex].id}: ${LEVELS[currentLevelIndex].name}`, 'RESUME');
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      hideOverlay();
    }
  }

  function update(dt) {
    if (gameState !== STATE.PLAYING) return;

    const cfg = LEVELS[currentLevelIndex];
    const w = view.width;
    const h = view.height;

    // Movement input
    let dx = 0;
    let dy = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      player.x += dx * player.speed * dt;
      player.y += dy * player.speed * dt;
      player.angle = Math.atan2(dy, dx);
    }

    // Clamp player to bounds
    player.x = Math.max(player.radius, Math.min(w - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(h - player.radius, player.y));

    // Resolve rock collisions
    for (const rock of rocks) {
      const d = dist(player, rock);
      const minDist = player.radius + rock.radius;
      if (d < minDist && d > 0) {
        const overlap = minDist - d;
        player.x += ((player.x - rock.x) / d) * overlap;
        player.y += ((player.y - rock.y) / d) * overlap;
      }
    }

    // Periscope sonar pulse
    if (pulseTimer > 0) pulseTimer = Math.max(0, pulseTimer - dt);
    if (pulseCooldown > 0) pulseCooldown = Math.max(0, pulseCooldown - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    // Collect spores
    for (const spore of spores) {
      spore.phase += dt * 3;
      if (!spore.collected && dist(player, spore) < player.radius + spore.radius + 4) {
        spore.collected = true;
        player.collected++;
        if (player.collected >= cfg.sporeCount) {
          exitNode.unlocked = true;
        }
        updateHUD();
      }
    }

    // Update hazards
    for (const haz of hazards) {
      haz.x += haz.vx * dt;
      haz.y += haz.vy * dt;

      if (haz.x < haz.radius || haz.x > w - haz.radius) haz.vx *= -1;
      if (haz.y < haz.radius || haz.y > h - haz.radius) haz.vy *= -1;

      haz.x = Math.max(haz.radius, Math.min(w - haz.radius, haz.x));
      haz.y = Math.max(haz.radius, Math.min(h - haz.radius, haz.y));

      if (player.invulnTimer <= 0 && dist(player, haz) < player.radius + haz.radius) {
        player.health -= 25;
        player.invulnTimer = 1.0;
        updateHUD();

        if (player.health <= 0) {
          gameState = STATE.GAME_OVER;
          showOverlay(
            'PERISCOPE LOST',
            `Your probe succumbed in Stratum ${cfg.id} (${cfg.name}).`,
            'RETRY'
          );
          return;
        }
      }
    }

    // Check exit node
    if (exitNode.unlocked && dist(player, exitNode) < player.radius + exitNode.radius) {
      if (currentLevelIndex + 1 < LEVELS.length) {
        gameState = STATE.LEVEL_COMPLETE;
        showOverlay(
          `STRATUM ${cfg.id} CLEARED`,
          `Next: Stratum ${cfg.id + 1} — ${LEVELS[currentLevelIndex + 1].name}`,
          'DESCEND DEEPER'
        );
      } else {
        nextLevel();
      }
    }
  }

  function render() {
    const cfg = LEVELS[currentLevelIndex];
    const w = view.width;
    const h = view.height;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, cfg.bgTop);
    grad.addColorStop(1, cfg.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle mycelium threads
    ctx.strokeStyle = 'rgba(116, 198, 157, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const t of myceliumThreads) {
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
    }
    ctx.stroke();

    if (!player) return;

    // Exit node
    ctx.save();
    ctx.beginPath();
    ctx.arc(exitNode.x, exitNode.y, exitNode.radius, 0, Math.PI * 2);
    ctx.fillStyle = exitNode.unlocked ? 'rgba(82, 183, 136, 0.25)' : 'rgba(120, 120, 120, 0.15)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = exitNode.unlocked ? '#52b788' : '#556660';
    ctx.stroke();
    ctx.restore();

    // Rocks
    for (const rock of rocks) {
      ctx.beginPath();
      ctx.arc(rock.x, rock.y, rock.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1b2622';
      ctx.fill();
      ctx.strokeStyle = '#2d4039';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Spores
    for (const spore of spores) {
      if (spore.collected) continue;
      const glow = 0.6 + 0.4 * Math.sin(spore.phase);
      ctx.beginPath();
      ctx.arc(spore.x, spore.y, spore.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(149, 213, 178, ${glow})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(spore.x, spore.y, spore.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(82, 183, 136, ${glow * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Hazards
    for (const haz of hazards) {
      ctx.beginPath();
      ctx.arc(haz.x, haz.y, haz.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#e63946';
      ctx.fill();
      ctx.strokeStyle = '#ff8fa3';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Periscope pulse ring
    if (pulseTimer > 0) {
      const progress = 1 - pulseTimer / 0.8;
      const radius = progress * (cfg.visionRadius * 1.8);
      ctx.beginPath();
      ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(149, 213, 178, ${(1 - progress) * 0.6})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player probe
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 10) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#d8f3dc';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(player.radius + 6, 0);
    ctx.lineTo(4, -6);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.fillStyle = '#52b788';
    ctx.fill();
    ctx.restore();
  }

  function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  // Event Listeners
  window.addEventListener('resize', resizeCanvas);

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (gameState === STATE.PLAYING || gameState === STATE.PAUSED) {
        togglePause();
      }
    }

    if (e.code === 'Space' && gameState === STATE.PLAYING && pulseCooldown <= 0) {
      pulseTimer = 0.8;
      pulseCooldown = 1.6;
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  overlayBtn.addEventListener('click', () => {
    if (gameState === STATE.MENU || gameState === STATE.GAME_OVER || gameState === STATE.VICTORY) {
      startGame();
    } else if (gameState === STATE.PAUSED) {
      togglePause();
    } else if (gameState === STATE.LEVEL_COMPLETE) {
      nextLevel();
    }
  });

  // Initialize
  resizeCanvas();
  requestAnimationFrame((t) => {
    lastTime = t;
    requestAnimationFrame(gameLoop);
  });
})();
