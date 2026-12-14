/* CCNA Lab – jadro simulátora: zariadenia, adresy, L2/L3, ping, IOS CLI, príkazový riadok PC */
const NET = (() => {
'use strict';
// ---------------- adresy ----------------
const ip4 = s => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s || '').trim()); if (!m) return null; const a = m.slice(1).map(Number); if (a.some(x => x > 255)) return null; return ((a[0] << 24) >>> 0) + (a[1] << 16) + (a[2] << 8) + a[3] };
const s4 = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
const l2m = l => l ? (0xffffffff << (32 - l)) >>> 0 : 0;
const m2l = m => { if (m == null) return -1; let l = 0; while (l < 32 && ((m >>> (31 - l)) & 1)) l++; return l2m(l) === m ? l : -1 };
function ip6(s) {
  s = String(s || '').trim().toLowerCase(); if (!s || !/^[0-9a-f:]+$/.test(s) || s.split('::').length > 2 || /:::/.test(s)) return null;
  const [h, t] = s.split('::'); const H = h ? h.split(':') : [], T = t !== undefined ? (t ? t.split(':') : []) : null; let p;
  if (T === null) { if (H.length !== 8) return null; p = H } else { const z = 8 - H.length - T.length; if (z < 1) return null; p = [...H, ...Array(z).fill('0'), ...T] }
  if (p.some(x => !/^[0-9a-f]{1,4}$/.test(x))) return null; return p.reduce((a, x) => (a << 16n) + BigInt(parseInt(x, 16)), 0n)
}
function s6(n) {
  const p = []; for (let i = 7; i >= 0; i--) p.push(Number((n >> BigInt(i * 16)) & 0xffffn).toString(16).toUpperCase());
  let bs = -1, bl = 0; for (let i = 0; i < 8;) { if (p[i] === '0') { let j = i; while (j < 8 && p[j] === '0') j++; if (j - i > bl && j - i > 1) { bs = i; bl = j - i } i = j } else i++ }
  return bs < 0 ? p.join(':') : p.slice(0, bs).join(':') + '::' + p.slice(bs + bl).join(':')
}
const ALL6 = (1n << 128n) - 1n;
const m6 = l => l ? (ALL6 >> BigInt(128 - l)) << BigInt(128 - l) : 0n;
const p6 = s => { const m = /^([0-9a-f:]+)\/(\d{1,3})$/i.exec(String(s || '').trim()); if (!m) return null; const n = ip6(m[1]), l = +m[2]; return n === null || l > 128 ? null : { n, l } };
const same = (f, a, b, l) => f === 4 ? (((a ^ b) & l2m(l)) >>> 0) === 0 : ((a ^ b) & m6(l)) === 0n;
const isLL = n => (n >> 118n) === 0x3fan;           // FE80::/10
const isMC6 = n => (n >> 120n) === 0xffn;
const astr = (f, n) => f === 4 ? s4(n) : s6(n);
const parseAny = s => { const a = ip4(s); if (a !== null) return { f: 4, n: a }; const b = ip6(s); return b !== null ? { f: 6, n: b } : null };
const netOf = (n, l) => (n & l2m(l)) >>> 0;
function hostOk(ip, mask) { // platná adresa hostiteľa v sieti
  const a = ip4(ip), m = ip4(mask), l = m2l(m); if (a === null || l < 1 || l > 30) return false;
  const net = netOf(a, l), bc = (net | (~l2m(l) >>> 0)) >>> 0; return a !== net && a !== bc && (a >>> 24) !== 127 && (a >>> 24) < 224 && (a >>> 24) !== 0
}
// ---------------- pomocné ----------------
const clone = o => JSON.parse(JSON.stringify(o));
const pad = (s, n) => (s + '').padEnd(n);
function h32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const XL = 'dsfd;kfoA,.iyewrkldJKDHSUBsgvca69834ncxv9873254k;fg87';
function t7(p) { const s = (p.length * 7 + 3) % 13 + 2; let o = String(s).padStart(2, '0'); for (let i = 0; i < p.length; i++) o += (p.charCodeAt(i) ^ XL.charCodeAt((s + i) % XL.length)).toString(16).toUpperCase().padStart(2, '0'); return o }
const B64 = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function md5ish(p) { let h = h32('salt' + p), o = '$1$'; for (let i = 0; i < 4; i++) { o += B64[h % 64]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0 } o += '$'; for (let i = 0; i < 22; i++) { h = Math.imul(h ^ (h >>> 15) ^ i, 2246822519) >>> 0; o += B64[(h >>> 7) % 64] } return o }

// ---------------- modely zariadení ----------------
const SWP = [...Array(24)].map((_, i) => 'FastEthernet0/' + (i + 1)).concat(['GigabitEthernet0/1', 'GigabitEthernet0/2']);
const MODEL = {
  r: { m: 'ISR4331', n: 'Router', ports: ['GigabitEthernet0/0/0', 'GigabitEthernet0/0/1', 'GigabitEthernet0/0/2'] },
  sw: { m: '2960-24TT', n: 'Switch', ports: SWP },
  pc: { m: 'PC', n: 'PC', ports: ['FastEthernet0'] },
  lt: { m: 'Laptop', n: 'Laptop', ports: ['FastEthernet0'] },
  sv: { m: 'Server', n: 'Server', ports: ['FastEthernet0'] }
};
const isIOS = t => t === 'r' || t === 'sw';
const isHost = t => t === 'pc' || t === 'lt' || t === 'sv';
const short = n => n.replace('GigabitEthernet', 'Gig').replace('FastEthernet', 'Fa').replace('Loopback', 'Lo');
const short2 = n => n.replace('GigabitEthernet', 'G').replace('FastEthernet', 'F');
function iosDef(t) {
  const ints = {}; MODEL[t].ports.forEach(n => ints[n] = { sh: t === 'r' }); if (t === 'sw') ints.Vlan1 = { sh: true };
  return { host: MODEL[t].n, ints, con: { login: 0 }, vty: { login: 1, tr: 'all' }, aux: {}, users: {}, routes: [], r6: [], lookup: true, minlen: 0, spe: false, v6r: false, dom: '', rsa: 0, sshv: 0, gw: '', motd: null, es: null, ep: null, block: '' }
}
const hostDef = () => ({ ip: '', mask: '', gw: '', dns: '', ip6: '', len6: '64', gw6: '' });
function newDev(t, n, x, y, id) { return { id: id || (t + Math.random().toString(36).slice(2, 8)), t, n, x, y, cfg: isIOS(t) ? iosDef(t) : hostDef(), start: null, arp: {}, mac: {} } }
function macOf(d, ifn) {
  const ports = MODEL[d.t].ports; let i = ports.indexOf(ifn); if (i < 0) i = 40 + (h32(ifn) % 200); const h = h32(d.id + d.t);
  const b = [0x00, { r: 0x01, sw: 0x0d, pc: 0x60, lt: 0x90, sv: 0xd0 }[d.t], (h >>> 16) & 255, (h >>> 8) & 255, h & 255, (i + 1) & 255].map(x => x.toString(16).padStart(2, '0'));
  return b[0] + b[1] + '.' + b[2] + b[3] + '.' + b[4] + b[5]
}
function eui(d, ifn) { const m = macOf(d, ifn).replace(/\./g, ''), b = m.match(/../g).map(x => parseInt(x, 16)); b[0] ^= 2; const g = [b[0], b[1], b[2], 0xff, 0xfe, b[3], b[4], b[5]]; let n = 0xfe80n << 112n; for (let i = 0; i < 8; i++)n += BigInt(g[i]) << BigInt((7 - i) * 8); return n }
const winMac = m => m.replace(/\./g, '').match(/../g).join('-').toUpperCase();

// ---------------- topológia ----------------
const devById = (st, id) => st.devs.find(d => d.id === id);
const devByName = (st, n) => st.devs.find(d => d.n.toLowerCase() === String(n).toLowerCase());
const linkOf = (st, d, p) => st.links.find(l => (l.a[0] === d && l.a[1] === p) || (l.b[0] === d && l.b[1] === p));
const peerOf = (l, d, p) => (l.a[0] === d && l.a[1] === p) ? l.b : l.a;
function adminUp(d, p) { if (d.off) return false; if (isHost(d.t)) return true; const i = d.cfg.ints[p]; return !!i && !i.sh }
function phyUp(st, d, p) {
  if (!adminUp(d, p)) return false; if (/^Loopback/.test(p)) return true;
  if (/^Vlan/.test(p)) { const v = p.slice(4); return MODEL.sw.ports.some(q => phyUp(st, d, q) && (vlanOf(d, q) === v || mode(d, q) === 'trunk')) }
  const l = linkOf(st, d.id, p); if (!l) return false; const o = peerOf(l, d.id, p), od = devById(st, o[0]); return !!od && adminUp(od, o[1])
}
const vlanOf = (d, p) => (d.cfg.ints[p] && d.cfg.ints[p].vlan) || '1';
const mode = (d, p) => (d.cfg.ints[p] && d.cfg.ints[p].mode) || 'access';
function status(st, d, p) { if (!adminUp(d, p)) return ['administratively down', 'down']; if (phyUp(st, d, p)) return ['up', 'up']; return /^Vlan/.test(p) ? ['up', 'down'] : ['down', 'down'] }
function addrs(d, p) { // { a4:[{n,l}], a6:[{n,l}], ll }
  const r = { a4: [], a6: [], ll: null };
  if (isHost(d.t)) {
    const c = d.cfg, a = ip4(c.ip), m = ip4(c.mask), l = m2l(m); if (a !== null && l > 0) r.a4.push({ n: a, l });
    const g = ip6(c.ip6), gl = +c.len6; if (g !== null && gl > 0 && gl <= 128 && !isLL(g)) r.a6.push({ n: g, l: gl }); r.ll = eui(d, p); return r
  }
  const i = d.cfg.ints[p]; if (!i) return r; const a = ip4(i.ip), m = ip4(i.mask), l = m2l(m); if (a !== null && l > 0) r.a4.push({ n: a, l });
  for (const s of i.v6 || []) { const x = p6(s.replace(/\s*eui-64$/i, '')); if (!x) continue; let n = x.n; if (/eui-64$/i.test(s)) n = (n & m6(64)) | (eui(d, p) & ((1n << 64n) - 1n)); r.a6.push({ n, l: x.l }) }
  if (r.a6.length || i.v6en || i.ll) r.ll = i.ll ? ip6(i.ll) : eui(d, p); return r
}
function eps(st) {
  const r = [];
  for (const d of st.devs) {
    if (isHost(d.t)) { const p = 'FastEthernet0'; r.push(Object.assign({ d: d.id, p, up: phyUp(st, d, p) }, addrs(d, p))); continue }
    for (const p of Object.keys(d.cfg.ints)) { if (d.t === 'sw' && !/^Vlan/.test(p)) continue; r.push(Object.assign({ d: d.id, p, up: phyUp(st, d, p) }, addrs(d, p))) }
  }
  return r
}
function graph(st) { // union-find nad koncovými bodmi a mostami switchov (podľa VLAN)
  const par = {}, f = x => { while (par[x] && par[x] !== x) x = par[x] = par[par[x]] || par[x]; return x }, u = (a, b) => { par[a] = par[a] || a; par[b] = par[b] || b; const x = f(a), y = f(b); if (x !== y) par[x] = y };
  const vl = new Set(['1']); st.devs.forEach(d => { if (d.t === 'sw') Object.entries(d.cfg.ints).forEach(([p, i]) => { if (i.vlan) vl.add(i.vlan); if (/^Vlan/.test(p)) vl.add(p.slice(4)) }) });
  const nodes = (d, p) => d.t !== 'sw' ? ['E' + d.id + '|' + p] : mode(d, p) === 'trunk' ? [...vl].map(v => 'B' + d.id + ':' + v) : ['B' + d.id + ':' + vlanOf(d, p)];
  const edges = [];
  for (const l of st.links) {
    const da = devById(st, l.a[0]), db = devById(st, l.b[0]); if (!da || !db || !phyUp(st, da, l.a[1])) continue;
    const A = nodes(da, l.a[1]), Bn = nodes(db, l.b[1]);
    let pairs = [];
    if (A.length > 1 && Bn.length > 1) pairs = A.map((x, i) => [x, Bn[i]]);
    else if (A.length > 1) pairs = [[A.find(x => x.endsWith(':1')) || A[0], Bn[0]]];
    else if (Bn.length > 1) pairs = [[A[0], Bn.find(x => x.endsWith(':1')) || Bn[0]]];
    else pairs = [[A[0], Bn[0]]];
    for (const [x, y] of pairs) { u(x, y); edges.push({ x, y, px: [da.id, l.a[1]], py: [db.id, l.b[1]] }) }
  }
  for (const d of st.devs) if (d.t === 'sw') for (const p of Object.keys(d.cfg.ints)) if (/^Vlan/.test(p) && adminUp(d, p)) { const x = 'E' + d.id + '|' + p, y = 'B' + d.id + ':' + p.slice(4); u(x, y); edges.push({ x, y }) }
  return { root: k => { par[k] = par[k] || k; return f(k) }, edges }
}
const epKey = e => 'E' + e.d + '|' + e.p;
function ctx(st) { const E = eps(st), G = graph(st); return { st, E, G, root: e => G.root(epKey(e)) } }
function owns(e, f, n) { return f === 4 ? e.a4.some(a => a.n === n) : (e.a6.some(a => a.n === n) || e.ll === n) }
function findEp(C, root, f, n, not) { return C.E.find(e => e !== not && e.up && owns(e, f, n) && C.root(e) === root) }
function lookup(C, d, f, dst) {
  const mine = C.E.filter(e => e.d === d.id && e.up); let best = null;
  const cand = (len, ep, nh, kind) => { if (!best || len > best.len || (len === best.len && kind === 'C' && best.kind !== 'C')) best = { len, ep, nh, kind } };
  for (const e of mine) for (const a of (f === 4 ? e.a4 : e.a6)) if (same(f, a.n, dst, a.l)) cand(a.l, e, dst, 'C');
  if (f === 6 && isLL(dst)) return null;
  const R = f === 4 ? (d.cfg.routes || []).map(r => ({ n: ip4(r.n), l: m2l(ip4(r.m)), h: r.h })) : (d.cfg.r6 || []).map(r => { const x = p6(r.p); return x ? { n: x.n, l: x.l, h: r.h } : null }).filter(Boolean);
  for (const r of R) {
    if (r.n === null || r.l < 0 || !same(f, r.n, dst, r.l)) continue;
    const ifn = normIf(d, r.h, true); if (ifn && typeof ifn === 'string') { const e = mine.find(x => x.p === ifn); if (e) cand(r.l, e, dst, 'S'); continue }
    const h = f === 4 ? ip4(r.h) : ip6(r.h); if (h === null) continue;
    for (const e of mine) for (const a of (f === 4 ? e.a4 : e.a6)) if (same(f, a.n, h, a.l)) cand(r.l, e, h, 'S')
  }
  return best
}
function hostEp(C, d) {
  if (isHost(d.t)) return C.E.find(e => e.d === d.id);
  const s = C.E.filter(e => e.d === d.id && e.up && (e.a4.length || e.a6.length)); return s[0] || C.E.find(e => e.d === d.id)
}
function send(C, from, f, dst, src) {
  let cur = from, transit = false, first = true, miss = false; const path = [];
  for (let ttl = 0; ttl < 30; ttl++) {
    const D = devById(C.st, cur); if (C.E.some(e => e.d === cur && e.up && owns(e, f, dst))) return { res: 'ok', dev: cur, path, miss, src, ttl };
    let eg, nh;
    if (D.t !== 'r') {
      if (transit) return { res: '.', at: cur, path, src };
      const ep = hostEp(C, D), host = isHost(D.t);
      if (!ep || !ep.up) return { res: host ? 'gf' : '.', at: cur, path, src, why: 'down' };
      const own = f === 4 ? ep.a4[0] : (ep.a6[0] || (ep.ll != null ? { n: ep.ll, l: 64 } : null));
      if (!own) return { res: host ? 'gf' : '.', at: cur, path, src, why: 'noip' };
      if (src == null) src = own.n;
      const on = f === 4 ? same(4, own.n, dst, own.l) : (isLL(dst) || ep.a6.some(a => same(6, a.n, dst, a.l)));
      if (on) nh = dst; else {
        const g = f === 4 ? ip4(D.cfg.gw) : (host ? ip6(D.cfg.gw6) : null);
        if (g === null) return { res: host ? 'gf' : '.', at: cur, path, src, why: 'nogw' }; nh = g
      }
      eg = ep
    } else {
      if (transit && f === 6 && !D.cfg.v6r) return { res: '.', at: cur, path, src, why: 'v6r' };
      const r = lookup(C, D, f, dst); if (!r) return { res: transit ? 'U' : '.', at: cur, path, src, why: 'noroute' };
      eg = r.ep; nh = r.nh;
      if (src == null) src = f === 4 ? eg.a4[0].n : (eg.a6[0] ? eg.a6[0].n : eg.ll)
    }
    const T = findEp(C, C.root(eg), f, nh, eg);
    if (!T) return { res: first && isHost(D.t) ? 'H' : '.', at: cur, path, src, why: 'arp', nh };
    if (!D.arp[f + ':' + astr(f, nh)] && !(first && isHost(D.t))) miss = true;
    path.push({ d: cur, eg, nh, T }); cur = T.d; transit = true; first = false
  }
  return { res: '.', at: cur, path, src, why: 'ttl' }
}
function bfs(C, a, b) { // cesta cez L2 graf
  const adj = {}; for (const e of C.G.edges) { (adj[e.x] = adj[e.x] || []).push([e.y, e, 0]); (adj[e.y] = adj[e.y] || []).push([e.x, e, 1]) }
  const prev = { [a]: null }, q = [a]; while (q.length) { const x = q.shift(); if (x === b) break; for (const [y, e, r] of adj[x] || []) if (!(y in prev)) { prev[y] = [x, e, r]; q.push(y) } }
  if (!(b in prev)) return []; const out = []; let x = b; while (prev[x]) { const [p, e, r] = prev[x]; out.unshift({ from: p, to: x, e, r }); x = p } return out
}
function learn(C, path, f) {
  for (const h of path) {
    const D = devById(C.st, h.d), T = devById(C.st, h.T.d), tm = macOf(T, h.T.p), sm = macOf(D, h.eg.p);
    D.arp[f + ':' + astr(f, h.nh)] = { m: tm, p: h.eg.p };
    const back = f === 4 ? h.eg.a4[0] : (h.eg.a6[0] || { n: h.eg.ll }); if (back) T.arp[f + ':' + astr(f, back.n)] = { m: sm, p: h.T.p };
    for (const s of bfs(C, epKey(h.eg), epKey(h.T))) {
      const e = s.e; if (!e.px) continue; const toSide = s.r ? e.px : e.py, fromSide = s.r ? e.py : e.px;
      const vl = s.to[0] === 'B' ? s.to.split(':')[1] : '1';
      const ts = devById(C.st, toSide[0]); if (ts.t === 'sw') ts.mac[sm] = { p: toSide[1], v: vl };
      const fs = devById(C.st, fromSide[0]); if (fs.t === 'sw') fs.mac[tm] = { p: fromSide[1], v: s.from[0] === 'B' ? s.from.split(':')[1] : vl }
    }
  }
}
// ping: vráti { ok, marks:[...], f, dst, r1, r2, hopIp }
function ping(st, fromId, target, n) {
  const t = parseAny(target); if (!t) return null; const C = ctx(st), D = devById(st, fromId);
  const r1 = send(C, fromId, t.f, t.n); let r2 = null, ok = false;
  if (r1.path.length) learn(C, r1.path, t.f);
  if (r1.res === 'ok') { r2 = send(C, r1.dev, t.f, r1.src); ok = r2.res === 'ok'; if (r2.path.length) learn(C, r2.path, t.f) }
  const miss = ok && (r1.miss || (r2 && r2.miss));
  const code = ok ? '!' : r1.res === 'ok' ? '.' : r1.res; const marks = [];
  for (let i = 0; i < n; i++) marks.push(ok ? (miss && i === 0 && !isHost(D.t) ? '.' : '!') : code === 'U' && !isHost(D.t) ? (i % 2 ? '.' : 'U') : code);
  if (ok && miss && isHost(D.t)) marks[0] = '.';
  const last = r1.path[r1.path.length - 1]; let hopIp = null;
  if (r1.res === 'U' && last) { const a = t.f === 4 ? last.T.a4[0] : (last.T.a6[0] || { n: last.T.ll }); hopIp = a ? astr(t.f, a.n) : null }
  return { ok, marks, f: t.f, dst: t.n, r1, r2, hopIp, src: r1.src, ttl: ok ? r1.ttl : 0, dstDev: ok ? devById(st, r1.dev) : null }
}
function trace(st, fromId, target) {
  const t = parseAny(target); if (!t) return null; const C = ctx(st), r = send(C, fromId, t.f, t.n), hops = [];
  for (const h of r.path) { const a = t.f === 4 ? h.T.a4.find(x => true) : (h.T.a6[0] || { n: h.T.ll }); const isDst = r.res === 'ok' && h === r.path[r.path.length - 1]; const back = send(C, h.T.d, t.f, r.src); hops.push(back.res === 'ok' ? astr(t.f, isDst ? t.n : (a ? a.n : t.n)) : null) }
  if (r.res === 'ok' && !r.path.length) hops.push(astr(t.f, t.n));
  return { ok: r.res === 'ok', hops, f: t.f }
}

// ---------------- konfigurácia: výpisy ----------------
const pw = (o, key) => o ? `${key} ${o.e ? '7 ' + t7(o.p) : o.p}` : null;
function runCfg(d, c) {
  c = c || d.cfg; const L = [], r = d.t === 'r';
  L.push('!', r ? 'version 16.9' : 'version 15.0', 'no service timestamps log datetime msec', 'no service timestamps debug datetime msec', c.spe ? 'service password-encryption' : 'no service password-encryption', '!', 'hostname ' + c.host, '!');
  if (c.es) L.push('enable secret 5 ' + md5ish(c.es)); if (c.ep) L.push(pw(c.ep, 'enable password')); if (c.es || c.ep) L.push('!');
  if (r) L.push('no ip cef'); if (c.v6r) L.push('ipv6 unicast-routing'); if (r) L.push('!', 'no ipv6 cef', '!');
  for (const [u, x] of Object.entries(c.users)) L.push(`username ${u}${x.pr ? ' privilege ' + x.pr : ''} ${x.s ? 'secret 5 ' + md5ish(x.p) : pw(x, 'password')}`);
  if (Object.keys(c.users).length) L.push('!');
  if (c.rsa) L.push('ip ssh version ' + (c.sshv === 2 ? '2' : '1.99').replace('1.99', '1'));
  if (!c.lookup) L.push('no ip domain-lookup'); if (c.dom) L.push('ip domain-name ' + c.dom);
  if (c.minlen) L.push('security passwords min-length ' + c.minlen); if (c.block) L.push('login block-for ' + c.block);
  L.push('!', r ? 'spanning-tree mode pvst' : 'spanning-tree mode pvst', '!');
  const names = Object.keys(c.ints).sort((a, b) => ifOrder(a) - ifOrder(b) || a.localeCompare(b, 'en', { numeric: true }));
  for (const n of names) {
    const i = c.ints[n]; L.push('interface ' + n); if (i.desc) L.push(' description ' + i.desc);
    if (d.t === 'sw' && !/^Vlan/.test(n)) { if (i.vlan && i.vlan !== '1') L.push(' switchport access vlan ' + i.vlan); if (i.mode) L.push(' switchport mode ' + i.mode) }
    if (i.ip) L.push(` ip address ${i.ip} ${i.mask}`); else if (r || /^Vlan/.test(n)) L.push(' no ip address');
    if (!/^(Vlan|Loopback)/.test(n)) { if (i.dup && i.dup !== 'auto') L.push(' duplex ' + i.dup); else if (r) L.push(' duplex auto'); if (i.spd && i.spd !== 'auto') L.push(' speed ' + i.spd); else if (r) L.push(' speed auto') }
    if (i.ll) L.push(` ipv6 address ${i.ll.toUpperCase()} link-local`); if (i.v6en) L.push(' ipv6 enable'); for (const v of i.v6 || []) L.push(' ipv6 address ' + v.toUpperCase().replace('EUI-64', 'eui-64'));
    if (i.sh) L.push(' shutdown'); L.push('!')
  }
  if (r) L.push('ip classless'); if (c.gw) L.push('ip default-gateway ' + c.gw);
  for (const x of c.routes) L.push(`ip route ${x.n} ${x.m} ${x.h}`);
  L.push('!', 'ip flow-export version 9', '!'); for (const x of c.r6) L.push(`ipv6 route ${x.p.toUpperCase()} ${x.h.toUpperCase()}`); if (c.r6.length) L.push('!');
  if (c.motd !== null && c.motd !== undefined) L.push('banner motd ^C' + c.motd + '^C', '!');
  L.push('!', 'line con 0'); if (c.con.to) L.push(' exec-timeout ' + c.con.to); if (c.con.sync) L.push(' logging synchronous'); if (c.con.p) L.push(' ' + pw(c.con.p, 'password')); if (c.con.login) L.push(c.con.login === 'local' ? ' login local' : ' login');
  L.push('!'); if (r) L.push('line aux 0', '!');
  const vt = () => { if (c.vty.to) L.push(' exec-timeout ' + c.vty.to); if (c.vty.p) L.push(' ' + pw(c.vty.p, 'password')); if (c.vty.login) L.push(c.vty.login === 'local' ? ' login local' : ' login'); if (c.vty.tr && c.vty.tr !== 'all') L.push(' transport input ' + c.vty.tr) };
  L.push('line vty 0 4'); vt(); L.push('line vty 5 15'); vt(); L.push('!', '!', '!', 'end');
  const body = L.join('\n'); return body
}
const ifOrder = n => /^Fast/.test(n) ? 1 : /^Gig/.test(n) ? 2 : /^Serial/.test(n) ? 3 : /^Loop/.test(n) ? 0 : 4;
const cfgEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------- rozhrania – názvy ----------------
const IFT = ['GigabitEthernet', 'FastEthernet', 'Vlan', 'Loopback', 'Serial'];
function normIf(d, s, quiet) {
  if (!s || !isIOS(d.t)) return null; const m = /^([a-z]+)\s*(\d+(?:\/\d+)*)$/i.exec(String(s).trim()); if (!m) return null;
  const t = IFT.filter(x => x.toLowerCase().startsWith(m[1].toLowerCase())); if (t.length !== 1) return null; const n = t[0] + m[2];
  if (d.cfg.ints[n]) return n;
  if (quiet) return null;
  if (t[0] === 'Loopback' && /^\d+$/.test(m[2]) && +m[2] < 2147483648) return { make: n, lo: 1 };
  if (t[0] === 'Vlan' && d.t === 'sw' && /^\d+$/.test(m[2]) && +m[2] >= 1 && +m[2] <= 4094) return { make: n };
  return null
}
function parseRange(d, s) {
  const out = [];
  for (let part of s.split(',')) {
    part = part.replace(/\s+/g, ''); const m = /^([a-z]+)((?:\d+\/)*)(\d+)(?:-(?:[a-z]+(?:\d+\/)*)?(\d+))?$/i.exec(part); if (!m) return null;
    const a = +m[3], b = m[4] ? +m[4] : a; if (b < a) return null;
    for (let k = a; k <= b; k++) { const n = normIf(d, m[1] + m[2] + k, true); if (!n) return null; out.push(n) }
  }
  return out.length ? out : null
}

// ---------------- CLI: gramatika ----------------
const ARGV = {
  'A.B.C.D': t => ip4(t) !== null, 'X:X:X:X::X': t => ip6(t) !== null, 'X:X:X:X::X/<0-128>': t => !!p6(t), WORD: () => true, LINE: () => true,
  IF: (t, s) => !!normIf(s.d, t), 'NH': () => true
};
const N = (w, d, f, c) => ({ w, d, f, c });
function argOk(w, t, s) { const k = w.slice(1, -1); if (ARGV[k]) return ARGV[k](t, s); const m = /^(\d+)-(\d+)$/.exec(k); if (m) return /^\d+$/.test(t) && +t >= +m[1] && +t <= +m[2]; return true }
// výsledok parsovania: {node, args, err, pos, path}
function parse(tree, toks, s) {
  let level = tree, args = [], node = null, path = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], tl = t.v.toLowerCase();
    if (!level || !level.length) return { err: 'inv', pos: t.i };
    const kws = level.filter(n => n.w[0] !== '<' && n.w.toLowerCase().startsWith(tl));
    const ex = kws.find(n => n.w.toLowerCase() === tl);
    let pick = ex || (kws.length === 1 ? kws[0] : null);
    if (!pick && kws.length > 1) return { err: 'amb', pos: t.i, tok: t.v };
    if (!pick) { pick = level.find(n => n.w[0] === '<' && argOk(n.w, t.v, s)); if (!pick) return { err: 'inv', pos: t.i }
      if (pick.w === '<LINE>') { args.push(s._raw.slice(t.i)); path.push('<LINE>'); node = pick; return { node, args, path } }
      args.push(t.v) } else path.push(pick.w);
    node = pick; level = typeof pick.c === 'function' ? pick.c(s) : pick.c
  }
  if (!node) return { err: 'none' };
  if (!node.f) return { err: 'inc' };
  return { node, args, path }
}
function step(level, t, s) { // jeden krok bez kontroly úplnosti
  const tl = t.v.toLowerCase(); const kws = (level || []).filter(n => n.w[0] !== '<' && n.w.toLowerCase().startsWith(tl));
  const pick = kws.find(n => n.w.toLowerCase() === tl) || (kws.length === 1 ? kws[0] : null) || (kws.length ? null : (level || []).find(n => n.w[0] === '<' && argOk(n.w, t.v, s)));
  return pick || null
}
const kids = (n, s) => typeof n.c === 'function' ? n.c(s) : (n.c || []);
function helpList(tree, toks, partial, s) {
  let level = tree, node = null;
  for (const t of toks) { node = step(level, t, s); if (!node) return null; if (node.w === '<LINE>') { level = []; break } level = kids(node, s) }
  const out = []; if (partial !== null) { for (const n of level || []) if (n.w[0] !== '<' && n.w.toLowerCase().startsWith(partial.toLowerCase())) out.push(n.w); return out.length ? [out.join('  ')] : null }
  const w = Math.max(10, ...(level || []).map(n => n.w.length + 2));
  for (const n of level || []) out.push('  ' + pad(n.w, w) + (n.d || ''));
  if (node && node.f) out.push('  <cr>');
  return out
}
function tokenize(line) {
  const toks = []; const re = /\S+/g; let m; while ((m = re.exec(line))) toks.push({ v: m[0], i: m.index });
  // zlúčenie "g 0/0/0" -> "g0/0/0" za slovom interface/interfaces
  for (let i = 1; i < toks.length - 1; i++) {
    const p = toks[i - 1].v.toLowerCase(), a = toks[i].v, b = toks[i + 1].v;
    if (((p.length >= 3 && ('interfaces'.startsWith(p))) || p === 'range') && /^[a-z]+$/i.test(a) && /^\d+(\/\d+)*$/.test(b) && IFT.some(x => x.toLowerCase().startsWith(a.toLowerCase()))) { toks[i] = { v: a + b, i: toks[i].i }; toks.splice(i + 1, 1) }
  }
  return toks
}

// ---------------- CLI: relácia ----------------
const CFGMODES = ['conf', 'if', 'rng', 'line'];
function prompt(s) {
  if (s.host) return s.rem ? prompt(s.rem) : (s.ask ? '' : 'C:\\>');
  if (s.ask) return '';
  const h = s.d.cfg.host; return { idle: '', user: h + '>', priv: h + '#', conf: h + '(config)#', if: h + '(config-if)#', rng: h + '(config-if-range)#', line: h + '(config-line)#' }[s.mode]
}
function newSession(st, d, kind) { // kind: 'con' | 'vty' | 'host'
  const s = { st, d, line: kind === 'vty' ? 'vty' : 'con', mode: kind === 'vty' ? 'user' : 'idle', hist: [], hi: -1, ask: null, host: isHost(d.t) };
  return s
}
function used(s, txt) { const u = s.st.used = s.st.used || {}; const k = s.d.n; const a = u[k] = u[k] || []; if (!a.includes(txt)) { a.push(txt); if (a.length > 80) a.shift() } }
const ask = (s, q, hide, fn) => { s.ask = { q, hide, fn } };
function bootLines(d) {
  const r = d.t === 'r'; return r ? ['System Bootstrap, Version 16.9(4r), RELEASE SOFTWARE', 'Copyright (c) 1994-2019 by cisco Systems, Inc.', '', 'Initializing Hardware ...', 'Self decompressing the image : ################################ [OK]', '', 'Cisco IOS XE Software, Version 16.09.04', 'cisco ISR4331/K9 (1RU) processor with 1795999K/6147K bytes of memory.', '3 Gigabit Ethernet interfaces', '32768K bytes of non-volatile configuration memory.']
    : ['C2960 Boot Loader (C2960-HBOOT-M) Version 12.2(25r)FX, RELEASE SOFTWARE (fc4)', 'POST: CPU MIC register Tests : Begin', 'POST: CPU MIC register Tests : End, Status Passed', 'POST: Ethernet Controller Test : Begin', 'POST: Ethernet Controller Test : End, Status Passed', 'Loading "flash:/c2960-lanbasek9-mz.150-2.SE4.bin"...########################## [OK]', '', 'Cisco IOS Software, C2960 Software (C2960-LANBASEK9-M), Version 15.0(2)SE4', '24 FastEthernet interfaces', '2 Gigabit Ethernet interfaces']
}
// spustenie relácie – úvodný text
function start(s) {
  if (s.host) return ['Cisco Packet Tracer PC Command Line 1.0', ''];
  if (s.line === 'vty') return login(s);
  return ['', 'Press RETURN to get started!', '']
}
function login(s) {
  const c = s.d.cfg, L = c[s.line], out = [];
  if (c.motd) out.push(...c.motd.split('\n'));
  if (s.line === 'vty' && L.login === 1 && !L.p) { out.push('', 'Password required, but none set'); s.closed = true; return out }
  if (L.login === 'local') { out.push('', 'User Access Verification', ''); askUser(s, 0); return out }
  if (L.login === 1 && L.p) { out.push('', 'User Access Verification', ''); askPw(s, 0); return out }
  s.mode = 'user'; return out
}
function askPw(s, n) { ask(s, 'Password: ', true, v => { if (v === s.d.cfg[s.line].p.p) { s.mode = 'user'; return [] } if (n >= 2) { if (s.line === 'vty') { s.closed = true; return ['% Bad passwords'] } s.mode = 'idle'; return ['% Bad passwords', '', 'Press RETURN to get started!'] } askPw(s, n + 1); return [] }) }
function askUser(s, n) { ask(s, 'Username: ', false, u => { ask(s, 'Password: ', true, v => { const x = s.d.cfg.users[u]; if (x && x.p === v) { s.mode = 'user'; s.user = u; return [] } if (n >= 2) { if (s.line === 'vty') { s.closed = true; return ['% Login invalid', '', '% Bad passwords'] } s.mode = 'idle'; return ['% Login invalid', '', 'Press RETURN to get started!'] } askUser(s, n + 1); return ['% Login invalid', ''] }); return [] }) }
function exitLine(s) {
  if (s.line === 'vty') { s.closed = true; return [] }
  s.mode = 'idle'; return ['', s.d.cfg.host + ' con0 is now available', '', '', '', '', 'Press RETURN to get started.', '']
}
// hlavný vstup – vráti pole riadkov (reťazec alebo {t, w:ms})
function exec(s, raw) {
  if (s.host) return hostExec(s, raw);
  if (s.ask) { const a = s.ask; s.ask = null; return a.fn(raw) || [] }
  if (s.banner) return bannerLine(s, raw);
  if (s.mode === 'idle') return login(s);
  const line = raw.replace(/\s+$/, ''); if (!line.trim()) return [];
  if (line.trim() === '?' || /\?$/.test(line)) return help(s, line);
  s.hist.push(line.trim()); if (s.hist.length > 30) s.hist.shift();
  return run(s, line)
}
function treeFor(s) { const m = s.mode; return m === 'user' ? T_USER(s) : m === 'priv' ? T_PRIV(s) : m === 'conf' ? T_CONF(s) : (m === 'if' || m === 'rng') ? T_IF(s) : T_LINE(s) }
function help(s, line) {
  const body = line.replace(/\?$/, ''); let tree = treeFor(s), tk = tokenize(body), neg = false;
  if (CFGMODES.includes(s.mode) && tk.length && 'no'.startsWith(tk[0].v.toLowerCase()) && tk[0].v.length >= 1 && tk[0].v.toLowerCase() === 'no' && (tk.length > 1 || /\s$/.test(body))) { tk = tk.slice(1); neg = true }
  if (CFGMODES.includes(s.mode) && tk.length && tk[0].v.toLowerCase() === 'do' && (tk.length > 1 || /\s$/.test(body))) { tk = tk.slice(1); tree = T_PRIV(s) }
  const partial = /\s$/.test(body) || !body ? null : tk.pop().v;
  s._raw = body; const r = helpList(tree, tk, partial, s);
  return r ? r : ['% Unrecognized command']
}
function complete(s, line) { // Tab
  if (s.host || s.ask) return line; let tree = treeFor(s); const tk = tokenize(line); if (!tk.length || /\s$/.test(line)) return line;
  let pre = 0; if (CFGMODES.includes(s.mode) && tk[0].v.toLowerCase() === 'no' && tk.length > 1) pre = 1;
  if (CFGMODES.includes(s.mode) && tk[0].v.toLowerCase() === 'do' && tk.length > 1) { pre = 1; tree = T_PRIV(s) }
  const last = tk[tk.length - 1]; s._raw = line; let level = tree;
  for (const t of tk.slice(pre, -1)) { const n = step(level, t, s); if (!n) return line; level = kids(n, s) }
  const m = (level || []).filter(n => n.w[0] !== '<' && n.w.toLowerCase().startsWith(last.v.toLowerCase()));
  if (m.length !== 1) { // rozhranie
    if (/^int/i.test((tk[tk.length - 2] || {}).v || '')) { const n = normIf(s.d, last.v, true); if (n) return line.slice(0, last.i) + n + ' ' } return line }
  return line.slice(0, last.i) + m[0].w + ' '
}
function err(s, r, line) {
  const p = prompt(s).length;
  if (r.err === 'amb') return [`% Ambiguous command: "${line.trim()}"`];
  if (r.err === 'inc') return ['% Incomplete command.', ''];
  return [' '.repeat(p + (r.pos || 0)) + '^', "% Invalid input detected at '^' marker.", '']
}
function run(s, line) {
  const m = s.mode; let toks = tokenize(line), tree = treeFor(s), neg = false, viaDo = false; s._raw = line;
  if (CFGMODES.includes(m) && toks.length && toks[0].v.toLowerCase() === 'do') { if (toks.length < 2) return ['% Incomplete command.']; s._raw = line; toks = toks.slice(1); tree = T_PRIV(s); viaDo = true }
  else if (CFGMODES.includes(m) && toks.length && toks[0].v.toLowerCase() === 'no') { if (toks.length < 2) return ['% Incomplete command.']; toks = toks.slice(1); neg = true }
  let r = parse(tree, toks, s);
  if (r.err && !viaDo && ['if', 'rng', 'line'].includes(m)) { const r2 = parse(T_CONF(s), toks, s); if (!r2.err) { r = r2; s.mode = 'conf' } }
  if (r.err) {
    if ((m === 'user' || m === 'priv') && r.err === 'inv' && toks.length === 1 && r.pos === 0) {
      return (s.d.cfg.lookup ? [`Translating "${toks[0].v}"...domain server (255.255.255.255)`, { t: '% Unknown command or computer name, or unable to find computer address', w: 900 }] : ['% Unknown command or computer name, or unable to find computer address'])
    }
    return err(s, r, line)
  }
  used(s, (neg ? 'no ' : '') + r.path.filter(x => x[0] !== '<').join(' '));
  s.neg = neg; const prev = s.mode; if (viaDo) s.mode = 'priv';
  let out = r.node.f(s, r.args, neg) || [];
  if (viaDo) s.mode = prev;
  return out
}
function bannerLine(s, raw) {
  const b = s.banner, k = raw.indexOf(b.d);
  if (k >= 0) { b.t.push(raw.slice(0, k)); s.d.cfg.motd = b.t.join('\n'); s.banner = null; return [] }
  b.t.push(raw); return []
}
// ---------------- IOS príkazy ----------------
const isR = s => s.d.t === 'r';
const ifc = s => s.ifs.map(n => s.d.cfg.ints[n]);
function lmsg(s, n, up) { const st = status(s.st, s.d, n); return up ? (st[0] === 'up' ? [`%LINK-5-CHANGED: Interface ${n}, changed state to up`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${n}, changed state to ${st[1]}`] : (/^Vlan/.test(n) ? [`%LINK-5-CHANGED: Interface ${n}, changed state to up`] : [])) : [`%LINK-5-CHANGED: Interface ${n}, changed state to administratively down`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${n}, changed state to down`] }
function peerMsgs(s, n, up) { // správy pre susedné zariadenie sa nezobrazujú – len stav
  return [] }
function cpw(s, p) { return { p, e: !!s.d.cfg.spe } }
function minOk(s, p) { const m = s.d.cfg.minlen; return !m || p.length >= m }
const tooShort = s => [`% Password too short - must be at least ${s.d.cfg.minlen} characters. Password configured unsuccessfully.`];
function doSave(s) { s.d.start = clone(s.d.cfg); return ['Building configuration...', { t: '[OK]', w: 500 }] }
function doReload(s) {
  const out = []; const d = s.d; d.cfg = d.start ? clone(d.start) : iosDef(d.t); d.arp = {}; d.mac = {};
  bootLines(d).forEach((l, i) => out.push({ t: l, w: i === 0 ? 400 : 120 }));
  if (!d.start && d.t === 'r') { out.push({ t: '', w: 300 }, '         --- System Configuration Dialog ---', '', 'Would you like to enter the initial configuration dialog? [yes/no]: '); s.mode = 'idle'; ask(s, '', false, () => ['', 'Press RETURN to get started!', '']); return out }
  out.push({ t: '', w: 300 }, 'Press RETURN to get started!', ''); s.mode = 'idle'; return out
}
const SHOW = s => {
  const priv = s.mode !== 'user';
  const L = [
    N('arp', 'ARP table', showArp),
    N('clock', 'Display the system clock', () => ['*' + new Date().toTimeString().slice(0, 8) + '.123 UTC ' + new Date().toDateString().replace(/^(\w+) (\w+) (\d+) (\d+)$/, '$1 $2 $3 $4')]),
    N('history', 'Display the session command history', s => s.hist.slice(-10).map(x => '  ' + x)),
    N('interfaces', 'Interface status and configuration', s => showInts(s, Object.keys(s.d.cfg.ints)), [N('<IF>', 'Interface name', (s, a) => showInts(s, [normIf(s.d, a[0], true) || a[0]]))]),
    N('ip', 'IP information', null, [
      N('arp', 'IP ARP table', showArp),
      N('interface', 'IP interface status and configuration', null, [N('brief', 'Brief summary of IP status and configuration', showBrief)]),
      ...(isR(s) ? [N('route', 'IP routing table', showRoute)] : [N('default-gateway', 'default-gateway', s => ['Default Gateway is ' + (s.d.cfg.gw || 'not set')])]),
      N('ssh', 'Information on SSH', showSsh)]),
    ...(isR(s) ? [N('ipv6', 'IPv6 information', null, [N('interface', 'IPv6 interface status and configuration', null, [N('brief', 'Brief summary of IPv6 status and configuration', showBrief6)]), N('neighbors', 'Show IPv6 neighbor cache entries', showNb6), N('route', 'Show IPv6 route table entries', showRoute6)])] : []),
    ...(s.d.t === 'sw' ? [N('mac', 'MAC configuration', null, [N('address-table', 'MAC forwarding table', showMac)]), N('mac-address-table', 'MAC forwarding table', showMac)] : []),
    ...(priv ? [N('running-config', 'Current operating configuration', s => { const b = runCfg(s.d); return ['Building configuration...', '', `Current configuration : ${b.length} bytes`, ...b.split('\n')] }),
      N('startup-config', 'Contents of startup configuration', s => { if (!s.d.start) return ['startup-config is not present']; const b = runCfg(s.d, s.d.start); return [`Using ${b.length} bytes`, ...b.split('\n')] })] : []),
    N('users', 'Display information about terminal lines', s => ['    Line       User       Host(s)              Idle       Location', `*  0 con 0                idle                 00:00:00 `]),
    N('version', 'System hardware and software status', showVer),
    ...(s.d.t === 'sw' ? [N('vlan', 'VTP VLAN status', null, [N('brief', 'VTP all VLAN status in brief', showVlan)])] : [])
  ];
  return L
};
function T_USER(s) { return [
  N('disable', 'Turn off privileged commands', () => []), N('enable', 'Turn on privileged commands', doEnable),
  N('exit', 'Exit from the EXEC', s => exitLine(s)), N('logout', 'Exit from the EXEC', s => exitLine(s)),
  N('ping', 'Send echo messages', null, [N('<WORD>', 'Ping destination address or hostname', (s, a) => iosPing(s, a[0])), N('ipv6', 'IPv6 echo', null, [N('<X:X:X:X::X>', 'Ping destination address', (s, a) => iosPing(s, a[0]))])]),
  N('show', 'Show running system information', null, SHOW),
  N('traceroute', 'Trace route to destination', null, [N('<WORD>', 'Trace route to destination address or hostname', (s, a) => iosTrace(s, a[0]))])] }
function T_PRIV(s) { const u = T_USER(s).filter(n => n.w !== 'enable' && n.w !== 'disable'); return [
  N('clear', 'Reset functions', null, [N('arp-cache', 'Clear the entire ARP cache', s => { s.d.arp = {}; return [] }), ...(s.d.t === 'sw' ? [N('mac', 'MAC forwarding table', null, [N('address-table', 'MAC forwarding table', null, [N('dynamic', 'dynamic entry type', s => { s.d.mac = {}; return [] })])])] : [])]),
  N('configure', 'Enter configuration mode', null, [N('terminal', 'Configure from the terminal', s => { s.mode = 'conf'; return ['Enter configuration commands, one per line.  End with CNTL/Z.'] })]),
  N('copy', 'Copy from one file to another', null, [N('running-config', 'Copy from current system configuration', null, [N('startup-config', 'Copy to startup configuration', s => { ask(s, 'Destination filename [startup-config]? ', false, () => doSave(s)); return [] })]), N('startup-config', 'Copy from startup configuration', null, [N('running-config', 'Update (merge with) current system configuration', s => { if (!s.d.start) return ['%Error opening nvram:startup-config (No such file or directory)']; ask(s, 'Destination filename [running-config]? ', false, () => { s.d.cfg = clone(s.d.start); return [`${runCfg(s.d).length} bytes copied in 0.416 secs`] }); return [] })])]),
  N('disable', 'Turn off privileged commands', s => { s.mode = 'user'; return [] }),
  N('enable', 'Turn on privileged commands', () => []),
  N('erase', 'Erase a filesystem', null, [N('startup-config', 'Erase contents of configuration memory', doErase)]),
  ...u,
  N('reload', 'Halt and perform a cold restart', doReloadAsk),
  N('write', 'Write running configuration to memory, network, or terminal', s => doSave(s), [N('erase', 'Erase NV memory', doErase), N('memory', 'Write to NV memory', s => doSave(s))])
].sort((a, b) => a.w.localeCompare(b.w)) }
function doErase(s) { ask(s, 'Erasing the nvram filesystem will remove all configuration files! Continue? [confirm]', false, v => { if (/^n/i.test(v)) return []; s.d.start = null; return ['[OK]', 'Erase of nvram: complete', '%SYS-7-NV_BLOCK_INIT: Initialized the geometry of nvram'] }); return [] }
function doReloadAsk(s) {
  const go = () => { ask(s, 'Proceed with reload? [confirm]', false, v => /^n/i.test(v) ? [] : doReload(s)); return [] };
  if (!cfgEq(s.d.cfg, s.d.start || iosDef(s.d.t))) { ask(s, 'System configuration has been modified. Save? [yes/no]:', false, v => { if (/^y/i.test(v)) { s.d.start = clone(s.d.cfg); go(); return ['Building configuration...', '[OK]'] } if (/^n/i.test(v)) return go(); return ['% Please answer \'yes\' or \'no\'.'] }); return [] }
  return go()
}
function doEnable(s) {
  const c = s.d.cfg, sec = c.es || (c.ep && c.ep.p);
  if (!sec) { if (s.line === 'vty') return ['% No password set']; s.mode = 'priv'; return [] }
  const tryp = n => ask(s, 'Password: ', true, v => { if (v === sec) { s.mode = 'priv'; return [] } if (n >= 2) return ['% Bad secrets', '']; tryp(n + 1); return [] });
  tryp(0); return []
}
const IFNODE = N('interface', 'Select an interface to configure', null, [N('<IF>', 'Interface name, e.g. GigabitEthernet0/0/0', (s, a) => enterIf(s, a[0])), N('range', 'interface range command', null, [N('<LINE>', 'Interfaces, e.g. FastEthernet0/1 - 24', (s, a) => { const r = parseRange(s.d, a[0]); if (!r) return ['% Invalid input detected.']; s.ifs = r; s.mode = 'rng'; return [] })])]);
function enterIf(s, t) {
  const n = normIf(s.d, t); if (!n) return ['% Invalid input detected.'];
  if (typeof n === 'object') { s.d.cfg.ints[n.make] = { sh: !n.lo }; s.ifs = [n.make]; s.mode = 'if'; return n.lo ? [`%LINK-5-CHANGED: Interface ${n.make}, changed state to up`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${n.make}, changed state to up`] : [] }
  s.ifs = [n]; s.mode = 'if'; return []
}
const ENDN = N('end', 'Exit from configure mode', s => { s.mode = 'priv'; return ['%SYS-5-CONFIG_I: Configured from console by console'] });
function T_CONF(s) { const r = isR(s); return [
  N('banner', 'Define a login banner', null, [N('motd', 'Set Message of the Day banner', (s, a, neg) => { if (neg) { s.d.cfg.motd = null; return [] } return [] }, [N('<LINE>', 'c banner-text c, where \'c\' is a delimiting character', (s, a) => {
    const t = a[0]; const dch = t[0]; const rest = t.slice(1); const k = rest.indexOf(dch);
    if (k >= 0) { s.d.cfg.motd = rest.slice(0, k); return [] }
    s.banner = { d: dch, t: rest ? [rest] : [] }; return [`Enter TEXT message.  End with the character '${dch}'.`] })])]),
  N('crypto', 'Encryption module', null, [N('key', 'Long term key operations', null, [
    N('generate', 'Generate new keys', null, [N('rsa', 'Generate RSA keys', (s, a) => genRsa(s, null), [N('<LINE>', 'general-keys modulus <360-4096>', (s, a) => { const m = /modulus\s+(\d+)/i.exec(a[0]); return genRsa(s, m ? +m[1] : null) })])]),
    N('zeroize', 'Remove keys', null, [N('rsa', 'Remove RSA keys', s => { s.d.cfg.rsa = 0; return ['% All keys will be removed.', '%SSH-5-DISABLED: SSH 1.99 has been disabled'] })])])]),
  N('do', 'To run exec commands in config mode', null, []),
  N('enable', 'Modify enable password parameters', null, [
    N('password', 'Assign the privileged level password', (s, a, neg) => { if (neg) { s.d.cfg.ep = null; return [] } return ['% Incomplete command.'] }, [N('<LINE>', 'The UNENCRYPTED (cleartext) \'enable\' password', (s, a) => { const p = a[0].replace(/^0\s+/, ''); if (!minOk(s, p)) return tooShort(s); s.d.cfg.ep = cpw(s, p); return [] })]),
    N('secret', 'Assign the privileged level secret', (s, a, neg) => { if (neg) { s.d.cfg.es = null; return [] } return ['% Incomplete command.'] }, [N('<LINE>', 'The UNENCRYPTED (cleartext) \'enable\' secret', (s, a) => { const p = a[0].replace(/^0\s+/, ''); if (/^5\s/.test(p)) return ['% Encrypted secrets are not supported in the lab.']; if (!minOk(s, p)) return tooShort(s); s.d.cfg.es = p; return [] })])]),
  ENDN, N('exit', 'Exit from configure mode', s => { s.mode = 'priv'; return [] }),
  N('hostname', 'Set system\'s network name', (s, a, neg) => { if (neg) { s.d.cfg.host = MODEL[s.d.t].n; return [] } return ['% Incomplete command.'] }, [N('<WORD>', 'This system\'s network name', (s, a) => { if (!/^[a-z][\w-]{0,62}$/i.test(a[0]) || /-$/.test(a[0])) return ['% Hostname contains one or more illegal characters.']; s.d.cfg.host = a[0]; return [] })]),
  IFNODE,
  N('ip', 'Global IP configuration subcommands', null, [
    ...(!r ? [N('default-gateway', 'Specify default gateway (if not routing IP)', (s, a, neg) => { if (neg) { s.d.cfg.gw = ''; return [] } return ['% Incomplete command.'] }, [N('<A.B.C.D>', 'IP address of default gateway', (s, a) => { s.d.cfg.gw = s4(ip4(a[0])); return [] })])] : []),
    N('domain-lookup', 'Enable IP Domain Name System hostname translation', (s, a, neg) => { s.d.cfg.lookup = !neg; return [] }),
    N('domain-name', 'Define the default domain name', (s, a, neg) => { if (neg) { s.d.cfg.dom = ''; return [] } return ['% Incomplete command.'] }, [N('<WORD>', 'Default domain name', (s, a) => { s.d.cfg.dom = a[0]; return [] })]),
    ...(r ? [N('route', 'Establish static routes', null, [N('<A.B.C.D>', 'Destination prefix', null, [N('<A.B.C.D>', 'Destination prefix mask', null, [N('<NH>', 'Forwarding router\'s address or exit interface', ipRoute)])])])] : []),
    N('ssh', 'Configure ssh options', null, [N('version', 'Specify protocol version to be supported', (s, a, neg) => { if (neg) { s.d.cfg.sshv = 0; return [] } return ['% Incomplete command.'] }, [N('<1-2>', 'Protocol version', (s, a) => { s.d.cfg.sshv = +a[0]; if (+a[0] === 2 && s.d.cfg.rsa && s.d.cfg.rsa < 768) return ['Please create RSA keys (of atleast 768 bits size) to enable SSH v2.']; if (!s.d.cfg.rsa) return ['Please create RSA keys to enable SSH (and of atleast 768 bits for SSH v2).']; return [] })]), N('time-out', 'Specify SSH time-out interval', null, [N('<1-120>', 'SSH time-out interval (secs)', () => [])]), N('authentication-retries', 'Specify number of authentication retries', null, [N('<0-5>', 'Number of authentication retries', () => [])])])]),
  ...(r ? [N('ipv6', 'Global IPv6 configuration commands', null, [
    N('route', 'Configure static routes', null, [N('<X:X:X:X::X/<0-128>>', 'IPv6 prefix', null, [N('<NH>', 'IPv6 address of next-hop or exit interface', (s, a, neg) => { const x = { p: a[0], h: a[1] }; const c = s.d.cfg; if (neg) { c.r6 = c.r6.filter(y => !(y.p.toLowerCase() === x.p.toLowerCase())); return [] } if (ip6(a[1]) === null && !normIf(s.d, a[1], true)) return ['% Invalid input detected.']; c.r6 = c.r6.filter(y => !(y.p.toLowerCase() === x.p.toLowerCase() && y.h.toLowerCase() === x.h.toLowerCase())); c.r6.push(x); return [] })])]),
    N('unicast-routing', 'Enable unicast routing', (s, a, neg) => { s.d.cfg.v6r = !neg; return [] })])] : []),
  N('line', 'Configure a terminal line', null, [
    N('aux', 'Auxiliary line', null, [N('<0-0>', 'First Line number', s => { s.lin = 'aux'; s.mode = 'line'; return [] })]),
    N('console', 'Primary terminal line', null, [N('<0-0>', 'First Line number', s => { s.lin = 'con'; s.mode = 'line'; return [] })]),
    N('vty', 'Virtual terminal', null, [N('<0-15>', 'First Line number', null, [N('<0-15>', 'Last Line number', (s, a) => { if (+a[1] < +a[0]) return ['% Invalid input detected.']; s.lin = 'vty'; s.mode = 'line'; return [] })])])]),
  N('login', 'Enable secure login checking', null, [N('block-for', 'Set quiet-mode active time period', (s, a, neg) => { if (neg) { s.d.cfg.block = ''; return [] } return ['% Incomplete command.'] }, [N('<LINE>', '<1-65535> attempts <1-65535> within <1-65535>', (s, a) => { if (!/^\d+\s+attempts\s+\d+\s+within\s+\d+$/i.test(a[0].trim())) return ['% Incomplete command.']; s.d.cfg.block = a[0].trim().replace(/\s+/g, ' '); return [] })])]),
  N('security', 'Infra Security CLIs', null, [N('passwords', 'Password security configuration', null, [N('min-length', 'Minimum length of passwords', (s, a, neg) => { if (neg) { s.d.cfg.minlen = 0; return [] } return ['% Incomplete command.'] }, [N('<0-16>', 'Minimum length of a valid password', (s, a) => { s.d.cfg.minlen = +a[0]; return [] })])])]),
  N('service', 'Modify use of network based services', null, [N('password-encryption', 'Encrypt system passwords', (s, a, neg) => { const c = s.d.cfg; c.spe = !neg; if (!neg) { [c.ep, c.con.p, c.vty.p, c.aux.p, ...Object.values(c.users).filter(u => !u.s)].forEach(p => { if (p) p.e = true }) } return [] })]),
  N('username', 'Establish User Name Authentication', null, [N('<WORD>', 'User name', (s, a, neg) => { if (neg) { delete s.d.cfg.users[a[0]]; return [] } return ['% Incomplete command.'] }, [N('<LINE>', 'privilege | secret | password', (s, a) => {
    const m = /^(?:privilege\s+(\d+)\s+)?(secret|password)\s+(?:0\s+)?(\S.*)$/i.exec(a[1].trim()); if (!m) return ['% Incomplete command.'];
    if (!minOk(s, m[3])) return tooShort(s); const sec = m[2].toLowerCase() === 'secret'; s.d.cfg.users[a[0]] = { p: m[3], s: sec ? 1 : 0, e: !sec && !!s.d.cfg.spe, pr: m[1] || '' }; return [] })])])
].sort((a, b) => a.w.localeCompare(b.w)) }
function ipRoute(s, a, neg) {
  const n = ip4(a[0]), m = ip4(a[1]), c = s.d.cfg; if (m2l(m) < 0) return ['%Inconsistent address and mask'];
  if ((n & ~m) >>> 0) return ['%Inconsistent address and mask'];
  const hIf = normIf(s.d, a[2], true), h = hIf || (ip4(a[2]) !== null ? s4(ip4(a[2])) : null); if (!h) return ['% Invalid input detected.'];
  const x = { n: s4(n), m: s4(m), h };
  if (neg) { c.routes = c.routes.filter(y => !(y.n === x.n && y.m === x.m)); return [] }
  if (!c.routes.some(y => y.n === x.n && y.m === x.m && y.h === x.h)) c.routes.push(x); return []
}
function genRsa(s, mod) {
  const c = s.d.cfg; if (c.host === MODEL[s.d.t].n) return [`% Please define a hostname other than ${c.host}.`]; if (!c.dom) return ['% Please define a domain-name first.'];
  const fin = m => { m = +m || 512; if (m < 360 || m > 4096) return ['% Invalid modulus. Must be between 360 and 4096.']; c.rsa = m; return [`% Generating ${m} bit RSA keys, keys will be non-exportable...`, { t: '[OK]', w: 700 }, `%SSH-5-ENABLED: SSH 1.99 has been enabled`] };
  const head = [`The name for the keys will be: ${c.host}.${c.dom}`]; if (c.rsa) head.unshift(`% You already have RSA keys defined named ${c.host}.${c.dom} .`, '% They will be replaced.', '');
  if (mod) return [...head, ...fin(mod)];
  ask(s, 'How many bits in the modulus [512]: ', false, v => fin(v.trim() || 512));
  return [...head, 'Choose the size of the key modulus in the range of 360 to 4096 for your', '  General Purpose Keys. Choosing a key modulus greater than 512 may take', '  a few minutes.', '']
}
function T_IF(s) { const r = isR(s), sw = s.d.t === 'sw', svi = s.ifs.length === 1 && /^Vlan/.test(s.ifs[0]), lo = s.ifs.every(n => /^Loopback/.test(n)), l3 = r || svi; return [
  N('description', 'Interface specific description', (s, a, neg) => { if (neg) { ifc(s).forEach(i => delete i.desc); return [] } return ['% Incomplete command.'] }, [N('<LINE>', 'Up to 240 characters describing this interface', (s, a) => { ifc(s).forEach(i => i.desc = a[0].slice(0, 240)); return [] })]),
  N('do', 'To run exec commands in config mode', null, []),
  ...(!svi && !lo ? [N('duplex', 'Configure duplex operation.', null, ['auto', 'full', 'half'].map(x => N(x, `Enable ${x} duplex`, (s, a, neg) => { ifc(s).forEach(i => i.dup = neg ? 'auto' : x); return [] })))] : []),
  ENDN, N('exit', 'Exit from interface configuration mode', s => { s.mode = 'conf'; return [] }), IFNODE,
  ...(l3 ? [N('ip', 'Interface Internet Protocol config commands', null, [N('address', 'Set the IP address of an interface', (s, a, neg) => { if (neg) { ifc(s).forEach(i => { i.ip = ''; i.mask = '' }); return [] } return ['% Incomplete command.'] }, [N('<A.B.C.D>', 'IP address', null, [N('<A.B.C.D>', 'IP subnet mask', ifIp)])])])] : []),
  ...(r ? [N('ipv6', 'IPv6 interface subcommands', null, [N('address', 'Configure IPv6 address on interface', (s, a, neg) => { if (neg) { ifc(s).forEach(i => { i.v6 = []; delete i.ll }); return [] } return ['% Incomplete command.'] }, [N('<LINE>', 'X:X:X:X::X/<0-128> [eui-64] | X:X:X:X::X link-local', ifIp6)]), N('enable', 'Enable IPv6 on interface', (s, a, neg) => { ifc(s).forEach(i => i.v6en = !neg); return [] })])] : []),
  N('shutdown', 'Shutdown the selected interface', (s, a, neg) => { const out = []; for (const n of s.ifs) { const i = s.d.cfg.ints[n]; if (i.sh === !neg) continue; i.sh = !neg; out.push(...lmsg(s, n, neg)) } return out }),
  ...(!svi && !lo ? [N('speed', 'Configure speed operation.', null, [...(r ? ['10', '100', '1000'] : ['10', '100']), 'auto'].map(x => N(x, x === 'auto' ? 'Enable AUTO speed configuration' : `Force ${x} Mbps operation`, (s, a, neg) => { ifc(s).forEach(i => i.spd = neg ? 'auto' : x); return [] })))] : []),
  ...(sw && !svi ? [N('switchport', 'Set switching mode characteristics', null, [N('access', 'Set access mode characteristics of the interface', null, [N('vlan', 'Set VLAN when interface is in access mode', (s, a, neg) => { if (neg) { ifc(s).forEach(i => delete i.vlan); return [] } return ['% Incomplete command.'] }, [N('<1-4094>', 'VLAN ID of the VLAN when this port is in access mode', (s, a) => { ifc(s).forEach(i => i.vlan = String(+a[0])); return [] })])]), N('mode', 'Set trunking mode of the interface', null, ['access', 'trunk'].map(x => N(x, x === 'access' ? 'Set trunking mode to ACCESS unconditionally' : 'Set trunking mode to TRUNK unconditionally', (s, a, neg) => { ifc(s).forEach(i => { if (neg || x === 'access') delete i.mode; else i.mode = x }); return [] })))])] : [])
].sort((a, b) => a.w.localeCompare(b.w)) }
function ifIp(s, a) {
  const ip = ip4(a[0]), m = ip4(a[1]), l = m2l(m); if (l < 1) return ['% Inconsistent address and mask'];
  if (l < 31 && (ip === netOf(ip, l) || ip === ((netOf(ip, l) | ~l2m(l)) >>> 0))) return ['% Inconsistent address and mask'];
  for (const n of s.ifs) { // prekrytie s iným rozhraním
    for (const [o, i] of Object.entries(s.d.cfg.ints)) { if (o === n || !i.ip) continue; const oi = ip4(i.ip), ol = m2l(ip4(i.mask)); if (same(4, oi, ip, Math.min(ol, l))) return [`% ${s4(netOf(ip, l))} overlaps with ${o}`] }
    const i = s.d.cfg.ints[n]; i.ip = s4(ip); i.mask = s4(m)
  }
  return []
}
function ifIp6(s, a) {
  const t = a[0].trim(); let m;
  if ((m = /^(\S+)\s+link-local$/i.exec(t))) { const n = ip6(m[1]); if (n === null || !isLL(n)) return ['% Invalid link-local address']; ifc(s).forEach(i => i.ll = s6(n)); return [] }
  if ((m = /^(\S+)(\s+eui-64)?$/i.exec(t))) { const x = p6(m[1]); if (!x || isLL(x.n) || isMC6(x.n)) return ['% Invalid input detected.']; const v = s6(x.n) + '/' + x.l + (m[2] ? ' eui-64' : ''); ifc(s).forEach(i => { i.v6 = (i.v6 || []).filter(y => y.toLowerCase() !== v.toLowerCase()); i.v6.push(v) }); return [] }
  return ['% Invalid input detected.']
}
function T_LINE(s) { const ln = s.lin; return [
  N('do', 'To run exec commands in config mode', null, []), ENDN,
  N('exec-timeout', 'Set the EXEC timeout', (s, a, neg) => { if (neg) { delete s.d.cfg[ln].to; return [] } return ['% Incomplete command.'] }, [N('<0-35791>', 'Timeout in minutes', (s, a) => { s.d.cfg[ln].to = a[0]; return [] }, [N('<0-2147483>', 'Timeout in seconds', (s, a) => { s.d.cfg[ln].to = a[0] + ' ' + a[1]; return [] })])]),
  N('exit', 'Exit from line configuration mode', s => { s.mode = 'conf'; return [] }),
  N('logging', 'Modify message logging facilities', null, [N('synchronous', 'Synchronized message output', (s, a, neg) => { s.d.cfg[ln].sync = !neg; return [] })]),
  N('login', 'Enable password checking', (s, a, neg) => { const L = s.d.cfg[ln]; L.login = neg ? 0 : 1; if (!neg && !L.p) return [`% Login disabled on line ${ln === 'vty' ? 1 : 0}, until 'password' is set`]; return [] }, [N('local', 'Local password checking', (s, a, neg) => { s.d.cfg[ln].login = neg ? 0 : 'local'; return [] })]),
  N('password', 'Set a password', (s, a, neg) => { if (neg) { delete s.d.cfg[ln].p; return [] } return ['% Incomplete command.'] }, [N('<LINE>', 'The UNENCRYPTED (cleartext) line password', (s, a) => { const p = a[0].replace(/^0\s+/, ''); if (!minOk(s, p)) return tooShort(s); s.d.cfg[ln].p = cpw(s, p); return [] })]),
  ...(ln === 'vty' ? [N('transport', 'Define transport protocols for line', null, [N('input', 'Define which protocols to use when connecting to the terminal server', null, [N('<LINE>', 'all | none | ssh | telnet', (s, a, neg) => { const w = a[0].trim().toLowerCase().split(/\s+/); if (!w.every(x => ['all', 'none', 'ssh', 'telnet'].includes(x))) return ['% Invalid input detected.']; s.d.cfg.vty.tr = neg ? 'all' : (w.includes('all') ? 'all' : w.includes('ssh') && w.includes('telnet') ? 'ssh telnet' : w[0]); return [] })])])] : [])
].sort((a, b) => a.w.localeCompare(b.w)) }
// ---------------- show výpisy ----------------
function showBrief(s) {
  const d = s.d, out = ['Interface              IP-Address      OK? Method Status                Protocol '];
  const names = Object.keys(d.cfg.ints).sort((a, b) => ifOrder(a) - ifOrder(b) || a.localeCompare(b, 'en', { numeric: true }));
  for (const n of names) { const i = d.cfg.ints[n], st = status(s.st, d, n); out.push(pad(n, 23) + pad(i.ip || 'unassigned', 16) + 'YES ' + pad(i.ip ? 'manual' : 'unset', 7) + pad(st[0], 22) + st[1] + ' ') }
  return out
}
function showBrief6(s) {
  const d = s.d, out = []; for (const n of Object.keys(d.cfg.ints).sort((a, b) => ifOrder(a) - ifOrder(b))) {
    const st = status(s.st, d, n), a = addrs(d, n); out.push(pad(n, 23) + `[${st[0]}/${st[1]}]`);
    if (a.ll == null) out.push('    unassigned'); else { out.push('    ' + s6(a.ll)); a.a6.forEach(x => out.push('    ' + s6(x.n))) }
  } return out
}
function showInts(s, names) {
  const d = s.d, out = [];
  for (const n of names) {
    const i = d.cfg.ints[n]; if (!i) return ['% Invalid input detected.']; const st = status(s.st, d, n), m = macOf(d, n), a = addrs(d, n);
    out.push(`${n} is ${st[0]}, line protocol is ${st[1]}${st[1] === 'up' && !/^(Vlan|Loop)/.test(n) ? ' (connected)' : ''}`);
    out.push(`  Hardware is ${/^Vlan/.test(n) ? 'CPU Interface' : /^Loop/.test(n) ? 'Loopback' : /^Gig/.test(n) ? (d.t === 'r' ? 'ISR4331-3x1GE' : 'Lance') : 'Lance'}, address is ${m} (bia ${m})`);
    if (i.desc) out.push('  Description: ' + i.desc); if (a.a4[0]) out.push(`  Internet address is ${s4(a.a4[0].n)}/${a.a4[0].l}`);
    const g = /^Gig/.test(n); out.push(`  MTU 1500 bytes, BW ${g ? 1000000 : 100000} Kbit/sec, DLY ${g ? 10 : 100} usec,`, '     reliability 255/255, txload 1/255, rxload 1/255', '  Encapsulation ARPA, loopback not set');
    if (!/^(Vlan|Loop)/.test(n)) out.push(`  ${(i.dup || 'auto') === 'half' ? 'Half' : 'Full'}-duplex, ${i.spd && i.spd !== 'auto' ? i.spd + 'Mb/s' : g ? '1000Mb/s' : '100Mb/s'}, media type is RJ45`);
    out.push('  5 minute input rate 0 bits/sec, 0 packets/sec', '     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored', '     0 output errors, 0 collisions, 0 interface resets')
  } return out
}
function showArp(s) {
  const d = s.d, out = ['Protocol  Address          Age (min)  Hardware Addr   Type   Interface'], C = ctx(s.st);
  for (const e of C.E.filter(e => e.d === d.id && e.up && e.a4.length)) out.push(`Internet  ${pad(s4(e.a4[0].n), 17)}-   ${macOf(d, e.p)}  ARPA   ${e.p}`);
  for (const [k, v] of Object.entries(d.arp)) if (k.startsWith('4:')) out.push(`Internet  ${pad(k.slice(2), 17)}0   ${v.m}  ARPA   ${v.p}`);
  return out
}
function showNb6(s) { const out = ['IPv6 Address                              Age Link-layer Addr State Interface']; for (const [k, v] of Object.entries(s.d.arp)) if (k.startsWith('6:')) out.push(pad(k.slice(2), 42) + pad('0', 4) + pad(v.m, 15) + 'REACH ' + short(v.p)); return out }
function showMac(s) {
  const out = ['          Mac Address Table', '-------------------------------------------', '', 'Vlan    Mac Address       Type        Ports', '----    -----------       --------    -----', ''];
  for (const [m, v] of Object.entries(s.d.mac)) out.push(`${pad(('   ' + v.v).slice(-4), 8)}${pad(m, 18)}DYNAMIC     ${short2(v.p).replace('F', 'Fa').replace('G', 'Gig')}`);
  return out
}
function showVlan(s) {
  const d = s.d, by = {}; MODEL.sw.ports.forEach(p => { if (mode(d, p) === 'trunk') return; const v = vlanOf(d, p); (by[v] = by[v] || []).push(short2(p).replace('F', 'Fa').replace('G', 'Gig')) });
  const out = ['', 'VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
  const vl = [...new Set(['1', ...Object.keys(by), ...Object.keys(d.cfg.ints).filter(n => /^Vlan/.test(n)).map(n => n.slice(4))])].sort((a, b) => a - b);
  for (const v of vl) { const ps = by[v] || [], rows = []; for (let i = 0; i < ps.length; i += 4) rows.push(ps.slice(i, i + 4).join(', ')); const nm = v === '1' ? 'default' : 'VLAN' + v.padStart(4, '0'); out.push(pad(v, 5) + pad(nm, 33) + pad('active', 10) + (rows[0] || '')); rows.slice(1).forEach(r => out.push(' '.repeat(48) + r)) }
  out.push('1002 fddi-default                     active    ', '1003 token-ring-default               active    ', '1004 fddinet-default                  active    ', '1005 trnet-default                    active    ');
  return out
}
function showRoute(s) {
  const d = s.d, C = ctx(s.st), out = ['Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP', '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area', '       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2', '       E1 - OSPF external type 1, E2 - OSPF external type 2, E - EGP', '       i - IS-IS, L1 - IS-IS level-1, L2 - IS-IS level-2, ia - IS-IS inter area', '       * - candidate default, U - per-user static route, o - ODR', '       P - periodic downloaded static route', ''];
  const def = d.cfg.routes.find(r => r.n === '0.0.0.0' && r.m === '0.0.0.0'); out.push(def ? `Gateway of last resort is ${def.h} to network 0.0.0.0` : 'Gateway of last resort is not set', '');
  const R = [];
  for (const e of C.E.filter(e => e.d === d.id && e.up)) for (const a of e.a4) { R.push([netOf(a.n, a.l), a.l, `C        ${s4(netOf(a.n, a.l))}/${a.l} is directly connected, ${e.p}`]); R.push([a.n, 32, `L        ${s4(a.n)}/32 is directly connected, ${e.p}`]) }
  for (const r of d.cfg.routes) { const l = m2l(ip4(r.m)); const ok = ip4(r.h) === null ? C.E.some(e => e.d === d.id && e.up && e.p === r.h) : C.E.some(e => e.d === d.id && e.up && e.a4.some(a => same(4, a.n, ip4(r.h), a.l))); if (!ok) continue; R.push([ip4(r.n), l, `S${l === 0 ? '*' : ' '}    ${r.n}/${l} ${ip4(r.h) === null ? 'is directly connected, ' + r.h : '[1/0] via ' + r.h}`]) }
  R.sort((a, b) => a[0] - b[0] || a[1] - b[1]); R.forEach(r => out.push(r[2])); return out
}
function showRoute6(s) {
  const d = s.d, C = ctx(s.st), R = [];
  for (const e of C.E.filter(e => e.d === d.id && e.up)) for (const a of e.a6) { R.push([`C   ${s6(a.n & m6(a.l))}/${a.l} [0/0]`, `     via ${e.p}, directly connected`]); R.push([`L   ${s6(a.n)}/128 [0/0]`, `     via ${e.p}, receive`]) }
  for (const r of d.cfg.r6) R.push([`S   ${r.p.toUpperCase()} [1/0]`, `     via ${r.h.toUpperCase()}`]);
  R.push(['L   FF00::/8 [0/0]', '     via Null0, receive']);
  return [`IPv6 Routing Table - default - ${R.length} entries`, 'Codes: C - Connected, L - Local, S - Static, U - Per-user Static route', '       B - BGP, R - RIP, H - NHRP, I1 - ISIS L1, I2 - ISIS L2', '       IA - ISIS interarea, IS - ISIS summary, D - EIGRP, EX - EIGRP external', '       ND - ND Default, NDp - ND Prefix, DCE - Destination, NDr - Redirect', '       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2', '       ON1 - OSPF NSSA ext 1, ON2 - OSPF NSSA ext 2', ...R.flat()]
}
function showSsh(s) { const c = s.d.cfg; if (!c.rsa) return ['SSH Disabled - version 1.99', '%Please create RSA keys to enable SSH (and of atleast 768 bits for SSH v2).', 'Authentication timeout: 120 secs; Authentication retries: 3']; return [`SSH Enabled - version ${c.sshv === 2 ? '2.0' : '1.99'}`, 'Authentication timeout: 120 secs; Authentication retries: 3'] }
function showVer(s) {
  const r = isR(s), c = s.d.cfg; return r ? ['Cisco IOS XE Software, Version 16.09.04', 'Cisco IOS Software [Fuji], ISR Software (X86_64_LINUX_IOSD-UNIVERSALK9-M), Version 16.9.4, RELEASE SOFTWARE (fc2)', 'Technical Support: http://www.cisco.com/techsupport', '', `${c.host} uptime is 12 minutes`, 'System image file is "bootflash:isr4300-universalk9.16.09.04.SPA.bin"', '', 'cisco ISR4331/K9 (1RU) processor with 1795999K/6147K bytes of memory.', '3 Gigabit Ethernet interfaces', '32768K bytes of non-volatile configuration memory.', '4194304K bytes of physical memory.', '', 'Configuration register is 0x2102']
    : ['Cisco IOS Software, C2960 Software (C2960-LANBASEK9-M), Version 15.0(2)SE4, RELEASE SOFTWARE (fc1)', 'Technical Support: http://www.cisco.com/techsupport', '', `${c.host} uptime is 12 minutes`, 'System image file is "flash:c2960-lanbasek9-mz.150-2.SE4.bin"', '', 'cisco WS-C2960-24TT-L (PowerPC405) processor with 65536K bytes of memory.', '24 FastEthernet interfaces', '2 Gigabit Ethernet interfaces', '64K bytes of flash-simulated non-volatile configuration memory.', `Base ethernet MAC Address       : ${macOf(s.d, 'FastEthernet0/1')}`, 'Model number                    : WS-C2960-24TT-L', '', 'Configuration register is 0xF']
}
function iosPing(s, target) {
  const t = parseAny(target); if (!t) return s.d.cfg.lookup ? [`Translating "${target}"...domain server (255.255.255.255)`, { t: '% Unrecognized host or address, or protocol not running.', w: 900 }] : ['% Unrecognized host or address, or protocol not running.'];
  const p = ping(s.st, s.d.id, target, 5); const out = ['Type escape sequence to abort.', `Sending 5, 100-byte ICMP Echos to ${astr(t.f, t.n)}, timeout is 2 seconds:`];
  if (p.r1.res === '.' && p.r1.why === 'noroute' && p.r1.path.length === 0 && false) return out;
  out.push({ t: '', marks: p.marks, w: 0 });
  const k = p.marks.filter(x => x === '!').length; out.push(`Success rate is ${k * 20} percent (${k}/5)${k ? ', round-trip min/avg/max = 0/0/1 ms' : ''}`);
  s.st.ev = { from: s.d.id, ok: p.ok, path: p.r1.path.map(h => [h.d, h.eg.p, h.T.d, h.T.p]), t: Date.now() };
  return out
}
function iosTrace(s, target) {
  const t = parseAny(target); if (!t) return ['% Unrecognized host or address, or protocol not running.'];
  const r = trace(s.st, s.d.id, target), out = ['Type escape sequence to abort.', `Tracing the route to ${astr(t.f, t.n)}`, 'VRF info: (vrf in name/id, vrf out name/id)'];
  r.hops.forEach((h, i) => out.push({ t: `  ${i + 1} ${h ? h + ' 0 msec 0 msec 0 msec' : '*    *    *'}`, w: 250 }));
  if (!r.ok) for (let i = r.hops.length; i < r.hops.length + 3; i++) out.push({ t: `  ${i + 1}  *    *    *`, w: 400 });
  return out
}

// ---------------- PC príkazový riadok ----------------
const PCHELP = ['Available Commands:', '?            Display the list of available commands', 'arp          Display the arp table', 'cls          Clear screen', 'ipconfig     Display network configuration (ipconfig /all)', 'ipv6config   Display IPv6 network configuration', 'netstat      Displays protocol statistics', 'ping         Send echo messages', 'ssh          Ssh client (ssh -l username ip)', 'telnet       Telnet client', 'tracert      Trace route to destination'];
function hostExec(s, raw) {
  if (s.rem) { const r = s.rem; const out = exec(r, raw); if (r.closed) { s.rem = null; return [...out, '', `[Connection to ${r.ip} closed by foreign host]`] } return out }
  if (s.ask) { const a = s.ask; s.ask = null; return a.fn(raw) || [] }
  const line = raw.trim(); if (!line) return []; s.hist.push(line); if (s.hist.length > 30) s.hist.shift();
  const w = line.split(/\s+/), c = w[0].toLowerCase(), d = s.d, cf = d.cfg;
  if (c === '?' || c === 'help') return PCHELP;
  if (c === 'cls') return [{ cls: 1 }];
  if (c === 'ipconfig' || c === 'ipv6config') {
    used(s, w[1] && w[1].toLowerCase() === '/all' ? 'ipconfig /all' : 'ipconfig');
    const a = addrs(d, 'FastEthernet0'), all = w[1] && w[1].toLowerCase() === '/all', out = ['', 'FastEthernet0 Connection:(default port)', ''];
    if (all) out.push(`   Physical Address................: ${winMac(macOf(d, 'FastEthernet0'))}`);
    out.push('   Connection-specific DNS Suffix..: ', `   Link-local IPv6 Address.........: ${s6(a.ll)}`, `   IPv6 Address....................: ${a.a6[0] ? s6(a.a6[0].n) : '::'}`, `   IPv4 Address....................: ${cf.ip && ip4(cf.ip) !== null ? cf.ip : '0.0.0.0'}`, `   Subnet Mask.....................: ${cf.mask || '0.0.0.0'}`, `   Default Gateway.................: ${cf.gw6 || '::'}`, `                                     ${cf.gw || '0.0.0.0'}`);
    if (all) out.push(`   DNS Servers.....................: ${cf.dns || '0.0.0.0'}`);
    return [...out, '']
  }
  if (c === 'arp') { used(s, 'arp -a'); if (w[1] && w[1].toLowerCase() === '-d') { d.arp = {}; return [] } const e = Object.entries(d.arp).filter(([k]) => k.startsWith('4:')); if (!e.length) return ['No ARP Entries Found']; return ['  Internet Address      Physical Address      Type', ...e.map(([k, v]) => '  ' + pad(k.slice(2), 22) + pad(v.m, 22) + 'dynamic')] }
  if (c === 'netstat') return ['', 'Active Connections', '', '  Proto  Local Address          Foreign Address        State'];
  if (c === 'ping') {
    used(s, 'ping'); const tg = w.slice(1).find(x => !/^-/.test(x)); if (!tg) return ['Usage: ping [-n count] target_name'];
    const t = parseAny(tg); if (!t) return ['Ping request could not find host ' + tg + '. Please check the name and try again.'];
    const p = ping(s.st, d.id, tg, 4), dst = astr(t.f, t.n), out = ['', `Pinging ${dst} with 32 bytes of data:`, ''];
    let rec = 0, lost = 0;
    p.marks.forEach((mk, i) => {
      let tx; if (mk === '!') { rec++; const ttl = (isHost(p.dstDev.t) ? 128 : 255) - p.r1.path.filter(h => devById(s.st, h.d).t === 'r' && h !== p.r1.path[0]).length; tx = `Reply from ${dst}: bytes=32 time<1ms TTL=${t.f === 6 ? '' : ttl}`.replace('TTL=', t.f === 6 ? '' : 'TTL=').replace(/ $/, '') }
      else if (mk === 'H') { rec++; tx = `Reply from ${astr(t.f, p.src != null ? p.src : 0)}: Destination host unreachable.` }
      else if (mk === 'U') { rec++; tx = `Reply from ${p.hopIp || '0.0.0.0'}: Destination host unreachable.` }
      else if (mk === 'gf') { lost++; tx = 'PING: transmit failed. General failure. ' }
      else { lost++; tx = 'Request timed out.' }
      out.push({ t: tx, w: mk === '.' ? 1000 : 300 })
    });
    out.push('', `Ping statistics for ${dst}:`, `    Packets: Sent = 4, Received = ${rec}, Lost = ${lost} (${lost * 25}% loss),`);
    if (p.ok) out.push('Approximate round trip times in milli-seconds:', '    Minimum = 0ms, Maximum = 1ms, Average = 0ms');
    s.st.ev = { from: d.id, ok: p.ok, path: p.r1.path.map(h => [h.d, h.eg.p, h.T.d, h.T.p]), t: Date.now() };
    return [...out, '']
  }
  if (c === 'tracert') {
    used(s, 'tracert'); const tg = w[1]; if (!tg) return ['Usage: tracert target_name']; const t = parseAny(tg); if (!t) return ['Unable to resolve target system name ' + tg + '.'];
    const r = trace(s.st, d.id, tg), out = ['', `Tracing route to ${astr(t.f, t.n)} over a maximum of 30 hops: `, ''];
    r.hops.forEach((h, i) => out.push({ t: `  ${pad(i + 1, 3)} ${h ? '0 ms      0 ms      0 ms      ' + h : '*         *         *         Request timed out.'}`, w: 300 }));
    if (!r.ok) for (let i = r.hops.length; i < r.hops.length + 3; i++) out.push({ t: `  ${pad(i + 1, 3)} *         *         *         Request timed out.`, w: 700 });
    out.push('', 'Trace complete.'); return out
  }
  if (c === 'ssh' || c === 'telnet') {
    used(s, c); let user = null, ip;
    if (c === 'ssh') { const k = w.findIndex(x => x === '-l'); if (k < 0 || !w[k + 1] || !w[k + 2]) return ['', 'Usage: SSH -l username target']; user = w[k + 1]; ip = w[k + 2] } else { ip = w[1]; if (!ip) return ['Usage: telnet target'] }
    const t = parseAny(ip); if (!t) return [`% Unknown command or computer name, or unable to find computer address`];
    const out = [c === 'ssh' ? '' : `Trying ${ip} ...`];
    const p = ping(s.st, d.id, ip, 1); if (!p.ok || !p.dstDev || !isIOS(p.dstDev.t)) return [...out, { t: '% Connection timed out; remote host not responding', w: 1500 }];
    const D = p.dstDev, vc = D.cfg.vty, tr = vc.tr || 'all';
    if (c === 'ssh') {
      if (!D.cfg.rsa || !(tr === 'all' || tr.includes('ssh'))) return [...out, '% Connection refused by remote host'];
      if (vc.login !== 'local') return [...out, '% Connection refused by remote host'];
      const r = newSession(s.st, D, 'vty'); r.ip = ip; r.mode = 'idle';
      ask(s, 'Password: ', true, v => { const u = D.cfg.users[user]; if (!u || u.p !== v) return ['% Login invalid', '', '[Connection to ' + ip + ' closed by foreign host]']; r.mode = 'user'; r.user = user; s.rem = r; s.st.sshOk = s.st.sshOk || {}; s.st.sshOk[D.n] = 1; return D.cfg.motd ? ['', ...D.cfg.motd.split('\n'), ''] : [''] });
      return out
    }
    if (!(tr === 'all' || tr.includes('telnet'))) return [...out, '% Connection refused by remote host'];
    const r = newSession(s.st, D, 'vty'); r.ip = ip; const o2 = [{ t: `Open`, w: 400 }, ...login(r)]; if (r.closed) return [...out, ...o2, '', `[Connection to ${ip} closed by foreign host]`];
    s.rem = r; s.st.telOk = s.st.telOk || {}; s.st.telOk[D.n] = 1; return [...out, ...o2]
  }
  return ['Invalid Command.']
}

// ---------------- verejné API ----------------
return { doReload, bootLines, ip4, s4, ip6, s6, m2l, l2m, p6, parseAny, hostOk, MODEL, isIOS, isHost, newDev, iosDef, hostDef, macOf, eui, devById, devByName, linkOf, peerOf, phyUp, adminUp, status, addrs, ping, trace, runCfg, cfgEq, normIf, newSession, start, exec, prompt, complete, clone, short, t7, ctx }
})();
if (typeof module !== 'undefined') module.exports = NET;
