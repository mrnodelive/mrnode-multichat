// Modo independiente (app de celular): lee los chats directamente, sin PC ni servidor.
(function () {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

  function parseTwitchLine(line) {
    const m = line.match(/^@(\S+) :[^!]+![^ ]+ PRIVMSG #\S+ :(.*)$/);
    if (!m) return null;
    const tags = Object.fromEntries(m[1].split(';').map(x => x.split('=')));
    const chars = Array.from(m[2]), ranges = [], parts = [];
    (tags.emotes || '').split('/').filter(Boolean).forEach(e => {
      const [id, pos] = e.split(':');
      pos.split(',').forEach(p => { const [a, b] = p.split('-').map(Number); ranges.push({ id, a, b }); });
    });
    ranges.sort((x, y) => x.a - y.a);
    let i = 0;
    if (+tags.bits > 0) parts.push({ t: 'bits', n: +tags.bits });
    ranges.forEach(r => {
      if (r.a > i) parts.push({ t: 'text', v: chars.slice(i, r.a).join('') });
      parts.push({ t: 'emote', url: 'https://static-cdn.jtvnw.net/emoticons/v2/' + r.id + '/default/dark/1.0' });
      i = r.b + 1;
    });
    if (i < chars.length) parts.push({ t: 'text', v: chars.slice(i).join('') });
    return { user: tags['display-name'] || 'anónimo', color: tags.color || '', parts };
  }

  function twitch(link, emit, status) {
    let ws, stopped = false;
    const open = () => {
      ws = new WebSocket('wss://irc-ws.chat.twitch.tv');
      ws.onopen = () => {
        ws.send('CAP REQ :twitch.tv/tags');
        ws.send('NICK justinfan' + Math.floor(Math.random() * 1e5));
        ws.send('JOIN #' + link.target.toLowerCase());
        status('ok', 'Conectado');
      };
      ws.onmessage = e => String(e.data).split('\r\n').forEach(line => {
        if (line.startsWith('PING')) return ws.send('PONG :tmi.twitch.tv');
        const m = parseTwitchLine(line);
        if (m) emit(m);
      });
      ws.onclose = () => { if (!stopped) { status('warn', 'Reconectando…'); setTimeout(open, 5000); } };
    };
    open();
    return () => { stopped = true; try { ws.close(); } catch (e) {} };
  }

  function ytItem(a, emit) {
    const it = a.addChatItemAction && a.addChatItemAction.item;
    if (!it) return;
    const r = it.liveChatTextMessageRenderer || it.liveChatPaidMessageRenderer || it.liveChatPaidStickerRenderer;
    if (!r) return;
    const parts = [];
    ((r.message && r.message.runs) || []).forEach(x => {
      if (x.text) parts.push({ t: 'text', v: x.text });
      else if (x.emoji) {
        const e = x.emoji;
        if (e.isCustomEmoji && e.image && e.image.thumbnails) parts.push({ t: 'emote', url: e.image.thumbnails[0].url });
        else parts.push({ t: 'text', v: e.emojiId || '' });
      }
    });
    if (r !== it.liveChatTextMessageRenderer) {
      const amt = (r.purchaseAmountText && r.purchaseAmountText.simpleText) || '';
      if (amt) parts.unshift({ t: 'paid', v: amt });
    }
    if (parts.length) emit({ user: (r.authorName && r.authorName.simpleText) || '', color: '', parts });
  }

  function youtube(link, emit, status) {
    let stopped = false, timer;
    const H = { 'User-Agent': UA, 'Accept-Language': 'es' };
    (async () => {
      try {
        let vid = link.target.video;
        if (!vid) {
          const h = await (await fetch('https://www.youtube.com/' + link.target.handle + '/live', { headers: H })).text();
          const m = h.match(/rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
          if (!m) return status('error', 'Ese canal no está en vivo');
          vid = m[1];
        }
        const html = await (await fetch('https://www.youtube.com/live_chat?is_popout=1&v=' + vid, { headers: H })).text();
        const key = (html.match(/"INNERTUBE_API_KEY":"([^"]+)"/) || [])[1];
        const cv = (html.match(/"INNERTUBE_CONTEXT_CLIENT_VERSION":"([^"]+)"/) || [])[1] || '2.20240101.00.00';
        const i = html.indexOf('"liveChatRenderer"');
        let cont = i >= 0 ? (html.slice(i).match(/"continuation":"([^"]+)"/) || [])[1] : null;
        if (!key || !cont) return status('error', 'No se pudo abrir el chat (¿está en vivo?)');
        status('ok', 'Conectado');
        let first = true;
        const poll = async () => {
          if (stopped) return;
          let wait = 3000;
          try {
            const r = await fetch('https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?prettyPrint=false&key=' + key, {
              method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
              body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: cv, hl: 'es' } }, continuation: cont })
            });
            const j = await r.json();
            const c = j.continuationContents && j.continuationContents.liveChatContinuation;
            const k = c && (c.continuations || [])[0];
            const d = k && (k.invalidationContinuationData || k.timedContinuationData || k.reloadContinuationData);
            if (!c || !d) return status('warn', 'El chat terminó');
            if (!first) (c.actions || []).forEach(a => ytItem(a, emit));
            first = false; cont = d.continuation;
            wait = Math.min(Math.max(d.timeoutMs || 3000, 1500), 6000);
          } catch (e) { status('warn', 'Reintentando…'); }
          timer = setTimeout(poll, wait);
        };
        poll();
      } catch (e) { status('error', 'No se pudo conectar: ' + String(e.message || e).slice(0, 60)); }
    })();
    return () => { stopped = true; clearTimeout(timer); };
  }

  const CONN = { twitch, youtube };
  const links = [], stops = new Map(); let nid = 1, onMsg = () => {};
  const pushLinks = () => {
    try { localStorage.setItem('saved', JSON.stringify(links.map(l => [l.platform, l.input]))); } catch (e) {}
    try { onMsg({ type: 'links', links: links.map(l => ({ id: l.id, platform: l.platform, label: l.label, status: l.status, note: l.note })) }); } catch (e) { console.error(e); }
  };
  function add(platform, input) {
    const p = parseTarget(platform, input);
    const link = { id: nid++, platform: p.platform, label: p.label, input, target: p.target, status: 'warn', note: 'Disponible en la versión de PC por ahora' };
    links.push(link);
    const fn = CONN[p.platform];
    if (fn) {
      link.note = 'Conectando…';
      stops.set(link.id, fn(link, m => onMsg({ type: 'chat', msg: { ...m, platform: p.platform, ts: Date.now() } }), (s, n) => { link.status = s; link.note = n; pushLinks(); }));
    }
    pushLinks();
  }
  window.localHub = {
    start(cb) {
      onMsg = cb;
      try { JSON.parse(localStorage.getItem('saved') || '[]').forEach(x => { try { add(x[0], x[1]); } catch (e) {} }); } catch (e) {}
      pushLinks();
    },
    async add(p, u) { add(p, u); },
    remove(id) {
      const i = links.findIndex(l => l.id === id);
      if (i < 0) return;
      const s = stops.get(id); if (s) s(); stops.delete(id); links.splice(i, 1); pushLinks();
    }
  };
  window.__mcTest = { parseTwitchLine, ytItem };
})();
