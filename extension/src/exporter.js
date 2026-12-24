// Generates copy-ready Markdown (GitHub/Linear/Jira/Notion) and standalone single-file HTML Bug Reports.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildMarkdownReport(snapshot, meta) {
  const title = (meta.title || 'UI / Functional Bug').trim();
  const steps = (meta.steps || '1. Open the page\n2. Perform the action\n3. Observe the issue').trim();
  const env = snapshot.env || {};
  const consoleLogs = snapshot.consoleLogs || [];
  const networkLogs = snapshot.networkLogs || [];

  const lines = [
    `## 🐛 ${title}`,
    '',
    '### Description / Steps to Reproduce',
    steps,
    '',
    '### Environment',
    '| Property | Value |',
    '| --- | --- |',
    `| **URL** | ${env.url || 'N/A'} |`,
    `| **Page Title** | ${env.title || 'N/A'} |`,
    `| **Viewport** | ${env.viewport || 'N/A'} |`,
    `| **Screen** | ${env.screen || 'N/A'} |`,
    `| **Platform** | ${env.platform || 'N/A'} |`,
    `| **User Agent** | \`${env.userAgent || 'N/A'}\` |`,
    `| **Captured At** | ${env.timestamp || snapshot.capturedAt || new Date().toISOString()} |`,
    ''
  ];

  if (consoleLogs.length > 0) {
    lines.push(`### Console Errors & Warnings (${consoleLogs.length})`);
    lines.push('```text');
    for (const log of consoleLogs) {
      lines.push(`[${log.level.toUpperCase()}] ${log.timestamp} — ${log.message}`);
    }
    lines.push('```', '');
  } else {
    lines.push('### Console Logs', '_No console errors captured._', '');
  }

  if (networkLogs.length > 0) {
    lines.push(`### Failed Network Requests (${networkLogs.length})`);
    lines.push('| Method | Status | Duration | URL |');
    lines.push('| --- | --- | --- | --- |');
    for (const req of networkLogs) {
      lines.push(`| \`${req.method}\` | **${req.status}** ${req.statusText || ''} | ${req.durationMs ?? '-'} ms | \`${req.url}\` |`);
    }
    lines.push('');
  } else {
    lines.push('### Failed Network Requests', '_No failed network requests captured._', '');
  }

  lines.push('---', '_Captured with [BugSnap](https://bugsnap.dev) — Zero-cloud Visual QA_');
  return lines.join('\n');
}

export function buildStandaloneHtmlReport(snapshot, annotatedPngDataUrl, meta) {
  const title = escapeHtml(meta.title || 'Bug Report');
  const steps = escapeHtml(meta.steps || 'No steps provided.').replace(/\n/g, '<br>');
  const env = snapshot.env || {};
  const consoleLogs = snapshot.consoleLogs || [];
  const networkLogs = snapshot.networkLogs || [];

  const consoleRows = consoleLogs.length
    ? consoleLogs
        .map(
          (l) => `
          <div class="log-item log-${escapeHtml(l.level)}">
            <span class="pill">${escapeHtml(l.level.toUpperCase())}</span>
            <span class="time">${escapeHtml(l.timestamp)}</span>
            <pre>${escapeHtml(l.message)}</pre>
          </div>`
        )
        .join('')
    : '<p class="empty">No console errors captured.</p>';

  const networkRows = networkLogs.length
    ? `<table>
        <thead><tr><th>Method</th><th>Status</th><th>Duration</th><th>URL</th></tr></thead>
        <tbody>
          ${networkLogs
            .map(
              (r) => `<tr>
                <td><code>${escapeHtml(r.method)}</code></td>
                <td class="err-code">${escapeHtml(r.status)} ${escapeHtml(r.statusText || '')}</td>
                <td>${escapeHtml(r.durationMs ?? '-')} ms</td>
                <td class="url-cell"><code>${escapeHtml(r.url)}</code></td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    : '<p class="empty">No failed network requests captured.</p>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BugSnap Report — ${title}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif; background: #0b0d14; color: #e5e7eb; line-height: 1.5; padding: 32px 20px; }
    .wrap { max-width: 1080px; margin: 0 auto; display: flex; flex-direction: column; gap: 24px; }
    .card { background: #141824; border: 1px solid #242b3d; border-radius: 14px; padding: 22px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    h1 { margin: 0 0 6px; font-size: 24px; color: #fff; }
    h2 { margin: 0 0 14px; font-size: 15px; text-transform: uppercase; letter-spacing: 0.06em; color: #a5b4fc; }
    .meta-sub { font-size: 13px; color: #9ca3af; }
    .badge { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; font-size: 12px; font-weight: 700; padding: 5px 12px; border-radius: 999px; }
    .shot { width: 100%; border-radius: 10px; border: 1px solid #2b3248; display: block; background: #000; }
    .env-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .env-box { background: #0f121b; border: 1px solid #202638; border-radius: 10px; padding: 12px; }
    .env-box label { display: block; font-size: 11px; color: #9ca3af; text-transform: uppercase; margin-bottom: 4px; }
    .env-box span { font-size: 13px; color: #f3f4f6; word-break: break-all; }
    .log-item { background: #0f121b; border-left: 3px solid #ef4444; border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; }
    .log-warn { border-left-color: #f59e0b; }
    .log-item pre { margin: 6px 0 0; white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #fca5a5; }
    .log-warn pre { color: #fcd34d; }
    .pill { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: rgba(239,68,68,0.2); color: #fca5a5; margin-right: 8px; }
    .log-warn .pill { background: rgba(245,158,11,0.2); color: #fcd34d; }
    .time { font-size: 11px; color: #6b7280; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #22293b; }
    th { color: #9ca3af; font-weight: 600; }
    .err-code { color: #fca5a5; font-weight: 600; }
    .url-cell { word-break: break-all; color: #c7d2fe; }
    .empty { color: #6b7280; font-size: 13px; margin: 0; }
    .footer { text-align: center; font-size: 12px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="top">
        <div>
          <h1>🐛 ${title}</h1>
          <div class="meta-sub">Captured at ${escapeHtml(env.timestamp || snapshot.capturedAt || '')}</div>
        </div>
        <span class="badge">BugSnap Report</span>
      </div>
      <p style="margin-top:14px; color:#d1d5db;">${steps}</p>
    </div>

    <div class="card">
      <h2>Annotated Screenshot</h2>
      <img class="shot" src="${annotatedPngDataUrl}" alt="Annotated Bug Screenshot" />
    </div>

    <div class="card">
      <h2>Environment</h2>
      <div class="env-grid">
        <div class="env-box"><label>URL</label><span>${escapeHtml(env.url || 'N/A')}</span></div>
        <div class="env-box"><label>Viewport</label><span>${escapeHtml(env.viewport || 'N/A')}</span></div>
        <div class="env-box"><label>Screen</label><span>${escapeHtml(env.screen || 'N/A')}</span></div>
        <div class="env-box"><label>Platform</label><span>${escapeHtml(env.platform || 'N/A')}</span></div>
        <div class="env-box" style="grid-column: 1 / -1;"><label>User Agent</label><span>${escapeHtml(env.userAgent || 'N/A')}</span></div>
      </div>
    </div>

    <div class="card">
      <h2>Console Errors &amp; Warnings (${consoleLogs.length})</h2>
      ${consoleRows}
    </div>

    <div class="card">
      <h2>Failed Network Requests (${networkLogs.length})</h2>
      ${networkRows}
    </div>

    <div class="footer">Generated locally with BugSnap — 100% private, zero-cloud QA reporting.</div>
  </div>
</body>
</html>`;
}
