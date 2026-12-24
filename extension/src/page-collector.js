// Runs in the page's MAIN world when the user starts Live Error Recording on the active tab.
// Captures console errors/warnings, uncaught exceptions, rejected promises, and failed fetch/XHR calls locally.
(() => {
  if (window.__BUGSNAP_RECORDER_ACTIVE__) {
    return { alreadyActive: true, count: (window.__BUGSNAP_STATE__?.console?.length || 0) + (window.__BUGSNAP_STATE__?.network?.length || 0) };
  }

  window.__BUGSNAP_RECORDER_ACTIVE__ = true;
  const MAX = 100;
  const state = (window.__BUGSNAP_STATE__ = {
    startedAt: new Date().toISOString(),
    console: [],
    network: []
  });

  const safeString = (val) => {
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (typeof val === 'string') return val.slice(0, 1000);
    if (val instanceof Error) return `${val.name}: ${val.message}${val.stack ? '\n' + val.stack.slice(0, 600) : ''}`;
    try {
      return JSON.stringify(val).slice(0, 1000);
    } catch {
      return String(val).slice(0, 500);
    }
  };

  const pushConsole = (level, args) => {
    if (state.console.length >= MAX) state.console.shift();
    state.console.push({
      level,
      timestamp: new Date().toISOString(),
      message: Array.from(args).map(safeString).join(' ')
    });
  };

  const pushNetwork = (entry) => {
    if (state.network.length >= MAX) state.network.shift();
    state.network.push({
      timestamp: new Date().toISOString(),
      ...entry
    });
  };

  // Wrap console.error & console.warn
  const origError = console.error;
  const origWarn = console.warn;

  console.error = function (...args) {
    pushConsole('error', args);
    return origError.apply(this, args);
  };

  console.warn = function (...args) {
    pushConsole('warn', args);
    return origWarn.apply(this, args);
  };

  // Uncaught errors & promise rejections
  window.addEventListener('error', (event) => {
    pushConsole('exception', [
      event.message || 'Script error',
      event.filename ? `at ${event.filename}:${event.lineno}:${event.colno}` : ''
    ]);
  });

  window.addEventListener('unhandledrejection', (event) => {
    pushConsole('rejection', ['Unhandled Promise Rejection:', event.reason]);
  });

  // Wrap fetch
  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = async function (...args) {
      const start = performance.now();
      const input = args[0];
      const init = args[1] || {};
      const url = typeof input === 'string' ? input : input?.url || 'unknown';
      const method = (init.method || (typeof input !== 'string' && input?.method) || 'GET').toUpperCase();
      try {
        const res = await origFetch.apply(this, args);
        const durationMs = Math.round(performance.now() - start);
        if (!res.ok) {
          pushNetwork({
            type: 'fetch',
            method,
            url: String(url).slice(0, 500),
            status: res.status,
            statusText: res.statusText || 'Error',
            durationMs
          });
        }
        return res;
      } catch (err) {
        const durationMs = Math.round(performance.now() - start);
        pushNetwork({
          type: 'fetch',
          method,
          url: String(url).slice(0, 500),
          status: 0,
          statusText: err?.message || 'Network Error',
          durationMs
        });
        throw err;
      }
    };
  }

  // Wrap XMLHttpRequest
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__bugsnapMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || '').slice(0, 500) };
    return origOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    const start = performance.now();
    this.addEventListener('loadend', () => {
      const durationMs = Math.round(performance.now() - start);
      if (this.status === 0 || this.status >= 400) {
        pushNetwork({
          type: 'xhr',
          method: this.__bugsnapMeta?.method || 'GET',
          url: this.__bugsnapMeta?.url || 'unknown',
          status: this.status,
          statusText: this.statusText || (this.status === 0 ? 'Network Error' : 'HTTP Error'),
          durationMs
        });
      }
    });
    return origSend.apply(this, args);
  };

  return { alreadyActive: false, count: 0 };
})();
