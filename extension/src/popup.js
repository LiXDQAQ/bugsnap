import { CONFIG } from './config.js';
import { getLicenseState } from './license.js';

const captureBtn = document.getElementById('captureBtn');
const delayCaptureBtn = document.getElementById('delayCaptureBtn');
const recorderBtn = document.getElementById('recorderBtn');
const recTitle = document.getElementById('recTitle');
const recSub = document.getElementById('recSub');
const statusMsg = document.getElementById('statusMsg');
const planBadge = document.getElementById('planBadge');
const openLicenseBtn = document.getElementById('openLicenseBtn');
const upgradeLink = document.getElementById('upgradeLink');

upgradeLink.href = CONFIG.CHECKOUT_URL;

function showStatus(text, isInfo = false) {
  statusMsg.textContent = text;
  statusMsg.classList.remove('hidden', 'info');
  if (isInfo) statusMsg.classList.add('info');
}

async function refreshUI() {
  const lic = await getLicenseState();
  if (lic.isPro) {
    planBadge.textContent = 'PRO';
    planBadge.className = 'badge pro';
    openLicenseBtn.textContent = '✓ Pro Active';
    upgradeLink.style.display = 'none';
  }

  chrome.runtime.sendMessage({ type: 'CHECK_RECORDER' }, (res) => {
    if (!res?.ok) return;
    if (res.restricted) {
      recorderBtn.disabled = true;
      recTitle.textContent = 'Unavailable on Chrome Page';
      recSub.textContent = 'Open any website to record errors';
      return;
    }
    if (res.active) {
      recorderBtn.classList.add('active');
      recTitle.textContent = 'Recording Live Errors';
      recSub.textContent = `${res.consoleCount} console · ${res.networkCount} failed requests`;
    }
  });
}

async function doCapture() {
  captureBtn.disabled = true;
  delayCaptureBtn.disabled = true;
  chrome.runtime.sendMessage({ type: 'CAPTURE_BUG' }, (res) => {
    if (res?.ok) {
      window.close();
    } else {
      captureBtn.disabled = false;
      delayCaptureBtn.disabled = false;
      showStatus(res?.error || 'Failed to capture tab.');
    }
  });
}

captureBtn.addEventListener('click', doCapture);

delayCaptureBtn.addEventListener('click', () => {
  captureBtn.disabled = true;
  delayCaptureBtn.disabled = true;
  let seconds = 3;
  showStatus(`Capturing in ${seconds}s... hover or open menus now.`, true);
  const timer = setInterval(() => {
    seconds -= 1;
    if (seconds > 0) {
      showStatus(`Capturing in ${seconds}s...`, true);
    } else {
      clearInterval(timer);
      doCapture();
    }
  }, 1000);
});

recorderBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'START_RECORDER' }, (res) => {
    if (res?.ok) {
      recorderBtn.classList.add('active');
      recTitle.textContent = 'Recording Live Errors';
      recSub.textContent = 'Reproduce the bug, then click Capture';
      showStatus('Live recorder attached! Reproduce your bug now.', true);
    } else {
      showStatus(res?.error || 'Could not start recorder.');
    }
  });
});

openLicenseBtn.addEventListener('click', async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL('src/editor.html?modal=license') });
  window.close();
});

refreshUI();
