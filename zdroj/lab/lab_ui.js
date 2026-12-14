/* CCNA Lab – používateľské rozhranie (záložka Lab, lab stránka, terminál, panely, sandbox, cvičenia v otázkach) */
const LS = () => { S.lab = S.lab || {}; const L = S.lab; L.st = L.st || {}; L.done = L.done || {}; L.ex = L.ex || {}; L.h = L.h || []; return L };
const LABS = LABDATA.LABS, EXO = LABDATA.EX;
const LBR = {}; // runtime relácie: { [labId]: { ses:{devId:session}, out:{devId:[...]}, tab:{devId:'cli'} } }
const DEVN = { r: 'Router', sw: 'Switch', pc: 'PC', lt: 'Laptop', sv: 'Server' };
const DEVC = { r: '#0a66d8', sw: '#0d9488', pc: '#5b6270', lt: '#7c3aed', sv: '#d97b00' };
let labSaveT = 0;
const labSave = st => { st.ts = Date.now(); clearTimeout(labSaveT); labSaveT = setTimeout(save, 700) };
function freeBuild() {
  const G = 'GigabitEthernet0/0/0';
  return LABDATA.topo([['R1', 'r', 180, 45], ['S1', 'sw', 180, 125], ['PC1', 'pc', 90, 200], ['PC2', 'pc', 270, 200]],
    [['R1', G, 'S1', 'GigabitEthernet0/1'], ['S1', 'FastEthernet0/1', 'PC1', 'FastEthernet0'], ['S1', 'FastEthernet0/2', 'PC2', 'FastEthernet0']])
}
const FREE = { id: 'free', t: 'Sandbox', free: 1, sel: 'R1', build: freeBuild, tasks: [] };
const labById = id => id === 'free' ? FREE : LABS.find(l => l.id === id);
function labState(lab) { const L = LS(); let x = L.st[lab.id]; if (!x || !x.devs) { x = lab.build(); x.ts = Date.now(); L.st[lab.id] = x } x.used = x.used || {}; return x }
const labDone = id => !!LS().done[id];
const taskRes = (lab, st) => lab.tasks.map(t => { try { return !!t[1](st) } catch (e) { return false } });
function labProgress(lab) { const x = LS().st[lab.id]; if (!x || !x.devs) return labDone(lab.id) ? lab.tasks.length : 0; return taskRes(lab, x).filter(Boolean).length }

// ---------------- ikony zariadení (SVG) ----------------
function devIcon(t, c) {
  c = c || DEVC[t];
  if (t === 'r') return `<circle r="17" fill="${c}"/><circle r="17" fill="url(#lgShine)"/><g stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M-9-3h7m0 0-3-3m3 3-3 3M9 3H2m0 0 3-3M2 3l3 3"/><path d="M-3-9v6m0 0-3-3m3 3 3-3M3 9V3m0 0-3 3m3-3 3 3" opacity=".75"/></g>`;
  if (t === 'sw') return `<rect x="-21" y="-12" width="42" height="24" rx="5" fill="${c}"/><rect x="-21" y="-12" width="42" height="24" rx="5" fill="url(#lgShine)"/><g stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"><path d="M-12-4h12m0 0-3-3m3 3-3 3M12 4H0m0 0 3-3M0 4l3 3"/></g>`;
  if (t === 'pc') return `<rect x="-16" y="-14" width="32" height="22" rx="3" fill="${c}"/><rect x="-13" y="-11" width="26" height="16" rx="1.5" fill="#9cc9ff"/><path d="M-4 8h8l2 6H-6z" fill="${c}"/><rect x="-10" y="13" width="20" height="3" rx="1.5" fill="${c}"/>`;
  if (t === 'lt') return `<rect x="-14" y="-13" width="28" height="19" rx="2.5" fill="${c}"/><rect x="-11" y="-10" width="22" height="13" rx="1" fill="#c9b6ff"/><path d="M-19 8h38l-3 5h-32z" fill="${c}"/>`;
  return `<rect x="-12" y="-17" width="24" height="34" rx="3" fill="${c}"/><g fill="#fff" opacity=".9"><rect x="-8" y="-12" width="16" height="3" rx="1"/><rect x="-8" y="-5" width="16" height="3" rx="1"/><rect x="-8" y="2" width="16" height="3" rx="1"/></g><circle cx="5" cy="11" r="1.6" fill="#7CFC9A"/>`
}
const shortP = p => p.replace('GigabitEthernet', 'G').replace('FastEthernet', 'Fa');

// ---------------- topológia ----------------
function topoSVG(p) {
  const st = p.st, sel = p.sel; let L = '', D = '';
  for (const [k, l] of st.links.entries()) {
    const a = NET.devById(st, l.a[0]), b = NET.devById(st, l.b[0]); if (!a || !b) continue;
    const ua = NET.phyUp(st, a, l.a[1]), ub = NET.phyUp(st, b, l.b[1]);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, off = Math.min(30, len / 3);
    const ax = a.x + ux * off, ay = a.y + uy * off, bx = b.x - ux * off, by = b.y - uy * off;
    const q = Math.min(40, len / 2.6), la = a.x + ux * q, lay = a.y + uy * q, lb = b.x - ux * q, lby = b.y - uy * q;
    let nx = -uy, ny = ux; if (Math.abs(ux) < .35) { nx = -1; ny = 0 } else if (ny > 0) { nx = -nx; ny = -ny } const anc = nx > .35 ? 'start' : nx < -.35 ? 'end' : 'middle'; nx *= 7; ny *= 7;
    L += `<g class="tl${p.mode === 'del' ? ' delm' : ''}" data-link="${k}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="tlh"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="tll ${ua && ub ? 'up' : ''}"/>
      <circle cx="${ax}" cy="${ay}" r="4" class="tdot ${ua ? 'g' : 'r'}"/><circle cx="${bx}" cy="${by}" r="4" class="tdot ${ub ? 'g' : 'r'}"/>
      <text x="${la + nx}" y="${lay + ny + 3}" class="tpl" text-anchor="${anc}">${shortP(l.a[1])}</text><text x="${lb + nx}" y="${lby + ny + 3}" class="tpl" text-anchor="${anc}">${shortP(l.b[1])}</text></g>`
  }
  for (const d of st.devs) {
    const ip = NET.isHost(d.t) ? (d.cfg.ip || '') : '';
    const down = st.links.some(l => { const o = l.a[0] === d.id ? l.b[0] : l.b[0] === d.id ? l.a[0] : null; const od = o && NET.devById(st, o); if (!od) return false; const dx = od.x - d.x, dy = od.y - d.y, len = Math.hypot(dx, dy) || 1; return dy / len > .82 });
    const side = down ? ` x="${d.t === 'sw' ? 25 : 22}" y="4" text-anchor="start"` : ' y="31"', side2 = down ? ` x="${d.t === 'sw' ? 25 : 22}" y="14" text-anchor="start"` : ' y="41"';
    D += `<g class="td${d.id === sel ? ' sel' : ''}${d.off ? ' off' : ''}${p.pick && p.pick.d === d.id ? ' pick' : ''}" data-dev="${d.id}" transform="translate(${d.x},${d.y})"><circle r="27" class="tsel"/>${devIcon(d.t)}<text${side} class="tname">${esc(d.n)}</text>${ip ? `<text${side2} class="tsb">${esc(ip)}</text>` : ''}${d.off ? '<g class="toff"><circle r="7" cx="15" cy="-15"/><path d="M15-19v4M12.2-16.6a4 4 0 1 0 5.6 0" /></g>' : ''}</g>`
  }
  return `<svg class="tsvg" viewBox="0 0 360 250" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="lgShine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><g class="tgrid"></g>${L}${D}<g id="tpk"></g></svg>`
}
function drawTopo(p) { const b = $('#ltop', p.el); if (!b) return; b.querySelector('.tsvgw').innerHTML = topoSVG(p); bindTopo(p) }
function svgPt(svg, e) { const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, sc = Math.min(r.width / vb.width, r.height / vb.height), ox = (r.width - vb.width * sc) / 2, oy = (r.height - vb.height * sc) / 2; return { x: (e.clientX - r.left - ox) / sc, y: (e.clientY - r.top - oy) / sc } }
function bindTopo(p) {
  const svg = $('.tsvg', p.el); if (!svg) return; let drag = null;
  svg.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-dev]'); if (!g) { const l = e.target.closest('[data-link]'); if (l && p.mode === 'del') delLink(p, +l.dataset.link); return }
    const d = NET.devById(p.st, g.dataset.dev), pt = svgPt(svg, e); drag = { d, g, sx: pt.x, sy: pt.y, ox: d.x, oy: d.y, moved: false }; try { g.setPointerCapture(e.pointerId) } catch (x) { }
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return; const pt = svgPt(svg, e), dx = pt.x - drag.sx, dy = pt.y - drag.sy; if (!drag.moved && Math.hypot(dx, dy) < 5) return; drag.moved = true;
    drag.d.x = Math.max(24, Math.min(336, drag.ox + dx)); drag.d.y = Math.max(22, Math.min(214, drag.oy + dy));
    drag.g.setAttribute('transform', `translate(${drag.d.x},${drag.d.y})`); redrawLinks(p)
  });
  const end = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { drawTopo(p); labSave(p.st); return } devTap(p, d.d) };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', () => { drag = null });
}
function redrawLinks(p) { const svg = $('.tsvg', p.el); if (!svg) return; const tmp = document.createElement('div'); tmp.innerHTML = topoSVG(p); svg.querySelectorAll('.tl').forEach(x => x.remove()); const ref = svg.querySelector('.td'); tmp.querySelectorAll('.tl').forEach(x => svg.insertBefore(x, ref)) }
function devTap(p, d) {
  if (p.mode === 'del') { delDev(p, d); return }
  if (p.mode === 'cable') { cablePick(p, d); return }
  if (p.sel === d.id) return; p.sel = d.id; vib(6); drawTopo(p); drawDev(p)
}
// animácia paketu po ping-u
function animPacket(p, ev) {
  const st = p.st, svg = $('.tsvg', p.el); if (!svg || !ev || !ev.path) return; const pts = [];
  const pos = id => { const d = NET.devById(st, id); return d ? [d.x, d.y] : null };
  const l2 = (a, b) => { // cesta cez switche medzi dvoma zariadeniami
    const prev = { [a]: null }, q = [a]; while (q.length) { const x = q.shift(); if (x === b) break; for (const l of st.links) { let o = null; if (l.a[0] === x) o = l.b[0]; else if (l.b[0] === x) o = l.a[0]; if (!o || o in prev) continue; const od = NET.devById(st, o); if (o !== b && (!od || od.t !== 'sw')) continue; prev[o] = x; q.push(o) } }
    if (!(b in prev)) return [a, b]; const r = []; let x = b; while (x) { r.unshift(x); x = prev[x] } return r
  };
  if (!ev.path.length) return;
  let seq = [ev.path[0][0]]; for (const h of ev.path) seq = seq.concat(l2(h[0], h[2]).slice(1));
  seq.forEach(id => { const q = pos(id); if (q) pts.push(q) }); if (pts.length < 2) return;
  const g = $('#tpk', svg); const k = document.createElementNS('http://www.w3.org/2000/svg', 'g'); k.innerHTML = '<rect x="-8" y="-5.5" width="16" height="11" rx="2"/><path d="M-8-5.5 0 1l8-6.5"/>'; k.setAttribute('class', 'pkt' + (ev.ok ? '' : ' bad')); g.appendChild(k);
  const seg = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l }
  const dur = Math.min(2200, 420 + tot * 4.2), t0 = performance.now();
  const stepF = now => {
    let f = Math.min(1, (now - t0) / dur), dist = f * tot, i = 0; while (i < seg.length - 1 && dist > seg[i]) { dist -= seg[i]; i++ }
    const r = seg[i] ? dist / seg[i] : 1, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r;
    k.setAttribute('transform', `translate(${x},${y})`);
    if (f < 1) requestAnimationFrame(stepF); else { k.classList.add('end'); setTimeout(() => k.remove(), ev.ok ? 450 : 900) }
  };
  requestAnimationFrame(stepF)
}

// ---------------- sandbox úpravy ----------------
function sbMode(p, m) { p.mode = p.mode === m ? null : m; p.pick = null; drawTopo(p); $('#ltop', p.el).dataset.mode = p.mode || ''; const h = $('#sbh', p.el); if (h) h.textContent = p.mode === 'cable' ? 'Ťukni na prvé zariadenie' : p.mode === 'del' ? 'Ťukni na zariadenie alebo kábel, ktorý chceš zmazať' : ''; $('#ltop', p.el).querySelectorAll('[data-sb]').forEach(b => b.classList.toggle('on', b.dataset.sb === p.mode)) }
function addDev(t) {
  const p = top(); if (!p || p.kind !== 'lab') return; closeSheet(); const st = p.st; if (st.devs.length >= 14) { toast('Maximálne 14 zariadení'); return }
  const pre = { r: 'R', sw: 'S', pc: 'PC', lt: 'Laptop', sv: 'Server' }[t]; let i = 1; while (st.devs.some(d => d.n === pre + i)) i++;
  const free = [[300, 70], [60, 80], [180, 70], [60, 140], [300, 140], [180, 140], [60, 205], [300, 205], [180, 205], [120, 105], [240, 105], [120, 175], [240, 175]].find(([x, y]) => !st.devs.some(d => Math.hypot(d.x - x, d.y - y) < 40)) || [180, 120];
  const d = NET.newDev(t, pre + i, free[0], free[1]); st.devs.push(d); p.sel = d.id; labSave(st); drawTopo(p); drawDev(p); toast(`Pridané: ${d.n}`)
}
function cablePick(p, d) {
  const ports = NET.MODEL[d.t].ports.filter(x => !NET.linkOf(p.st, d.id, x));
  if (!ports.length) { toast(`${d.n} nemá voľný port`); return }
  if (p.pick && p.pick.d === d.id) { toast('Vyber iné zariadenie'); return }
  sheet(`<h3>${p.pick ? 'Druhý koniec kábla' : 'Prvý koniec kábla'} – ${esc(d.n)}</h3><p class="note">Vyber voľný port. Kábel je medený (Ethernet) – moderné porty si typ kábla prispôsobia samy (auto-MDIX).</p><div class="pgrid">${ports.map(x => `<button data-act="labPort" data-d="${d.id}" data-p="${x}">${shortP(x)}</button>`).join('')}</div>`)
}
function labPort(b) {
  const p = top(); closeSheet(); const d = b.dataset.d, port = b.dataset.p;
  if (!p.pick) { p.pick = { d, p: port }; drawTopo(p); $('#sbh', p.el).textContent = `${NET.devById(p.st, d).n} ${shortP(port)} – ťukni na druhé zariadenie`; return }
  p.st.links.push({ a: [p.pick.d, p.pick.p], b: [d, port] }); p.pick = null; vib(10); labSave(p.st); sbMode(p, 'cable'); drawDev(p); toast('Kábel zapojený')
}
function delLink(p, k) { p.st.links.splice(k, 1); vib(10); labSave(p.st); drawTopo(p); drawDev(p); toast('Kábel odpojený') }
function delDev(p, d) {
  sheet(`<h3>Zmazať ${esc(d.n)}?</h3><p class="note">Zariadenie aj jeho káble sa odstránia.</p><button class="btn" data-act="labDelOk" data-d="${d.id}">Zmazať</button><button class="btn sec" data-act="closeSheet">Zrušiť</button>`)
}

// ---------------- terminál ----------------
function termUI(id, mini) {
  return `<div class="term${mini ? ' mini' : ''}" id="${id}"><div class="tout"></div><label class="tin"><span class="tpr"></span><input class="tinp" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Príkaz"></label></div>
  <div class="tkeys"><button data-k="tab">Tab</button><button data-k="?">?</button><button data-k="up" aria-label="Predchádzajúci príkaz">↑</button><button data-k="down" aria-label="Ďalší príkaz">↓</button><button data-k="end">Ctrl+Z</button><button data-k="sug" class="tsg" aria-label="Návrhy príkazov">Návrhy</button></div><div class="tsug" hidden></div>`
}
const SUG = {
  user: ['enable', 'show version', 'show ip interface brief', 'ping '],
  priv: ['configure terminal', 'show running-config', 'show ip interface brief', 'show ip route', 'show startup-config', 'copy running-config startup-config', 'ping ', 'traceroute ', 'disable', 'reload'],
  conf: ['hostname ', 'enable secret ', 'interface ', 'line console 0', 'line vty 0 15', 'service password-encryption', 'banner motd #', 'ip domain-name ', 'username ', 'crypto key generate rsa', 'no ip domain-lookup', 'end'],
  if: ['ip address ', 'no shutdown', 'shutdown', 'description ', 'ipv6 address ', 'exit', 'end'],
  rng: ['shutdown', 'no shutdown', 'exit', 'end'],
  line: ['password ', 'login', 'login local', 'transport input ssh', 'exec-timeout 5 0', 'logging synchronous', 'exit', 'end'],
  host: ['ipconfig', 'ipconfig /all', 'ping ', 'tracert ', 'arp -a', 'ssh -l ', 'telnet ', 'cls']
};
function mountTerm(box, T) { // T: {ses, out:[], st, onDone(cmd,line), dev}
  const out = $('.tout', box), inp = $('.tinp', box), pr = $('.tpr', box), keys = box.nextElementSibling, sug = keys.nextElementSibling;
  T.busy = false; T.box = box;
  const scroll = () => { out.scrollTop = out.scrollHeight };
  const add = (t, cls) => { const s = document.createElement('div'); s.className = 'tl' + (cls ? ' ' + cls : ''); s.textContent = t === '' ? ' ' : t; out.appendChild(s); while (out.childNodes.length > 600) out.firstChild.remove(); return s };
  const store = t => { T.out.push(t); if (T.out.length > 600) T.out.splice(0, T.out.length - 600) };
  out.innerHTML = ''; T.out.forEach(t => add(t));
  const upd = () => {
    const s = T.ses, d = T.dev; const off = d && d.off;
    inp.disabled = !!off || T.busy; const a = s.host ? (s.rem ? s.rem.ask : s.ask) : s.ask;
    pr.textContent = off ? '' : a ? a.q : NET.prompt(s); inp.type = a && a.hide ? 'password' : 'text';
    inp.placeholder = off ? 'Zariadenie je vypnuté' : (s.mode === 'idle' && !s.host ? 'Stlač Enter' : '');
    const mode = s.host ? (s.rem ? s.rem.mode : 'host') : s.mode; renderSug(mode)
  };
  const renderSug = mode => { const L = SUG[mode] || []; sug.innerHTML = L.map(x => `<button data-s="${esc(x)}">${esc(x.trim())}</button>`).join('') };
  T.upd = upd;
  async function print(lines) {
    T.busy = true; upd();
    for (const x of lines) {
      if (typeof x === 'string') { add(x); store(x); continue }
      if (x.cls) { out.innerHTML = ''; T.out.length = 0; continue }
      if (x.w) await new Promise(r => setTimeout(r, Math.min(x.w, 900) / (T.fast ? 4 : 1)));
      if (x.marks) { const s = add(''); let t = ''; for (const m of x.marks) { await new Promise(r => setTimeout(r, T.fast ? 60 : 260)); t += m; s.textContent = t; scroll() } store(t); continue }
      add(x.t); store(x.t); scroll()
    }
    T.busy = false; upd(); scroll(); if (!T.mini || document.activeElement === inp) focusIn()
  }
  T.print = print;
  const focusIn = () => { if (matchMedia('(pointer:fine)').matches || T.kb) inp.focus({ preventScroll: true }) };
  function submit(v) {
    if (T.busy) return; const s = T.ses, d = T.dev; if (d && d.off) return;
    const a = s.host ? (s.rem ? s.rem.ask : s.ask) : s.ask;
    const echo = (a ? a.q : NET.prompt(s)) + (a && a.hide ? '' : v); add(echo, 'ech'); store(echo);
    let res; try { res = NET.exec(s, v) } catch (e) { console.error(e); res = ['% Chyba simulátora – príkaz sa nepodarilo vykonať.'] }
    s.hi = -1; inp.value = '';
    print(res).then(() => { T.onDone && T.onDone(v.trim()) })
  }
  T.submit = submit;
  inp.addEventListener('keydown', e => {
    const s = T.ses; if (e.key === 'Enter') { e.preventDefault(); submit(inp.value); return }
    if (e.key === 'Tab') { e.preventDefault(); inp.value = NET.complete(s.host && s.rem ? s.rem : s, inp.value); return }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); hist(e.key === 'ArrowUp' ? 1 : -1); return }
    if ((e.ctrlKey && (e.key === 'z' || e.key === 'c')) || (e.key === 'Escape' && inp.value)) { e.preventDefault(); ctrlZ(); return }
    e.stopPropagation()
  });
  inp.addEventListener('input', () => { const s = T.ses, ios = s.host ? s.rem : s; if (ios && !ios.ask && !ios.banner && ios.mode !== 'idle' && /\?$/.test(inp.value)) { const v = inp.value; const echo = NET.prompt(ios) + v; add(echo, 'ech'); store(echo); const r = NET.exec(ios, v); r.forEach(x => { add(x); store(x) }); inp.value = v.slice(0, -1); scroll() } });
  function hist(dir) { const s = T.ses.host && T.ses.rem ? T.ses.rem : T.ses, h = s.hist; if (!h.length) return; s.hi = Math.max(-1, Math.min(h.length - 1, (s.hi ?? -1) + dir)); inp.value = s.hi < 0 ? '' : h[h.length - 1 - s.hi] }
  function ctrlZ() { const s = T.ses.host ? T.ses.rem : T.ses; if (!s || s.ask) { inp.value = ''; return } if (['conf', 'if', 'rng', 'line'].includes(s.mode)) { add(NET.prompt(s) + '^Z', 'ech'); store(NET.prompt(s) + '^Z'); s.mode = 'priv'; add('%SYS-5-CONFIG_I: Configured from console by console'); store('%SYS-5-CONFIG_I: Configured from console by console'); upd(); scroll() } inp.value = '' }
  keys.addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault(); const k = b.dataset.k, s = T.ses;
    if (k === 'tab') inp.value = NET.complete(s.host && s.rem ? s.rem : s, inp.value);
    else if (k === '?') { inp.value += '?'; inp.dispatchEvent(new Event('input')) }
    else if (k === 'up') hist(1); else if (k === 'down') hist(-1); else if (k === 'end') ctrlZ();
    else if (k === 'sug') { sug.hidden = !sug.hidden; b.classList.toggle('on', !sug.hidden); return }
    inp.focus({ preventScroll: true })
  });
  sug.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; e.preventDefault(); inp.value = b.dataset.s; inp.focus({ preventScroll: true }); try { inp.setSelectionRange(inp.value.length, inp.value.length) } catch (x) { } });
  out.addEventListener('click', () => { if (!getSelection().toString()) { T.kb = true; inp.focus({ preventScroll: true }) } });
  inp.addEventListener('focus', () => { T.kb = true; setTimeout(scroll, 300) });
  upd(); scroll()
}

// ---------------- lab stránka ----------------
function rt(lab) { return LBR[lab.id] = LBR[lab.id] || { ses: {}, out: {}, tab: {} } }
function sesFor(p, d) {
  const R = rt(p.lab); if (!R.ses[d.id]) { const s = NET.newSession(p.st, d, NET.isHost(d.t) ? 'host' : 'con'); R.ses[d.id] = s; R.out[d.id] = []; R.out[d.id].push(...NET.start(s)) }
  const s = R.ses[d.id]; s.st = p.st; s.d = d; return s
}
function openLab(id) {
  const lab = labById(id); if (!lab) return; const st = labState(lab);
  const sel = (st.devs.find(d => d.n === (st.selN || lab.sel)) || st.devs[0] || {}).id;
  const p = push({ kind: 'lab', lab, st, sel, modal: true, cls: 'labp', render: rLab, mount: mLab, refresh: () => { } });
  p.prev = taskRes(lab, st)
}
function rLab(p) {
  const lab = p.lab, n = lab.tasks.length, k = taskRes(lab, p.st).filter(Boolean).length;
  return `<div class="qbar lbar"><button class="ib" data-act="back" aria-label="Zavrieť">${I.x}</button><span class="mid">${esc(lab.t)}<small class="tsub">${lab.free ? 'Mini Packet Tracer' : 'Modul ' + lab.m + (lab.bonus ? ' · bonus' : '')}</small></span>${lab.free ? `<button class="pill" data-act="labHelp">Pomoc</button>` : `<button class="pill lpill${k === n ? ' ok' : ''}" data-act="labTasks" id="lpill">${k === n ? '✓ ' : ''}Úlohy ${k}/${n}</button>`}</div>
  <div class="lwrap"><div class="ltop${lab.free ? ' hasb' : ' hast'}" id="ltop">${lab.free ? `<div class="sbt"><button data-act="labAdd" aria-label="Pridať zariadenie">＋<span>Zariadenie</span></button><button data-sb="cable" data-act="labMode" aria-label="Zapojiť kábel">⌁<span>Kábel</span></button><button data-sb="del" data-act="labMode" aria-label="Zmazať">✕<span>Zmazať</span></button></div><div class="sbh" id="sbh"></div>` : ''}<div class="tsvgw"></div>
  ${!lab.free ? `<button class="ltask" data-act="labTasks" id="ltask"></button>` : ''}</div>
  <div class="ldev" id="ldev"></div></div>`
}
function mLab(p) {
  const coarse = matchMedia('(pointer:coarse)').matches;
  p.el.addEventListener('focusin', e => { if (coarse && e.target.matches('.tinp,.ipf input')) p.el.classList.add('kbd') });
  p.el.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!a || !a.matches || !a.matches('.tinp,.ipf input') || !p.el.contains(a)) p.el.classList.remove('kbd') }, 150));
  const vv = window.visualViewport; if (vv && coarse) { const f = () => { if (!p.el.isConnected) { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f); return } const k = innerHeight - vv.height > 120; p.el.style.height = k ? vv.height + 'px' : ''; p.el.style.top = k ? vv.offsetTop + 'px' : ''; p.el.style.bottom = k ? 'auto' : '' }; vv.addEventListener('resize', f); vv.addEventListener('scroll', f) }
  drawTopo(p); drawDev(p); updTask(p, true); if (!p.lab.free && !p.seen && !p.lab.tasks.some((t, i) => p.prev[i])) { p.seen = 1; setTimeout(() => { if (top() === p) A.labTasks() }, 450) } }
function nextTask(p) { const r = taskRes(p.lab, p.st); const i = r.indexOf(false); return i < 0 ? null : p.lab.tasks[i][0] }
function updTask(p, first) {
  if (p.lab.free) return; const r = taskRes(p.lab, p.st), k = r.filter(Boolean).length, n = r.length, pl = $('#lpill', p.el), lt = $('#ltask', p.el);
  if (pl) { pl.textContent = (k === n ? '✓ ' : '') + `Úlohy ${k}/${n}`; pl.classList.toggle('ok', k === n) }
  if (lt) { const t = nextTask(p); lt.innerHTML = t ? `<b>${k + 1}.</b> ${esc(t)}` : '<b>✓</b> Všetky úlohy splnené'; lt.classList.toggle('ok', !t) }
  if (!first) {
    r.forEach((v, i) => { if (v && !p.prev[i]) { toast('✓ ' + p.lab.tasks[i][0]); vib(15); pl && (pl.classList.remove('pop'), void pl.offsetWidth, pl.classList.add('pop')) } });
    if (k === n && p.prev.filter(Boolean).length < n) { const L = LS(); if (!L.done[p.lab.id]) { L.done[p.lab.id] = Date.now(); labSave(p.st) } setTimeout(() => labWin(p), 700) }
  }
  p.prev = r
}
function labWin(p) { if (top() !== p) return; vib([20, 40, 20]); sheet(`<div class="lwin"><div class="lwico">✓</div><h3>Lab hotový!</h3><p>${esc(p.lab.t)} – všetky úlohy splnené.</p>${p.lab.tip ? `<p class="note">${esc(p.lab.tip)}</p>` : ''}<button class="btn" data-act="closeSheet">Super</button><button class="btn sec" data-act="labBackList">Späť na laby</button></div>`) }
function drawDev(p) {
  const box = $('#ldev', p.el); if (!box) return; const d = NET.devById(p.st, p.sel);
  if (!d) { box.innerHTML = '<p class="empty">Vyber zariadenie v topológii.</p>'; return }
  p.st.selN = d.n; const R = rt(p.lab), host = NET.isHost(d.t); let tab = R.tab[d.id] || 'cli';
  const tabs = host ? [['cli', 'Terminál'], ['ip', 'IP nastavenia']] : [['cli', 'Konzola'], ['panel', 'Panel']];
  box.innerHTML = `<div class="ldh"><svg viewBox="-24 -22 48 44" class="ldi">${devIcon(d.t)}</svg><div class="ldn"><b>${esc(d.n)}</b><small>${esc(NET.MODEL[d.t].m)}${NET.isIOS(d.t) && d.cfg.host !== d.n ? ' · hostname ' + esc(d.cfg.host) : ''}${d.off ? ' · vypnuté' : ''}</small></div>
  <div class="seg lseg">${tabs.map(([k, t]) => `<button data-act="labTab" data-t="${k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div></div><div class="lpane" id="lpane"></div>`;
  drawPane(p)
}
function drawPane(p) {
  const pane = $('#lpane', p.el), d = NET.devById(p.st, p.sel); if (!pane || !d) return; const R = rt(p.lab), tab = R.tab[d.id] || 'cli';
  if (tab === 'cli') {
    pane.innerHTML = d.off ? `<div class="loff"><b>${esc(d.n)} je vypnutý</b><p>Zapni ho na paneli.</p><button class="btn" data-act="labPower">Zapnúť</button></div>` : termUI('lterm');
    if (d.off) return; const s = sesFor(p, d);
    const T = { ses: s, out: R.out[d.id], st: p.st, dev: d, onDone: cmd => afterCmd(p, d, cmd) }; p.T = T; mountTerm($('#lterm', pane), T)
  } else if (tab === 'ip') pane.innerHTML = ipForm(d);
  else { pane.innerHTML = panelHTML(p, d); }
}
function afterCmd(p, d, cmd) {
  const st = p.st; if (p.lab.hook) try { p.lab.hook(st, d.n, cmd) } catch (e) { }
  if (st.ev && st.ev.t > (p.lastEv || 0)) { p.lastEv = st.ev.t; drawTopo(p); animPacket(p, st.ev) } else drawTopo(p);
  updTask(p); labSave(st);
  const h = $('.ldn small', p.el); if (h && NET.isIOS(d.t)) h.textContent = NET.MODEL[d.t].m + (d.cfg.host !== d.n ? ' · hostname ' + d.cfg.host : '')
}
// ---------------- PC: IP konfigurácia ----------------
function ipForm(d) {
  const c = d.cfg, f = (k, l, ph, v) => `<label class="ipf"><span>${l}</span><input data-ip="${k}" value="${esc(v ?? c[k] ?? '')}" placeholder="${ph}" inputmode="${k === 'len6' ? 'numeric' : 'decimal'}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  return `<div class="ipc"><h4>IPv4</h4>${f('ip', 'IP adresa', 'napr. 192.168.1.10')}${f('mask', 'Maska podsiete', '255.255.255.0')}${f('gw', 'Predvolená brána', 'napr. 192.168.1.1')}${f('dns', 'DNS server', 'nepovinné')}
  <h4>IPv6</h4>${f('ip6', 'IPv6 adresa', 'napr. 2001:db8:acad:1::10')}${f('len6', 'Dĺžka prefixu', '64')}${f('gw6', 'IPv6 brána', 'napr. fe80::1')}
  <p class="iperr" id="iperr"></p><button class="btn" data-act="labIpSave">Použiť nastavenia</button><p class="note">MAC adresa: ${NET.macOf(d, 'FastEthernet0')} · Link-local: ${NET.s6(NET.eui(d, 'FastEthernet0'))}</p></div>`
}
function ipSave() {
  const p = top(), d = NET.devById(p.st, p.sel), v = {}; p.el.querySelectorAll('[data-ip]').forEach(i => v[i.dataset.ip] = i.value.trim());
  const e = []; const ok4 = x => NET.ip4(x) !== null;
  if (v.ip || v.mask) { if (!ok4(v.ip)) e.push('Neplatná IPv4 adresa.'); else if (!v.mask && ok4(v.ip)) { const a = NET.ip4(v.ip) >>> 24; v.mask = a < 128 ? '255.0.0.0' : a < 192 ? '255.255.0.0' : '255.255.255.0' } if (!ok4(v.mask) || NET.m2l(NET.ip4(v.mask)) < 1) e.push('Neplatná maska podsiete.'); else if (ok4(v.ip) && !NET.hostOk(v.ip, v.mask)) e.push('Toto nie je platná adresa hostiteľa v tejto sieti (adresa siete alebo broadcast).') }
  if (v.gw && !ok4(v.gw)) e.push('Neplatná adresa brány.'); if (v.dns && !ok4(v.dns)) e.push('Neplatná adresa DNS servera.');
  if (v.ip6 && NET.ip6(v.ip6) === null) e.push('Neplatná IPv6 adresa.'); if (v.ip6 && !(+v.len6 >= 1 && +v.len6 <= 128)) e.push('Dĺžka prefixu musí byť 1 až 128.');
  if (v.gw6 && NET.ip6(v.gw6) === null) e.push('Neplatná IPv6 brána.');
  const er = $('#iperr', p.el); if (e.length) { er.textContent = e.join(' '); vib([30, 40, 30]); return } er.textContent = '';
  if (v.ip6) v.ip6 = NET.s6(NET.ip6(v.ip6)); if (v.gw6) v.gw6 = NET.s6(NET.ip6(v.gw6)); if (!v.len6) v.len6 = '64';
  if (v.ip) v.ip = NET.s4(NET.ip4(v.ip)); if (v.mask) v.mask = NET.s4(NET.ip4(v.mask)); if (v.gw) v.gw = NET.s4(NET.ip4(v.gw));
  Object.assign(d.cfg, v); d.arp = {}; labSave(p.st); drawTopo(p); drawPane(p); updTask(p); toast('Nastavenia použité'); vib(10)
}
// ---------------- panel zariadenia (predná strana s LED) ----------------
function portLed(p, d, port) {
  if (d.off) return 'off'; const st = p.st, s = NET.status(st, d, port);
  if (s[0] === 'administratively down') return 'off'; if (s[1] !== 'up') return 'off';
  const ev = st.ev; if (ev && Date.now() - ev.t < 4000) { const hit = ev.path.some(h => (h[0] === d.id && h[1] === port) || (h[2] === d.id && h[3] === port)); if (hit) return 'act' }
  if (d.t === 'sw' && p.stp && p.stp[d.id + port] && Date.now() - p.stp[d.id + port] < 2500) return 'amb';
  return 'on'
}
function panelHTML(p, d) {
  const ports = NET.MODEL[d.t].ports, r = d.t === 'r'; let svg = '';
  if (r) {
    svg = `<svg viewBox="0 0 340 92" class="fp"><rect x="1" y="1" width="338" height="90" rx="6" class="ch"/><rect x="1" y="1" width="338" height="14" rx="6" class="chl"/><text x="12" y="30" class="fpt">CISCO</text><text x="12" y="42" class="fps">ISR 4331</text>
    <g transform="translate(12,56)"><circle cx="4" cy="6" r="3.2" class="led ${d.off ? 'off' : 'on'}"/><text x="11" y="9" class="fpl">PWR</text><circle cx="40" cy="6" r="3.2" class="led ${d.off ? 'off' : 'on'}"/><text x="47" y="9" class="fpl">SYS</text><circle cx="76" cy="6" r="3.2" class="led ${d.off ? 'off' : (p.st.ev && Date.now() - p.st.ev.t < 4000 ? 'act' : 'on')}"/><text x="83" y="9" class="fpl">ACT</text></g>
    ${ports.map((x, i) => { const X = 150 + i * 56; return `<g class="fport" data-act="labPortInfo" data-p="${x}"><circle cx="${X + 18}" cy="27" r="3.4" class="led ${portLed(p, d, x)}"/><rect x="${X}" y="34" width="36" height="28" rx="3" class="rj"/><path d="M${X + 8} 40h20v14h-4v4h-12v-4h-4z" class="rjh"/><text x="${X + 18}" y="76" class="fpl" text-anchor="middle">0/0/${i}</text></g>` }).join('')}
    <g class="pwrb" data-act="labPower"><circle cx="318" cy="46" r="10" class="pb ${d.off ? '' : 'on'}"/><path d="M318 40v6M313.5 42.5a6.5 6.5 0 1 0 9 0" class="pbi"/></g></svg>`
  } else if (d.t === 'sw') {
    const P = (x, i) => { const col = Math.floor(i / 2), row = i % 2, X = 70 + col * 18.4, Y = row ? 54 : 26; return `<g class="fport" data-act="labPortInfo" data-p="${x}"><rect x="${X}" y="${Y}" width="15" height="13" rx="1.5" class="rj"/><path d="M${X + 3} ${Y + 3}h9v6h-2v2h-5v-2h-2z" class="rjh"/><circle cx="${X + 7.5}" cy="${row ? Y + 19 : Y - 5}" r="2.4" class="led ${portLed(p, d, x)}"/></g>` };
    svg = `<svg viewBox="0 0 340 92" class="fp"><rect x="1" y="1" width="338" height="90" rx="6" class="ch fsw"/><text x="10" y="22" class="fpt">CISCO</text><text x="10" y="33" class="fps">Catalyst 2960</text>
    <g transform="translate(10,46)"><circle cx="4" cy="4" r="2.8" class="led ${d.off ? 'off' : 'on'}"/><text x="10" y="7" class="fpl">SYST</text><circle cx="4" cy="16" r="2.8" class="led ${d.off ? 'off' : 'on'}"/><text x="10" y="19" class="fpl">STAT</text></g>
    ${ports.slice(0, 24).map(P).join('')}${ports.slice(24).map((x, i) => { const X = 296, Y = 22 + i * 30; return `<g class="fport" data-act="labPortInfo" data-p="${x}"><rect x="${X}" y="${Y}" width="20" height="16" rx="2" class="rj"/><path d="M${X + 4} ${Y + 4}h12v7h-3v3h-6v-3h-3z" class="rjh"/><circle cx="${X + 26}" cy="${Y + 8}" r="2.4" class="led ${portLed(p, d, x)}"/><text x="${X + 10}" y="${Y + 25}" class="fpl" text-anchor="middle">G0/${i + 1}</text></g>` }).join('')}
    <text x="70" y="86" class="fpl">1 ‒ 24 FastEthernet</text><g class="pwrb" data-act="labPower"><circle cx="40" cy="80" r="7" class="pb ${d.off ? '' : 'on'}"/><path d="M40 76v4M37 77.5a4.4 4.4 0 1 0 6 0" class="pbi"/></g></svg>`
  }
  const rows = ports.concat(Object.keys(d.cfg.ints).filter(x => !ports.includes(x))).filter(x => NET.linkOf(p.st, d.id, x) || !/^(Fast|Gig)/.test(x) || r).map(x => {
    const s = NET.status(p.st, d, x), l = NET.linkOf(p.st, d.id, x), o = l ? NET.peerOf(l, d.id, x) : null, od = o ? NET.devById(p.st, o[0]) : null, i = d.cfg.ints[x] || {};
    const cls = s[1] === 'up' ? 'ok' : s[0].startsWith('admin') ? 'sh' : 'dn';
    return `<div class="prow"><span class="pled ${cls}"></span><b>${shortP(x)}</b><span>${s[0] === 'administratively down' ? 'vypnuté' : s[1] === 'up' ? 'aktívne' : s[0] === 'up' ? 'up, protokol down' : 'bez spojenia'}</span><span class="pip">${esc(i.ip ? i.ip + '/' + NET.m2l(NET.ip4(i.mask)) : '')}</span><span class="pto">${od ? '→ ' + esc(od.n) + ' ' + shortP(o[1]) : ''}</span></div>`
  }).join('');
  return `<div class="fpw${d.off ? ' isoff' : ''}">${svg}</div><p class="note pnote">${d.off ? 'Zariadenie je vypnuté. Po zapnutí sa načíta uložená konfigurácia (startup-config) – neuložené zmeny sa stratia.' : 'Zelená LED = port aktívny, bliká = práve ide prevádzka, zhasnutá = vypnutý alebo bez kábla. Tlačidlom napájania zariadenie vypneš a zapneš.'}</p>
  <div class="prows">${rows || '<p class="empty">Zatiaľ žiadne zapojené porty.</p>'}</div>
  <div class="pact"><button class="btn sec" data-act="labPower">${d.off ? 'Zapnúť' : 'Vypnúť'} ${esc(d.n)}</button></div>`
}
function power(p, d) {
  const R = rt(p.lab);
  if (!d.off) { d.off = true; d.arp = {}; d.mac = {}; delete R.ses[d.id]; R.out[d.id] = []; labSave(p.st); vib(20); drawTopo(p); drawDev(p); updTask(p); return }
  d.off = false; const s = NET.newSession(p.st, d, 'con'); R.ses[d.id] = s; R.out[d.id] = []; const boot = NET.doReload(s);
  if (p.stp) { } p.stp = p.stp || {}; NET.MODEL[d.t].ports.forEach(x => p.stp[d.id + x] = Date.now());
  R.tab[d.id] = 'cli'; drawTopo(p); drawDev(p); if (p.T && p.T.dev === d) p.T.print(boot); labSave(p.st); vib(20); updTask(p)
}

// ---------------- prehľad v záložke Lab ----------------
function exStats() { const L = LS(); let r = 0, w = 0, ok = 0; for (const x of EXO) { const e = L.ex[x.id]; if (!e) continue; r += e.r; w += e.w; if (e.k) ok++ } return { r, w, ok, tried: EXO.filter(x => L.ex[x.id]).length } }
function ring(v, c, lab, sub) { const R = 30, C = 2 * Math.PI * R; return `<div class="lring"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="${R}" class="rbg"/><circle cx="38" cy="38" r="${R}" class="rfg" style="stroke:${c};stroke-dasharray:${C};--off:${C * (1 - v / 100)}" /></svg><b data-count="${v}" data-suf=" %">0 %</b><span>${lab}</span><small>${sub}</small></div>` }
V.lab = () => {
  const L = LS(), dn = LABS.filter(l => L.done[l.id]).length, ex = exStats(), c = counts(Q);
  const pr = Math.round((dn / LABS.length * .6 + ex.ok / EXO.length * .4) * 100), th = Math.round(c.u / Q.length * 100);
  const byM = {}; LABS.forEach(l => (byM[l.m] = byM[l.m] || []).push(l));
  const lvl = ['', 'ľahký', 'stredný', 'náročný'];
  const row = l => { const k = labProgress(l), n = l.tasks.length, d = L.done[l.id]; return `<button class="row lrow" data-act="labOpen" data-id="${l.id}"><span class="lst ${d ? 'g' : k ? 'o' : ''}">${d ? I.check : k ? `<i style="--p:${k / n * 100}%"></i>` : l.m}</span><span class="t">${esc(l.t)}<small>Modul ${l.m}${l.bonus ? ' · bonus' : ''} · ${lvl[l.lvl]} · ~${l.min} min${k && !d ? ` · ${k}/${n} úloh` : d ? ' · hotový' : ''}</small></span>${I.chev}</button>` };
  return `<h1 class="lt">Lab</h1>
  <div class="card anim lov"><div class="lrings">${ring(pr, 'var(--h1)', 'Prakticky', `${dn}/${LABS.length} labov · ${ex.ok}/${EXO.length} cvičení`)}${ring(th, 'var(--ok)', 'Teoreticky', `${c.u}/${Q.length} otázok viem`)}</div>
  <p class="lovt">${pr >= 80 && th >= 80 ? 'Teóriu aj prax máš v malíčku. Si pripravený na CCNA 1.' : pr + 15 < th ? 'Teóriu vieš lepšie ako prax – skús pár labov, nech si to osaháš v konzole.' : th + 15 < pr ? 'V konzole ti to ide, teórii by pomohlo pár kôl otázok.' : pr || th ? 'Ide ti to vyrovnane – pokračuj v laboch aj otázkach.' : 'Začni prvým labom – za 10 minút nakonfiguruješ svoj prvý switch.'}</p></div>
  <button class="card anim sbx" data-act="labOpen" data-id="free"><svg viewBox="0 0 120 64" class="sbxi"><path d="M60 14v18M60 32 28 50M60 32l32 18" class="sbl"/><g transform="translate(60,14) scale(.62)">${devIcon('r')}</g><g transform="translate(60,33) scale(.6)">${devIcon('sw')}</g><g transform="translate(28,51) scale(.55)">${devIcon('pc')}</g><g transform="translate(92,51) scale(.55)">${devIcon('lt')}</g></svg><span class="sbxt"><b>Sandbox</b><small>Mini Packet Tracer – pridávaj routre, switche a počítače, zapájaj káble a konfiguruj čo chceš</small></span>${I.chev}</button>
  <h2 class="gh">Laby</h2><div class="group">${Object.keys(byM).sort((a, b) => a - b).map(m => byM[m].map(row).join('')).join('')}</div>
  <h2 class="gh">Cvičenia v konzole</h2><div class="card anim lexc"><div class="q4"><div><b data-count="${ex.ok}">0</b><small>zvládnuté</small></div><div><b data-count="${EXO.length - ex.tried}">0</b><small>ešte nevidené</small></div><div><b data-count="${ex.r + ex.w ? Math.round(ex.r / (ex.r + ex.w) * 100) : 0}" data-suf=" %">0 %</b><small>úspešnosť</small></div></div>
  <p class="note" style="margin:10px 0 12px">Krátke úlohy v konzole sa objavujú aj medzi otázkami pri precvičovaní. Počítajú sa sem, nie do pokroku otázok.</p><button class="btn" data-act="labEx">Precvičiť konzolu · 10 úloh</button></div>
  <div class="group"><button class="row" data-act="labCheat"><span class="hico" style="background:var(--h1)">${I.book}</span><span class="t">Ťahák príkazov<small>Režimy IOS a najdôležitejšie príkazy CCNA 1</small></span>${I.chev}</button>${dn || Object.keys(L.st).length ? `<button class="row danger" data-act="labResetAll" style="justify-content:center">Vymazať pokrok v laboch</button>` : ''}</div>
  <p class="note">Simulátor napodobňuje Cisco IOS a Packet Tracer pre učivo CCNA 1 – nie je to úplný IOS, ale príkazy, režimy, výpisy aj správanie siete fungujú ako v skutočnosti.</p>`
};
const CHEAT = [['Režimy', [['Switch>', 'používateľský EXEC – len základné show a ping'], ['enable', '→ privilegovaný EXEC (Switch#)'], ['configure terminal', '→ globálna konfigurácia (config)#'], ['interface g0/0/0', '→ konfigurácia rozhrania (config-if)#'], ['line console 0 / line vty 0 15', '→ konfigurácia liniek (config-line)#'], ['exit', 'o úroveň vyššie'], ['end alebo Ctrl+Z', 'späť do privilegovaného režimu']]],
  ['Základné nastavenie', [['hostname S1', 'názov zariadenia'], ['enable secret class', 'šifrované heslo do privilegovaného režimu'], ['password cisco + login', 'heslo na linke (konzola/VTY)'], ['service password-encryption', 'zašifruje heslá v konfigurácii'], ['banner motd #text#', 'upozornenie pri prihlásení'], ['no ip domain-lookup', 'preklep sa neprekladá cez DNS']]],
  ['Rozhrania', [['ip address 192.168.1.1 255.255.255.0', 'IPv4 adresa'], ['no shutdown', 'zapne rozhranie'], ['description text', 'popis'], ['ipv6 address 2001:db8::1/64', 'IPv6 adresa'], ['ipv6 address fe80::1 link-local', 'link-local adresa'], ['interface vlan 1', 'správa switcha (SVI)'], ['ip default-gateway 192.168.1.1', 'brána switcha'], ['interface range f0/2 - 24', 'viac portov naraz']]],
  ['Ukladanie', [['copy running-config startup-config', 'uloží konfiguráciu (aj „write“)'], ['show startup-config', 'uložená konfigurácia'], ['erase startup-config', 'vymaže uloženú konfiguráciu'], ['reload', 'reštart zariadenia']]],
  ['SSH', [['ip domain-name ccna.sk', 'doména'], ['username admin secret Cisco123', 'lokálny účet'], ['crypto key generate rsa → 1024', 'RSA kľúče'], ['ip ssh version 2', 'SSH v2'], ['line vty 0 15 → login local, transport input ssh', 'iba SSH s účtom']]],
  ['Overovanie', [['show ip interface brief', 'rozhrania, IP a stav'], ['show running-config', 'bežiaca konfigurácia'], ['show ip route', 'smerovacia tabuľka'], ['show mac address-table', 'MAC tabuľka switcha'], ['show arp', 'ARP tabuľka'], ['ping / traceroute', 'test spojenia'], ['PC: ipconfig, ping, tracert, arp -a', 'príkazový riadok PC']]],
  ['Klávesy', [['Tab', 'doplní príkaz'], ['?', 'nápoveda – čo môžeš napísať'], ['↑ ↓', 'história príkazov'], ['skratky', 'stačí jednoznačný začiatok: sh ip int br, conf t, int g0/0/0']]]];
// ---------------- cvičenia v kvíze ----------------
const exQ = x => ({ id: 'x_' + x.id, q: x.q, c: 'm' + x.m, t: (M.find(m => m.c === 'm' + x.m) || M[0]).id, a: [x.sol, 'Úloha nesplnená', 'Úloha nesplnená'], e: x.e });
const exItem = x => ({ q: exQ(x), cli: x, o: [0, 1, 2], a: null });
function exInsert(items) { // občas vlož cvičenie medzi otázky
  const mods = new Set(items.map(it => it.q.c)); const pool = EXO.filter(x => mods.has('m' + x.m)); if (!pool.length || items.length < 5) return items;
  const L = LS(); pool.sort((a, b) => ((L.ex[a.id] || {}).k || 0) - ((L.ex[b.id] || {}).k || 0) || Math.random() - .5);
  const out = []; let k = 0, gap = 5 + Math.floor(Math.random() * 3), j = 0;
  for (const it of items) { out.push(it); if (++k >= gap && j < pool.length) { out.push(exItem(pool[j++])); k = 0; gap = 6 + Math.floor(Math.random() * 4) } }
  return out
}
function exRecord(x, ok) { const L = LS(), e = L.ex[x.id] = L.ex[x.id] || { r: 0, w: 0, k: 0 }; if (ok) { e.r++; e.k = 1 } else { e.w++; e.k = 0 } L.h.push([Date.now(), x.id, ok ? 1 : 0]); if (L.h.length > 120) L.h.splice(0, L.h.length - 120); save() }
function exHTML(z, it) {
  const ex = z.mode === 'e', sh = it.a !== null && !ex, x = it.cli, cat = catOf(it.q.c);
  const fb = sh ? `<div class="fb ${it.a === 0 ? 'g' : 'r'}">${it.a === 0 ? I.check : I.cross}<span><b>${it.a === 0 ? 'Úloha splnená' : 'Nevadí, nabudúce'}</b>Riešenie: <code>${esc(x.sol)}</code><br>${esc(x.e)}</span></div>` : '';
  return `<div class="qcard"><span class="tag" style="--c:${cat.c}">${esc(cat.n)} · v konzole</span><h2 class="qt">${esc(x.q)}</h2><p class="exd">${x.dev === 'r' ? 'Router R1' : 'Switch S1'} · začínaš v režime <b>${{ user: 'používateľský EXEC', priv: 'privilegovaný EXEC', conf: 'globálna konfigurácia' }[x.mode]}</b></p>
  ${termUI('xterm', true)}${it.a === null || ex ? `<div class="exb"><button class="btn" data-act="exChk">${ex && it.a !== null ? 'Odovzdané – skontrolovať znova' : 'Skontrolovať'}</button>${!ex ? '<button class="btn sec" data-act="exGive">Neviem – ukáž riešenie</button>' : ''}</div>` : ''}${fb}</div>`
}
function exMount(p, it) {
  const box = $('#xterm', p.el); if (!box) return; const x = it.cli;
  if (!it.rt) { const st = LABDATA.exState(x), d = st.devs[0], s = NET.newSession(st, d, 'con'); s.mode = x.mode; it.rt = { st, s, out: ['! Napíš príkazy a potom ťukni Skontrolovať.', '! Tab doplní príkaz, ? ukáže možnosti.', ''] } }
  const R = it.rt; const T = { ses: R.s, out: R.out, st: R.st, dev: R.st.devs[0], mini: true, onDone: () => { } }; it.T = T; mountTerm(box, T)
}
function exCheck(it) { const x = it.cli, R = it.rt; if (!R) return false; try { return !!x.ok(R.st.devs[0], R.s, R.st) } catch (e) { return false } }
function startEx(n) {
  const L = LS(); const pool = EXO.slice().sort((a, b) => ((L.ex[a.id] || {}).k || 0) - ((L.ex[b.id] || {}).k || 0) || ((L.ex[a.id] ? 1 : 0) - (L.ex[b.id] ? 1 : 0)) || Math.random() - .5).slice(0, n);
  startQuiz(pool.map(exQ), { keep: true, title: 'Cvičenia v konzole', exOnly: pool })
}

// ---------------- akcie ----------------
Object.assign(A, {
  labOpen: b => openLab(b.dataset.id),
  labTab: b => { const p = top(); rt(p.lab).tab[p.sel] = b.dataset.t; drawDev(p) },
  labTasks: () => {
    const p = top(); if (!p || p.kind !== 'lab') return; const lab = p.lab, r = taskRes(lab, p.st);
    sheet(`<h3>${esc(lab.t)}</h3><p class="note lintro">${esc(lab.intro)}</p><div class="ltl">${lab.tasks.map((t, i) => `<div class="lti ${r[i] ? 'ok' : ''}"><span>${r[i] ? I.check : i + 1}</span><p>${esc(t[0])}</p></div>`).join('')}</div>
    <details class="lsol"><summary>Ukáž riešenie</summary><pre>${esc(lab.sol.join('\n'))}</pre></details>${lab.tip ? `<p class="note">💡 ${esc(lab.tip)}</p>` : ''}<button class="btn" data-act="closeSheet">Pokračovať</button><button class="btn sec" data-act="labReset">Začať lab odznova</button>`)
  },
  labHelp: () => sheet(`<h3>Sandbox – mini Packet Tracer</h3><div class="ltl"><div class="lti"><span>＋</span><p>Pridaj router, switch, PC, laptop alebo server.</p></div><div class="lti"><span>⌁</span><p>Kábel: ťukni na prvé zariadenie, vyber port, potom na druhé.</p></div><div class="lti"><span>✕</span><p>Zmazať: ťukni na zariadenie alebo kábel.</p></div><div class="lti"><span>↔</span><p>Zariadenia môžeš ťahať prstom alebo myšou.</p></div><div class="lti"><span>⌨</span><p>Ťukni na zariadenie – dole sa otvorí konzola, panel alebo IP konfigurácia PC.</p></div></div><p class="note">Všetko sa ukladá automaticky aj do účtu. Zmeny v konfigurácii po vypnutí zariadenia prežijú, len ak ich uložíš (copy running-config startup-config).</p><button class="btn" data-act="closeSheet">Rozumiem</button><button class="btn sec" data-act="labReset">Vymazať sandbox</button>`),
  labReset: () => { const p = top(); sheet(`<h3>Začať odznova?</h3><p class="note">${p.lab.free ? 'Sandbox sa vráti do pôvodnej topológie.' : 'Celý lab sa vráti do pôvodného stavu.'}${labDone(p.lab.id) ? ' Lab ostane označený ako hotový.' : ''}</p><button class="btn" data-act="labResetOk">Začať odznova</button><button class="btn sec" data-act="closeSheet">Zrušiť</button>`) },
  labResetOk: () => { closeSheet(); const p = top(); delete LS().st[p.lab.id]; delete LBR[p.lab.id]; save(); const id = p.lab.id; pop(true); openLab(id) },
  labResetAll: () => sheet(`<h3>Vymazať pokrok v laboch?</h3><p class="note">Zmažú sa stavy všetkých labov, sandbox aj štatistika cvičení. Otázky ostanú nedotknuté.</p><button class="btn" data-act="labResetAllOk">Vymazať</button><button class="btn sec" data-act="closeSheet">Zrušiť</button>`),
  labResetAllOk: () => { closeSheet(); S.lab = {}; for (const k in LBR) delete LBR[k]; save(); renderMain(true); toast('Pokrok v laboch vymazaný') },
  labBackList: () => { closeSheet(); pop() },
  labMode: b => sbMode(top(), b.dataset.sb),
  labAdd: () => { const p = top(); if (p.mode) sbMode(p, p.mode); sheet(`<h3>Pridať zariadenie</h3><div class="dgrid">${['r', 'sw', 'pc', 'lt', 'sv'].map(t => `<button data-act="labAddT" data-t="${t}"><svg viewBox="-24 -22 48 44">${devIcon(t)}</svg><b>${DEVN[t]}</b><small>${NET.MODEL[t].m}</small></button>`).join('')}</div>`) },
  labAddT: b => addDev(b.dataset.t),
  labPort: b => labPort(b),
  labDelOk: b => { closeSheet(); const p = top(), id = b.dataset.d; p.st.links = p.st.links.filter(l => l.a[0] !== id && l.b[0] !== id); p.st.devs = p.st.devs.filter(d => d.id !== id); delete rt(p.lab).ses[id]; if (p.sel === id) p.sel = (p.st.devs[0] || {}).id; labSave(p.st); drawTopo(p); drawDev(p) },
  labIpSave: () => ipSave(),
  labPower: () => { const p = top(); const d = NET.devById(p.st, p.sel); if (!d) return; if (!d.off && NET.isIOS(d.t) && !NET.cfgEq(d.cfg, d.start || NET.iosDef(d.t))) { sheet(`<h3>Vypnúť ${esc(d.n)}?</h3><p class="note">Konfigurácia nie je uložená. Po zapnutí sa načíta startup-config a neuložené zmeny sa stratia.</p><button class="btn" data-act="labPowerOk">Vypnúť aj tak</button><button class="btn sec" data-act="closeSheet">Zrušiť</button>`); return } power(p, d) },
  labPowerOk: () => { closeSheet(); const p = top(); power(p, NET.devById(p.st, p.sel)) },
  labPortInfo: b => { const p = top(), d = NET.devById(p.st, p.sel), x = b.dataset.p, s = NET.status(p.st, d, x), l = NET.linkOf(p.st, d.id, x), o = l ? NET.peerOf(l, d.id, x) : null; toast(`${shortP(x)}: ${s[0]}/${s[1]}${o ? ' → ' + NET.devById(p.st, o[0]).n + ' ' + shortP(o[1]) : ' · bez kábla'}`) },
  labEx: () => startEx(10),
  labCheat: () => sheet(`<h3>Ťahák príkazov</h3>${CHEAT.map(([h, L]) => `<h4 class="chh">${h}</h4><div class="chl">${L.map(([c, d]) => `<div><code>${esc(c)}</code><span>${esc(d)}</span></div>`).join('')}</div>`).join('')}<button class="btn" data-act="closeSheet">Zavrieť</button>`),
  exChk: () => { const p = top(), z = p.z, it = z.items[z.i]; const ok = exCheck(it); if (z.mode === 'e') { it.a = ok ? 0 : 1; vib(8); toast('Odovzdané'); qUp(p, 0, true); return } if (!ok) { toast('Ešte to nie je ono – skús znova alebo si pozri riešenie'); vib([30, 40, 30]); return } it.a = 0; exRecord(it.cli, true); vib(12); qUp(p, 0, true) },
  exGive: () => { const p = top(), z = p.z, it = z.items[z.i]; if (it.a !== null) return; it.a = 1; exRecord(it.cli, false); qUp(p, 0, true) }
});
