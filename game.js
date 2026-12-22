(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudLevel = document.getElementById('hud-level');
  const hudSpores = document.getElementById('hud-spores');
  const hudScore = document.getElementById('hud-score');
  const hudHealth = document.getElementById('hud-health');

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const overlayBtn = document.getElementById('overlay-btn');
  const pauseActions = document.getElementById('pause-actions');
  const btnResume = document.getElementById('btn-resume');
  const btnRestart = document.getElementById('btn-restart');
  const btnSound = document.getElementById('btn-sound');
  const btnMenu = document.getElementById('btn-menu');
  const btnLevelSelect = document.getElementById('btn-level-select');
  const btnStats = document.getElementById('btn-stats');
  const levelGrid = document.getElementById('level-grid');
  const statsPanel = document.getElementById('stats-panel');
  const btnBackMenu = document.getElementById('btn-back-menu');

  // Game States
  const STATE = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
  };

  // 5 Playable Levels Architecture (balanced progression)
  const LEVELS = [
    {
      id: 1,
      name: 'Topsoil Humus',
      bgTop: '#0d1b16',
      bgBottom: '#132a21',
      sporeCount: 4,
      hazardCount: 1,
      rockCount: 3,
      hazardSpeed: 42,
      visionRadius: 210,
    },
    {
      id: 2,
      name: 'Mycorrhizal Web',
      bgTop: '#0b1818',
      bgBottom: '#102826',
      sporeCount: 6,
      hazardCount: 4,
      rockCount: 6,
      hazardSpeed: 68,
      visionRadius: 190,
    },
    {
      id: 3,
      name: 'Clay Aqueducts',
      bgTop: '#12161f',
      bgBottom: '#1a2230',
      sporeCount: 7,
      hazardCount: 5,
      rockCount: 8,
      hazardSpeed: 88,
      visionRadius: 175,
    },
    {
      id: 4,
      name: 'Basalt Fissures',
      bgTop: '#16111c',
      bgBottom: '#23192d',
      sporeCount: 8,
      hazardCount: 7,
      rockCount: 9,
      hazardSpeed: 105,
      visionRadius: 160,
    },
    {
      id: 5,
      name: 'Abyssal Root Core',
      bgTop: '#1b0f14',
      bgBottom: '#2c1620',
      sporeCount: 10,
      hazardCount: 8,
      rockCount: 10,
      hazardSpeed: 122,
      visionRadius: 150,
    },
  ];

  // Responsive viewport state
  const view = {
    width: 0,
    height: 0,
    dpr: 1,
  };

  // World & smooth camera state
  const world = {
    width: 1600,
    height: 1100,
  };

  const camera = {
    x: 0,
    y: 0,
    smoothness: 8,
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
  let bgMushrooms = [];
  let bgRoots = [];
  let bgPlants = [];
  let ambientSpores = [];
  let prisms = [];
  let lightSource = null;
  let hyphaeLinks = [];
  let beamReachedExit = false;
  let sporeTraps = [];
  let empTimer = 0;
  let empWarning = false;
  let empActive = false;
  let lastUsedPrism = null;
  const SAVE_KEY = 'mycellium_periscope_save_v1';

  let empTriggeredThisCycle = false;
  let autoAdvanceTimer = null;
  let totalScore = 0;
  let highScore = 0;
  let unlockedLevel = 0;
  let completedLevels = new Set();
  let bonusCaches = [];
  let unlockedAchievements = new Set();
  let toastText = '';
  let toastTimer = 0;
  let totalPlaytime = 0;
  let totalSporesCollected = 0;
  let levelFade = 0;
  let fxParticles = [];
  let soundEnabled = true;
  let solidObjects = [];
  let activeHyphaeCount = 0;

  function saveProgress() {
    try {
      const data = {
        unlockedLevel,
        completedLevels: Array.from(completedLevels),
        totalScore,
        highScore: Math.max(highScore, totalScore),
        totalPlaytime: Math.floor(totalPlaytime),
        totalSporesCollected,
        achievements: Array.from(unlockedAchievements),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors (e.g. private browsing quota)
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.unlockedLevel === 'number') {
        unlockedLevel = Math.max(0, Math.min(LEVELS.length - 1, data.unlockedLevel));
      }
      if (Array.isArray(data.completedLevels)) {
        completedLevels = new Set(data.completedLevels);
      }
      if (typeof data.totalScore === 'number') {
        totalScore = data.totalScore;
      }
      if (typeof data.highScore === 'number') {
        highScore = data.highScore;
      }
      if (typeof data.totalPlaytime === 'number') {
        totalPlaytime = data.totalPlaytime;
      }
      if (typeof data.totalSporesCollected === 'number') {
        totalSporesCollected = data.totalSporesCollected;
      }
      if (Array.isArray(data.achievements)) {
        unlockedAchievements = new Set(data.achievements);
      }
    } catch {
      // Ignore malformed save data
    }
  }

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

    const margin = 70;
    world.width = Math.max(view.width * 1.5, 1500);
    world.height = Math.max(view.height * 1.4, 1000);
    const w = world.width;
    const h = world.height;

    player = {
      x: margin + 30,
      y: h / 2,
      vx: 0,
      vy: 0,
      radius: 16,
      maxSpeed: 250,
      accel: 1800,
      friction: 11,
      health: 100,
      invulnTimer: 0,
      collected: 0,
      angle: 0,
      facing: 1,
      walkPhase: 0,
      idlePhase: 0,
      tilt: 0,
      isMoving: false,
    };

    camera.x = Math.max(0, Math.min(w - view.width, player.x - view.width / 2));
    camera.y = Math.max(0, Math.min(h - view.height, player.y - view.height / 2));

    exitNode = {
      x: w - margin - 20,
      y: randRange(margin + 40, h - margin - 40),
      radius: 24,
      unlocked: false,
    };

    // Generate static rock obstacles (or fungal maze for Level 3)
    rocks = [];
    if (currentLevelIndex === 2) {
      // Level 3: Fungal maze walls & dead-end pockets
      const mazeWalls = [
        { x: w * 0.28, y: h * 0.25, radius: 34 },
        { x: w * 0.28, y: h * 0.42, radius: 34 },
        { x: w * 0.28, y: h * 0.58, radius: 34 },
        { x: w * 0.50, y: h * 0.72, radius: 36 },
        { x: w * 0.50, y: h * 0.54, radius: 36 },
        { x: w * 0.50, y: h * 0.20, radius: 32 },
        { x: w * 0.72, y: h * 0.30, radius: 34 },
        { x: w * 0.72, y: h * 0.48, radius: 34 },
      ];
      rocks.push(...mazeWalls);
    } else {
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

    // Generate patrolling fungal sentry enemies
    hazards = [];
    for (let i = 0; i < cfg.hazardCount; i++) {
      const startX = randRange(margin + 120, w - margin - 80);
      const startY = randRange(margin + 40, h - margin - 40);
      const angle = randRange(0, Math.PI * 2);
      const patrolDist = randRange(90, 180);
      hazards.push({
        x: startX,
        y: startY,
        ax: startX,
        ay: startY,
        bx: Math.max(margin + 40, Math.min(w - margin - 40, startX + Math.cos(angle) * patrolDist)),
        by: Math.max(margin + 40, Math.min(h - margin - 40, startY + Math.sin(angle) * patrolDist)),
        targetB: true,
        speed: cfg.hazardSpeed,
        radius: 15,
        detectRadius: 90,
        alerted: false,
        animPhase: randRange(0, Math.PI * 2),
      });
    }

    // Interactive rotating prism stalks & bioluminescent light source
    if (currentLevelIndex === 0) {
      // Beginner-friendly Level 1: 2-prism alignment puzzle
      lightSource = {
        x: margin + 40,
        y: h * 0.3,
        angle: 0,
      };
      prisms = [
        {
          x: w * 0.42,
          y: h * 0.3,
          radius: 18,
          angle: Math.PI / 4, // Rotate to point down-right toward prism 2
        },
        {
          x: w * 0.68,
          y: exitNode.y,
          radius: 18,
          angle: -Math.PI / 4, // Rotate to point right into exitNode
        },
      ];
    } else if (currentLevelIndex === 1) {
      // Level 2: Mycorrhizal Web — 4-prism multi-bounce puzzle
      lightSource = {
        x: margin + 40,
        y: h * 0.22,
        angle: 0,
      };
      prisms = [
        {
          x: w * 0.35,
          y: h * 0.22,
          radius: 18,
          angle: Math.PI / 2,
        },
        {
          x: w * 0.35,
          y: h * 0.72,
          radius: 18,
          angle: -Math.PI / 4,
        },
        {
          x: w * 0.65,
          y: h * 0.42,
          radius: 18,
          angle: Math.PI / 4,
        },
        {
          x: w * 0.78,
          y: exitNode.y,
          radius: 18,
          angle: Math.PI / 2,
        },
      ];
    } else if (currentLevelIndex === 2) {
      // Level 3: Clay Aqueducts — 5-prism complex maze puzzle
      lightSource = {
        x: margin + 35,
        y: h * 0.18,
        angle: 0,
      };
      prisms = [
        { x: w * 0.20, y: h * 0.18, radius: 18, angle: Math.PI / 2 },
        { x: w * 0.20, y: h * 0.80, radius: 18, angle: 0 },
        { x: w * 0.42, y: h * 0.80, radius: 18, angle: -Math.PI / 2 },
        { x: w * 0.42, y: h * 0.36, radius: 18, angle: 0 },
        { x: w * 0.82, y: exitNode.y, radius: 18, angle: Math.PI / 4 },
      ];
    } else if (currentLevelIndex === 3) {
      // Level 4: Basalt Fissures — 6-prism electrical fungal puzzle
      lightSource = {
        x: margin + 35,
        y: h * 0.20,
        angle: 0,
      };
      prisms = [
        { x: w * 0.22, y: h * 0.20, radius: 18, angle: Math.PI / 2 },
        { x: w * 0.22, y: h * 0.78, radius: 18, angle: 0 },
        { x: w * 0.46, y: h * 0.78, radius: 18, angle: -Math.PI / 4 },
        { x: w * 0.62, y: h * 0.50, radius: 18, angle: -Math.PI / 2 },
        { x: w * 0.62, y: h * 0.24, radius: 18, angle: 0 },
        { x: w * 0.84, y: exitNode.y, radius: 18, angle: Math.PI / 4 },
      ];
    } else if (currentLevelIndex === 4) {
      // Level 5: Abyssal Root Core — 7-prism epic final puzzle
      lightSource = {
        x: margin + 35,
        y: h * 0.16,
        angle: 0,
      };
      prisms = [
        { x: w * 0.20, y: h * 0.16, radius: 18, angle: Math.PI / 2 },
        { x: w * 0.20, y: h * 0.82, radius: 18, angle: 0 },
        { x: w * 0.40, y: h * 0.82, radius: 18, angle: -Math.PI / 2 },
        { x: w * 0.40, y: h * 0.28, radius: 18, angle: 0 },
        { x: w * 0.62, y: h * 0.28, radius: 18, angle: Math.PI / 2 },
        { x: w * 0.62, y: h * 0.72, radius: 18, angle: -Math.PI / 4 },
        { x: w * 0.85, y: exitNode.y, radius: 18, angle: Math.PI / 4 },
      ];
    } else {
      lightSource = {
        x: margin + 30,
        y: h * 0.25,
        angle: 0,
      };

      prisms = [];
      const prismCount = Math.min(3 + currentLevelIndex, 6);
      for (let i = 0; i < prismCount; i++) {
        prisms.push({
          x: randRange(w * 0.25, w * 0.8),
          y: randRange(margin + 60, h - margin - 60),
          radius: 18,
          angle: Math.floor(Math.random() * 8) * (Math.PI / 4),
        });
      }
    }

    // Interconnected fungal hyphae pathways linking lightSource and prism stalks
    hyphaeLinks = [];
    if (prisms.length > 0) {
      hyphaeLinks.push({
        a: lightSource,
        b: prisms[0],
        cx: (lightSource.x + prisms[0].x) / 2 + randRange(-40, 40),
        cy: (lightSource.y + prisms[0].y) / 2 + randRange(-40, 40),
        active: false,
      });
      for (let i = 0; i < prisms.length - 1; i++) {
        const a = prisms[i];
        const b = prisms[i + 1];
        hyphaeLinks.push({
          a,
          b,
          cx: (a.x + b.x) / 2 + randRange(-50, 50),
          cy: (a.y + b.y) / 2 + randRange(-50, 50),
          active: false,
        });
      }
      // Extra cross-connections for an interconnected network
      if (prisms.length >= 3) {
        hyphaeLinks.push({
          a: prisms[0],
          b: prisms[2],
          cx: (prisms[0].x + prisms[2].x) / 2 + randRange(-60, 60),
          cy: (prisms[0].y + prisms[2].y) / 2 + randRange(-60, 60),
          active: false,
        });
      }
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

    // Giant glowing mushrooms (layered background)
    bgMushrooms = [];
    for (let i = 0; i < 7; i++) {
      bgMushrooms.push({
        x: randRange(40, w - 40),
        y: randRange(h * 0.35, h - 20),
        height: randRange(70, 150),
        capWidth: randRange(36, 72),
        capHeight: randRange(22, 40),
        hue: Math.random() > 0.3 ? '#52b788' : '#74c69d',
        phase: randRange(0, Math.PI * 2),
      });
    }

    // Twisted roots hanging from ceiling & winding
    bgRoots = [];
    for (let i = 0; i < 10; i++) {
      const startX = randRange(0, w);
      bgRoots.push({
        x1: startX,
        y1: 0,
        cx1: startX + randRange(-80, 80),
        cy1: randRange(60, h * 0.35),
        cx2: startX + randRange(-90, 90),
        cy2: randRange(h * 0.25, h * 0.55),
        x2: startX + randRange(-50, 50),
        y2: randRange(h * 0.3, h * 0.7),
        width: randRange(3, 9),
      });
    }

    // Glowing subterranean plants
    bgPlants = [];
    for (let i = 0; i < 14; i++) {
      bgPlants.push({
        x: randRange(20, w - 20),
        y: randRange(40, h - 15),
        scale: randRange(0.7, 1.3),
        phase: randRange(0, Math.PI * 2),
      });
    }

    // Floating ambient bioluminescent spores
    ambientSpores = [];
    for (let i = 0; i < 45; i++) {
      ambientSpores.push({
        x: randRange(0, w),
        y: randRange(0, h),
        r: randRange(1.2, 3.2),
        vx: randRange(-12, 12),
        vy: randRange(-18, -5),
        phase: randRange(0, Math.PI * 2),
      });
    }

    // Moving spore traps (Level 3+ dead-end & corridor hazards)
    sporeTraps = [];
    if (currentLevelIndex >= 2) {
      const trapCount = currentLevelIndex + 1;
      for (let i = 0; i < trapCount; i++) {
        sporeTraps.push({
          baseX: randRange(w * 0.22, w * 0.82),
          baseY: randRange(margin + 50, h - margin - 50),
          x: 0,
          y: 0,
          ampX: randRange(30, 75),
          ampY: randRange(25, 65),
          phase: randRange(0, Math.PI * 2),
          speed: randRange(1.4, 2.3),
          cycleTimer: randRange(0, 5.5),
          state: 'DORMANT',
          radius: 15,
        });
      }
    }

    // Hidden bonus path caches (golden spores in outer corners/alcoves)
    bonusCaches = [
      {
        x: randRange(w * 0.12, w * 0.22),
        y: randRange(h * 0.78, h * 0.90),
        radius: 11,
        collected: false,
        phase: 0,
      },
      {
        x: randRange(w * 0.78, w * 0.90),
        y: randRange(h * 0.10, h * 0.22),
        radius: 11,
        collected: false,
        phase: Math.PI,
      },
    ];

    // Pre-compute solid collision objects once per level (avoids per-frame allocations)
    solidObjects = [
      ...rocks,
      ...bgMushrooms.map((m) => ({ x: m.x, y: m.y - 6, radius: 10 })),
      ...prisms,
    ];

    pulseTimer = 0;
    pulseCooldown = 0;
    empTimer = 0;
    empWarning = false;
    empActive = false;
    lastUsedPrism = null;
    empTriggeredThisCycle = false;
    levelFade = 1.0;
    fxParticles = [];
    updateHUD();
  }

  function unlockAchievement(id, title, bonusPts) {
    if (unlockedAchievements.has(id)) return;
    unlockedAchievements.add(id);
    totalScore += bonusPts;
    if (totalScore > highScore) highScore = totalScore;
    toastText = `🏆 ACHIEVEMENT: ${title} (+${bonusPts})`;
    toastTimer = 3.0;
    saveProgress();
    updateHUD();
  }

  function updateHUD() {
    const cfg = LEVELS[currentLevelIndex];
    hudLevel.textContent = `${cfg.id} / ${LEVELS.length}`;
    hudSpores.textContent = `${player.collected} / ${cfg.sporeCount}`;
    hudScore.textContent = `${totalScore}`;
    hudHealth.textContent = `${Math.max(0, Math.ceil(player.health))}%`;
  }

  function showOverlay(title, subtitle, btnText, isPause = false) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    overlayBtn.textContent = btnText;
    overlayBtn.classList.toggle('hidden', isPause);
    btnLevelSelect.classList.toggle('hidden', isPause || gameState !== STATE.MENU);
    btnStats.classList.toggle('hidden', isPause || gameState !== STATE.MENU);
    levelGrid.classList.add('hidden');
    statsPanel.classList.add('hidden');
    btnBackMenu.classList.add('hidden');
    pauseActions.classList.toggle('hidden', !isPause);
    overlay.classList.remove('hidden');
  }

  function showStatsScreen() {
    overlayTitle.textContent = 'STATS & ACHIEVEMENTS';
    overlaySubtitle.textContent = 'Subterranean expedition progress';
    overlayBtn.classList.add('hidden');
    btnLevelSelect.classList.add('hidden');
    btnStats.classList.add('hidden');
    pauseActions.classList.add('hidden');
    levelGrid.classList.add('hidden');

    const mins = Math.floor(totalPlaytime / 60);
    const secs = Math.floor(totalPlaytime % 60);
    const timeStr = `${mins}m ${secs.toString().padStart(2, '0')}s`;
    const pct = Math.round((completedLevels.size / LEVELS.length) * 100);

    const allAchievements = [
      { id: 'first_spore', icon: '🍄', title: 'First Spore Gathered (+50)' },
      { id: 'hidden_path', icon: '✨', title: 'Hidden Path Explorer (+150)' },
      { id: 'corridor_aligned', icon: '🔦', title: 'Safe Corridor Aligned (+100)' },
    ];

    statsPanel.innerHTML = `
      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">⏱ PLAYTIME</div>
          <div class="stat-value">${timeStr}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">🏆 HIGHEST SCORE</div>
          <div class="stat-value">${highScore}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">🌿 SPORES COLLECTED</div>
          <div class="stat-value">${totalSporesCollected}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">🗺 LEVELS (${completedLevels.size}/${LEVELS.length})</div>
          <div class="stat-value">${pct}%</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
      </div>
      <div class="ach-list">
        ${allAchievements
          .map((a) => {
            const done = unlockedAchievements.has(a.id);
            return `<div class="ach-item${done ? '' : ' locked'}">
              <span>${done ? a.icon : '🔒'} ${a.title}</span>
              <span>${done ? '✓' : 'LOCKED'}</span>
            </div>`;
          })
          .join('')}
      </div>
    `;

    statsPanel.classList.remove('hidden');
    btnBackMenu.classList.remove('hidden');
    overlay.classList.remove('hidden');
  }

  function showLevelSelect() {
    overlayTitle.textContent = 'SELECT STRATUM';
    overlaySubtitle.textContent = `Best Score: ${highScore}`;
    overlayBtn.classList.add('hidden');
    btnLevelSelect.classList.add('hidden');
    btnStats.classList.add('hidden');
    pauseActions.classList.add('hidden');
    levelGrid.innerHTML = '';

    LEVELS.forEach((lvl, idx) => {
      const isUnlocked = idx <= unlockedLevel;
      const isCompleted = completedLevels.has(lvl.id);
      const card = document.createElement('button');
      card.className = `level-card${isUnlocked ? '' : ' locked'}`;
      card.disabled = !isUnlocked;

      const status = isCompleted ? '✓ CLEARED' : isUnlocked ? 'UNLOCKED' : '🔒 LOCKED';
      card.innerHTML = `
        <span class="level-card-title">${lvl.id}. ${lvl.name}</span>
        <span class="level-card-meta">${status}</span>
      `;
      if (isUnlocked) {
        card.addEventListener('click', () => {
          initLevel(idx);
          gameState = STATE.PLAYING;
          hud.classList.remove('hidden');
          hideOverlay();
        });
      }
      levelGrid.appendChild(card);
    });

    levelGrid.classList.remove('hidden');
    btnBackMenu.classList.remove('hidden');
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function startGame() {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    const startIdx = unlockedLevel > 0 ? unlockedLevel : 0;
    if (startIdx === 0) {
      totalScore = 0;
    }
    toastTimer = 0;
    initLevel(startIdx);
    gameState = STATE.PLAYING;
    hud.classList.remove('hidden');
    hideOverlay();
  }

  function nextLevel() {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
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
      showOverlay(
        'PAUSED',
        `Stratum ${LEVELS[currentLevelIndex].id}: ${LEVELS[currentLevelIndex].name}`,
        'RESUME',
        true
      );
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      hideOverlay();
    }
  }

  function update(dt) {
    if (gameState !== STATE.PLAYING) return;

    totalPlaytime += dt;
    const cfg = LEVELS[currentLevelIndex];
    const w = world.width;
    const h = world.height;

    // Smooth movement input with acceleration & friction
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
      player.vx += dx * player.accel * dt;
      player.vy += dy * player.accel * dt;
      player.angle = Math.atan2(dy, dx);
      if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
      player.isMoving = true;
    } else {
      player.isMoving = false;
    }

    // Apply damping
    const damp = Math.exp(-player.friction * dt);
    player.vx *= damp;
    player.vy *= damp;

    // Clamp max speed
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > player.maxSpeed) {
      player.vx = (player.vx / speed) * player.maxSpeed;
      player.vy = (player.vy / speed) * player.maxSpeed;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Advance walking & idle animations
    player.idlePhase += dt * 3;
    if (speed > 12) {
      player.walkPhase += dt * (speed * 0.065);
    } else {
      player.walkPhase = 0;
    }
    const targetTilt = (player.vx / player.maxSpeed) * 0.14;
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 12);

    // Boundary restrictions
    if (player.x < player.radius) {
      player.x = player.radius;
      player.vx = 0;
    } else if (player.x > w - player.radius) {
      player.x = w - player.radius;
      player.vx = 0;
    }
    if (player.y < player.radius) {
      player.y = player.radius;
      player.vy = 0;
    } else if (player.y > h - player.radius) {
      player.y = h - player.radius;
      player.vy = 0;
    }

    // Solid collision detection with rocks, mushroom trunks & prism stalks (2-pass for glitch-free sliding)
    for (let pass = 0; pass < 2; pass++) {
      for (const obj of solidObjects) {
        const d = dist(player, obj);
        const minDist = player.radius + obj.radius;
        if (d < minDist && d > 0.0001) {
          const nx = (player.x - obj.x) / d;
          const ny = (player.y - obj.y) / d;
          const overlap = minDist - d;
          player.x += nx * overlap;
          player.y += ny * overlap;

          const dot = player.vx * nx + player.vy * ny;
          if (dot < 0) {
            player.vx -= dot * nx;
            player.vy -= dot * ny;
          }
        }
      }
    }

    // Smooth camera follow clamped to world bounds
    const targetCamX = Math.max(0, Math.min(w - view.width, player.x - view.width / 2));
    const targetCamY = Math.max(0, Math.min(h - view.height, player.y - view.height / 2));
    const camLerp = 1 - Math.exp(-camera.smoothness * dt);
    camera.x += (targetCamX - camera.x) * camLerp;
    camera.y += (targetCamY - camera.y) * camLerp;

    // Update floating ambient spores
    for (const s of ambientSpores) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.phase += dt * 2.5;
      if (s.y < -10) {
        s.y = h + 10;
        s.x = randRange(0, w);
      }
      if (s.x < -10) s.x = w + 10;
      if (s.x > w + 10) s.x = -10;
    }

    // Update glowing plants sway
    for (const p of bgPlants) {
      p.phase += dt * 1.8;
    }

    // Periodic EMP warning & surge in Level 4+ (9.0s cycle in L4, 7.5s in L5)
    if (currentLevelIndex >= 3) {
      const empCycle = currentLevelIndex === 3 ? 9.0 : 7.5;
      const warnStart = empCycle - 2.7;
      const surgeStart = empCycle - 1.2;
      const prevTimer = empTimer;
      empTimer = (empTimer + dt) % empCycle;
      if (empTimer < prevTimer) {
        empTriggeredThisCycle = false;
      }
      empWarning = empTimer >= warnStart && empTimer < surgeStart;
      empActive = empTimer >= surgeStart;

      if (empActive && !empTriggeredThisCycle) {
        empTriggeredThisCycle = true;
        if (lastUsedPrism) {
          lastUsedPrism.lockedTimer = 2.5;
        }
      }
    } else {
      empWarning = false;
      empActive = false;
    }

    // Countdown prism lock timers & auto-unlock
    for (const p of prisms) {
      if (p.lockedTimer > 0) {
        p.lockedTimer = Math.max(0, p.lockedTimer - dt);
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
        totalSporesCollected++;
        totalScore += 100;
        spawnBurst(spore.x, spore.y, '#95d5b2', 10);
        unlockAchievement('first_spore', 'First Spore Gathered', 50);
        updateHUD();
      }
    }

    // Collect hidden bonus path caches
    for (const cache of bonusCaches) {
      cache.phase += dt * 4;
      if (!cache.collected && dist(player, cache) < player.radius + cache.radius + 4) {
        cache.collected = true;
        totalScore += 250;
        spawnBurst(cache.x, cache.y, '#ffd166', 14);
        unlockAchievement('hidden_path', 'Hidden Path Explorer', 150);
        updateHUD();
      }
    }

    if (beamReachedExit) {
      unlockAchievement('corridor_aligned', 'Safe Corridor Aligned', 100);
    }
    if (toastTimer > 0) {
      toastTimer = Math.max(0, toastTimer - dt);
    }
    if (levelFade > 0) {
      levelFade = Math.max(0, levelFade - dt * 1.8);
    }

    // Update interactive burst particles
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const pt = fxParticles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) fxParticles.splice(i, 1);
    }

    // Update moving dormant spore dead-ends with timed activation
    for (const trap of sporeTraps) {
      trap.phase += dt * trap.speed;
      trap.x = trap.baseX + Math.cos(trap.phase) * trap.ampX;
      trap.y = trap.baseY + Math.sin(trap.phase * 0.73 + 1.1) * trap.ampY;

      // Timed activation cycle: DORMANT (2.2s) -> WARNING (1.4s) -> ACTIVE (1.9s)
      trap.cycleTimer = (trap.cycleTimer + dt) % 5.5;
      if (trap.cycleTimer < 2.2) {
        trap.state = 'DORMANT';
      } else if (trap.cycleTimer < 3.6) {
        trap.state = 'WARNING';
      } else {
        trap.state = 'ACTIVE';
      }

      if (
        trap.state === 'ACTIVE' &&
        player.invulnTimer <= 0 &&
        dist(player, trap) < player.radius + trap.radius + 4
      ) {
        player.health -= 20;
        player.invulnTimer = 0.9;
        updateHUD();
        if (player.health <= 0) {
          gameState = STATE.GAME_OVER;
          showOverlay(
            'PERISCOPE LOST',
            `Your probe was overwhelmed by toxic spore traps in Stratum ${cfg.id}.`,
            'RETRY'
          );
          return;
        }
      }
    }

    // Unlock exit node when all spores are gathered, safe corridor beam is aligned, and hyphae network is active
    const requiredHyphae = currentLevelIndex === 0 ? 0 : currentLevelIndex === 4 ? 5 : 3;
    const hyphaeReady = activeHyphaeCount >= requiredHyphae;
    exitNode.unlocked = player.collected >= cfg.sporeCount && beamReachedExit && hyphaeReady;

    // Update patrolling fungal sentries & detection zones
    for (const sentry of hazards) {
      sentry.animPhase += dt * 5;
      const dToPlayer = dist(player, sentry);
      sentry.alerted = dToPlayer < sentry.detectRadius;

      let tx, ty, moveSpeed;
      if (sentry.alerted) {
        tx = player.x;
        ty = player.y;
        moveSpeed = sentry.speed * 1.35;
      } else {
        tx = sentry.targetB ? sentry.bx : sentry.ax;
        ty = sentry.targetB ? sentry.by : sentry.ay;
        moveSpeed = sentry.speed;
        if (Math.hypot(tx - sentry.x, ty - sentry.y) < 8) {
          sentry.targetB = !sentry.targetB;
        }
      }

      const dx = tx - sentry.x;
      const dy = ty - sentry.y;
      const len = Math.hypot(dx, dy);
      if (len > 0.001) {
        sentry.x += (dx / len) * moveSpeed * dt;
        sentry.y += (dy / len) * moveSpeed * dt;
      }

      if (player.invulnTimer <= 0 && dToPlayer < player.radius + sentry.radius) {
        player.health -= 25;
        player.invulnTimer = 1.0;

        // Knockback away from sentry
        if (dToPlayer > 0.001) {
          player.vx += ((player.x - sentry.x) / dToPlayer) * 260;
          player.vy += ((player.y - sentry.y) / dToPlayer) * 260;
        }

        updateHUD();

        if (player.health <= 0) {
          gameState = STATE.GAME_OVER;
          showOverlay(
            'PERISCOPE LOST',
            `Your probe was caught by a fungal sentry in Stratum ${cfg.id} (${cfg.name}).`,
            'RETRY'
          );
          return;
        }
      }
    }

    // Check exit node
    if (exitNode.unlocked && dist(player, exitNode) < player.radius + exitNode.radius) {
      completedLevels.add(cfg.id);
      if (currentLevelIndex + 1 < LEVELS.length) {
        unlockedLevel = Math.max(unlockedLevel, currentLevelIndex + 1);
      }
      if (totalScore > highScore) highScore = totalScore;
      saveProgress();

      if (currentLevelIndex + 1 < LEVELS.length) {
        gameState = STATE.LEVEL_COMPLETE;
        showOverlay(
          `STRATUM ${cfg.id} CLEARED`,
          `Next: Stratum ${cfg.id + 1} — ${LEVELS[currentLevelIndex + 1].name} (advancing automatically...)`,
          'DESCEND DEEPER'
        );
        autoAdvanceTimer = setTimeout(() => {
          if (gameState === STATE.LEVEL_COMPLETE) {
            nextLevel();
          }
        }, 2500);
      } else {
        nextLevel();
      }
    }
  }

  function render() {
    const cfg = LEVELS[currentLevelIndex];
    const w = world.width;
    const h = world.height;

    // Layer 1: Dark purple subterranean cavern background
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0b0612');
    grad.addColorStop(0.55, '#190e26');
    grad.addColorStop(1, cfg.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle purple ambient cavern glow
    const ambientGlow = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.45, Math.max(w, h) * 0.7);
    ambientGlow.addColorStop(0, 'rgba(90, 45, 130, 0.22)');
    ambientGlow.addColorStop(1, 'rgba(10, 5, 18, 0)');
    ctx.fillStyle = ambientGlow;
    ctx.fillRect(0, 0, w, h);

    // Apply smooth camera transform for world-space layers
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Layer 2: Twisted roots
    ctx.save();
    for (const r of bgRoots) {
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.bezierCurveTo(r.cx1, r.cy1, r.cx2, r.cy2, r.x2, r.y2);
      ctx.strokeStyle = 'rgba(34, 20, 48, 0.75)';
      ctx.lineWidth = r.width;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();

    // Layer 3: Giant glowing mushrooms
    for (const m of bgMushrooms) {
      const topY = m.y - m.height;
      // Soft green bioluminescent halo
      const halo = ctx.createRadialGradient(m.x, topY, 4, m.x, topY, m.capWidth * 1.6);
      halo.addColorStop(0, 'rgba(82, 183, 136, 0.22)');
      halo.addColorStop(1, 'rgba(82, 183, 136, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(m.x, topY, m.capWidth * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.beginPath();
      ctx.moveTo(m.x - 6, m.y);
      ctx.quadraticCurveTo(m.x - 3, m.y - m.height * 0.5, m.x - 4, topY);
      ctx.lineTo(m.x + 4, topY);
      ctx.quadraticCurveTo(m.x + 3, m.y - m.height * 0.5, m.x + 6, m.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(42, 32, 58, 0.85)';
      ctx.fill();

      // Cap
      ctx.beginPath();
      ctx.ellipse(m.x, topY, m.capWidth, m.capHeight, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#241738';
      ctx.fill();
      ctx.strokeStyle = m.hue;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Bioluminescent spots on cap
      ctx.fillStyle = 'rgba(149, 213, 178, 0.75)';
      ctx.beginPath();
      ctx.arc(m.x - m.capWidth * 0.35, topY - m.capHeight * 0.35, 3, 0, Math.PI * 2);
      ctx.arc(m.x + m.capWidth * 0.25, topY - m.capHeight * 0.45, 2.5, 0, Math.PI * 2);
      ctx.arc(m.x, topY - m.capHeight * 0.6, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 4: Glowing subterranean plants
    for (const p of bgPlants) {
      const sway = Math.sin(p.phase) * 4;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      ctx.strokeStyle = 'rgba(82, 183, 136, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-6 + sway, -12, -10 + sway, -22);
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6 + sway, -14, 10 + sway, -24);
      ctx.stroke();
      ctx.fillStyle = 'rgba(183, 228, 199, 0.8)';
      ctx.beginPath();
      ctx.arc(-10 + sway, -22, 2.5, 0, Math.PI * 2);
      ctx.arc(10 + sway, -24, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle mycelium threads
    ctx.strokeStyle = 'rgba(116, 198, 157, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const t of myceliumThreads) {
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
    }
    ctx.stroke();

    // Floating ambient spores
    for (const s of ambientSpores) {
      const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(149, 213, 178, ${alpha})`;
      ctx.fill();
    }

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

    // Rocks with dark purple & bioluminescent rim
    for (const rock of rocks) {
      ctx.beginPath();
      ctx.arc(rock.x, rock.y, rock.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1e1629';
      ctx.fill();
      ctx.strokeStyle = '#3b2b52';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Hidden bonus path caches (golden bioluminescent spores)
    for (const cache of bonusCaches) {
      if (cache.collected) continue;
      const glow = 0.65 + 0.35 * Math.sin(cache.phase);
      ctx.beginPath();
      ctx.arc(cache.x, cache.y, cache.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 209, 102, ${glow})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cache.x, cache.y, cache.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 209, 102, ${glow * 0.5})`;
      ctx.lineWidth = 1.5;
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

    // Moving dormant spore dead-ends with timed activation & warning animations
    for (const trap of sporeTraps) {
      ctx.save();
      if (trap.state === 'DORMANT') {
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(72, 52, 94, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(155, 130, 185, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (trap.state === 'WARNING') {
        const warnPulse = 1 + Math.sin(trap.cycleTimer * 18) * 0.25;
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, (trap.radius + 6) * warnPulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 183, 3, 0.55)';
        ctx.fill();
      } else {
        // ACTIVE dangerous collision zone
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, trap.radius + 7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(230, 57, 70, 0.28)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(trap.x, trap.y, trap.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#9d0208';
        ctx.fill();
        ctx.strokeStyle = '#ff758f';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Patrolling fungal sentries with detection zones & animations
    for (const sentry of hazards) {
      const pulse = 1 + Math.sin(sentry.animPhase) * 0.08;

      // Detection zone
      ctx.save();
      ctx.beginPath();
      ctx.arc(sentry.x, sentry.y, sentry.detectRadius, 0, Math.PI * 2);
      ctx.fillStyle = sentry.alerted
        ? 'rgba(230, 57, 70, 0.16)'
        : 'rgba(230, 57, 70, 0.06)';
      ctx.fill();
      ctx.strokeStyle = sentry.alerted
        ? 'rgba(255, 143, 163, 0.6)'
        : 'rgba(230, 57, 70, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated fungal sentry body
      ctx.translate(sentry.x, sentry.y);
      ctx.scale(pulse, 2 - pulse);

      // Tentacle / spore legs
      ctx.strokeStyle = '#9d0208';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const sway = Math.sin(sentry.animPhase + i) * 3;
        ctx.beginPath();
        ctx.moveTo(i * 6, 6);
        ctx.lineTo(i * 8 + sway, 16);
        ctx.stroke();
      }

      // Sentry cap
      ctx.beginPath();
      ctx.arc(0, 0, sentry.radius, 0, Math.PI * 2);
      ctx.fillStyle = sentry.alerted ? '#ff4d6d' : '#e63946';
      ctx.fill();
      ctx.strokeStyle = '#ffccd5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing eye
      ctx.beginPath();
      ctx.arc(0, -1, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff0f3';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -1, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#590d22';
      ctx.fill();

      ctx.restore();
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

    // Glowing interconnected fungal hyphae network
    drawHyphaeNetwork(ctx);

    // Glowing light beams traced through prism stalks
    drawLightBeams(ctx);

    // Interactive rotating prism stalks
    for (const prism of prisms) {
      drawPrismStalk(ctx, prism);
    }

    // Interactive burst particles
    for (const pt of fxParticles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
      ctx.restore();
    }

    // Cute Explorer Character with walking animation
    drawCuteExplorer(ctx, player);

    // End camera transform
    ctx.restore();

    // Smooth level fade-in transition
    if (levelFade > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(5, 8, 7, ${levelFade})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Periodic EMP warning & electrical surge overlay (Level 4+)
    if (gameState === STATE.PLAYING && (empWarning || empActive)) {
      ctx.save();
      ctx.strokeStyle = empActive
        ? 'rgba(130, 200, 255, 0.75)'
        : 'rgba(255, 209, 102, 0.65)';
      ctx.lineWidth = empActive ? 6 : 3;
      ctx.strokeRect(4, 4, w - 8, h - 8);

      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = empActive ? '#90e0ef' : '#ffd166';
      const empCycle = currentLevelIndex === 3 ? 9.0 : 7.5;
      const surgeStart = empCycle - 1.2;
      const empCountdown = Math.max(0, surgeStart - empTimer).toFixed(1);
      ctx.fillText(
        empActive
          ? '⚡ EMP SURGE: LAST PRISM LOCKED ⚡'
          : `⚠ EMP PULSE IN ${empCountdown}s ⚠`,
        w / 2,
        74
      );
      ctx.restore();
    }

    // Clear on-screen objective banner
    if (gameState === STATE.PLAYING) {
      const sporesDone = player.collected >= cfg.sporeCount;
      const requiredHyphae = currentLevelIndex === 0 ? 0 : currentLevelIndex === 4 ? 5 : 3;
      const hyphaePart = requiredHyphae > 0 ? `  •  Hyphae ${Math.min(activeHyphaeCount, requiredHyphae)}/${requiredHyphae} ${activeHyphaeCount >= requiredHyphae ? '✓' : ''}` : '';
      const objText = exitNode.unlocked
        ? 'OBJECTIVE COMPLETE: Enter the glowing Root Node!'
        : `OBJECTIVE: Spores ${player.collected}/${cfg.sporeCount} ${sporesDone ? '✓' : ''}${hyphaePart}  •  Align Prism Beam ${beamReachedExit ? '✓' : '(Click / E)'}`;

      ctx.save();
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const textW = ctx.measureText(objText).width;
      ctx.fillStyle = 'rgba(8, 16, 14, 0.72)';
      ctx.beginPath();
      ctx.roundRect(w / 2 - textW / 2 - 16, h - 44, textW + 32, 28, 14);
      ctx.fill();
      ctx.fillStyle = exitNode.unlocked ? '#95d5b2' : '#d8f3dc';
      ctx.fillText(objText, w / 2, h - 25);
      ctx.restore();
    }

    // Achievement reward toast
    if (gameState === STATE.PLAYING && toastTimer > 0) {
      ctx.save();
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(toastText).width;
      ctx.fillStyle = 'rgba(16, 32, 27, 0.9)';
      ctx.beginPath();
      ctx.roundRect(w / 2 - tw / 2 - 18, 96, tw + 36, 30, 15);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.fillText(toastText, w / 2, 116);
      ctx.restore();
    }
  }

  function spawnBurst(x, y, color, count = 10) {
    if (fxParticles.length > 60) {
      fxParticles.splice(0, fxParticles.length - 60);
    }
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + randRange(-0.2, 0.2);
      const spd = randRange(40, 110);
      fxParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: randRange(2, 4),
        color,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  function rotateNearestPrism(dir) {
    if (!player || prisms.length === 0) return;
    let nearest = null;
    let minD = 95;
    for (const p of prisms) {
      const d = dist(player, p);
      if (d < minD) {
        minD = d;
        nearest = p;
      }
    }
    if (nearest && !(nearest.lockedTimer > 0)) {
      nearest.angle += dir * (Math.PI / 4);
      lastUsedPrism = nearest;
    }
  }

  function drawPrismStalk(ctx, p) {
    const nearPlayer = player && dist(player, p) < 95;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Interaction highlight ring when player is close
    if (nearPlayer) {
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(149, 213, 178, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Stalk base
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.lockedTimer > 0 ? '#2b1d2e' : '#1d2d2a';
    ctx.fill();
    ctx.strokeStyle = p.lockedTimer > 0 ? '#90e0ef' : '#52b788';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Lock countdown timer above locked prism
    if (p.lockedTimer > 0) {
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#90e0ef';
      ctx.fillText(`🔒 ${p.lockedTimer.toFixed(1)}s`, 0, -p.radius - 10);
    }

    // Rotating crystal prism head
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(p.radius - 2, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fillStyle = 'rgba(183, 228, 199, 0.85)';
    ctx.fill();
    ctx.strokeStyle = '#d8f3dc';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawHyphaeNetwork(ctx) {
    for (const link of hyphaeLinks) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(link.a.x, link.a.y);
      ctx.quadraticCurveTo(link.cx, link.cy, link.b.x, link.b.y);
      if (link.active) {
        ctx.strokeStyle = beamReachedExit
          ? 'rgba(82, 183, 136, 0.5)'
          : 'rgba(230, 57, 70, 0.35)';
        ctx.lineWidth = beamReachedExit ? 13 : 10;
        ctx.stroke();
        ctx.strokeStyle = beamReachedExit
          ? 'rgba(183, 228, 199, 0.95)'
          : 'rgba(255, 143, 163, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(116, 198, 157, 0.18)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  function drawLightBeams(ctx) {
    if (!lightSource) return;

    // Reset hyphae active states & safe corridor flag
    beamReachedExit = false;
    for (const link of hyphaeLinks) {
      link.active = false;
    }

    // Draw emitter node
    ctx.save();
    ctx.beginPath();
    ctx.arc(lightSource.x, lightSource.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#b7e4c7';
    ctx.fill();

    let bx = lightSource.x;
    let by = lightSource.y;
    let angle = lightSource.angle;
    const visited = new Set();
    const litNodes = new Set([lightSource]);

    const points = [{ x: bx, y: by }];

    for (let bounce = 0; bounce < 10; bounce++) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let closestT = 2200;
      let hitPrism = null;

      for (const p of prisms) {
        if (visited.has(p)) continue;
        const fx = bx - p.x;
        const fy = by - p.y;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - p.radius * p.radius;
        const disc = b * b - 4 * c;
        if (disc >= 0) {
          const t = (-b - Math.sqrt(disc)) / 2;
          if (t > 4 && t < closestT) {
            closestT = t;
            hitPrism = p;
          }
        }
      }

      if (hitPrism) {
        points.push({ x: hitPrism.x, y: hitPrism.y });
        visited.add(hitPrism);
        litNodes.add(hitPrism);
        bx = hitPrism.x;
        by = hitPrism.y;
        angle = hitPrism.angle;
      } else {
        // Check if beam reaches exitNode destination
        if (exitNode) {
          const fx = bx - exitNode.x;
          const fy = by - exitNode.y;
          const b = 2 * (fx * dx + fy * dy);
          const c = fx * fx + fy * fy - exitNode.radius * exitNode.radius;
          const disc = b * b - 4 * c;
          if (disc >= 0) {
            const t = (-b - Math.sqrt(disc)) / 2;
            if (t > 4 && t < closestT) {
              closestT = t;
              beamReachedExit = true;
            }
          }
        }
        points.push({ x: bx + dx * closestT, y: by + dy * closestT });
        break;
      }
    }

    // Activate hyphae pathways between lit nodes & cache count
    activeHyphaeCount = 0;
    for (const link of hyphaeLinks) {
      if (litNodes.has(link.a) && litNodes.has(link.b)) {
        link.active = true;
        activeHyphaeCount++;
      }
    }

    // Outer bioluminescent glow (green for safe corridor, red for misaligned)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.strokeStyle = beamReachedExit
      ? 'rgba(82, 183, 136, 0.35)'
      : 'rgba(230, 57, 70, 0.28)';
    ctx.lineWidth = beamReachedExit ? 14 : 11;
    ctx.stroke();

    // Inner bright beam core
    ctx.strokeStyle = beamReachedExit
      ? 'rgba(216, 243, 220, 0.95)'
      : 'rgba(255, 143, 163, 0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Destination feedback ring at beam endpoint
    const endPt = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(endPt.x, endPt.y, beamReachedExit ? 14 : 8, 0, Math.PI * 2);
    ctx.fillStyle = beamReachedExit
      ? 'rgba(82, 183, 136, 0.45)'
      : 'rgba(230, 57, 70, 0.5)';
    ctx.fill();
    ctx.restore();
  }

  function drawCuteExplorer(ctx, p) {
    const bob = p.isMoving
      ? Math.abs(Math.sin(p.walkPhase)) * 2.8
      : Math.sin(p.idlePhase) * 0.9;
    const leftFootOffset = Math.sin(p.walkPhase) * 4.5;
    const rightFootOffset = -Math.sin(p.walkPhase) * 4.5;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt || 0);
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 10) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Soft ground shadow
    ctx.beginPath();
    ctx.ellipse(0, p.radius - 1, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fill();

    // Animated walking feet
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.ellipse(-5, p.radius - 3 + leftFootOffset * 0.4, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5, p.radius - 3 + rightFootOffset * 0.4, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body bobbing
    ctx.translate(0, -bob);

    // Spore-tank backpack
    ctx.fillStyle = '#40916c';
    ctx.beginPath();
    ctx.roundRect(-p.facing * 12 - 4, -5, 8, 13, 3);
    ctx.fill();

    // Cute rounded explorer body / suit
    ctx.beginPath();
    ctx.arc(0, 2, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#74c69d';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#1b4332';
    ctx.stroke();

    // Explorer head / hood
    ctx.beginPath();
    ctx.arc(0, -5, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d8f3dc';
    ctx.fill();
    ctx.stroke();

    // Cute eyes looking in facing direction
    const eyeOffsetX = p.facing * 2.5;
    ctx.fillStyle = '#081c15';
    ctx.beginPath();
    ctx.arc(eyeOffsetX - 3, -5, 1.7, 0, Math.PI * 2);
    ctx.arc(eyeOffsetX + 3, -5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 143, 163, 0.55)';
    ctx.beginPath();
    ctx.arc(eyeOffsetX - 5.2, -3, 1.6, 0, Math.PI * 2);
    ctx.arc(eyeOffsetX + 5.2, -3, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Periscope / glowing fungal antenna on top
    ctx.strokeStyle = '#52b788';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -20);
    ctx.lineTo(p.facing * 4, -20);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.facing * 4.5, -20, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#b7e4c7';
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
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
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

    if (gameState === STATE.PLAYING) {
      if (e.code === 'KeyE') rotateNearestPrism(1);
      if (e.code === 'KeyQ') rotateNearestPrism(-1);
    }
  });

  canvas.addEventListener('click', (e) => {
    if (gameState !== STATE.PLAYING) return;
    const rect = canvas.getBoundingClientRect();
    const worldX = e.clientX - rect.left + camera.x;
    const worldY = e.clientY - rect.top + camera.y;
    for (const p of prisms) {
      if (Math.hypot(worldX - p.x, worldY - p.y) <= p.radius + 14) {
        if (!(p.lockedTimer > 0)) {
          p.angle += Math.PI / 4;
          lastUsedPrism = p;
        }
        break;
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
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

  btnResume.addEventListener('click', () => {
    if (gameState === STATE.PAUSED) togglePause();
  });

  btnRestart.addEventListener('click', () => {
    initLevel(currentLevelIndex);
    gameState = STATE.PLAYING;
    hideOverlay();
  });

  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = `SOUND: ${soundEnabled ? 'ON' : 'OFF'}`;
  });

  btnMenu.addEventListener('click', () => {
    gameState = STATE.MENU;
    hud.classList.add('hidden');
    showOverlay(
      'MYCELLIUM PERISCOPE',
      'Navigate the subterranean fungal network. Gather bioluminescent spores and reach the root node.',
      unlockedLevel > 0 ? `CONTINUE STRATUM ${unlockedLevel + 1}` : 'DIVE INTO SOIL'
    );
  });

  btnLevelSelect.addEventListener('click', showLevelSelect);
  btnStats.addEventListener('click', showStatsScreen);

  btnBackMenu.addEventListener('click', () => {
    showOverlay(
      'MYCELLIUM PERISCOPE',
      'Navigate the subterranean fungal network. Gather bioluminescent spores and reach the root node.',
      unlockedLevel > 0 ? `CONTINUE STRATUM ${unlockedLevel + 1}` : 'DIVE INTO SOIL'
    );
  });

  // Initialize
  loadProgress();
  if (unlockedLevel > 0 || completedLevels.size > 0 || highScore > 0) {
    showOverlay(
      'MYCELLIUM PERISCOPE',
      `Welcome back! Stratum ${unlockedLevel + 1} unlocked • Best Score: ${highScore} • Achievements: ${unlockedAchievements.size}`,
      `CONTINUE STRATUM ${unlockedLevel + 1}`
    );
  }
  resizeCanvas();
  requestAnimationFrame((t) => {
    lastTime = t;
    requestAnimationFrame(gameLoop);
  });
})();
