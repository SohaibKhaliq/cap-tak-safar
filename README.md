# Cap Tak Safar — Zulfaya Botanics Hair Oil

A mobile-first 3D promotional arcade game set in historic old Lahore streets. Fill the 145ml clear bottle with crimson-red hair oil, ride through bustling Pakistani bazaars holding the **open** bottle aloft, protect it from spilling across 10 iconic obstacles, twist on the cap at the grand Zulfaya Arch, and unlock tiered discount codes (`CAP200-XXXX` / `CAP150-XXXX` / `CAP100-XXXX` / `CAPFD-XXXX`).

## Stages
1. **Bottle Bharo** — Hold to pour crimson oil up to the **145ml** lime target zone. Overfilling splashes oil out; underfilling starts you with less.
2. **Safar (~68s Ride)** — Three-lane 3D street corridor with painterly haveli facades, awnings, overhead wires, cobblestones, warm golden sunlight, 10 Pakistani obstacles (with red Roman-Urdu warning ribbons), 4 power-ups, oil spilling strictly from the open bottle mouth, dust/rain/confetti, near-miss combo feedback, and Web Audio foley.
3. **Cap Twist & Reward** — Reach the Zulfaya Botanics Arch, tap/twist the cap 5 times to seal the bottle, and receive your reward coupon based on oil saved.

## Controls
- **Mobile (Touch):**
  - Swipe **Left / Right** on road to switch lanes
  - Swipe **Up** or tap **JUMP** to jump
  - Hold **BRAKE** (bottom-right) to slow down & stabilize the bottle
  - Hold **`<` / `>`** inside **Bottle Balance** (bottom-left) to counter-tilt the bottle (plus optional gentle device tilt on supported phones)
- **Desktop (Keyboard):**
  - `←` / `→` or `A` / `D` — Lane change
  - `↑` / `W` / `Space` — Jump
  - `↓` / `S` — Hold Brake
  - `Q` / `E` — Bottle Balance Left / Right
  - `P` / `Esc` — Pause

## Run Locally
```bash
npm install
npm run dev
```

## Tech Stack
- Three.js (3D scene, lighting, dynamic chase camera, particles, procedural + painterly WebP textures)
- TypeScript + Vite
- Synthesized Web Audio API sound engine
- Responsive Vanilla CSS (mobile-first portrait & desktop, safe-area insets, zero emojis)
