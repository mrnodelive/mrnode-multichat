// Lee chats con tu Chrome (o Edge) instalado, en una ventana fuera de pantalla. No necesita Electron.
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path');
const { SCRIPTS, kickFrame } = require('./scripts');
const E = process.env;
const PATHS = [
  E['PROGRAMFILES'] + '\\Google\\Chrome\\Application\\chrome.exe',
  E['PROGRAMFILES(X86)'] + '\\Google\\Chrome\\Application\\chrome.exe',
  E['LOCALAPPDATA'] + '\\Google\\Chrome\\Application\\chrome.exe',
  E['PROGRAMFILES(X86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  E['PROGRAMFILES'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const findChrome = () => PATHS.find(p => p && fs.existsSync(p));
const findEdge = () => PATHS.find(p => p && /msedge/.test(p) && fs.existsSync(p));
const slots = {};
const chatUrl = v => 'https://www.youtube.com/live_chat?is_popout=1&v=' + v;


function scrape(kind, target, emit, status) {
  const exe = findChrome();
  if (!exe) { status('error', 'No encontré Chrome ni Edge instalado'); return () => {}; }
  const set = slots[kind] || (slots[kind] = new Set());
  let slot = 0; while (set.has(slot)) slot++; set.add(slot);
  let dead = false, ready = false, chatLoaded = false, browser, session, windowId;
  const url = kind === 'kick' ? 'https://kick.com/popout/' + target + '/chat'
    : target.video ? chatUrl(target.video) : 'https://www.youtube.com/' + target.handle + '/live';
  const move = b => session && session.send('Browser.setWindowBounds', { windowId, bounds: b }).catch(() => {});
  (async () => {
    try {
      browser = await puppeteer.launch({
        executablePath: exe, headless: false, defaultViewport: null,
        userDataDir: path.join(__dirname, '.profile', kind + '-' + slot),
        ignoreDefaultArgs: ['--enable-automation'],
        args: ['--window-position=-2400,-2400', '--window-size=520,720', '--mute-audio', '--no-first-run', '--no-default-browser-check',
          '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
      });
      if (dead) return browser.close();
      const page = (await browser.pages())[0] || await browser.newPage();
      session = await page.createCDPSession();
      windowId = (await session.send('Browser.getWindowForTarget')).windowId;
      page.on('console', m => {
        const t = m.text();
        if (!t.startsWith('__MC__')) return;
        const d = JSON.parse(t.slice(6));
        if (d.ready) { ready = true; move({ left: -2400, top: -2400, windowState: 'normal' }); return status('ok', 'Conectado'); }
        emit(d);
      });
      if (kind === 'kick') {
        const seen = new Set(); let dbg = 0;
        await session.send('Network.enable');
        session.on('Network.webSocketCreated', () => { if (!ready) { ready = true; move({ left: -2400, top: -2400, windowState: 'normal' }); status('ok', 'Conectado'); } });
        session.on('Network.webSocketFrameReceived', ev => {
          const p = ev.response.payloadData;
          if (!kickFrame(p, emit, seen) && dbg < 4 && p.length > 6) { dbg++; console.log('[Kick] trama sin mensaje:', p.slice(0, 160)); }
        });
      } else page.on('load', () => page.evaluate(SCRIPTS[kind]).catch(() => {}));
      page.on('framenavigated', f => {
        const m = f === page.mainFrame() && f.url().match(/watch\?v=([\w-]{11})/);
        if (kind === 'youtube' && m && !chatLoaded) { chatLoaded = true; page.goto(chatUrl(m[1])).catch(() => {}); }
      });
      browser.on('disconnected', () => { if (!dead) status('error', 'Se cerró la ventana de lectura'); });
      await page.goto(url);
    } catch (e) { if (!dead) status('error', String(e.message || e).slice(0, 90)); }
  })();
  const t = setTimeout(() => {
    if (ready || dead) return;
    move({ left: 80, top: 80, width: 520, height: 720, windowState: 'normal' });
    status('warn', kind === 'kick' ? 'Sin chat aún. Si ves una verificación, resuélvela en la ventana.' : 'Sin chat. Revisa que el directo esté en vivo.');
  }, 25000);
  return () => { dead = true; clearTimeout(t); set.delete(slot); try { browser && browser.close(); } catch (e) {} };
}
module.exports = { scrape, findChrome, findEdge };
