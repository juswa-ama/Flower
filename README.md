# BLOOM.exe — A Flower Created Entirely Through Code 🌸

> **"Who needs flowers? If u can code them!"**  
> *Created by **Ishan***

![BLOOM.exe Preview](./assets/preview.png)

**BLOOM.exe** is a real-time generative 3D botanical visualization built with **Three.js**, **WebGL2**, and **custom GLSL shaders**. Every petal curve, velvet highlight, dark crimson speckle, silky marginal fibre, golden pollen anther, emerald leaf, unopened bud, and floating pollen mote is generated purely through math and code — **zero images, zero videos, and zero external CDNs**.

- **Left Half:** A live dark-themed code editor displaying the genuine source files of this project (`scene.js`, `leaves.js`, `petals.js`, `petal.frag`, `flower.js`) with syntax highlighting, active-line tracking synced to the bloom phases, and an integrated execution terminal.
- **Right Half:** A procedural 3D pink Stargazer lily blooming smoothly over ~8.8 seconds and swaying continuously in a gentle breeze against pure black.

🌐 **Live Demo (GitHub Pages):** https://ishan142005.github.io/BLOOM/

---

## How to Run on Your PC / Laptop

### Requirements
- **[Node.js](https://nodejs.org/)** (v18 or newer — download the **LTS** version if you don't have it installed)
- Any modern browser with WebGL2 support (Chrome, Edge, Firefox, Safari)

### Option 1: Using Git (Recommended)

Open Terminal / Command Prompt / PowerShell and run:

```bash
# 1. Clone the repository
git clone https://github.com/ISHAN142005/BLOOM.git

# 2. Go into the project folder
cd BLOOM

# 3. Install dependencies
npm install

# 4. Launch BLOOM.exe (opens automatically in your browser)
npm run dev
```

### Option 2: Without Git (Download ZIP)

1. Click the green **`<> Code`** button at the top of this page and choose **Download ZIP**.
2. Extract the ZIP folder anywhere on your PC/laptop.
3. Open a terminal inside the extracted `BLOOM-main` folder.
4. Run:
   ```bash
   npm install
   npm run dev
   ```
5. Open the local link printed in the terminal (usually `http://127.0.0.1:5173/`).

> **Windows PowerShell Tip:** If PowerShell says `running scripts is disabled on this system` when running `npm`, use `npm.cmd` instead:
> ```powershell
> npm.cmd install
> npm.cmd run dev
> ```

---

## Controls & Keyboard Shortcuts

Subtle controls sit in the top-right corner of the flower pane (hover to brighten):

| Button | Shortcut | Action |
| --- | --- | --- |
| **REPLAY BLOOM** | `R` | Restarts the 4-phase (~8.8s) blooming sequence and terminal logs |
| **PAUSE / RESUME** | `Space` | Pauses or resumes the animation |
| **QUALITY** | — | Cycles `LOW` / `HIGH` / `ULTRA` (adjusts mesh detail, velvet fibre count, DPR, and bloom) |
| **FULLSCREEN** | `F` | Switches to fullscreen mode |

- **Mouse Parallax:** Gently move your cursor across the right half to inspect the flower's 3D depth.
- **Inspect Code:** Click any file tab (`scene.js`, `leaves.js`, `petals.js`, `petal.frag`, `flower.js`) in the left editor to read the real source code.

---

## Build for Production

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
BLOOM/
├── index.html                   # 50/50 split-screen layout & typography
├── package.json                 # Three.js + Vite dependencies
├── vite.config.js               # Vite local dev & GitHub Pages build config
├── assets/
│   └── preview.png              # Preview screenshot
├── .github/workflows/
│   └── deploy.yml               # Automatic GitHub Pages deployment
└── src/
    ├── main.js                  # Entry point, controls, keyboard shortcuts, FPS loop
    ├── style.css                # Dark botanical IDE & stage styling
    ├── scene.js                 # WebGLRenderer, studio lighting, UnrealBloomPass, parallax
    ├── animation.js             # 4-phase (~8.8s) bloom choreography & idle loop
    ├── flower.js                # Floral center: pistil, tri-lobed stigma, 6 stamens & anthers
    ├── petals.js                # 6 alternating tepals + 5,520+ batched marginal velvet fibres
    ├── leaves.js                # Growing S-curved stem, spiral lanceolate leaves, 2 lily buds
    ├── particles.js             # Floating golden pollen & luminous rose-pearl sparkles
    ├── editor.js                # Live JS/GLSL syntax highlighter & synchronized terminal
    └── shaders/
        ├── petalCommon.glsl     # Shared arc-length-preserving petal curvature & wind math
        ├── petal.vert           # Procedural 3D tepal displacement + finite-difference normals
        ├── petal.frag           # Linear-space velvet, crimson papillae, veins, sheen & SSS
        ├── fibre.vert           # GPU-locked marginal hair fibres moving with each petal
        └── fibre.frag           # Gossamer pink-to-blush fibre shading
```

---

## Tech Stack

- **Three.js** & **WebGL2**
- **Custom GLSL Shaders** (procedural displacement, finite-difference normals, velvet grazing sheen, subsurface scattering, procedural Stargazer crimson speckles, GPU particle bokeh)
- **Vite** (fast local dev & zero-CDN production bundling)
- **Vanilla HTML5 / CSS3 / JavaScript**

---

## License

This project is open-source under the [MIT License](./LICENSE).  
If you enjoyed this project from the reel, consider dropping a ⭐ on the repository!

— **Coded by ISHAN**
