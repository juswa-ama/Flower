// Imports the genuine, running source modules of BLOOM.exe via Vite ?raw
import sceneSrc from './scene.js?raw';
import leavesSrc from './leaves.js?raw';
import petalsSrc from './petals.js?raw';
import petalFragSrc from './shaders/petal.frag?raw';
import flowerSrc from './flower.js?raw';

const TABS = [
  { id: 'scene',  label: 'scene.js',   lang: 'js',   source: sceneSrc },
  { id: 'leaves', label: 'leaves.js',  lang: 'js',   source: leavesSrc },
  { id: 'petals', label: 'petals.js',  lang: 'js',   source: petalsSrc },
  { id: 'shader', label: 'petal.frag', lang: 'glsl', source: petalFragSrc },
  { id: 'flower', label: 'flower.js',  lang: 'js',   source: flowerSrc },
];

// Curated timeline cues mapping each blooming moment to real executing sections in our files
const CODE_CUES = [
  { t: 0.00, tabId: 'scene',  startLine: 34, endLine: 72 },
  { t: 1.05, tabId: 'leaves', startLine: 256, endLine: 308 },
  { t: 2.20, tabId: 'leaves', startLine: 320, endLine: 368 },
  { t: 3.15, tabId: 'petals', startLine: 162, endLine: 214 },
  { t: 4.55, tabId: 'shader', startLine: 92, endLine: 152 },
  { t: 5.75, tabId: 'shader', startLine: 160, endLine: 215 },
  { t: 6.55, tabId: 'flower', startLine: 112, endLine: 170 },
  { t: 7.75, tabId: 'flower', startLine: 272, endLine: 322 },
];

const JS_KEYWORDS = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return',
  'for', 'if', 'else', 'new', 'true', 'false', 'null', 'undefined', 'of', 'in',
]);

const GLSL_KEYWORDS = new Set([
  'uniform', 'varying', 'attribute', 'const', 'void', 'return', 'if', 'else',
  'for', 'continue', 'discard', 'precision', 'highp', 'mediump', 'struct', 'in', 'out',
]);

const GLSL_TYPES = new Set([
  'float', 'int', 'bool', 'vec2', 'vec3', 'vec4', 'mat2', 'mat3', 'mat4',
  'THREE', 'Math', 'Float32Array', 'Uint32Array',
]);

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Lightweight zero-dependency syntax highlighter for real JS & GLSL source lines.
 */
function highlightLine(line, lang) {
  if (!line) return '&nbsp;';

  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
    return `<span class="tok-comment">${escapeHtml(line)}</span>`;
  }

  // Split inline trailing comment safely (ignoring strings)
  let codePart = line;
  let commentPart = '';
  let inSingle = false;
  let inDouble = false;
  let inTick = false;
  for (let i = 0; i < line.length - 1; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble && !inTick) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && !inTick) inDouble = !inDouble;
    else if (ch === '`' && !inSingle && !inDouble) inTick = !inTick;
    else if (!inSingle && !inDouble && !inTick && ch === '/' && line[i + 1] === '/') {
      codePart = line.slice(0, i);
      commentPart = line.slice(i);
      break;
    }
  }

  const kwSet = lang === 'glsl' ? GLSL_KEYWORDS : JS_KEYWORDS;
  const tokenRegex = /('[^']*'|"[^"]*"|`[^`]*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*\()|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let out = '';
  let lastIdx = 0;
  let match;

  while ((match = tokenRegex.exec(codePart)) !== null) {
    if (match.index > lastIdx) {
      out += escapeHtml(codePart.slice(lastIdx, match.index));
    }
    const tok = match[0];
    const nextChar = codePart[tokenRegex.lastIndex] || '';

    if (tok[0] === "'" || tok[0] === '"' || tok[0] === '`') {
      out += `<span class="tok-string">${escapeHtml(tok)}</span>`;
    } else if (/^\d/.test(tok)) {
      out += `<span class="tok-number">${tok}</span>`;
    } else if (kwSet.has(tok)) {
      out += `<span class="tok-keyword">${tok}</span>`;
    } else if (GLSL_TYPES.has(tok)) {
      out += `<span class="tok-type">${tok}</span>`;
    } else if (nextChar === '(') {
      out += `<span class="tok-fn">${tok}</span>`;
    } else if (/^u[A-Z]/.test(tok) || /^v[A-Z]/.test(tok)) {
      out += `<span class="tok-uniform">${tok}</span>`;
    } else {
      out += escapeHtml(tok);
    }

    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < codePart.length) {
    out += escapeHtml(codePart.slice(lastIdx));
  }
  if (commentPart) {
    out += `<span class="tok-comment">${escapeHtml(commentPart)}</span>`;
  }
  return out;
}

/**
 * Controls the left-half IDE panel: real syntax-highlighted source tabs,
 * live active-line tracking with subtle progressive reveal, and synchronized terminal.
 */
export function createCodeEditor({
  tabsEl,
  codeBodyEl,
  terminalEl,
  statusPillEl,
  statusTextEl,
  lineInfoEl,
  getFibreCount,
}) {
  // Pre-highlight all lines once at startup so runtime updates cost near-zero CPU
  const tabCache = new Map();
  for (const tab of TABS) {
    const rawLines = tab.source.replace(/\r\n/g, '\n').split('\n');
    const htmlLines = rawLines.map((line) => highlightLine(line, tab.lang));
    tabCache.set(tab.id, { ...tab, rawLines, htmlLines });
  }

  let activeTabId = 'scene';
  let userManualTab = false;
  let renderedLinesCount = 0;
  let lastActiveLine = -1;
  let terminalShownCount = 0;
  let lineEls = [];

  function getTerminalLogs() {
    const fibres = getFibreCount ? getFibreCount().toLocaleString() : '5,520';
    return [
      { t: 0.15, tag: 'INIT', cls: 'tag-init', msg: 'Initializing graphics engine...' },
      { t: 0.72, tag: 'OK',   cls: 'tag-ok',   msg: 'Compiling custom GLSL velvet & SSS shaders...' },
      { t: 1.35, tag: 'OK',   cls: 'tag-ok',   msg: 'Growing curved stem & lanceolate leaves...' },
      { t: 3.10, tag: 'OK',   cls: 'tag-ok',   msg: 'Generating procedural petal geometry...' },
      { t: 4.25, tag: 'OK',   cls: 'tag-ok',   msg: `Spawning ${fibres} marginal velvet fibres...` },
      { t: 5.35, tag: 'OK',   cls: 'tag-ok',   msg: 'Applying velvet texture...' },
      { t: 6.45, tag: 'OK',   cls: 'tag-ok',   msg: 'Creating floral structure...' },
      { t: 8.20, tag: 'SUCCESS', cls: 'tag-success', msg: 'BLOOM.exe is running.' },
    ];
  }

  // Build file tab buttons
  const tabButtons = new Map();
  tabsEl.innerHTML = '';
  for (const tab of TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'editor-tab';
    btn.dataset.tab = tab.id;
    btn.innerHTML = `<span class="tab-dot ${tab.lang === 'glsl' ? 'dot-glsl' : 'dot-js'}"></span>${tab.label}`;
    btn.addEventListener('click', () => {
      userManualTab = true;
      switchTab(tab.id, null);
    });
    tabsEl.appendChild(btn);
    tabButtons.set(tab.id, btn);
  }

  function switchTab(tabId, focusLine = null) {
    if (!tabCache.has(tabId)) return;
    activeTabId = tabId;

    for (const [id, btn] of tabButtons) {
      btn.classList.toggle('active', id === tabId);
    }

    const data = tabCache.get(tabId);
    const frag = document.createDocumentFragment();
    lineEls = [];

    for (let i = 0; i < data.htmlLines.length; i++) {
      const row = document.createElement('div');
      row.className = 'code-line';
      row.innerHTML = `<span class="line-num">${i + 1}</span><span class="line-code">${data.htmlLines[i]}</span>`;
      frag.appendChild(row);
      lineEls.push(row);
    }

    codeBodyEl.innerHTML = '';
    codeBodyEl.appendChild(frag);
    renderedLinesCount = lineEls.length;
    lastActiveLine = -1;

    if (focusLine !== null) {
      scrollToLine(focusLine, true);
    } else {
      codeBodyEl.scrollTop = 0;
    }
  }

  function scrollToLine(lineIndex, instant = false) {
    const clamped = Math.max(0, Math.min(lineEls.length - 1, lineIndex));
    const el = lineEls[clamped];
    if (!el) return;

    const containerHeight = codeBodyEl.clientHeight;
    const targetTop = Math.max(0, el.offsetTop - containerHeight * 0.42);
    if (instant) {
      codeBodyEl.scrollTop = targetTop;
    } else {
      codeBodyEl.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }

  function setActiveLine(lineIndex, revealUpTo = null) {
    const clamped = Math.max(0, Math.min(lineEls.length - 1, lineIndex));

    if (lastActiveLine !== clamped) {
      if (lastActiveLine >= 0 && lineEls[lastActiveLine]) {
        lineEls[lastActiveLine].classList.remove('is-active');
      }
      if (lineEls[clamped]) {
        lineEls[clamped].classList.add('is-active');
      }
      lastActiveLine = clamped;
      scrollToLine(clamped, false);

      if (lineInfoEl) {
        const data = tabCache.get(activeTabId);
        lineInfoEl.textContent = `${data.label} Ln ${clamped + 1}`;
      }
    }

    // Subtle typing/progressive reveal during the bloom sequence:
    // lines beyond the current execution cursor are gently dimmed to convey live execution
    if (revealUpTo !== null) {
      for (let i = 0; i < renderedLinesCount; i++) {
        lineEls[i].classList.toggle('is-pending', i > revealUpTo);
      }
    } else {
      for (let i = 0; i < renderedLinesCount; i++) {
        lineEls[i].classList.remove('is-pending');
      }
    }
  }

  function renderTerminal(seqTime) {
    const logs = getTerminalLogs();
    let count = 0;
    for (let i = 0; i < logs.length; i++) {
      if (seqTime >= logs[i].t) count++;
    }
    if (count === terminalShownCount) return;

    terminalShownCount = count;
    terminalEl.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const item = logs[i];
      const row = document.createElement('div');
      row.className = 'term-line';
      row.innerHTML = `<span class="term-tag ${item.cls}">[${item.tag}]</span> <span class="term-msg">${item.msg}</span>`;
      terminalEl.appendChild(row);
    }

    // Add blinking terminal prompt cursor at bottom
    const cursorRow = document.createElement('div');
    cursorRow.className = 'term-prompt';
    cursorRow.innerHTML = `<span class="term-caret">›</span> <span class="term-cursor"></span>`;
    terminalEl.appendChild(cursorRow);
    terminalEl.scrollTop = terminalEl.scrollHeight;
  }

  function reset() {
    userManualTab = false;
    terminalShownCount = -1;
    lastActiveLine = -1;
    switchTab('scene', 34);
    renderTerminal(0);
  }

  function update(state) {
    renderTerminal(state.seqTime);

    // Status pill: RENDERING during opening sequence -> LIVE once fully bloomed
    const isLive = state.isComplete;
    statusPillEl.classList.toggle('is-live', isLive);
    statusTextEl.textContent = isLive ? 'LIVE' : 'RENDERING';

    if (userManualTab) {
      // Respect manual file inspection without stealing tabs
      for (let i = 0; i < renderedLinesCount; i++) {
        lineEls[i].classList.remove('is-pending');
      }
      return;
    }

    if (!state.isComplete) {
      // Find active code cue for current sequence timestamp
      let cueIdx = 0;
      for (let i = 0; i < CODE_CUES.length; i++) {
        if (state.seqTime >= CODE_CUES[i].t) cueIdx = i;
      }
      const cue = CODE_CUES[cueIdx];
      const nextT = cueIdx + 1 < CODE_CUES.length ? CODE_CUES[cueIdx + 1].t : 8.8;
      const frac = Math.max(0, Math.min(1, (state.seqTime - cue.t) / Math.max(0.1, nextT - cue.t)));

      if (activeTabId !== cue.tabId) {
        switchTab(cue.tabId, cue.startLine);
      }

      const currentLine = Math.floor(cue.startLine + (cue.endLine - cue.startLine) * frac);
      setActiveLine(currentLine, currentLine + 2);
    } else {
      // Once fully bloomed, gently reveal all lines and softly pulse active execution line in flower.js
      if (activeTabId !== 'flower') {
        switchTab('flower', 285);
      }
      const idleLine = 286 + Math.floor(((Math.sin(state.idleTime * 0.45) + 1) * 0.5) * 16);
      setActiveLine(idleLine, null);
    }
  }

  reset();

  return {
    update,
    reset,
    refreshTerminal(seqTime) {
      terminalShownCount = -1;
      renderTerminal(seqTime);
    },
  };
}
