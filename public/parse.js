// Reconoce plataforma y canal a partir de un enlace o nombre. Se usa en el servidor y en la app móvil.
(function () {
const DETECT = [['twitch', /twitch\.tv$/i], ['youtube', /youtube\.com$|youtu\.be$/i], ['kick', /kick\.com$/i], ['tiktok', /tiktok\.com$/i]];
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


if (typeof module !== 'undefined' && module.exports) module.exports = { parseTarget };
else window.parseTarget = parseTarget;
})();
