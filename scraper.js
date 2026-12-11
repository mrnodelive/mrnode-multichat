// Lee chats abriendo la página oficial del chat en una ventana oculta de Electron
const { BrowserWindow } = require('electron');
const { SCRIPTS, kickFrame } = require('./scripts');
function scrape(kind, target, emit, status) {
  const win = new BrowserWindow({ show: false, width: 520, height: 720, title: 'Verificación', webPreferences: { backgroundThrottling: false, partition: 'persist:mc-' + kind } });
  const wc = win.webContents; let ready = false, dead = false, chatLoaded = false;
  wc.setAudioMuted(true);
  const chatUrl = v => 'https://www.youtube.com/live_chat?is_popout=1&v=' + v;
  let url;
  if (kind === 'kick') url = 'https://kick.com/popout/' + target + '/chat';
  else if (target.video) url = chatUrl(target.video);
  else url = 'https://www.youtube.com/' + target.handle + '/live';
  wc.on('console-message', (...a) => {
    const msg = typeof (a[0] && a[0].message) === 'string' ? a[0].message : a[2];
    if (typeof msg !== 'string' || !msg.startsWith('__MC__')) return;
    const d = JSON.parse(msg.slice(6));
    if (d.ready) { ready = true; if (win.isVisible()) win.hide(); return status('ok', 'Conectado'); }
    emit(d);
  });
  wc.on('did-navigate', (e, u) => {
    const m = u.match(/watch\?v=([\w-]{11})/);
    if (kind === 'youtube' && m && !chatLoaded) { chatLoaded = true; wc.loadURL(chatUrl(m[1])); }
  });
  if (kind === 'kick') {
    const seen = new Set();
    try { wc.debugger.attach('1.3'); wc.debugger.sendCommand('Network.enable').catch(() => {}); } catch (err) {}
    wc.debugger.on('message', (ev, method, p) => {
      if (method === 'Network.webSocketCreated' && !ready) { ready = true; if (win.isVisible()) win.hide(); status('ok', 'Conectado'); }
      if (method === 'Network.webSocketFrameReceived') kickFrame(p.response.payloadData, emit, seen);
    });
  } else wc.on('did-finish-load', () => wc.executeJavaScript(SCRIPTS[kind]).catch(() => {}));
  wc.on('render-process-gone', () => { if (!dead) setTimeout(() => wc.loadURL(url), 5000); });
  wc.loadURL(url).catch(() => status('error', 'No se pudo abrir la página'));
  const t = setTimeout(() => {
    if (ready || dead) return;
    win.show();
    status('warn', kind === 'kick' ? 'Sin chat aún. Si ves una verificación, resuélvela en la ventana.' : 'Sin chat. Revisa que el directo esté en vivo.');
  }, 25000);
  return () => { dead = true; clearTimeout(t); try { win.destroy(); } catch (e) {} };
}
module.exports = { scrape };
