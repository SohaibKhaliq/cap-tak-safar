import './style.css';
import { SoundEngine } from './audio/sound';
import { CapTakSafarEngine } from './game/engine';
import {
  computeReward,
  GamePhase,
  HudSnapshot,
  MAX_OIL_ML,
  PERFECT_MIN_ML,
} from './game/types';
import {
  buildBottleSvg,
  SVG_BRAKE_DISC,
  SVG_CHEV_LEFT,
  SVG_CHEV_RIGHT,
  SVG_CLOCK,
  SVG_COPY,
  SVG_HOURGLASS,
  SVG_JUMP_ARROW,
  SVG_LEAF_MARK,
  SVG_MAGNET,
  SVG_OIL_DROP,
  SVG_PAUSE,
  SVG_PIN,
  SVG_PLAY,
  SVG_ROTATE,
  SVG_SHIELD,
  SVG_SOUND_OFF,
  SVG_SOUND_ON,
  SVG_WARNING,
} from './ui/svgs';

const sound = new SoundEngine();
const canvasHost = document.getElementById('game-canvas')!;
const uiLayer = document.getElementById('ui-layer')!;
const speedLines = document.getElementById('speed-lines')!;
const rainVignette = document.getElementById('rain-vignette')!;

let phase: GamePhase = 'start';
let fillOilMl = 0;
let lastRideStats = { maxCombo: 0, dodges: 0, elapsedS: 0 };
let finalOilMl = MAX_OIL_ML;
let tiltLeftHeld = false;
let tiltRightHeld = false;

// Active Ride direct DOM refs (zero-GC 20Hz HUD updates!)
let rideRefs: {
  oilVal: HTMLElement;
  timeVal: HTMLElement;
  progVal: HTMLElement;
  oilBar: HTMLElement;
  powerStrip: HTMLElement;
  warnWrap: HTMLElement;
  warnBadge: HTMLElement;
  warnText: HTMLElement;
  toastEl: HTMLElement;
  toastMain: HTMLElement;
  toastSub: HTMLElement;
  balCard: HTMLElement;
  balMini: HTMLElement;
  balLiquidRect: SVGRectElement;
  balMeniscus: SVGEllipseElement;
  balThumb: HTMLElement;
  brakeBtn: HTMLElement;
  pauseModal: HTMLElement;
  pauseBtn: HTMLElement;
  soundBtn: HTMLElement;
  lastToastSeq: number;
} | null = null;

let fillRaf = 0;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function updateBalanceInput(): void {
  const dir: -1 | 0 | 1 =
    tiltLeftHeld && !tiltRightHeld ? -1 : tiltRightHeld && !tiltLeftHeld ? 1 : 0;
  engine.setBalanceInput(dir);
}

const engine = new CapTakSafarEngine(
  canvasHost,
  sound,
  (hud) => updateRideHud(hud),
  (savedOil, stats) => {
    finalOilMl = Math.round(savedOil);
    lastRideStats = stats;
    showCapTwistScreen();
  }
);

// ---------- STAGE 0: START SCREEN ----------
function showStartScreen(): void {
  cancelAnimationFrame(fillRaf);
  phase = 'start';
  engine.setPhase('start');
  rideRefs = null;
  speedLines.style.opacity = '0';
  rainVignette.style.opacity = '0';

  uiLayer.innerHTML = `
    <div class="screen-overlay start-screen">
      <div class="start-top-bar">
        <div class="z-glass-pill start-brand-pill">
          <div class="z-brand-leaf">${SVG_LEAF_MARK}</div>
          <span>Zulfaya Botanics</span>
        </div>
        <button class="z-icon-btn" id="btn-sound-start" aria-label="Toggle sound">
          ${sound.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON}
        </button>
      </div>

      <div class="start-center">
        <h1 class="game-title">Cap Tak<span>Safar</span></h1>
        <div class="start-hero-wrap">
          <img class="start-hero-img" src="./assets/rider-hero.webp" alt="Zulfaya rider holding open red hair oil bottle" />
        </div>
      </div>

      <div class="start-card">
        <div class="howto-steps">
          <div class="howto-chip">
            <span class="howto-num">1</span>
            <span class="howto-label">145ml bharo</span>
          </div>
          <div class="howto-chip">
            <span class="howto-num">2</span>
            <span class="howto-label">Bacha ke chalao</span>
          </div>
          <div class="howto-chip">
            <span class="howto-num">3</span>
            <span class="howto-label">Cap lagao</span>
          </div>
        </div>
        <p class="start-sub">Gaddhe, bakri, rickshaw aur baraat se bacho. Jitna oil bachega, utna bara discount!</p>
        <button class="z-primary-btn" id="btn-start-play">Khelna Shuru Karo</button>
      </div>
    </div>
  `;

  document.getElementById('btn-sound-start')!.addEventListener('click', (e) => {
    sound.unlock();
    const muted = sound.toggleMute();
    (e.currentTarget as HTMLElement).innerHTML = muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
  });

  document.getElementById('btn-start-play')!.addEventListener('click', () => {
    sound.unlock();
    sound.playUiClick();
    showFillScreen();
  });
}

// ---------- STAGE 1: BOTTLE BHARO ----------
function showFillScreen(): void {
  cancelAnimationFrame(fillRaf);
  phase = 'fill';
  engine.setPhase('fill');
  rideRefs = null;
  fillOilMl = 0;

  let pouring = false;
  let released = false;
  let lastT = performance.now();
  let autoTimer = 0;
  let overflowTimer = 0;

  uiLayer.innerHTML = `
    <div class="screen-overlay fill-screen">
      <div class="start-top-bar">
        <div class="z-glass-pill start-brand-pill">
          <div class="z-brand-leaf">${SVG_LEAF_MARK}</div>
          <span>Stage 1 / 3</span>
        </div>
        <button class="z-icon-btn" id="btn-sound-fill" aria-label="Toggle sound">
          ${sound.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON}
        </button>
      </div>

      <div class="stage-header">
        <span class="stage-kicker">Bottle Bharo</span>
        <h2 class="stage-title">145ml par chhor do!</h2>
        <p class="stage-desc">Daba ke rakho jab tak laal oil lime line tak na aa jaye.</p>
      </div>

      <div class="fill-arena">
        <div class="fill-spout"></div>
        <div class="fill-stream" id="fill-stream"></div>
        <div class="fill-overflow-drops" id="fill-drops"></div>

        <div class="fill-bottle-wrap">
          <div class="fill-ml-readout">
            <span class="fill-ml-val" id="fill-ml-val">0ml</span>
            <span class="fill-ml-sub">Target 145</span>
          </div>
          ${buildBottleSvg('fill-b', false)}
          <div class="fill-target-marker">
            <span class="fill-target-line"></span>
            <span class="fill-target-tag">145ml</span>
          </div>
        </div>
      </div>

      <div class="fill-controls">
        <div class="fill-status-line" id="fill-status">Hold karo — oil bharega!</div>
        <button class="fill-hold-btn" id="btn-hold-fill">Daba Ke Rakho (Hold to Fill)</button>
        <button class="z-primary-btn hidden" id="btn-go-ride">Chalo Safar Shuru!</button>
      </div>
    </div>
  `;

  const streamEl = document.getElementById('fill-stream')!;
  const dropsEl = document.getElementById('fill-drops')!;
  const mlValEl = document.getElementById('fill-ml-val')!;
  const statusEl = document.getElementById('fill-status')!;
  const holdBtn = document.getElementById('btn-hold-fill')!;
  const goBtn = document.getElementById('btn-go-ride')!;
  const liqRect = document.getElementById('fill-b-liquid-rect') as unknown as SVGRectElement;
  const meniscus = document.getElementById('fill-b-meniscus') as unknown as SVGEllipseElement;

  const updateVisual = () => {
    const clamped = Math.max(0, Math.min(168, fillOilMl));
    const yBottom = 264;
    const yTop = 86; // 145ml neck shoulder line
    const frac = Math.min(1.12, clamped / MAX_OIL_ML);
    const ySurf = yBottom - (yBottom - yTop) * frac;
    liqRect.setAttribute('y', ySurf.toFixed(1));
    meniscus.setAttribute('cy', ySurf.toFixed(1));
    mlValEl.textContent = `${Math.min(145, Math.round(fillOilMl))}ml`;
  };
  updateVisual();

  const spawnOverflowDrop = () => {
    const d = document.createElement('span');
    d.className = 'overflow-drop';
    d.style.left = `${35 + Math.random() * 50}%`;
    dropsEl.appendChild(d);
    setTimeout(() => d.remove(), 680);
  };

  const finishFill = () => {
    if (released) return;
    released = true;
    pouring = false;
    streamEl.classList.remove('pouring');
    holdBtn.classList.remove('active');
    sound.setFillTone(false, 0);

    let finalStart = Math.round(fillOilMl);
    if (fillOilMl >= PERFECT_MIN_ML && fillOilMl <= 148) {
      finalStart = MAX_OIL_ML;
      fillOilMl = MAX_OIL_ML;
      statusEl.textContent = 'PERFECT! 145ml poora bhara!';
      statusEl.classList.remove('bad');
      sound.playPowerUp('herb');
    } else if (fillOilMl > 148) {
      finalStart = 128;
      fillOilMl = 128;
      statusEl.textContent = 'Overfill! Oil bahar gir gaya — 128ml bacha';
      statusEl.classList.add('bad');
      sound.playSplash(0.95);
    } else if (fillOilMl < 60) {
      finalStart = Math.max(55, finalStart);
      statusEl.textContent = `Bahut kam! ${finalStart}ml se safar shuru`;
      statusEl.classList.add('bad');
      sound.playSplash(0.45);
    } else {
      statusEl.textContent = `Underfill: ${finalStart}ml se chalte hain!`;
      statusEl.classList.remove('bad');
      sound.playUiClick();
    }

    updateVisual();
    holdBtn.classList.add('hidden');
    goBtn.classList.remove('hidden');
  };

  const startPour = (e: Event) => {
    e.preventDefault();
    if (released) return;
    sound.unlock();
    pouring = true;
    streamEl.classList.add('pouring');
    holdBtn.classList.add('active');
    statusEl.textContent = 'Dhyan se! 145ml line par chhoro...';
    statusEl.classList.remove('bad');
  };

  const endPour = (e: Event) => {
    e.preventDefault();
    if (!pouring || released) return;
    finishFill();
  };

  holdBtn.addEventListener('pointerdown', startPour);
  window.addEventListener('pointerup', endPour, { passive: false });
  holdBtn.addEventListener('pointercancel', endPour);

  const onFillKeyDown = (e: KeyboardEvent) => {
    if (phase !== 'fill') return;
    if (e.code === 'Space' || e.code === 'Enter') {
      if (!released) startPour(e);
      else beginRide();
    }
  };
  const onFillKeyUp = (e: KeyboardEvent) => {
    if (phase !== 'fill') return;
    if (e.code === 'Space' || e.code === 'Enter') endPour(e);
  };
  window.addEventListener('keydown', onFillKeyDown);
  window.addEventListener('keyup', onFillKeyUp);

  const beginRide = () => {
    cleanupFill();
    sound.playUiClick();
    showRideHud();
    engine.startRide(Math.max(55, Math.min(MAX_OIL_ML, Math.round(fillOilMl))));
  };

  const cleanupFill = () => {
    cancelAnimationFrame(fillRaf);
    window.removeEventListener('pointerup', endPour);
    window.removeEventListener('keydown', onFillKeyDown);
    window.removeEventListener('keyup', onFillKeyUp);
    sound.setFillTone(false, 0);
  };

  goBtn.addEventListener('click', beginRide);
  document.getElementById('btn-sound-fill')!.addEventListener('click', (e) => {
    sound.unlock();
    const muted = sound.toggleMute();
    (e.currentTarget as HTMLElement).innerHTML = muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
  });

  const stepFill = (now: number) => {
    if (phase !== 'fill') {
      cleanupFill();
      return;
    }
    const dt = Math.min(0.12, (now - lastT) / 1000);
    lastT = now;

    if (pouring && !released) {
      fillOilMl += 66 * dt; // ~2.2s smooth satisfying pour to 145ml!
      sound.setFillTone(true, Math.min(1, fillOilMl / MAX_OIL_ML));
      if (fillOilMl > 146) {
        overflowTimer -= dt;
        if (overflowTimer <= 0) {
          spawnOverflowDrop();
          overflowTimer = 0.09;
        }
        statusEl.textContent = 'OVERFILL! Abhi chhor do!';
        statusEl.classList.add('bad');
      }
      if (fillOilMl >= 166) {
        finishFill();
      }
      updateVisual();
    } else if (released) {
      autoTimer += dt;
      if (autoTimer > 2.6 && fillOilMl >= 144) {
        beginRide();
        return;
      }
    }

    fillRaf = requestAnimationFrame(stepFill);
  };
  fillRaf = requestAnimationFrame(stepFill);
}

// ---------- STAGE 2: ACTIVE RIDE HUD ----------
function showRideHud(): void {
  cancelAnimationFrame(fillRaf);
  phase = 'ride';
  tiltLeftHeld = false;
  tiltRightHeld = false;

  uiLayer.innerHTML = `
    <div class="ride-hud">
      <div class="hud-top-stack">
        <div class="hud-row">
          <div class="hud-logo-mini">
            <div class="z-brand-leaf">${SVG_LEAF_MARK}</div>
            <div class="hud-mini-title">Cap Tak<span>Safar</span></div>
          </div>

          <div class="hud-pills">
            <div class="z-glass-pill hud-pill">
              <span class="hud-pill-icon">${SVG_OIL_DROP}</span>
              <span class="hud-pill-text">
                <span class="hud-pill-lbl">Oil</span>
                <span class="hud-pill-val" id="hud-oil">145ml</span>
              </span>
            </div>
            <div class="z-glass-pill hud-pill">
              <span class="hud-pill-icon">${SVG_CLOCK}</span>
              <span class="hud-pill-text">
                <span class="hud-pill-lbl">Waqt</span>
                <span class="hud-pill-val" id="hud-time">1:08</span>
              </span>
            </div>
            <div class="z-glass-pill hud-pill">
              <span class="hud-pill-icon">${SVG_PIN}</span>
              <span class="hud-pill-text">
                <span class="hud-pill-lbl">Manzil</span>
                <span class="hud-pill-val" id="hud-prog">0%</span>
              </span>
            </div>
          </div>

          <div class="hud-top-actions">
            <button class="z-icon-btn" id="btn-sound-ride" aria-label="Toggle sound">
              ${sound.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON}
            </button>
            <button class="z-icon-btn" id="btn-pause-ride" aria-label="Pause game">
              ${SVG_PAUSE}
            </button>
          </div>
        </div>

        <div class="oil-meter-shell" aria-label="Oil level meter">
          <div class="oil-meter-fill" id="hud-oil-bar"></div>
        </div>

        <div class="power-strip" id="hud-power-strip"></div>

        <div class="warning-ribbon-wrap" id="hud-warn-wrap">
          <span class="warning-title-badge" id="hud-warn-badge">OBSTACLE</span>
          <div class="warning-ribbon">
            ${SVG_WARNING}
            <span id="hud-warn-text">Rickshaw! Raasta tang hai</span>
          </div>
        </div>
      </div>

      <div class="ride-toast" id="hud-toast">
        <span class="toast-main" id="hud-toast-main"></span>
        <span class="toast-sub" id="hud-toast-sub"></span>
      </div>

      <div class="hud-bottom-bar">
        <div class="balance-card" id="hud-bal-card">
          <div class="balance-bottle-mini" id="hud-bal-mini">
            ${buildBottleSvg('bal-b', false)}
          </div>
          <div class="balance-info">
            <span class="balance-title">Bottle Balance</span>
            <div class="balance-controls-row">
              <button class="tilt-btn" id="btn-tilt-l" aria-label="Tilt bottle left">${SVG_CHEV_LEFT}</button>
              <div class="balance-track">
                <span class="balance-center-tick"></span>
                <span class="balance-thumb" id="hud-bal-thumb"></span>
              </div>
              <button class="tilt-btn" id="btn-tilt-r" aria-label="Tilt bottle right">${SVG_CHEV_RIGHT}</button>
            </div>
          </div>
        </div>

        <div class="right-controls">
          <div class="action-mini-row">
            <button class="jump-btn" id="btn-jump" aria-label="Jump">
              ${SVG_JUMP_ARROW}
              <span>JUMP</span>
            </button>
          </div>
          <button class="brake-btn" id="btn-brake" aria-label="Hold to brake">
            ${SVG_BRAKE_DISC}
            <span>BRAKE</span>
          </button>
        </div>
      </div>
    </div>

    <div class="modal-backdrop hidden" id="pause-modal">
      <div class="modal-card">
        <h2>Safar Ruka Hai</h2>
        <p class="start-sub">Swipe Left/Right = Lane badlo &nbsp;•&nbsp; Up/Jump = Chhalang &nbsp;•&nbsp; Arrows = Balance</p>
        <button class="z-primary-btn" id="btn-resume">Jari Rakho</button>
        <button class="z-secondary-btn" id="btn-restart-from-pause">Dobara Shuru Karo</button>
      </div>
    </div>
  `;

  rideRefs = {
    oilVal: document.getElementById('hud-oil')!,
    timeVal: document.getElementById('hud-time')!,
    progVal: document.getElementById('hud-prog')!,
    oilBar: document.getElementById('hud-oil-bar')!,
    powerStrip: document.getElementById('hud-power-strip')!,
    warnWrap: document.getElementById('hud-warn-wrap')!,
    warnBadge: document.getElementById('hud-warn-badge')!,
    warnText: document.getElementById('hud-warn-text')!,
    toastEl: document.getElementById('hud-toast')!,
    toastMain: document.getElementById('hud-toast-main')!,
    toastSub: document.getElementById('hud-toast-sub')!,
    balCard: document.getElementById('hud-bal-card')!,
    balMini: document.getElementById('hud-bal-mini')!,
    balLiquidRect: document.getElementById('bal-b-liquid-rect') as unknown as SVGRectElement,
    balMeniscus: document.getElementById('bal-b-meniscus') as unknown as SVGEllipseElement,
    balThumb: document.getElementById('hud-bal-thumb')!,
    brakeBtn: document.getElementById('btn-brake')!,
    pauseModal: document.getElementById('pause-modal')!,
    pauseBtn: document.getElementById('btn-pause-ride')!,
    soundBtn: document.getElementById('btn-sound-ride')!,
    lastToastSeq: 0,
  };

  // Pause & Sound
  rideRefs.soundBtn.addEventListener('click', () => {
    sound.unlock();
    const muted = sound.toggleMute();
    rideRefs!.soundBtn.innerHTML = muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
  });

  const syncPauseUi = (isPaused: boolean) => {
    if (!rideRefs) return;
    rideRefs.pauseModal.classList.toggle('hidden', !isPaused);
    rideRefs.pauseBtn.innerHTML = isPaused ? SVG_PLAY : SVG_PAUSE;
  };

  rideRefs.pauseBtn.addEventListener('click', () => {
    sound.unlock();
    syncPauseUi(engine.togglePause());
  });
  document.getElementById('btn-resume')!.addEventListener('click', () => {
    engine.setPaused(false);
    syncPauseUi(false);
  });
  document.getElementById('btn-restart-from-pause')!.addEventListener('click', () => {
    syncPauseUi(false);
    showFillScreen();
  });

  // Bottle Balance buttons (hold left/right)
  const tiltL = document.getElementById('btn-tilt-l')!;
  const tiltR = document.getElementById('btn-tilt-r')!;

  const bindTilt = (el: HTMLElement, side: 'left' | 'right') => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sound.unlock();
      if (side === 'left') tiltLeftHeld = true;
      else tiltRightHeld = true;
      updateBalanceInput();
    });
    const release = () => {
      if (side === 'left') tiltLeftHeld = false;
      else tiltRightHeld = false;
      updateBalanceInput();
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
  };
  bindTilt(tiltL, 'left');
  bindTilt(tiltR, 'right');

  // Jump button
  const jumpBtn = document.getElementById('btn-jump')!;
  jumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sound.unlock();
    engine.jump();
  });

  // Big red BRAKE button
  const brakeBtn = rideRefs.brakeBtn;
  brakeBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sound.unlock();
    engine.setBraking(true);
    brakeBtn.classList.add('active');
  });
  const endBrake = () => {
    engine.setBraking(false);
    brakeBtn.classList.remove('active');
  };
  brakeBtn.addEventListener('pointerup', endBrake);
  brakeBtn.addEventListener('pointercancel', endBrake);
  brakeBtn.addEventListener('pointerleave', endBrake);
}

function updateRideHud(hud: HudSnapshot): void {
  if (!rideRefs || phase !== 'ride') return;

  rideRefs.oilVal.textContent = `${hud.oilMl}ml`;
  rideRefs.timeVal.textContent = formatClock(hud.timeLeftS);
  rideRefs.progVal.textContent = `${hud.progressPct}%`;
  const pct = Math.max(0, Math.min(100, (hud.oilMl / MAX_OIL_ML) * 100));
  rideRefs.oilBar.style.width = `${pct.toFixed(1)}%`;

  // Speed lines & rain atmospheric mood
  speedLines.style.opacity = hud.speedKmh > 56 && !hud.isBraking ? '0.45' : '0';
  rainVignette.style.opacity = hud.isRaining ? '1' : '0';

  // Active power-ups strip
  const chips: string[] = [];
  if (hud.hasShield) chips.push(`<span class="power-chip">${SVG_SHIELD} Shield</span>`);
  if (hud.slowLeftS > 0) chips.push(`<span class="power-chip">${SVG_HOURGLASS} ${Math.ceil(hud.slowLeftS)}s</span>`);
  if (hud.magnetLeftS > 0) chips.push(`<span class="power-chip">${SVG_MAGNET} ${Math.ceil(hud.magnetLeftS)}s</span>`);
  rideRefs.powerStrip.innerHTML = chips.join('');

  // Dynamic red Roman-Urdu warning ribbon
  if (hud.warning) {
    rideRefs.warnWrap.classList.add('show');
    rideRefs.warnBadge.textContent = hud.warning.label;
    rideRefs.warnText.textContent = hud.warning.ribbon;
  } else {
    rideRefs.warnWrap.classList.remove('show');
  }

  // Toast feedback
  if (hud.toast) {
    rideRefs.toastEl.classList.add('show');
    rideRefs.toastEl.classList.toggle('warn', hud.toast.kind === 'warn');
    rideRefs.toastEl.classList.toggle('power', hud.toast.kind === 'power');
    rideRefs.toastMain.textContent = hud.toast.text;
    rideRefs.toastSub.textContent = hud.toast.sub || '';
  } else {
    rideRefs.toastEl.classList.remove('show');
  }

  // Sync live Bottle Balance mini-SVG with 3D bottle angle & level!
  const deg = hud.bottleTilt * 36;
  rideRefs.balMini.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  const ySurf = 264 - (264 - 86) * (hud.oilMl / MAX_OIL_ML);
  rideRefs.balLiquidRect.setAttribute('y', ySurf.toFixed(1));
  rideRefs.balMeniscus.setAttribute('cy', ySurf.toFixed(1));

  const thumbLeft = 50 + hud.bottleTilt * 44;
  rideRefs.balThumb.style.left = `${thumbLeft.toFixed(1)}%`;
  const isDanger = hud.isSpilling || Math.abs(hud.bottleTilt) > 0.64;
  rideRefs.balThumb.classList.toggle('danger', isDanger);
  rideRefs.balCard.classList.toggle('danger', isDanger);
}

// ---------- STAGE 3: CAP TWIST INTERACTION (5 TWISTS) ----------
function showCapTwistScreen(): void {
  phase = 'cap';
  engine.setPhase('cap');
  rideRefs = null;
  speedLines.style.opacity = '0';
  rainVignette.style.opacity = '0';

  let twists = 0;
  const needed = 5;

  uiLayer.innerHTML = `
    <div class="screen-overlay cap-screen">
      <div class="start-top-bar">
        <div class="z-glass-pill start-brand-pill">
          <div class="z-brand-leaf">${SVG_LEAF_MARK}</div>
          <span>Stage 3 / 3</span>
        </div>
        <div class="z-glass-pill hud-pill">
          <span class="hud-pill-icon">${SVG_OIL_DROP}</span>
          <span class="hud-pill-val">${finalOilMl}ml Saved</span>
        </div>
      </div>

      <div class="stage-header">
        <span class="stage-kicker">Manzil Aa Gayi!</span>
        <h2 class="stage-title">Cap Band Karo!</h2>
        <p class="stage-desc">5 baar tap ya twist karke bottle seal karo.</p>
      </div>

      <div class="cap-stage-wrap" id="cap-tap-area" role="button" tabindex="0" aria-label="Tap to twist cap onto bottle">
        <div class="cap-pulse-ring" id="cap-ring"></div>
        ${buildBottleSvg('cap-b', true)}
      </div>

      <div class="fill-controls">
        <div class="cap-progress-dots" id="cap-dots">
          ${Array.from({ length: needed }, () => '<span class="cap-dot"></span>').join('')}
        </div>
        <button class="z-primary-btn" id="btn-twist-cap">
          <span style="display:inline-flex;width:22px;height:22px">${SVG_ROTATE}</span>
          <span id="cap-btn-lbl">Cap Ghumao (0/5)</span>
        </button>
      </div>
    </div>
  `;

  const liqRect = document.getElementById('cap-b-liquid-rect') as unknown as SVGRectElement;
  const meniscus = document.getElementById('cap-b-meniscus') as unknown as SVGEllipseElement;
  const capEl = document.getElementById('cap-b-cap')!;
  const dots = Array.from(document.querySelectorAll('#cap-dots .cap-dot'));
  const btnLbl = document.getElementById('cap-btn-lbl')!;
  const ring = document.getElementById('cap-ring')!;

  const ySurf = 264 - (264 - 86) * (finalOilMl / MAX_OIL_ML);
  liqRect.setAttribute('y', ySurf.toFixed(1));
  meniscus.setAttribute('cy', ySurf.toFixed(1));

  const doTwist = () => {
    if (phase !== 'cap' || twists >= needed) return;
    sound.unlock();
    twists += 1;
    sound.playCapTwist(twists);
    sound.vibrate(35);

    const progress = twists / needed;
    const capY = -34 + progress * 34;
    const wobble = twists % 2 === 0 ? 4 : -4;
    capEl.setAttribute('transform', `translate(0, ${capY.toFixed(1)}) rotate(${twists === needed ? 0 : wobble} 80 38)`);
    dots[twists - 1]?.classList.add('done');
    btnLbl.textContent = twists < needed ? `Cap Ghumao (${twists}/5)` : 'SEALED!';

    if (twists >= needed) {
      ring.style.opacity = '0';
      engine.triggerConfettiBurst();
      sound.playFanfare();
      sound.vibrate([50, 30, 100]);
      setTimeout(() => showFinishScreen(), 720);
    }
  };

  document.getElementById('cap-tap-area')!.addEventListener('click', doTwist);
  document.getElementById('btn-twist-cap')!.addEventListener('click', doTwist);
}

// ---------- FINISH REWARD SCREEN ----------
function showFinishScreen(): void {
  phase = 'finish';
  engine.setPhase('finish');
  const reward = computeReward(finalOilMl);

  uiLayer.innerHTML = `
    <div class="screen-overlay finish-screen">
      <div class="reward-card">
        <div class="z-brand-badge">
          <div class="z-brand-leaf">${SVG_LEAF_MARK}</div>
          <span style="font-weight:800;letter-spacing:0.12em;text-transform:uppercase;font-size:0.78rem;color:var(--lime)">Zulfaya Botanics</span>
        </div>
        <h2 class="stage-title" style="margin:0">${reward.tierTitle}</h2>
        <div class="reward-discount">${reward.discountLabel}</div>
        <p class="stage-desc">${reward.note}</p>

        <div class="reward-code-box">
          <span class="reward-code" id="reward-code-txt">${reward.code}</span>
          <button class="copy-btn" id="btn-copy-code">
            ${SVG_COPY}
            <span id="copy-lbl">Copy</span>
          </button>
        </div>

        <div class="reward-stats-grid">
          <div class="stat-box">
            <span class="stat-val">${finalOilMl}ml</span>
            <span class="stat-lbl">Oil Bachaya</span>
          </div>
          <div class="stat-box">
            <span class="stat-val">${lastRideStats.dodges}</span>
            <span class="stat-lbl">Dodges</span>
          </div>
          <div class="stat-box">
            <span class="stat-val">x${Math.max(1, lastRideStats.maxCombo)}</span>
            <span class="stat-lbl">Best Combo</span>
          </div>
        </div>

        <button class="z-primary-btn" id="btn-replay">Dobara Khelo</button>
        <button class="z-secondary-btn" id="btn-home">Home Screen</button>
      </div>
    </div>
  `;

  document.getElementById('btn-copy-code')!.addEventListener('click', () => {
    const lbl = document.getElementById('copy-lbl')!;
    navigator.clipboard
      ?.writeText(reward.code)
      .then(() => {
        lbl.textContent = 'Copied!';
        setTimeout(() => (lbl.textContent = 'Copy'), 1600);
      })
      .catch(() => {
        lbl.textContent = 'Select';
      });
  });

  document.getElementById('btn-replay')!.addEventListener('click', () => {
    sound.unlock();
    sound.playUiClick();
    showFillScreen();
  });
  document.getElementById('btn-home')!.addEventListener('click', () => {
    sound.unlock();
    sound.playUiClick();
    showStartScreen();
  });
}

// ---------- GLOBAL TOUCH SWIPE + KEYBOARD CONTROLS ----------
let touchStartX = 0;
let touchStartY = 0;
let touchActive = false;

canvasHost.addEventListener(
  'touchstart',
  (e) => {
    if (phase !== 'ride' || e.touches.length === 0) return;
    sound.unlock();
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchActive = true;
  },
  { passive: true }
);

canvasHost.addEventListener(
  'touchmove',
  (e) => {
    if (!touchActive || phase !== 'ride' || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      engine.steer(dx > 0 ? 1 : -1);
      touchActive = false;
    } else if (dy < -36 && Math.abs(dy) > Math.abs(dx)) {
      engine.jump();
      touchActive = false;
    } else if (dy > 44 && Math.abs(dy) > Math.abs(dx)) {
      engine.setBraking(true);
      rideRefs?.brakeBtn.classList.add('active');
    }
  },
  { passive: true }
);

canvasHost.addEventListener(
  'touchend',
  () => {
    touchActive = false;
    engine.setBraking(false);
    rideRefs?.brakeBtn.classList.remove('active');
  },
  { passive: true }
);

// Keyboard support (Arrow keys / WASD / Space / Q-E balance / P pause)
window.addEventListener('keydown', (e) => {
  if (phase !== 'ride') return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.repeat && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD')) {
    return;
  }
  sound.unlock();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.steer(-1);
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.steer(1);
  else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') engine.jump();
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    engine.setBraking(true);
    rideRefs?.brakeBtn.classList.add('active');
  } else if (e.code === 'KeyQ') {
    tiltLeftHeld = true;
    updateBalanceInput();
  } else if (e.code === 'KeyE') {
    tiltRightHeld = true;
    updateBalanceInput();
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    const paused = engine.togglePause();
    rideRefs?.pauseModal.classList.toggle('hidden', !paused);
    if (rideRefs) rideRefs.pauseBtn.innerHTML = paused ? SVG_PLAY : SVG_PAUSE;
  }
});

window.addEventListener('keyup', (e) => {
  if (phase !== 'ride') return;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    engine.setBraking(false);
    rideRefs?.brakeBtn.classList.remove('active');
  } else if (e.code === 'KeyQ') {
    tiltLeftHeld = false;
    updateBalanceInput();
  } else if (e.code === 'KeyE') {
    tiltRightHeld = false;
    updateBalanceInput();
  }
});

// Subtle optional mobile tilt balance (works on Android Chrome automatically!)
if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
  window.addEventListener('deviceorientation', (e) => {
    if (phase !== 'ride' || e.gamma == null) return;
    // gentle ±25° phone tilt feeds into bottle stabilization
    engine.setSensorTilt(Math.max(-1, Math.min(1, e.gamma / 28)));
  });
}

// Launch straight into Start Screen!
showStartScreen();
