const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { WebSocketServer, WebSocket } = require('ws');
const PORT = process.env.PORT || 3737;
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' };
const links = []; let nid = 1; const live = new Map();
const DETECT = [['twitch', /twitch\.tv$/i], ['youtube', /youtube\.com$|youtu\.be$/i], ['kick', /kick\.com$/i], ['tiktok', /tiktok\.com$/i]];
let scrapeFn = null;
const SUPPORTED = { twitch: connectTwitch, tiktok: connectTikTok };

function parseTarget(platform, input) {
  let s = String(input || '').trim(), url = null;
  if (!s) throw new Error('Escribe un enlace o el nombre del canal');
  if (/^https?:\/\//i.test(s) || /^(www\.|m\.)?[a-z0-9-]+\.(com|tv|be)\//i.test(s)) {
    try { url = new URL(/^https?:/i.test(s) ? s : 'https://' + s); } catch (e) { throw new Error('Enlace no válido'); }
    const host = url.hostname.replace(/^(www|m)\./, '');
    const d = DETECT.find(x => x[1].test(host));
    if (d) platform = d[0];
  }
  const seg = url ? url.pathname.split('/').filter(Boolean) : [s];
  let target;
  if (platform === 'twitch') target = seg[0];
  else if (platform === 'kick') target = seg[0] === 'popout' ? seg[1] : seg[0];
  else if (platform === 'tiktok') target = (seg.find(x => x.startsWith('@')) || seg[0] || '').replace(/^@/, '');
  else if (platform === 'youtube') {
    if (url) {
      const v = url.searchParams.get('v');
      if (v) target = { video: v };
      else if (url.hostname.includes('youtu.be')) target = { video: seg[0] };
      else if (seg[0] === 'live' && seg[1]) target = { video: seg[1] };
      else if (seg[0] && seg[0].startsWith('@')) target = { handle: seg[0] };
    } else target = /^[\w-]{11}$/.test(s) ? { video: s } : { handle: '@' + s.replace(/^@/, '') };
  }
  if (!target) throw new Error('No encontré el canal en ese enlace');
  const label = typeof target === 'string' ? (platform === 'tiktok' ? '@' + target : target) : (target.video ? 'video ' + target.video : target.handle);
  return { platform, target, label };
}

function connectTikTok(link, emit, status) {
  let conn, stopped = false, timer;
  const retry = (n, ms) => { status('warn', n); if (!stopped) timer = setTimeout(run, ms); };
  async function run() {
    try {
      const lib = await import('tiktok-live-connector');
      const C = lib.TikTokLiveConnection || lib.WebcastPushConnection, E = lib.WebcastEvent || {};
      conn = new C(link.target);
      let warned = false;
      conn.on(E.CHAT || 'chat', d => {
        const u = d.user || d, text = d.comment || d.content || d.text || '';
        const parts = text ? [{ t: 'text', v: text }] : [];
        (d.emotes || d.emotesList || []).forEach(e => {
          const url = (e.emote && e.emote.image && e.emote.image.imageUrl) || (e.image && e.image.imageUrl) || e.emoteImageUrl;
          if (url) parts.push({ t: 'emote', url });
        });
        if (!parts.length) { if (!warned) { warned = true; console.log('[TikTok] mensaje sin texto, campos:', Object.keys(d).join(', ')); } return; }
        emit({ user: u.nickname || u.uniqueId || 'anónimo', color: '', parts });
      });
      conn.on(E.GIFT || 'gift', d => {
        if (d.giftType === 1 && d.repeatEnd === false) return;
        const g = d.giftDetails || {}, u = d.user || d;
        const img = (g.giftImage && g.giftImage.urlList && g.giftImage.urlList[0]) || d.giftPictureUrl || '';
        emit({ user: u.nickname || u.uniqueId || 'anónimo', color: '', parts: [{ t: 'gift', n: d.repeatCount || 1, name: g.giftName || d.giftName || 'regalo', url: img }] });
      });
      conn.on(E.DISCONNECTED || 'disconnected', () => retry('Desconectado, reintentando…', 10000));
      await conn.connect();
      status('ok', 'Conectado');
    } catch (e) {
      retry('No se pudo conectar (¿está en vivo?): ' + String(e.message || e).slice(0, 80), 30000);
    }
  }
  run();
  return () => { stopped = true; clearTimeout(timer); try { conn && conn.disconnect(); } catch (e) {} };
}

function lanIp() {
  for (const l of Object.values(os.networkInterfaces()))
    for (const i of l) if (i.family === 'IPv4' && !i.internal) return i.address;
  return 'localhost';
}

function connectTwitch(link, emit, status) {
  const ch = link.target;
  let ws, stopped = false;
  const open = () => {
    ws = new WebSocket('wss://irc-ws.chat.twitch.tv');
    ws.on('open', () => {
      ws.send('CAP REQ :twitch.tv/tags');
      ws.send('NICK justinfan' + Math.floor(Math.random() * 1e5));
      ws.send('JOIN #' + ch.toLowerCase());
      status('ok', 'Conectado');
    });
    ws.on('message', d => d.toString().split('\r\n').forEach(line => {
      if (line.startsWith('PING')) return ws.send('PONG :tmi.twitch.tv');
      const m = line.match(/^@(\S+) :[^!]+![^ ]+ PRIVMSG #\S+ :(.*)$/);
      if (!m) return;
      const tags = Object.fromEntries(m[1].split(';').map(x => x.split('=')));
      const text = m[2], chars = Array.from(text), ranges = [];
      (tags.emotes || '').split('/').filter(Boolean).forEach(e => {
        const [id, pos] = e.split(':');
        pos.split(',').forEach(p => { const [a, b] = p.split('-').map(Number); ranges.push({ id, a, b }); });
      });
      ranges.sort((x, y) => x.a - y.a);
      const parts = []; let i = 0;
      if (+tags.bits > 0) parts.push({ t: 'bits', n: +tags.bits });
      ranges.forEach(r => {
        if (r.a > i) parts.push({ t: 'text', v: chars.slice(i, r.a).join('') });
        parts.push({ t: 'emote', url: 'https://static-cdn.jtvnw.net/emoticons/v2/' + r.id + '/default/dark/1.0' });
        i = r.b + 1;
      });
      if (i < chars.length) parts.push({ t: 'text', v: chars.slice(i).join('') });
      emit({ user: tags['display-name'] || 'anónimo', color: tags.color || '', parts });
    }));
    ws.on('close', () => { if (!stopped) { status('warn', 'Reconectando…'); setTimeout(open, 5000); } });
    ws.on('error', () => {});
  };
  open();
  return () => { stopped = true; try { ws.close(); } catch (e) {} };
}

let wss;
const send = (c, o) => c.readyState === 1 && c.send(JSON.stringify(o));
const broadcast = o => wss.clients.forEach(c => send(c, o));
const pushLinks = () => broadcast({ type: 'links', links: links.map(l => ({ id: l.id, platform: l.platform, label: l.label, status: l.status, note: l.note })) });

function addLink(platform, input) {
  const p = parseTarget(platform, input);
  platform = p.platform;
  const link = { id: nid++, platform, label: p.label, status: 'warn', note: 'Conector pendiente' };
  link.target = p.target;
  links.push(link);
  let fn = SUPPORTED[platform];
  if (!fn && (platform === 'youtube' || platform === 'kick')) {
    if (scrapeFn) fn = (l, e, st) => scrapeFn(platform, l.target, e, st);
    else link.note = 'Requiere la app de escritorio (npm start)';
  }
  if (fn) {
    link.note = 'Conectando…';
    const status = (s, n) => { link.status = s; link.note = n; pushLinks(); };
    const emit = m => broadcast({ type: 'chat', msg: { ...m, platform, ts: Date.now() } });
    live.set(link.id, fn(link, emit, status));
  }
  pushLinks();
}

function readBody(req) {
  return new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { r(JSON.parse(b || '{}')); } catch (e) { r({}); } }); });
}

function start(opts) {
  scrapeFn = (opts && opts.scrape) || null;
  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (req.method === 'POST' && u.pathname === '/api/add') {
      const b = await readBody(req);
      try { addLink(b.platform, String(b.url || '').trim()); res.end('{"ok":true}'); }
      catch (e) { res.statusCode = 400; res.end(JSON.stringify({ error: e.message })); }
      return;
    }
    if (req.method === 'POST' && u.pathname === '/api/remove') {
      const b = await readBody(req), i = links.findIndex(l => l.id === b.id);
      if (i >= 0) { const stop = live.get(b.id); if (stop) stop(); live.delete(b.id); links.splice(i, 1); pushLinks(); }
      return res.end('{"ok":true}');
    }
    if (u.pathname === '/api/info') return res.end(JSON.stringify({ ip: lanIp(), port: PORT }));
    const name = u.pathname === '/' ? 'index.html' : u.pathname === '/overlay' ? 'overlay.html' : u.pathname.slice(1);
    const file = path.join(PUB, path.normalize(name));
    if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('No encontrado'); }
    res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  wss = new WebSocketServer({ server: srv });
  wss.on('connection', c => send(c, { type: 'links', links: links.map(l => ({ id: l.id, platform: l.platform, label: l.label, status: l.status, note: l.note })) }));
  srv.listen(PORT, '0.0.0.0', () => console.log('Multichat en http://localhost:' + PORT + '  (celular: http://' + lanIp() + ':' + PORT + ')'));
}

module.exports = { start, PORT };
if (require.main === module) start();
