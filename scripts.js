const WALK = `function walk(n,r){if(n.nodeType===3){if(n.textContent)r.push({t:'text',v:n.textContent});}else if(n.tagName==='IMG'){r.push({t:'emote',url:n.src});}else n.childNodes.forEach(c=>walk(c,r));return r;}`;
const OUT = `const out=m=>console.log('__MC__'+JSON.stringify(m));`;
const SCRIPTS = {
  youtube: `(function(){if(window.__mc||!location.pathname.startsWith('/live_chat'))return;window.__mc=1;${OUT}${WALK}
const seen=new WeakSet();
function read(n){const a=n.querySelector('#author-name'),m=n.querySelector('#message');const p=m?walk(m,[]):[];
 const amt=n.querySelector('#purchase-amount,#purchase-amount-chip');if(amt)p.unshift({t:'paid',v:amt.textContent.trim()});
 if(p.length)out({user:a?a.textContent.trim():'',color:'',parts:p});}
function handle(n){if(!n.tagName||seen.has(n))return;const t=n.tagName;
 if(t!=='YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER'&&t!=='YT-LIVE-CHAT-PAID-MESSAGE-RENDERER'&&t!=='YT-LIVE-CHAT-PAID-STICKER-RENDERER')return;
 seen.add(n);setTimeout(()=>read(n),80);}
const iv=setInterval(()=>{const c=document.querySelector('yt-live-chat-item-list-renderer #items');if(!c)return;clearInterval(iv);
 c.childNodes.forEach(n=>seen.add(n));new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(handle))).observe(c,{childList:true});out({ready:1});},1000);})();`,
  kick: `(function(){if(window.__mc)return;window.__mc=1;${OUT}${WALK}
const seen=new WeakSet(),t0=Date.now();let ready=false;
document.querySelectorAll('[data-chat-entry]').forEach(e=>seen.add(e));
function handle(n){if(n.nodeType!==1)return;const l=n.matches('[data-chat-entry]')?[n]:[...n.querySelectorAll('[data-chat-entry]')];
 l.forEach(e=>{if(seen.has(e))return;seen.add(e);if(Date.now()-t0<6000)return;
  setTimeout(()=>{const u=e.querySelector('.chat-entry-username'),c=e.querySelector('.chat-entry-content');if(!u||!c)return;
   const p=walk(c,[]);if(p.length)out({user:u.textContent.trim(),color:getComputedStyle(u).color,parts:p});},60);});}
new MutationObserver(ms=>{ms.forEach(m=>m.addedNodes.forEach(handle));if(!ready&&document.querySelector('[data-chat-entry]')){ready=true;out({ready:1});}}).observe(document.documentElement,{childList:true,subtree:true});
setInterval(()=>{if(!ready&&document.querySelector('[data-chat-entry]')){ready=true;out({ready:1});}},1500);})();`
};

function kickFrame(payload, emit, seen) {
  let found = false;
  const walk = (o, d) => {
    if (d > 8 || o == null) return;
    if (typeof o === 'string') { if (o[0] === '{' || o[0] === '[') { try { walk(JSON.parse(o), d + 1); } catch (e) {} } return; }
    if (typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(x => walk(x, d + 1)); return; }
    if (o.sender && o.sender.username && typeof o.content === 'string') {
      found = true;
      const id = o.id || o.sender.username + o.content;
      if (seen.has(id)) return;
      seen.add(id); if (seen.size > 800) seen.clear();
      const parts = []; let i = 0, m; const re = /\[emote:(\d+):[^\]]*\]/g;
      while ((m = re.exec(o.content))) {
        if (m.index > i) parts.push({ t: 'text', v: o.content.slice(i, m.index) });
        parts.push({ t: 'emote', url: 'https://files.kick.com/emotes/' + m[1] + '/fullsize' });
        i = m.index + m[0].length;
      }
      if (i < o.content.length) parts.push({ t: 'text', v: o.content.slice(i) });
      emit({ user: o.sender.username, color: (o.sender.identity && o.sender.identity.color) || '', parts });
      return;
    }
    for (const k in o) if (k !== 'metadata') walk(o[k], d + 1);
  };
  String(payload).split('\n').forEach(l => { try { walk(JSON.parse(l), 0); } catch (e) {} });
  return found;
}

module.exports = { SCRIPTS, kickFrame };
