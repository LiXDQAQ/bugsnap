import { CONFIG } from './config.js';
import { getLicenseState, activateLicense, deactivateLicense } from './license.js';
import { buildMarkdownReport, buildStandaloneHtmlReport } from './exporter.js';

const canvas = document.getElementById('editorCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const emptyState = document.getElementById('emptyState');
const canvasWrap = document.getElementById('canvasWrap');

const planPill = document.getElementById('planPill');
const bugTitleInput = document.getElementById('bugTitleInput');
const bugStepsInput = document.getElementById('bugStepsInput');
const envList = document.getElementById('envList');
const envTime = document.getElementById('envTime');
const consoleCount = document.getElementById('consoleCount');
const networkCount = document.getElementById('networkCount');
const consoleTab = document.getElementById('consoleTab');
const networkTab = document.getElementById('networkTab');
const proUpsellBox = document.getElementById('proUpsellBox');
const sidebarBuyLink = document.getElementById('sidebarBuyLink');
const sidebarActivateBtn = document.getElementById('sidebarActivateBtn');
const toast = document.getElementById('toast');

// Modal elements
const licenseModal = document.getElementById('licenseModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const licenseActiveView = document.getElementById('licenseActiveView');
const licenseFormView = document.getElementById('licenseFormView');
const activeEmail = document.getElementById('activeEmail');
const activeKey = document.getElementById('activeKey');
const deactivateBtn = document.getElementById('deactivateBtn');
const licenseKeyInput = document.getElementById('licenseKeyInput');
const licenseError = document.getElementById('licenseError');
const activateSubmitBtn = document.getElementById('activateSubmitBtn');
const modalBuyLink = document.getElementById('modalBuyLink');
const demoHint = document.getElementById('demoHint');

sidebarBuyLink.href = CONFIG.CHECKOUT_URL;
modalBuyLink.href = CONFIG.CHECKOUT_URL;
if (CONFIG.ALLOW_DEMO_KEY) {
  demoHint.textContent = `Local test key: ${CONFIG.DEMO_KEY}`;
}

let snapshot = null;
let baseImage = null;
let licenseState = { isPro: false };
let activeTool = 'arrow';
let activeColor = '#ef4444';
let shapes = [];
let currentShape = null;
let isDrawing = false;

let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 2400);
}

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY
  };
}

function drawArrow(c, x1, y1, x2, y2, color, width) {
  const headLen = Math.max(14, width * 4);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();

  c.beginPath();
  c.moveTo(x2, y2);
  c.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  c.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  c.closePath();
  c.fill();
  c.restore();
}

function drawPixelateBlur(c, x, y, w, h) {
  const rx = Math.round(w < 0 ? x + w : x);
  const ry = Math.round(h < 0 ? y + h : y);
  const rw = Math.max(1, Math.round(Math.abs(w)));
  const rh = Math.max(1, Math.round(Math.abs(h)));
  const bx = Math.max(0, rx);
  const by = Math.max(0, ry);
  const bw = Math.min(canvas.width - bx, rw);
  const bh = Math.min(canvas.height - by, rh);
  if (bw < 2 || bh < 2) return;

  const blockSize = Math.max(8, Math.round(Math.min(bw, bh) / 8));
  const imgData = c.getImageData(bx, by, bw, bh);
  const d = imgData.data;

  for (let py = 0; py < bh; py += blockSize) {
    for (let px = 0; px < bw; px += blockSize) {
      const idx = (py * bw + px) * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      c.fillStyle = `rgb(${r},${g},${b})`;
      c.fillRect(bx + px, by + py, blockSize, blockSize);
    }
  }
}

function drawShape(c, s) {
  const lineWidth = Math.max(3, Math.round(canvas.width / 380));
  if (s.type === 'rect') {
    c.save();
    c.strokeStyle = s.color;
    c.lineWidth = lineWidth;
    c.strokeRect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
    c.restore();
  } else if (s.type === 'arrow') {
    drawArrow(c, s.x1, s.y1, s.x2, s.y2, s.color, lineWidth);
  } else if (s.type === 'pen') {
    if (!s.points?.length) return;
    c.save();
    c.strokeStyle = s.color;
    c.lineWidth = lineWidth;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(s.points[0].x, s.points[0].y);
    for (let i = 1; i < s.points.length; i++) {
      c.lineTo(s.points[i].x, s.points[i].y);
    }
    c.stroke();
    c.restore();
  } else if (s.type === 'text') {
    c.save();
    const fontSize = Math.max(20, Math.round(canvas.width / 62));
    c.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const metrics = c.measureText(s.text);
    const padX = 8;
    const padY = 5;
    c.fillStyle = 'rgba(11, 13, 20, 0.82)';
    c.fillRect(s.x1 - padX, s.y1 - fontSize - padY, metrics.width + padX * 2, fontSize + padY * 2 + 4);
    c.fillStyle = s.color;
    c.fillText(s.text, s.x1, s.y1);
    c.restore();
  } else if (s.type === 'blur') {
    drawPixelateBlur(c, s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
  }
}

function redraw() {
  if (!baseImage) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(baseImage, 0, 0, canvas.width, canvas.height);
  for (const s of shapes) drawShape(ctx, s);
  if (currentShape) drawShape(ctx, currentShape);
}

canvas.addEventListener('mousedown', (e) => {
  if (!baseImage) return;
  const pt = getCanvasPoint(e);

  if (activeTool === 'text') {
    const label = window.prompt('Enter annotation text:');
    if (label && label.trim()) {
      shapes.push({ type: 'text', x1: pt.x, y1: pt.y, text: label.trim(), color: activeColor });
      redraw();
    }
    return;
  }

  isDrawing = true;
  if (activeTool === 'pen') {
    currentShape = { type: 'pen', color: activeColor, points: [pt] };
  } else {
    currentShape = { type: activeTool, color: activeColor, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (!isDrawing || !currentShape) return;
  const pt = getCanvasPoint(e);
  if (currentShape.type === 'pen') {
    currentShape.points.push(pt);
  } else {
    currentShape.x2 = pt.x;
    currentShape.y2 = pt.y;
  }
  redraw();
});

const finishDraw = () => {
  if (!isDrawing || !currentShape) return;
  isDrawing = false;
  shapes.push(currentShape);
  currentShape = null;
  redraw();
};

canvas.addEventListener('mouseup', finishDraw);
canvas.addEventListener('mouseleave', finishDraw);

// Toolbar bindings
document.querySelectorAll('[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-tool]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeTool = btn.dataset.tool;
  });
});

document.querySelectorAll('.color-swatch').forEach((swatch) => {
  swatch.addEventListener('click', () => {
    document.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('active'));
    swatch.classList.add('active');
    activeColor = swatch.dataset.color;
  });
});

document.getElementById('undoBtn').addEventListener('click', () => {
  shapes.pop();
  redraw();
});

document.getElementById('clearBtn').addEventListener('click', () => {
  shapes = [];
  redraw();
});

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
    e.preventDefault();
    shapes.pop();
    redraw();
  }
});

// Tabs
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const target = tab.dataset.tab;
    consoleTab.classList.toggle('hidden', target !== 'console');
    networkTab.classList.toggle('hidden', target !== 'network');
  });
});

// License Modal helpers
function openLicenseModal() {
  licenseError.classList.add('hidden');
  if (licenseState.isPro) {
    licenseActiveView.classList.remove('hidden');
    licenseFormView.classList.add('hidden');
    activeEmail.textContent = licenseState.customerEmail || 'Lifetime Pro License';
    activeKey.textContent = licenseState.licenseKey || '';
  } else {
    licenseActiveView.classList.add('hidden');
    licenseFormView.classList.remove('hidden');
  }
  licenseModal.classList.remove('hidden');
}

function closeLicenseModal() {
  licenseModal.classList.add('hidden');
}

planPill.addEventListener('click', openLicenseModal);
sidebarActivateBtn.addEventListener('click', openLicenseModal);
closeModalBtn.addEventListener('click', closeLicenseModal);

activateSubmitBtn.addEventListener('click', async () => {
  activateSubmitBtn.disabled = true;
  activateSubmitBtn.textContent = 'Verifying...';
  licenseError.classList.add('hidden');

  const res = await activateLicense(licenseKeyInput.value);
  activateSubmitBtn.disabled = false;
  activateSubmitBtn.textContent = 'Activate License';

  if (res.ok) {
    licenseState = res.state;
    applyLicenseUI();
    renderLogs();
    closeLicenseModal();
    showToast('BugSnap Pro activated!');
  } else {
    licenseError.textContent = res.error;
    licenseError.classList.remove('hidden');
  }
});

deactivateBtn.addEventListener('click', async () => {
  await deactivateLicense();
  licenseState = { isPro: false };
  applyLicenseUI();
  renderLogs();
  closeLicenseModal();
  showToast('License deactivated on this browser.');
});

function applyLicenseUI() {
  if (licenseState.isPro) {
    planPill.textContent = 'PRO';
    planPill.className = 'plan-pill pro';
    document.body.classList.add('pro-unlocked');
    proUpsellBox.classList.add('hidden');
  } else {
    planPill.textContent = 'FREE';
    planPill.className = 'plan-pill free';
    document.body.classList.remove('pro-unlocked');
    proUpsellBox.classList.remove('hidden');
  }
}

function renderEnv() {
  if (!snapshot?.env) return;
  const e = snapshot.env;
  envTime.textContent = e.timestamp ? new Date(e.timestamp).toLocaleTimeString() : '';
  const rows = [
    ['URL', e.url || 'N/A'],
    ['Viewport', e.viewport || 'N/A'],
    ['Screen', e.screen || 'N/A'],
    ['Platform', e.platform || 'N/A']
  ];
  envList.innerHTML = rows
    .map(([k, v]) => `<div class="env-row"><span>${k}</span><span>${String(v).replace(/</g, '&lt;')}</span></div>`)
    .join('');
}

function renderLogs() {
  const cLogs = snapshot?.consoleLogs || [];
  const nLogs = snapshot?.networkLogs || [];
  consoleCount.textContent = cLogs.length;
  networkCount.textContent = nLogs.length;

  const limit = licenseState.isPro ? cLogs.length : Math.min(1, cLogs.length);
  if (cLogs.length === 0) {
    consoleTab.innerHTML = '<div class="empty-log">No console errors captured.<br/>Tip: Start Live Error Recorder before reproducing bugs.</div>';
  } else {
    consoleTab.innerHTML =
      cLogs
        .slice(0, limit)
        .map(
          (l) => `<div class="log-card ${l.level === 'warn' ? 'warn' : ''}">
            <div class="log-meta">${l.level.toUpperCase()} · ${new Date(l.timestamp).toLocaleTimeString()}</div>
            <div>${String(l.message).replace(/</g, '&lt;')}</div>
          </div>`
        )
        .join('') +
      (!licenseState.isPro && cLogs.length > 1
        ? `<div class="empty-log">+ ${cLogs.length - 1} more logs locked in Free plan</div>`
        : '');
  }

  const nLimit = licenseState.isPro ? nLogs.length : Math.min(1, nLogs.length);
  if (nLogs.length === 0) {
    networkTab.innerHTML = '<div class="empty-log">No failed network requests (4xx/5xx) captured.</div>';
  } else {
    networkTab.innerHTML =
      nLogs
        .slice(0, nLimit)
        .map(
          (r) => `<div class="log-card">
            <div class="log-meta">${r.method} · HTTP ${r.status} · ${r.durationMs ?? '-'}ms</div>
            <div>${String(r.url).replace(/</g, '&lt;')}</div>
          </div>`
        )
        .join('') +
      (!licenseState.isPro && nLogs.length > 1
        ? `<div class="empty-log">+ ${nLogs.length - 1} more failed requests locked in Free plan</div>`
        : '');
  }
}

// Exports
document.getElementById('downloadPngBtn').addEventListener('click', () => {
  if (!baseImage) return;
  const link = document.createElement('a');
  link.download = `bugsnap-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Downloaded annotated PNG');
});

document.getElementById('copyImgBtn').addEventListener('click', async () => {
  if (!baseImage) return;
  try {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('Copied annotated PNG to clipboard');
  } catch (err) {
    showToast(`Copy failed: ${err.message}`);
  }
});

document.getElementById('copyMdBtn').addEventListener('click', async () => {
  if (!licenseState.isPro) {
    openLicenseModal();
    return;
  }
  if (!snapshot) return;
  const md = buildMarkdownReport(snapshot, {
    title: bugTitleInput.value,
    steps: bugStepsInput.value
  });
  await navigator.clipboard.writeText(md);
  showToast('Copied Markdown bug report (GitHub/Linear/Jira ready)');
});

document.getElementById('exportHtmlBtn').addEventListener('click', () => {
  if (!licenseState.isPro) {
    openLicenseModal();
    return;
  }
  if (!snapshot || !baseImage) return;
  const html = buildStandaloneHtmlReport(snapshot, canvas.toDataURL('image/png'), {
    title: bugTitleInput.value,
    steps: bugStepsInput.value
  });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = `bugsnap-report-${Date.now()}.html`;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Exported standalone interactive HTML bug report');
});

async function init() {
  licenseState = await getLicenseState();
  applyLicenseUI();

  const params = new URLSearchParams(location.search);
  if (params.get('modal') === 'license') {
    openLicenseModal();
  }

  const data = await chrome.storage.local.get('latestSnapshot');
  snapshot = data.latestSnapshot || null;

  if (!snapshot?.screenshot) {
    emptyState.classList.remove('hidden');
    canvasWrap.classList.add('hidden');
    return;
  }

  bugTitleInput.value = snapshot.env?.title ? `Bug on ${snapshot.env.title}` : 'UI Bug Report';
  renderEnv();
  renderLogs();

  const img = new Image();
  img.onload = () => {
    baseImage = img;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    redraw();
  };
  img.src = snapshot.screenshot;
}

init();
