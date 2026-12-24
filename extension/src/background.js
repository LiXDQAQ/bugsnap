// BugSnap Background Service Worker (Manifest V3)

async function collectTabDiagnostics(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => {
        const nav = navigator;
        const perfResources = (performance.getEntriesByType('resource') || [])
          .filter((r) => r.responseStatus && r.responseStatus >= 400)
          .slice(-30)
          .map((r) => ({
            type: 'resource',
            method: 'GET',
            url: r.name.slice(0, 500),
            status: r.responseStatus,
            statusText: 'Failed Resource',
            durationMs: Math.round(r.duration || 0),
            timestamp: new Date().toISOString()
          }));

        const recorded = window.__BUGSNAP_STATE__ || { console: [], network: [] };
        const mergedNetwork = [...recorded.network];
        for (const res of perfResources) {
          if (!mergedNetwork.some((n) => n.url === res.url && n.status === res.status)) {
            mergedNetwork.push(res);
          }
        }

        return {
          recorderActive: Boolean(window.__BUGSNAP_RECORDER_ACTIVE__),
          env: {
            url: location.href,
            title: document.title,
            viewport: `${window.innerWidth} x ${window.innerHeight}`,
            screen: `${screen.width} x ${screen.height} (DPR ${window.devicePixelRatio || 1})`,
            userAgent: nav.userAgent,
            language: nav.language,
            platform: nav.userAgentData?.platform || nav.platform || 'Unknown',
            timestamp: new Date().toISOString()
          },
          consoleLogs: recorded.console || [],
          networkLogs: mergedNetwork
        };
      }
    });
    return results?.[0]?.result || null;
  } catch (err) {
    return {
      recorderActive: false,
      error: err.message,
      env: {
        url: 'Restricted page',
        title: 'Untitled',
        viewport: 'Unknown',
        screen: 'Unknown',
        userAgent: navigator.userAgent,
        language: navigator.language,
        platform: 'Unknown',
        timestamp: new Date().toISOString()
      },
      consoleLogs: [],
      networkLogs: []
    };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'START_RECORDER') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) throw new Error('No active tab found.');
        if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('chrome-extension://')) {
          throw new Error('Cannot attach recorder to browser internal pages.');
        }
        const res = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: 'MAIN',
          files: ['src/page-collector.js']
        });
        await chrome.action.setBadgeText({ tabId: tab.id, text: 'REC' });
        await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#EF4444' });
        sendResponse({ ok: true, result: res?.[0]?.result });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  if (message.type === 'CHECK_RECORDER') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id || tab.url?.startsWith('chrome://') || tab.url?.startsWith('chrome-extension://')) {
          sendResponse({ ok: true, active: false, consoleCount: 0, networkCount: 0, restricted: true });
          return;
        }
        const res = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          world: 'MAIN',
          func: () => ({
            active: Boolean(window.__BUGSNAP_RECORDER_ACTIVE__),
            consoleCount: window.__BUGSNAP_STATE__?.console?.length || 0,
            networkCount: window.__BUGSNAP_STATE__?.network?.length || 0
          })
        });
        sendResponse({ ok: true, ...(res?.[0]?.result || { active: false, consoleCount: 0, networkCount: 0 }) });
      } catch {
        sendResponse({ ok: true, active: false, consoleCount: 0, networkCount: 0, restricted: true });
      }
    })();
    return true;
  }

  if (message.type === 'CAPTURE_BUG') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) throw new Error('No active tab found.');
        if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('chrome-extension://')) {
          throw new Error('Chrome blocks screenshots on internal chrome:// pages. Open any regular website to test.');
        }

        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
        const diagnostics = await collectTabDiagnostics(tab.id);

        const snapshot = {
          id: `bug_${Date.now()}`,
          capturedAt: new Date().toISOString(),
          screenshot: dataUrl,
          env: diagnostics?.env || {
            url: tab.url || '',
            title: tab.title || '',
            timestamp: new Date().toISOString()
          },
          recorderActive: Boolean(diagnostics?.recorderActive),
          consoleLogs: diagnostics?.consoleLogs || [],
          networkLogs: diagnostics?.networkLogs || []
        };

        await chrome.storage.local.set({ latestSnapshot: snapshot });
        await chrome.tabs.create({ url: chrome.runtime.getURL('src/editor.html') });
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }
});
