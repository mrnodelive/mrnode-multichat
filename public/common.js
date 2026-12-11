const PLATFORMS = {
  twitch: { name: 'Twitch', ready: true, local: true, hint: 'canal o https://www.twitch.tv/canal' },
  youtube: { name: 'YouTube', ready: true, local: true, hint: 'https://www.youtube.com/watch?v=…  o  @canal' },
  kick: { name: 'Kick', ready: true, hint: 'canal o https://kick.com/canal' },
  tiktok: { name: 'TikTok', ready: true, hint: '@usuario o https://www.tiktok.com/@usuario/live' },
  facebook: { name: 'Facebook Live', ready: false, hint: '' },
  trovo: { name: 'Trovo', ready: false, hint: '' },
  rumble: { name: 'Rumble', ready: false, hint: '' },
  dlive: { name: 'DLive', ready: false, hint: '' }
};
const S = i => '<svg viewBox="0 0 24 24" width="100%" height="100%">' + i + '</svg>';
const SVG = {
  twitch: S('<path d="M3 2h18v12l-5 5h-4l-3 3v-3H5l-2-2z" fill="#9146ff"/><rect x="10" y="6.5" width="2" height="5.5" fill="#fff"/><rect x="15" y="6.5" width="2" height="5.5" fill="#fff"/>'),
  youtube: S('<rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#f00"/><path d="M10 8.7l5.5 3.3-5.5 3.3z" fill="#fff"/>'),
  kick: S('<rect width="24" height="24" rx="4" fill="#53fc18"/><path d="M6.5 5h3.2v4.6L14 5h4.2l-5 5.6L18.5 19h-4.2l-3.200-5.200-.6.7V19H6.5z" fill="#000"/>'),
  tiktok: S('<rect width="24" height="24" rx="5" fill="#000"/><g fill="none" stroke-width="2.2" stroke-linecap="round"><path d="M14 5.5v9a2.7 2.7 0 1 1-2.700-2.700M14 5.5c.4 2.300 2 3.500 4 3.700" stroke="#25f4ee" transform="translate(-.8 -.8)"/><path d="M14 5.5v9a2.7 2.7 0 1 1-2.700-2.700M14 5.5c.4 2.300 2 3.500 4 3.700" stroke="#fe2c55" transform="translate(.8 .8)"/><path d="M14 5.5v9a2.7 2.7 0 1 1-2.700-2.700M14 5.5c.4 2.300 2 3.500 4 3.700" stroke="#fff"/></g>'),
  facebook: S('<circle cx="12" cy="12" r="11" fill="#1877f2"/><path d="M13.300 19v-6h2l.4-2.500h-2.400V9.300c0-.8.300-1.300 1.400-1.300h1.100V5.800c-.2 0-.9-.1-1.700-.1-1.700 0-2.900 1-2.900 3v1.800H8.900V13h2.200v6z" fill="#fff"/>'),
  trovo: S('<rect width="24" height="24" rx="6" fill="#19d66b"/><path d="M8 7l9 5-9 5z" fill="#fff"/>'),
  rumble: S('<rect width="24" height="24" rx="6" fill="#85c742"/><text x="12" y="17.500" font-size="15" font-weight="700" text-anchor="middle" fill="#fff" font-family="Arial">R</text>'),
  dlive: S('<rect width="24" height="24" rx="6" fill="#ffd300"/><text x="12" y="17.500" font-size="15" font-weight="700" text-anchor="middle" fill="#000" font-family="Arial">D</text>')
};
const pngOK = {};
Object.keys(PLATFORMS).forEach(p => { const i = new Image(); i.onload = () => { pngOK[p] = true; }; i.src = '/logos/' + p + '.png'; });
function logo(p, size) {
  const s = size || 18, b = document.createElement('span');
  b.className = 'logo';
  b.style.cssText = 'width:' + s + 'px;height:' + s + 'px';
  b.innerHTML = pngOK[p] ? '<img src="/logos/' + p + '.png" style="width:100%;height:100%;object-fit:contain">' : (SVG[p] || '');
  return b;
}
function renderMsg(m, size) {
  const row = document.createElement('div');
  row.className = 'msg';
  row.appendChild(logo(m.platform, size));
  const u = document.createElement('b');
  u.className = 'user';
  u.textContent = m.user;
  if (m.color) u.style.color = m.color;
  row.appendChild(u);
  const t = document.createElement('span');
  t.className = 'txt';
  m.parts.forEach(p => {
    if (p.t === 'text') t.appendChild(document.createTextNode(p.v));
    else if (p.t === 'emote') { const i = new Image(); i.src = p.url; i.className = 'emote'; t.appendChild(i); }
    else {
      const b = document.createElement('span'); b.className = 'bits';
      if (p.t === 'bits') b.textContent = '◆ ' + p.n + ' bits';
      else if (p.t === 'paid') b.textContent = p.v;
      else if (p.t === 'gift') {
        if (p.url) { const i = new Image(); i.src = p.url; i.className = 'emote'; b.appendChild(i); }
        b.appendChild(document.createTextNode(' ' + p.name + ' x' + p.n));
      }
      t.appendChild(b);
    }
  });
  row.appendChild(t);
  return row;
}
function connectWS(onMsg) {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onmessage = e => onMsg(JSON.parse(e.data));
  ws.onclose = () => setTimeout(() => connectWS(onMsg), 2000);
}

const LOCAL = !!window.Capacitor || /[?&]local=1/.test(location.search);
const serverHub = {
  start: connectWS,
  async add(platform, url) {
    const r = await fetch('/api/add', { method: 'POST', body: JSON.stringify({ platform, url }) });
    if (!r.ok) throw new Error((await r.json()).error);
  },
  remove: id => fetch('/api/remove', { method: 'POST', body: JSON.stringify({ id }) })
};

const PREF = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences;
if (LOCAL) {
  const _set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    _set.call(this, k, v);
    const p = PREF();
    if (p && this === window.localStorage) p.set({ key: k, value: String(v) }).catch(() => {});
  };
}
async function restorePrefs() {
  const p = PREF();
  if (!LOCAL || !p) return;
  const job = (async () => {
    for (const k of ['saved', 'bot', 'lang', 'voice', 'rt', 'pt']) {
      try { const r = await p.get({ key: k }); if (r && r.value != null && localStorage.getItem(k) == null) localStorage.setItem(k, r.value); } catch (e) {}
    }
  })();
  await Promise.race([job, new Promise(r => setTimeout(r, 1500))]);
}
