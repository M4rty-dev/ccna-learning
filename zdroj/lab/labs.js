/* CCNA Lab – laby (topológie, úlohy, kontroly) a krátke cvičenia v konzole */
const LABDATA = (() => {
'use strict';
const D = (st, n) => NET.devByName(st, n);
const C = (st, n) => (D(st, n) || {}).cfg || {};
const I = (st, n, i) => (C(st, n).ints || {})[i] || {};
const up = (st, n, i) => { const d = D(st, n); return !!d && NET.status(st, d, i)[1] === 'up' };
const saved = (st, n) => { const d = D(st, n); return !!d && !!d.start && NET.cfgEq(d.start, d.cfg) };
const used = (st, n, re) => ((st.used || {})[n] || []).some(x => re.test(x));
const ping = (st, from, ip) => { const c = NET.clone(st); const d = NET.devByName(c, from); if (!d) return false; const r = NET.ping(c, d.id, ip, 1); return !!(r && r.ok) };
const pcIs = (st, n, ip, mask, gw) => { const c = C(st, n); return c.ip === ip && c.mask === mask && (gw === undefined || c.gw === gw) };
const ifIs = (st, n, i, ip, mask) => { const x = I(st, n, i); return x.ip === ip && x.mask === mask };
const pwIs = (o, p) => !!o && (p ? o.p === p : !!o.p);
const has6 = (st, n, i, a) => (I(st, n, i).v6 || []).some(x => NET.p6(x) && NET.p6(a) && NET.p6(x).n === NET.p6(a).n && NET.p6(x).l === NET.p6(a).l);
const ll = (st, n, i, a) => { const x = I(st, n, i).ll; return !!x && NET.ip6(x) === NET.ip6(a) };

// topológia: zariadenia [meno, typ, x, y, konfig] + káble [A, portA, B, portB]
function topo(devs, links) {
  const st = { devs: [], links: [], used: {} };
  for (const [n, t, x, y, f] of devs) { const d = NET.newDev(t, n, x, y, n); if (f) f(d.cfg, d); st.devs.push(d) }
  for (const [a, pa, b, pb] of links) st.links.push({ a: [a, pa], b: [b, pb] });
  return st
}
const G0 = 'GigabitEthernet0/0/0', G1 = 'GigabitEthernet0/0/1', G2 = 'GigabitEthernet0/0/2', F0 = 'FastEthernet0', SG1 = 'GigabitEthernet0/1';
const pc = (ip, mask, gw) => c => Object.assign(c, { ip, mask, gw });
const rIf = (i, ip, mask, extra) => c => { Object.assign(c.ints[i], { ip, mask, sh: false }, extra || {}) };
const all = (...f) => (c, d) => f.forEach(x => x(c, d));
const host = h => c => { c.host = h };
const saveNow = () => (c, d) => { d.start = NET.clone(d.cfg) };
const twoLan = (rf, p1, p2) => topo([['R1', 'r', 180, 38, rf], ['S1', 'sw', 75, 115], ['S2', 'sw', 285, 115], ['PC1', 'pc', 75, 200, p1], ['PC2', 'pc', 285, 200, p2]],
  [['R1', G0, 'S1', SG1], ['R1', G1, 'S2', SG1], ['S1', 'FastEthernet0/1', 'PC1', F0], ['S2', 'FastEthernet0/1', 'PC2', F0]]);

const LABS = [
{ id: 'sw-zaklad', m: 2, lvl: 1, min: 10, t: 'Základné zabezpečenie switchu', sel: 'S1',
  intro: 'Nový switch nemá žiadne heslá – ktokoľvek s konzolovým káblom sa dostane k celej konfigurácii. Nastav mu meno, heslá, banner a ulož to.',
  build: () => topo([['S1', 'sw', 180, 70], ['PC1', 'pc', 180, 190]], [['S1', 'FastEthernet0/1', 'PC1', F0]]),
  tasks: [
    ['Nastav switchu názov S1', st => C(st, 'S1').host === 'S1'],
    ['Šifrované heslo do privilegovaného režimu: class', st => C(st, 'S1').es === 'class'],
    ['Heslo na konzolu cisco a zapnuté prihlasovanie', st => pwIs(C(st, 'S1').con.p, 'cisco') && C(st, 'S1').con.login === 1],
    ['Heslo na VTY linky 0–15 cisco a zapnuté prihlasovanie', st => pwIs(C(st, 'S1').vty.p, 'cisco') && C(st, 'S1').vty.login === 1],
    ['Zašifruj všetky heslá v konfigurácii', st => !!C(st, 'S1').spe && !!(C(st, 'S1').con.p || {}).e],
    ['Nastav banner MOTD s upozornením', st => !!(C(st, 'S1').motd || '').trim()],
    ['Ulož konfiguráciu do NVRAM', st => saved(st, 'S1') && C(st, 'S1').host === 'S1']],
  sol: ['enable', 'configure terminal', 'hostname S1', 'enable secret class', 'line console 0', ' password cisco', ' login', ' exit', 'line vty 0 15', ' password cisco', ' login', ' exit', 'service password-encryption', 'banner motd #Len pre opravnenych!#', 'end', 'copy running-config startup-config'],
  tip: 'Po uložení skús „reload“ alebo vypni a zapni switch na paneli – uvidíš, že sa konfigurácia zachovala a konzola pýta heslo.' },

{ id: 'sw-ip', m: 2, lvl: 1, min: 10, t: 'IP adresy – PC a switch', sel: 'PC1',
  intro: 'Dva počítače a switch v sieti 192.168.10.0/24. Nastav adresy počítačom (záložka IP konfigurácia), switchu daj adresu na rozhraní VLAN 1, aby sa dal spravovať na diaľku, a over to pingom.',
  build: () => topo([['S1', 'sw', 180, 70, host('S1')], ['PC1', 'pc', 80, 190], ['PC2', 'pc', 280, 190]], [['S1', 'FastEthernet0/1', 'PC1', F0], ['S1', 'FastEthernet0/2', 'PC2', F0]]),
  tasks: [
    ['PC1: IP 192.168.10.11, maska 255.255.255.0, brána 192.168.10.1', st => pcIs(st, 'PC1', '192.168.10.11', '255.255.255.0', '192.168.10.1')],
    ['PC2: IP 192.168.10.12, maska 255.255.255.0, brána 192.168.10.1', st => pcIs(st, 'PC2', '192.168.10.12', '255.255.255.0', '192.168.10.1')],
    ['S1: rozhranie VLAN 1 má 192.168.10.2/24 a je zapnuté', st => ifIs(st, 'S1', 'Vlan1', '192.168.10.2', '255.255.255.0') && !I(st, 'S1', 'Vlan1').sh],
    ['S1: predvolená brána 192.168.10.1', st => C(st, 'S1').gw === '192.168.10.1'],
    ['PC1 úspešne pingne PC2', st => ping(st, 'PC1', '192.168.10.12') && used(st, 'PC1', /^ping/)],
    ['PC1 úspešne pingne switch S1', st => ping(st, 'PC1', '192.168.10.2')],
    ['Ulož konfiguráciu switchu', st => saved(st, 'S1') && !!I(st, 'S1', 'Vlan1').ip]],
  sol: ['PC1 → IP konfigurácia: 192.168.10.11 / 255.255.255.0 / 192.168.10.1', 'PC2 → IP konfigurácia: 192.168.10.12 / 255.255.255.0 / 192.168.10.1', 'S1: enable', 'configure terminal', 'interface vlan 1', ' ip address 192.168.10.2 255.255.255.0', ' no shutdown', ' exit', 'ip default-gateway 192.168.10.1', 'end', 'copy running-config startup-config', 'PC1 → Príkazový riadok: ping 192.168.10.12 a ping 192.168.10.2'] },

{ id: 'r-zaklad', m: 10, lvl: 2, min: 15, t: 'Základná konfigurácia routra', sel: 'R1',
  intro: 'Router spája dve LAN siete. Počítače už majú adresy aj bránu – rozhrania routra sú však bez adries a vypnuté. Rozbehaj komunikáciu medzi sieťami.',
  build: () => twoLan(null, pc('192.168.1.10', '255.255.255.0', '192.168.1.1'), pc('192.168.2.10', '255.255.255.0', '192.168.2.1')),
  tasks: [
    ['Nastav routru názov R1', st => C(st, 'R1').host === 'R1'],
    ['Šifrované heslo do privilegovaného režimu: class', st => C(st, 'R1').es === 'class'],
    ['Heslo na konzolu cisco a prihlasovanie', st => pwIs(C(st, 'R1').con.p, 'cisco') && !!C(st, 'R1').con.login],
    ['G0/0/0: 192.168.1.1/24 a zapnuté', st => ifIs(st, 'R1', G0, '192.168.1.1', '255.255.255.0') && up(st, 'R1', G0)],
    ['G0/0/1: 192.168.2.1/24 a zapnuté', st => ifIs(st, 'R1', G1, '192.168.2.1', '255.255.255.0') && up(st, 'R1', G1)],
    ['Popis (description) na oboch rozhraniach', st => !!I(st, 'R1', G0).desc && !!I(st, 'R1', G1).desc],
    ['PC1 úspešne pingne PC2 (cez router)', st => ping(st, 'PC1', '192.168.2.10') && used(st, 'PC1', /^ping/)],
    ['Ulož konfiguráciu routra', st => saved(st, 'R1') && !!I(st, 'R1', G0).ip]],
  sol: ['enable', 'configure terminal', 'hostname R1', 'enable secret class', 'line console 0', ' password cisco', ' login', ' exit', 'interface g0/0/0', ' description LAN 1', ' ip address 192.168.1.1 255.255.255.0', ' no shutdown', 'interface g0/0/1', ' description LAN 2', ' ip address 192.168.2.1 255.255.255.0', ' no shutdown', ' end', 'copy running-config startup-config', 'PC1: ping 192.168.2.10'],
  tip: 'Skús „show ip interface brief“ a „show ip route“ pred a po zapnutí rozhraní. Prvý ping často stratí jeden paket – router sa práve učí MAC adresu cez ARP.' },

{ id: 'arp', m: 9, lvl: 1, min: 8, t: 'ARP a MAC tabuľky v praxi', sel: 'PC1',
  intro: 'Sieť už funguje. Pozri sa, ako sa zariadenia učia MAC adresy: najprv prázdne tabuľky, potom ping, a znova tabuľky. Switch sa učí MAC adresy podľa zdroja rámcov, PC a router cez ARP.',
  build: () => twoLan(all(host('R1'), rIf(G0, '192.168.1.1', '255.255.255.0'), rIf(G1, '192.168.2.1', '255.255.255.0'), saveNow()), pc('192.168.1.10', '255.255.255.0', '192.168.1.1'), pc('192.168.2.10', '255.255.255.0', '192.168.2.1')),
  tasks: [
    ['PC1: pozri ARP tabuľku (arp -a)', st => used(st, 'PC1', /^arp/)],
    ['PC1: pingni PC2 (192.168.2.10)', st => used(st, 'PC1', /^ping/) && ping(st, 'PC1', '192.168.2.10')],
    ['PC1: v ARP tabuľke je už MAC adresa brány 192.168.1.1', st => !!(D(st, 'PC1').arp || {})['4:192.168.1.1']],
    ['S1: zobraz MAC tabuľku (show mac address-table)', st => used(st, 'S1', /^show mac/)],
    ['S1 sa naučil aspoň 2 MAC adresy', st => Object.keys(D(st, 'S1').mac || {}).length >= 2],
    ['R1: zobraz ARP tabuľku (show arp alebo show ip arp)', st => used(st, 'R1', /^show (ip )?arp/)]],
  sol: ['PC1: arp -a', 'PC1: ping 192.168.2.10', 'PC1: arp -a', 'S1: enable', 'S1: show mac address-table', 'R1: enable', 'R1: show arp'],
  tip: 'PC si ARP-om nezisťuje MAC adresu PC2 – pozná len MAC brány. Paket do inej siete vždy ide na MAC adresu brány.' },

{ id: 'chyby', m: 10, lvl: 2, min: 15, t: 'Hľadanie chýb – prečo nejde ping?', sel: 'PC1',
  intro: 'Niekto túto sieť nakonfiguroval zle – PC1 a PC2 sa nevedia spojiť. V sieti sú 3 chyby. Nájdi ich pomocou ipconfig, ping, show ip interface brief a oprav ich.',
  build: () => twoLan(all(host('R1'), rIf(G0, '192.168.1.1', '255.255.255.0'), rIf(G1, '192.168.2.1', '255.255.255.0', { sh: true }), saveNow()), pc('192.168.1.10', '255.255.255.0', '192.168.1.254'), pc('192.168.2.10', '255.255.0.0', '192.168.2.1')),
  tasks: [
    ['PC1 pingne druhé rozhranie routra 192.168.2.1', st => ping(st, 'PC1', '192.168.2.1')],
    ['PC2 pingne PC1', st => ping(st, 'PC2', '192.168.1.10')],
    ['PC1 pingne PC2', st => ping(st, 'PC1', '192.168.2.10') && used(st, 'PC1', /^ping/)],
    ['Opravená konfigurácia routra je uložená', st => saved(st, 'R1') && !I(st, 'R1', G1).sh]],
  sol: ['Chyba 1: PC1 má zlú bránu 192.168.1.254 → oprav na 192.168.1.1', 'Chyba 2: R1 G0/0/1 je vypnuté → interface g0/0/1, no shutdown', 'Chyba 3: PC2 má masku 255.255.0.0 → myslí si, že PC1 je v jeho sieti a hľadá ho ARP-om; oprav na 255.255.255.0', 'R1: copy running-config startup-config'],
  tip: 'Postupuj od seba: ipconfig → ping na bránu → ping za bránu. Kde to prestane fungovať, tam je problém.' },

{ id: 'ipv6', m: 12, lvl: 2, min: 15, t: 'IPv6 na routri a počítačoch', sel: 'R1',
  intro: 'Rovnaká sieť, ale teraz IPv6. Zapni na routri smerovanie IPv6, nastav globálne aj link-local adresy a počítačom daj IPv6 adresy s bránou FE80::1.',
  build: () => twoLan(host('R1'), pc('', '', ''), pc('', '', '')),
  tasks: [
    ['R1: zapni smerovanie IPv6 (ipv6 unicast-routing)', st => !!C(st, 'R1').v6r],
    ['R1 G0/0/0: 2001:DB8:ACAD:1::1/64 a link-local FE80::1', st => has6(st, 'R1', G0, '2001:db8:acad:1::1/64') && ll(st, 'R1', G0, 'fe80::1') && up(st, 'R1', G0)],
    ['R1 G0/0/1: 2001:DB8:ACAD:2::1/64 a link-local FE80::1', st => has6(st, 'R1', G1, '2001:db8:acad:2::1/64') && ll(st, 'R1', G1, 'fe80::1') && up(st, 'R1', G1)],
    ['PC1: 2001:DB8:ACAD:1::10/64, brána FE80::1', st => NET.ip6(C(st, 'PC1').ip6) === NET.ip6('2001:db8:acad:1::10') && +C(st, 'PC1').len6 === 64 && NET.ip6(C(st, 'PC1').gw6) === NET.ip6('fe80::1')],
    ['PC2: 2001:DB8:ACAD:2::10/64, brána FE80::1', st => NET.ip6(C(st, 'PC2').ip6) === NET.ip6('2001:db8:acad:2::10') && +C(st, 'PC2').len6 === 64 && NET.ip6(C(st, 'PC2').gw6) === NET.ip6('fe80::1')],
    ['PC1 pingne PC2 cez IPv6', st => ping(st, 'PC1', '2001:db8:acad:2::10') && used(st, 'PC1', /^ping/)],
    ['Ulož konfiguráciu routra', st => saved(st, 'R1') && !!C(st, 'R1').v6r]],
  sol: ['enable', 'configure terminal', 'hostname R1', 'ipv6 unicast-routing', 'interface g0/0/0', ' ipv6 address 2001:db8:acad:1::1/64', ' ipv6 address fe80::1 link-local', ' no shutdown', 'interface g0/0/1', ' ipv6 address 2001:db8:acad:2::1/64', ' ipv6 address fe80::1 link-local', ' no shutdown', ' end', 'copy running-config startup-config', 'PC1/PC2 → IP konfigurácia: IPv6 adresa, prefix 64, brána FE80::1', 'PC1: ping 2001:db8:acad:2::10'],
  tip: 'Rovnaká link-local adresa FE80::1 na oboch rozhraniach nevadí – link-local platí len na jednej linke. Pozri „show ipv6 interface brief“ a „show ipv6 route“.' },

{ id: 'trace', m: 13, lvl: 1, min: 8, t: 'Ping a traceroute cez dva routre', sel: 'PC1',
  intro: 'Sieť s dvoma routrami už funguje. Over spojenie pingom a pozri sa traceroutom, cez ktoré routre paket ide. Potom R2 vypni na paneli a pozri, kde sa trasa zastaví.',
  build: () => topo([['R1', 'r', 110, 45, all(host('R1'), rIf(G0, '192.168.1.1', '255.255.255.0'), rIf(G2, '10.0.0.1', '255.255.255.252'), c => { c.routes.push({ n: '0.0.0.0', m: '0.0.0.0', h: '10.0.0.2' }) }, saveNow())],
    ['R2', 'r', 250, 45, all(host('R2'), rIf(G0, '192.168.2.1', '255.255.255.0'), rIf(G2, '10.0.0.2', '255.255.255.252'), c => { c.routes.push({ n: '0.0.0.0', m: '0.0.0.0', h: '10.0.0.1' }) }, saveNow())],
    ['PC1', 'pc', 60, 190, pc('192.168.1.10', '255.255.255.0', '192.168.1.1')], ['PC2', 'pc', 300, 190, pc('192.168.2.10', '255.255.255.0', '192.168.2.1')]],
    [['R1', G2, 'R2', G2], ['R1', G0, 'PC1', F0], ['R2', G0, 'PC2', F0]]),
  tasks: [
    ['PC1: ping na PC2 (192.168.2.10)', st => used(st, 'PC1', /^ping/)],
    ['PC1: tracert na PC2 – uvidíš 3 skoky', st => used(st, 'PC1', /^tracert/)],
    ['R1: traceroute na PC2', st => used(st, 'R1', /^traceroute/)],
    ['R1: pozri smerovaciu tabuľku (show ip route)', st => used(st, 'R1', /^show ip route/)],
    ['Vypni R2 na paneli a znova spusti tracert z PC1', st => !!st.tr2],
    ['Zapni R2 a over, že PC1 opäť pingne PC2', st => ping(st, 'PC1', '192.168.2.10') && !!st.tr3]],
  sol: ['PC1: ping 192.168.2.10', 'PC1: tracert 192.168.2.10', 'R1: enable → traceroute 192.168.2.10', 'R1: show ip route', 'R2 → Panel → Vypnúť; PC1: tracert 192.168.2.10', 'R2 → Panel → Zapnúť (počkaj na štart); PC1: ping 192.168.2.10'],
  hook: (st, n, cmd) => { const off = (D(st, 'R2') || {}).off; if (n === 'PC1' && /^tracert/.test(cmd) && off) st.tr2 = 1; if (n === 'PC1' && /^ping/.test(cmd) && !off && st.tr2) st.tr3 = 1 },
  tip: 'Konfigurácia R2 bola uložená, preto po zapnutí funguje ďalej. „S*“ v show ip route je predvolená trasa.' },

{ id: 'ssh', m: 16, lvl: 3, min: 15, t: 'Bezpečný vzdialený prístup – SSH', sel: 'R1',
  intro: 'Telnet posiela heslá ako čistý text. Nastav na routri SSH, povoľ na VTY linkách len SSH s lokálnym účtom a prihlás sa z PC1.',
  build: () => topo([['R1', 'r', 180, 45, all(rIf(G0, '192.168.1.1', '255.255.255.0'))], ['S1', 'sw', 180, 120, host('S1')], ['PC1', 'pc', 180, 200, pc('192.168.1.10', '255.255.255.0', '192.168.1.1')]],
    [['R1', G0, 'S1', SG1], ['S1', 'FastEthernet0/1', 'PC1', F0]]),
  tasks: [
    ['Názov routra R1 a doména ccna.sk', st => C(st, 'R1').host === 'R1' && C(st, 'R1').dom === 'ccna.sk'],
    ['Šifrované heslo do privilegovaného režimu (enable secret)', st => !!C(st, 'R1').es],
    ['Lokálny používateľ admin so šifrovaným heslom (secret)', st => !!(C(st, 'R1').users.admin || {}).s],
    ['RSA kľúče s dĺžkou aspoň 1024 bitov', st => C(st, 'R1').rsa >= 1024],
    ['SSH verzie 2', st => C(st, 'R1').sshv === 2],
    ['VTY: login local a transport input ssh', st => C(st, 'R1').vty.login === 'local' && C(st, 'R1').vty.tr === 'ssh'],
    ['Prihlás sa z PC1: ssh -l admin 192.168.1.1', st => !!(st.sshOk || {}).R1],
    ['Ulož konfiguráciu', st => saved(st, 'R1') && C(st, 'R1').rsa >= 1024]],
  sol: ['enable', 'configure terminal', 'hostname R1', 'ip domain-name ccna.sk', 'enable secret class', 'username admin secret Cisco123', 'crypto key generate rsa', '1024', 'ip ssh version 2', 'line vty 0 15', ' login local', ' transport input ssh', ' end', 'copy running-config startup-config', 'PC1: ssh -l admin 192.168.1.1 (heslo Cisco123)'],
  tip: 'Skús z PC1 aj „telnet 192.168.1.1“ – spojenie bude odmietnuté, lebo VTY povoľuje len SSH.' },

{ id: 'sw-bezp', m: 16, lvl: 2, min: 12, t: 'Zabezpečenie switchu – pokročilé', sel: 'S1',
  intro: 'Switch je zapojený len s jedným počítačom na Fa0/1. Sprísni heslá, vypni nepoužívané porty a zapni ochranu proti hádaniu hesiel.',
  build: () => topo([['S1', 'sw', 180, 70, host('S1')], ['PC1', 'pc', 180, 190, pc('192.168.1.10', '255.255.255.0', '')]], [['S1', 'FastEthernet0/1', 'PC1', F0]]),
  tasks: [
    ['Minimálna dĺžka hesiel 8 znakov', st => C(st, 'S1').minlen >= 8],
    ['enable secret s aspoň 8 znakmi', st => (C(st, 'S1').es || '').length >= 8],
    ['Šifrovanie hesiel (service password-encryption)', st => !!C(st, 'S1').spe],
    ['Vypni preklad neznámych príkazov (no ip domain-lookup)', st => C(st, 'S1').lookup === false],
    ['Konzola: exec-timeout a logging synchronous', st => !!C(st, 'S1').con.to && !!C(st, 'S1').con.sync],
    ['Ochrana proti hádaniu hesiel (login block-for)', st => !!C(st, 'S1').block],
    ['Vypni nepoužívané porty Fa0/2–24 a G0/1–2', st => NET.MODEL.sw.ports.filter(p => p !== 'FastEthernet0/1').every(p => I(st, 'S1', p).sh)],
    ['Port Fa0/1 k PC1 ostáva zapnutý', st => up(st, 'S1', 'FastEthernet0/1')],
    ['Ulož konfiguráciu', st => saved(st, 'S1') && C(st, 'S1').minlen >= 8]],
  sol: ['enable', 'configure terminal', 'security passwords min-length 8', 'enable secret Trieda123', 'service password-encryption', 'no ip domain-lookup', 'line console 0', ' exec-timeout 5 0', ' logging synchronous', ' exit', 'login block-for 120 attempts 3 within 60', 'interface range f0/2 - 24', ' shutdown', 'interface range g0/1 - 2', ' shutdown', ' end', 'copy running-config startup-config'],
  tip: 'Pozri sa na panel switcha – vypnuté porty zhasnú. Krátke heslo po nastavení min-length switch odmietne.' },

{ id: 'trasy', m: 17, lvl: 3, min: 15, t: 'Dva routre a predvolené trasy', sel: 'R1', bonus: 1,
  intro: 'Dve pobočky spojené linkou 10.0.0.0/30. LAN rozhrania sú hotové, chýba prepojenie a smerovanie. Router pozná len priamo pripojené siete – vzdialenú sieť mu musíš ukázať trasou.',
  build: () => topo([['R1', 'r', 110, 45, all(host('R1'), rIf(G0, '192.168.1.1', '255.255.255.0'))], ['R2', 'r', 250, 45, all(host('R2'), rIf(G0, '192.168.2.1', '255.255.255.0'))],
    ['PC1', 'pc', 60, 190, pc('192.168.1.10', '255.255.255.0', '192.168.1.1')], ['PC2', 'pc', 300, 190, pc('192.168.2.10', '255.255.255.0', '192.168.2.1')]],
    [['R1', G2, 'R2', G2], ['R1', G0, 'PC1', F0], ['R2', G0, 'PC2', F0]]),
  tasks: [
    ['R1 G0/0/2: 10.0.0.1/30 a zapnuté', st => ifIs(st, 'R1', G2, '10.0.0.1', '255.255.255.252') && !I(st, 'R1', G2).sh],
    ['R2 G0/0/2: 10.0.0.2/30 a zapnuté', st => ifIs(st, 'R2', G2, '10.0.0.2', '255.255.255.252') && !I(st, 'R2', G2).sh],
    ['R1 pingne R2 (10.0.0.2)', st => ping(st, 'R1', '10.0.0.2')],
    ['R1: trasa do 192.168.2.0/24 alebo predvolená trasa cez 10.0.0.2', st => C(st, 'R1').routes.some(r => r.h === '10.0.0.2' && (r.n === '0.0.0.0' || r.n === '192.168.2.0'))],
    ['R2: trasa do 192.168.1.0/24 alebo predvolená trasa cez 10.0.0.1', st => C(st, 'R2').routes.some(r => r.h === '10.0.0.1' && (r.n === '0.0.0.0' || r.n === '192.168.1.0'))],
    ['PC1 pingne PC2', st => ping(st, 'PC1', '192.168.2.10') && used(st, 'PC1', /^ping/)],
    ['Ulož konfiguráciu na oboch routroch', st => saved(st, 'R1') && saved(st, 'R2') && !!I(st, 'R1', G2).ip]],
  sol: ['R1: enable', 'configure terminal', 'interface g0/0/2', ' ip address 10.0.0.1 255.255.255.252', ' no shutdown', ' exit', 'ip route 0.0.0.0 0.0.0.0 10.0.0.2', 'end', 'copy running-config startup-config', 'R2: rovnako s 10.0.0.2 a ip route 0.0.0.0 0.0.0.0 10.0.0.1', 'PC1: ping 192.168.2.10'],
  tip: 'Statické trasy sú hlavne učivo CCNA 2 – tu si ich vyskúšaš vopred. Pozri „show ip route“: S* je predvolená trasa.' },

{ id: 'mala-siet', m: 17, lvl: 3, min: 30, t: 'Malá sieť od nuly – záverečný lab', sel: 'R1',
  intro: 'Všetko, čo si sa naučil, naraz. Nič nie je nakonfigurované. Sieť 192.168.10.0/24 (PC1) a 192.168.20.0/24 (Server). Brána je vždy .1, switch .2, koncové zariadenia .10.',
  build: () => topo([['R1', 'r', 180, 38], ['S1', 'sw', 75, 115], ['S2', 'sw', 285, 115], ['PC1', 'pc', 75, 200], ['Server', 'sv', 285, 200]],
    [['R1', G0, 'S1', SG1], ['R1', G1, 'S2', SG1], ['S1', 'FastEthernet0/1', 'PC1', F0], ['S2', 'FastEthernet0/1', 'Server', F0]]),
  tasks: [
    ['Názvy R1, S1, S2', st => C(st, 'R1').host === 'R1' && C(st, 'S1').host === 'S1' && C(st, 'S2').host === 'S2'],
    ['enable secret na všetkých troch zariadeniach', st => ['R1', 'S1', 'S2'].every(n => !!C(st, n).es)],
    ['Heslo na konzolu všetkých troch zariadení', st => ['R1', 'S1', 'S2'].every(n => pwIs(C(st, n).con.p) && !!C(st, n).con.login)],
    ['R1: G0/0/0 192.168.10.1/24 a G0/0/1 192.168.20.1/24, zapnuté', st => ifIs(st, 'R1', G0, '192.168.10.1', '255.255.255.0') && ifIs(st, 'R1', G1, '192.168.20.1', '255.255.255.0') && up(st, 'R1', G0) && up(st, 'R1', G1)],
    ['S1: VLAN 1 192.168.10.2/24 a brána; S2: 192.168.20.2/24 a brána', st => ifIs(st, 'S1', 'Vlan1', '192.168.10.2', '255.255.255.0') && C(st, 'S1').gw === '192.168.10.1' && ifIs(st, 'S2', 'Vlan1', '192.168.20.2', '255.255.255.0') && C(st, 'S2').gw === '192.168.20.1' && !I(st, 'S1', 'Vlan1').sh && !I(st, 'S2', 'Vlan1').sh],
    ['PC1 192.168.10.10 a Server 192.168.20.10 s bránami', st => pcIs(st, 'PC1', '192.168.10.10', '255.255.255.0', '192.168.10.1') && pcIs(st, 'Server', '192.168.20.10', '255.255.255.0', '192.168.20.1')],
    ['PC1 pingne Server a S2', st => ping(st, 'PC1', '192.168.20.10') && ping(st, 'PC1', '192.168.20.2')],
    ['SSH na R1 (doména, RSA, používateľ, VTY len SSH)', st => C(st, 'R1').rsa >= 1024 && C(st, 'R1').vty.login === 'local' && C(st, 'R1').vty.tr === 'ssh'],
    ['PC1 sa prihlási na R1 cez SSH', st => !!(st.sshOk || {}).R1],
    ['Banner MOTD na R1 a šifrovanie hesiel na všetkých', st => !!C(st, 'R1').motd && ['R1', 'S1', 'S2'].every(n => C(st, n).spe)],
    ['Ulož konfiguráciu R1, S1 aj S2', st => ['R1', 'S1', 'S2'].every(n => saved(st, n) && !!C(st, n).es)]],
  sol: ['Postupuj ako v predchádzajúcich laboch:', '1. hostname, enable secret, line console 0 + password + login, service password-encryption na každom zariadení', '2. R1: interface g0/0/0 / g0/0/1 → ip address … → no shutdown', '3. S1/S2: interface vlan 1 → ip address … → no shutdown; ip default-gateway …', '4. PC1 a Server: IP konfigurácia', '5. R1: ip domain-name ccna.sk, username admin secret Cisco123, crypto key generate rsa (1024), ip ssh version 2, line vty 0 15 → login local, transport input ssh', '6. banner motd #...#', '7. copy running-config startup-config na všetkých troch', '8. PC1: ping 192.168.20.10, ssh -l admin 192.168.10.1'] }
];

// ---------------- krátke cvičenia v konzole (občas v precvičovaní otázok) ----------------
// [id, modul, zadanie, zariadenie, štart (režim), príprava, kontrola, riešenie, vysvetlenie]
const X = [
['en', 2, 'Prejdi z používateľského do privilegovaného režimu (EXEC).', 'sw', 'user', null, (d, s) => s.mode === 'priv', 'enable', 'Prompt sa zmení zo „>“ na „#“. Privilegovaný režim umožňuje zobraziť celú konfiguráciu a uložiť ju.'],
['conft', 2, 'Prejdi do režimu globálnej konfigurácie.', 'sw', 'priv', null, (d, s) => s.mode === 'conf', 'configure terminal', 'Skratka „conf t“ stačí. Prompt bude „Switch(config)#“.'],
['host', 2, 'Nastav switchu názov S1.', 'sw', 'priv', null, d => d.cfg.host === 'S1', 'configure terminal → hostname S1', 'Názov sa hneď prejaví v prompte. Platí však len v running-config, kým ho neuložíš.'],
['secret', 2, 'Nastav šifrované heslo „class“ do privilegovaného režimu.', 'sw', 'conf', null, d => d.cfg.es === 'class', 'enable secret class', 'enable secret ukladá heslo ako hash – je bezpečnejšie ako enable password, ktoré je čistý text.'],
['con', 2, 'Zabezpeč konzolu heslom „cisco“ a zapni prihlasovanie.', 'sw', 'conf', null, d => pwIs(d.cfg.con.p, 'cisco') && d.cfg.con.login === 1, 'line console 0 → password cisco → login', 'Bez príkazu login sa heslo nevyžaduje, aj keď je nastavené.'],
['vty', 2, 'Zabezpeč všetky VTY linky (0–15) heslom „cisco“ a zapni prihlasovanie.', 'sw', 'conf', null, d => pwIs(d.cfg.vty.p, 'cisco') && d.cfg.vty.login === 1, 'line vty 0 15 → password cisco → login', 'VTY linky slúžia na vzdialený prístup cez Telnet alebo SSH.'],
['spe', 2, 'Zašifruj všetky heslá, ktoré sú v konfigurácii ako čistý text.', 'sw', 'conf', c => { c.con = { p: { p: 'cisco', e: false }, login: 1 } }, d => !!d.cfg.spe, 'service password-encryption', 'Heslá sa zobrazia ako „password 7 …“. Šifra typu 7 je slabá – chráni len pred pohľadom cez plece.'],
['motd', 2, 'Nastav banner MOTD, ktorý upozorní, že prístup je len pre oprávnených.', 'sw', 'conf', null, d => !!(d.cfg.motd || '').trim(), 'banner motd #Len pre opravnenych!#', 'Prvý znak za motd je oddeľovač – text končí rovnakým znakom.'],
['save', 2, 'Ulož bežiacu konfiguráciu tak, aby prežila reštart.', 'sw', 'priv', (c, d) => { c.host = 'S1' }, d => !!d.start && NET.cfgEq(d.start, d.cfg), 'copy running-config startup-config', 'running-config je v RAM a po vypnutí zmizne. startup-config je v NVRAM. Funguje aj „write“.'],
['svi', 2, 'Nastav switchu adresu 192.168.1.2/24 na rozhraní VLAN 1 a rozhranie zapni.', 'sw', 'conf', null, d => d.cfg.ints.Vlan1.ip === '192.168.1.2' && d.cfg.ints.Vlan1.mask === '255.255.255.0' && !d.cfg.ints.Vlan1.sh, 'interface vlan 1 → ip address 192.168.1.2 255.255.255.0 → no shutdown', 'Switch je L2 zariadenie – IP adresu na správu má na virtuálnom rozhraní SVI.'],
['dgw', 2, 'Nastav switchu predvolenú bránu 192.168.1.1.', 'sw', 'conf', null, d => d.cfg.gw === '192.168.1.1', 'ip default-gateway 192.168.1.1', 'Bez brány by bol switch dostupný na správu len zo svojej siete.'],
['showrun', 2, 'Zobraz bežiacu konfiguráciu switcha.', 'sw', 'priv', null, (d, s, st) => used(st, d.n, /^show running-config/), 'show running-config', 'Skratka „sh run“. V globálnej konfigurácii použi „do show run“.'],
['rip', 10, 'Nastav rozhraniu G0/0/0 adresu 10.1.1.1/24 a zapni ho.', 'r', 'conf', null, d => d.cfg.ints[G0].ip === '10.1.1.1' && d.cfg.ints[G0].mask === '255.255.255.0' && !d.cfg.ints[G0].sh, 'interface g0/0/0 → ip address 10.1.1.1 255.255.255.0 → no shutdown', 'Rozhrania routra sú predvolene vypnuté (administratively down) – bez no shutdown nefungujú.'],
['desc', 10, 'Pridaj rozhraniu G0/0/1 popis „Pripojenie do LAN2“.', 'r', 'conf', null, d => /lan ?2/i.test(d.cfg.ints[G1].desc || ''), 'interface g0/0/1 → description Pripojenie do LAN2', 'Popis nemení funkciu, ale pomáha pri správe a hľadaní chýb.'],
['shut', 10, 'Vypni rozhranie G0/0/2.', 'r', 'conf', c => { c.ints[G2].sh = false }, d => d.cfg.ints[G2].sh, 'interface g0/0/2 → shutdown', 'Stav bude „administratively down“.'],
['erase', 10, 'Vymaž uloženú konfiguráciu (startup-config).', 'r', 'priv', (c, d) => { c.host = 'R1'; d.start = NET.clone(c) }, d => !d.start, 'erase startup-config (potvrď Enter)', 'Po reštarte by router naštartoval bez konfigurácie. Bežiaca konfigurácia zatiaľ ostáva.'],
['brief', 10, 'Zobraz stručný prehľad rozhraní routra s IP adresami a stavom.', 'r', 'priv', null, (d, s, st) => used(st, d.n, /^show ip interface brief/), 'show ip interface brief', 'Najpoužívanejší príkaz pri hľadaní chýb – „sh ip int br“.'],
['route', 10, 'Zobraz smerovaciu tabuľku routra.', 'r', 'priv', null, (d, s, st) => used(st, d.n, /^show ip route/), 'show ip route', 'C = priamo pripojená sieť, L = adresa rozhrania, S = statická trasa.'],
['first', 11, 'Nastav G0/0/1 prvú použiteľnú adresu siete 192.168.5.64/26 (s maskou).', 'r', 'conf', null, d => d.cfg.ints[G1].ip === '192.168.5.65' && d.cfg.ints[G1].mask === '255.255.255.192', 'interface g0/0/1 → ip address 192.168.5.65 255.255.255.192', '/26 = 255.255.255.192, blok 64 adries. Sieť .64, prvá použiteľná .65, broadcast .127.'],
['last', 11, 'Nastav G0/0/0 poslednú použiteľnú adresu siete 172.16.0.0/20 (s maskou).', 'r', 'conf', null, d => d.cfg.ints[G0].ip === '172.16.15.254' && d.cfg.ints[G0].mask === '255.255.240.0', 'interface g0/0/0 → ip address 172.16.15.254 255.255.240.0', '/20 = 255.255.240.0, v treťom oktete blok 16 → rozsah 172.16.0.0–172.16.15.255. Posledná použiteľná je .15.254.'],
['p30', 11, 'Nastav G0/0/2 adresu 10.0.0.1 s maskou pre sieť s 2 hostiteľmi (/30).', 'r', 'conf', null, d => d.cfg.ints[G2].ip === '10.0.0.1' && d.cfg.ints[G2].mask === '255.255.255.252', 'interface g0/0/2 → ip address 10.0.0.1 255.255.255.252', '/30 má 4 adresy, z toho 2 použiteľné – ideálne na spoj dvoch routrov.'],
['v6r', 12, 'Zapni na routri smerovanie IPv6.', 'r', 'conf', null, d => !!d.cfg.v6r, 'ipv6 unicast-routing', 'Bez tohto príkazu router IPv6 pakety neprepošle a neposiela správy RA.'],
['v6a', 12, 'Nastav rozhraniu G0/0/0 adresu 2001:DB8:ACAD:1::1/64.', 'r', 'conf', null, d => (d.cfg.ints[G0].v6 || []).some(x => NET.p6(x) && NET.p6(x).n === NET.ip6('2001:db8:acad:1::1')), 'interface g0/0/0 → ipv6 address 2001:db8:acad:1::1/64', 'Prefix sa zadáva za lomku – masku ako pri IPv4 IPv6 nepoužíva.'],
['v6ll', 12, 'Nastav rozhraniu G0/0/0 link-local adresu FE80::1.', 'r', 'conf', null, d => NET.ip6(d.cfg.ints[G0].ll || '') === NET.ip6('fe80::1'), 'interface g0/0/0 → ipv6 address fe80::1 link-local', 'Jednoduchá link-local adresa sa ľahko zadáva ako brána na počítačoch.'],
['v6br', 12, 'Zobraz stručný prehľad IPv6 adries na rozhraniach.', 'r', 'priv', null, (d, s, st) => used(st, d.n, /^show ipv6 interface brief/), 'show ipv6 interface brief', 'Vidíš link-local aj globálne adresy a stav rozhraní.'],
['ping', 13, 'Router má na G0/0/0 adresu 10.1.1.1. Over pingom, či odpovedá sám sebe.', 'r', 'priv', c => { Object.assign(c.ints[G0], { ip: '10.1.1.1', mask: '255.255.255.0', sh: false }) }, (d, s, st) => used(st, d.n, /^ping/), 'ping 10.1.1.1', '„!“ = odpoveď prišla, „.“ = vypršal čas, „U“ = cieľ nedostupný.'],
['dom', 16, 'Nastav doménové meno ccna.sk.', 'r', 'conf', null, d => d.cfg.dom === 'ccna.sk', 'ip domain-name ccna.sk', 'Doména je potrebná na vygenerovanie RSA kľúčov pre SSH.'],
['user', 16, 'Vytvor lokálneho používateľa admin so šifrovaným heslom Cisco123.', 'r', 'conf', null, d => !!d.cfg.users.admin && d.cfg.users.admin.s === 1 && d.cfg.users.admin.p === 'Cisco123', 'username admin secret Cisco123', 'secret = hash. Používa sa s „login local“ na VTY linkách.'],
['rsa', 16, 'Vygeneruj RSA kľúče s dĺžkou 1024 bitov.', 'r', 'conf', c => { c.host = 'R1'; c.dom = 'ccna.sk' }, d => d.cfg.rsa >= 1024, 'crypto key generate rsa → 1024', 'Kľúče potrebuje SSH. Na SSH v2 treba aspoň 768 bitov.'],
['vtyssh', 16, 'Na VTY linkách 0–15 povoľ iba SSH a overovanie lokálnymi účtami.', 'r', 'conf', null, d => d.cfg.vty.tr === 'ssh' && d.cfg.vty.login === 'local', 'line vty 0 15 → login local → transport input ssh', 'Telnet bude odmietnutý a prihlásenie bude meno + heslo z „username“.'],
['minlen', 16, 'Nastav minimálnu dĺžku hesiel na 8 znakov.', 'r', 'conf', null, d => d.cfg.minlen === 8, 'security passwords min-length 8', 'Kratšie heslá zariadenie potom odmietne.'],
['lookup', 16, 'Vypni preklad preklepov na doménové mená (DNS lookup).', 'sw', 'conf', null, d => d.cfg.lookup === false, 'no ip domain-lookup', 'Inak každý preklep v privilegovanom režime čaká na DNS server.'],
['range', 16, 'Vypni naraz nepoužívané porty Fa0/5 až Fa0/24.', 'sw', 'conf', null, d => [...Array(20)].every((_, i) => d.cfg.ints['FastEthernet0/' + (i + 5)].sh) && !d.cfg.ints['FastEthernet0/1'].sh, 'interface range f0/5 - 24 → shutdown', 'Nepoužívaný zapnutý port je bezpečnostné riziko – môže sa doňho pripojiť ktokoľvek.'],
['mac', 7, 'Zobraz MAC tabuľku switcha.', 'sw', 'priv', null, (d, s, st) => used(st, d.n, /^show mac/), 'show mac address-table', 'Switch si tu pamätá, na ktorom porte je ktorá MAC adresa.'],
['arp', 9, 'Zobraz ARP tabuľku routra.', 'r', 'priv', null, (d, s, st) => used(st, d.n, /^show (ip )?arp/), 'show arp (alebo show ip arp)', 'ARP tabuľka mapuje IPv4 adresy na MAC adresy v lokálnej sieti.'],
['ver', 2, 'Zobraz informácie o verzii IOS a hardvéri switcha.', 'sw', 'user', null, (d, s, st) => used(st, d.n, /^show version/), 'show version', 'Funguje aj v používateľskom režime. Uvidíš verziu IOS, pamäť a konfiguračný register.']
];
const EX = X.map(([id, m, q, dev, mode, pre, ok, sol, e]) => ({ id, m, q, dev, mode, pre, ok, sol, e }));
function exState(x) {
  const st = { devs: [], links: [], used: {} }; const d = NET.newDev(x.dev, x.dev === 'r' ? 'R1' : 'S1', 0, 0, 'X' + x.id); st.devs.push(d);
  if (x.pre) x.pre(d.cfg, d); return st
}
return { LABS, EX, exState, topo }
})();
if (typeof module !== 'undefined') module.exports = LABDATA;
