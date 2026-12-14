"""Zostaví CCNA 1 appku zo spoločnej šablóny /home/claude/app.html (hasičská appka).
Štruktúra podľa CCNA 1 v7 (ITN): 17 modulov v 6 skupinách, checkpoint exam za skupinu a Final exam.
Výstup: /home/claude/ccna/site/ (index.html + PWA súbory)."""
import json, re, hashlib, os, shutil, glob, sys
sys.path.insert(0, '/home/claude')
from mdparse import parse_md

ROOT = '/home/claude/ccna'
SITE = ROOT + '/site'
VERSION = '3.0'
VDATE = '14. 12. 2026'

# ---------- moduly a skupiny (ITN v7) ----------
MODS = {1: 'Siete dnes', 2: 'Základná konfigurácia switchu a koncových zariadení', 3: 'Protokoly a modely',
        4: 'Fyzická vrstva', 5: 'Číselné sústavy', 6: 'Linková vrstva', 7: 'Ethernet a prepínanie',
        8: 'Sieťová vrstva', 9: 'Prevod adries (ARP a ND)', 10: 'Základná konfigurácia routra',
        11: 'IPv4 adresovanie', 12: 'IPv6 adresovanie', 13: 'ICMP', 14: 'Transportná vrstva',
        15: 'Aplikačná vrstva', 16: 'Základy bezpečnosti sietí', 17: 'Budovanie malej siete'}
GRP = [{'id': 'g1', 'k': 1, 'r': '1–3', 't': 'Základy sietí a komunikácia', 'm': [1, 2, 3], 'c': '#0a66d8'},
       {'id': 'g2', 'k': 2, 'r': '4–7', 't': 'Ethernet – fyzická a linková vrstva', 'm': [4, 5, 6, 7], 'c': '#7c3aed'},
       {'id': 'g3', 'k': 3, 'r': '8–10', 't': 'Komunikácia medzi sieťami', 'm': [8, 9, 10], 'c': '#0d9488'},
       {'id': 'g4', 'k': 4, 'r': '11–13', 't': 'IP adresovanie', 'm': [11, 12, 13], 'c': '#d97b00'},
       {'id': 'g5', 'k': 5, 'r': '14–15', 't': 'Transport a aplikácie', 'm': [14, 15], 'c': '#db2777'},
       {'id': 'g6', 'k': 6, 'r': '16–17', 't': 'Bezpečnosť a malá sieť', 'm': [16, 17], 'c': '#1e9e52'}]
GOF = {m: g for g in GRP for m in g['m']}
# staré témy z kapitol učebnice -> modul (v poradí, v akom sa učia)
TOPMOD = {1: [], 2: ['2a', '2b', '2c', '2d'], 3: ['3a', '3b', '3c', '3d'], 4: ['4a', '4b', '4c'], 5: [],
          6: ['4d'], 7: ['5a', '5b', '5c'], 8: ['6a', '6b', '6c'], 9: ['5d'], 10: ['6d', '6e'],
          11: ['7a', '7b', '8a', '8b', '8c'], 12: ['7c', '7d'], 13: ['7e'], 14: ['9a', '9b', '9c'],
          15: ['10a', '10b', '10c', '10d'], 16: ['11b', '11c'], 17: ['11a', '11d']}
NEWID = {}
for m, olds in TOPMOD.items():
    for i, o in enumerate(olds, 1):
        NEWID[o] = f'{m}.{i}'
# otázky, ktoré patria do iného modulu, než téma (prefix otázky -> modul)
QMOD = {'Aké je desiatkové číslo pre binárne 11000000': 5, 'Ako vyzerá 168 v binárnom': 5, 'Akú hodnotu má najvyšší bit': 5,
        'Koľko bitov predstavuje jedna hexadecimálna': 5, 'Aká je hexadecimálna hodnota desiatkového čísla 255': 5,
        'Aké je desiatkové číslo pre hexadecimálne 0A': 5, 'Ktorá ICMPv6 správa slúži na zistenie MAC': 9,
        'Čo je DAD': 12, 'V ktorej časti IPv6 adresy sa robí podsieťovanie': 12, 'Koľko podsietí /64': 12,
        'Prečo sa pri IPv6 nemusí šetriť': 12}

# ---------- otázky ----------
EXPL = []
for f in ['e02_05.txt', 'e06_11.txt']:
    for line in open(f'{ROOT}/src/{f}', encoding='utf8'):
        if '|' in line:
            k, v = line.split('|', 1)
            EXPL.append([k.strip(), v.strip(), 0])
Q = []
for fn in ['q01_05.txt', 'otazky.txt', 'qx_01_04.txt', 'qx_05_10.txt', 'qx_11_17.txt']:
    for blk in open(f'{ROOT}/src/{fn}', encoding='utf8').read().strip().split('\n\n'):
        L = [l for l in blk.strip().split('\n') if l.strip()]
        if not L:
            continue
        c, t = L[0][1:].split()
        q = {'q': L[1][3:], 'a': [L[2][2:], L[3][2:], L[4][2:]]}
        if len(L) > 5 and L[5].startswith('E: '):
            q['e'] = L[5][3:]
        if c.startswith('c'):           # stará kapitola -> modul podľa témy
            t = NEWID[t]
            c = 'm' + t.split('.')[0]
        for k, mm in QMOD.items():
            if q['q'].startswith(k):
                c = f'm{mm}'
        q['c'], q['t'] = c, t
        if 'e' not in q:
            hits = [e for e in EXPL if q['q'].startswith(e[0]) and (len(q['q']) == len(e[0]) or not q['q'][len(e[0])].isalnum())]
            assert len(hits) == 1, ('vysvetlenie', q['q'], len(hits))
            q['e'] = hits[0][1]; hits[0][2] += 1
        q['id'] = 'q' + hashlib.sha1((q['q'] + '|' + q['a'][0]).encode()).hexdigest()[:8]
        Q.append({k: q[k] for k in ('c', 't', 'q', 'a', 'e', 'id')})
# vyrovnanie dĺžky odpovedí – vierohodnejšie chybné možnosti (id -> nové 2 chybné)
FIX = {}
for f in ['fix_len1.txt', 'fix_len2.txt']:
    for line in open(f'{ROOT}/src/{f}', encoding='utf8'):
        if line.count('|') == 2:
            i, d1, d2 = [x.strip() for x in line.split('|')]
            FIX[i] = [d1, d2]
for q in Q:
    if q['id'] in FIX:
        q['a'][1:] = FIX.pop(q['id'])
assert not FIX, ('neznáme id v opravách', list(FIX)[:5])
SHORT = {}
for line in open(f'{ROOT}/src/fix_short.txt', encoding='utf8'):
    if line.count('|') == 1:
        i, t = [x.strip() for x in line.split('|')]
        SHORT[i] = t
for q in Q:
    if q['id'] in SHORT:
        q['a'][0] = SHORT.pop(q['id'])   # id ostáva z pôvodného znenia -> pokrok sa zachová
assert not SHORT, ('neznáme id v skráteniach', list(SHORT)[:5])
unused = [e[0] for e in EXPL if e[2] == 0]
assert not unused, ('nepoužité vysvetlenia', unused)
assert len({q['id'] for q in Q}) == len(Q), 'duplicitná otázka'

# ---------- učivo ----------
OLD = {m['id']: m for m in json.load(open(f'{ROOT}/src/mat.json', encoding='utf8'))}
EX = parse_md([f'{ROOT}/src/extra_mat.md'])
NEWT = {'1.1': 'Siete dnes – komponenty, typy sietí, spoľahlivosť a trendy', '5.1': 'Binárna a hexadecimálna sústava', '9.2': 'IPv6 Neighbor Discovery (náhrada ARP)', '13.2': 'ICMPv6, ping a traceroute v praxi'}
M = []
for mnum in MODS:
    for o in TOPMOD[mnum]:
        M.append({'id': NEWID[o], 't': OLD[o]['t'], 'c': f'm{mnum}', 'x': OLD[o]['x']})
    for tid in sorted((k for k in EX if int(k.split('.')[0]) == mnum), key=lambda k: int(k.split('.')[1])):
        M.append({'id': tid, 't': NEWT[tid], 'c': f'm{mnum}', 'x': EX[tid]})
def plain(B):
    out = []
    for b in B:
        if b['t'] == 'img':
            continue
        if b['t'] == 'kv':
            out.append(b['k'] + (' – ' + b['v'] if b['v'] else ''))
        elif b['t'] == 'tb':
            out += [' '.join(b['h'])] + [' '.join(r) for r in b['r']]
        else:
            out.append(b['v'].replace('**', ''))
    return out
for m in M:
    m['b'] = plain(m['x'])
ids = {m['id'] for m in M}
assert all(q['t'] in ids for q in Q), [q['t'] for q in Q if q['t'] not in ids][:5]

CATS = [{'id': f'm{n}', 'n': f'M{n} · {t}', 'c': GOF[n]['c']} for n, t in MODS.items()]
UCIVO = {f'm{n}': [[m['t'], [m['id']]] for m in M if m['c'] == f'm{n}'] for n in MODS}
GRPJ = [{'id': g['id'], 'k': g['k'], 'r': g['r'], 't': g['t'], 'c': g['c'], 'm': [f'm{x}' for x in g['m']]} for g in GRP]
from collections import Counter
print('otázky podľa modulov:', dict(sorted(Counter(int(q['c'][1:]) for q in Q).items())))

GL = [['OSI', 'Open Systems Interconnection – 7-vrstvový referenčný model'], ['TCP/IP', 'sada protokolov a 4-vrstvový model internetu'],
      ['PDU', 'Protocol Data Unit – dátová jednotka vrstvy (segment, paket, rámec)'], ['IOS', 'Internetwork Operating System – OS zariadení Cisco'],
      ['CLI', 'Command Line Interface – príkazový riadok'], ['GUI', 'Graphical User Interface – grafické rozhranie'],
      ['SSH', 'Secure Shell – šifrovaný vzdialený prístup (TCP 22)'], ['VTY', 'virtuálne terminálové linky pre Telnet/SSH'],
      ['NVRAM', 'pamäť so startup-config'], ['RAM', 'pamäť s running-config a smerovacou tabuľkou'],
      ['SVI', 'Switch Virtual Interface – virtuálne rozhranie switchu (napr. VLAN 1)'], ['NIC', 'Network Interface Card – sieťová karta'],
      ['UTP', 'Unshielded Twisted Pair – netienená krútená dvojlinka'], ['STP', 'Shielded Twisted Pair – tienená krútená dvojlinka'],
      ['EMI', 'elektromagnetické rušenie'], ['RFI', 'rádiofrekvenčné rušenie'], ['SMF', 'single-mode vlákno (laser, veľké vzdialenosti)'],
      ['MMF', 'multimode vlákno (LED, kratšie vzdialenosti)'], ['LLC', 'Logical Link Control – horná podvrstva linkovej vrstvy'],
      ['MAC', 'Media Access Control – podvrstva aj 48-bitová fyzická adresa'], ['OUI', 'Organizationally Unique Identifier – kód výrobcu v MAC adrese'],
      ['FCS', 'Frame Check Sequence – kontrolný súčet rámca'], ['CSMA/CD', 'Carrier Sense Multiple Access / Collision Detection'],
      ['CSMA/CA', 'Carrier Sense Multiple Access / Collision Avoidance (Wi-Fi)'], ['ARP', 'Address Resolution Protocol – IPv4 → MAC'],
      ['TTL', 'Time To Live – životnosť paketu (počet hopov)'], ['QoS', 'Quality of Service – uprednostnenie prevádzky'],
      ['CIDR', 'Classless Inter-Domain Routing – beztriedne adresovanie s prefixom'], ['VLSM', 'Variable Length Subnet Mask – premenlivá maska'],
      ['NAT', 'Network Address Translation – preklad súkromných adries na verejné'], ['APIPA', 'automatická adresa 169.254.x.x, keď chýba DHCP'],
      ['SLAAC', 'Stateless Address Autoconfiguration – automatická IPv6 adresa'], ['EUI-64', 'tvorba IPv6 Interface ID z MAC adresy'],
      ['GUA', 'Global Unicast Address – verejná IPv6 adresa (2000::/3)'], ['LLA', 'Link-Local Address – IPv6 adresa FE80::/10'],
      ['RA', 'Router Advertisement – ICMPv6 oznámenie routra'], ['RS', 'Router Solicitation – ICMPv6 žiadosť o RA'],
      ['NS / NA', 'Neighbor Solicitation / Advertisement – IPv6 náhrada ARP'], ['DAD', 'Duplicate Address Detection'],
      ['ICMP', 'Internet Control Message Protocol – chybové a diagnostické správy'], ['TCP', 'Transmission Control Protocol – spoľahlivý, spojovaný'],
      ['UDP', 'User Datagram Protocol – nespoľahlivý, rýchly'], ['DNS', 'Domain Name System – preklad mien (53)'],
      ['DHCP', 'Dynamic Host Configuration Protocol (UDP 67/68)'], ['HTTP', 'Hypertext Transfer Protocol (TCP 80)'],
      ['HTTPS', 'šifrované HTTP (443)'], ['SMTP', 'Simple Mail Transfer Protocol – odosielanie pošty (TCP 25)'],
      ['POP3', 'Post Office Protocol – sťahovanie pošty (TCP 110)'], ['IMAP', 'Internet Message Access Protocol – pošta na serveri (TCP 143)'],
      ['FTP', 'File Transfer Protocol (TCP 20/21)'], ['TFTP', 'Trivial FTP (UDP 69)'], ['SMB', 'Server Message Block – zdieľanie súborov'],
      ['CDP', 'Cisco Discovery Protocol – zisťovanie susedov'], ['DoS', 'Denial of Service – útok na dostupnosť'],
      ['LAN', 'Local Area Network'], ['WAN', 'Wide Area Network'], ['WLAN', 'bezdrôtová LAN (IEEE 802.11)']]

CLOUD = json.load(open('/home/claude/src/cloud.json', encoding='utf8'))  # ten istý Supabase projekt ako hasiči
# ---------- šablóna ----------
s = open('/home/claude/app.html', encoding='utf8').read()
def R(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (a[:90], c)
    s = s.replace(a, b)
def RX(pat, b, n=1):
    global s
    s, k = re.subn(pat, lambda m: b, s, flags=re.S)
    assert k == n, (pat[:80], k)

R('<title>Hasičská skúška DHZO a ZHZ</title>', '<title>CCNA 1 – Siete</title>')
RX(r'<meta name="claude:search" content="[^"]*">', '<meta name="claude:search" content="Príprava na CCNA 1 (Introduction to Networks) – 17 modulov v 6 skupinách, učivo s obrázkami, otázky s vysvetleniami, checkpoint exámy a Final exam.">')
R('.tabs::before{content:"Hasičská skúška"', '.tabs::before{content:"CCNA 1 – Siete"')
RX(r"const CATS=\[.*?\];", 'const CATS=' + json.dumps(CATS, ensure_ascii=False) + ';')
RX(r"const GL=\[\[.*?\]\];", 'const GL=' + json.dumps(GL, ensure_ascii=False) + ';')
RX(r"const LAW=\[\[.*?\]\];", 'const LAW=[];')
RX(r"const UCIVO=\{.*?\]\]\]\};", 'const UCIVO=' + json.dumps(UCIVO, ensure_ascii=False) + ';')
R("const KEY='zp-kviz-v1';", "const KEY='ccna1-v1';")
R("const CK='zp-ucet';", "const CK='ccna1-ucet';")
RX(r"const CHANGES=\[.*?\]\];", "const CHANGES=[['3.0','" + VDATE + "',['Nová záložka Lab – simulátor Cisco IOS a príkazového riadka PC','11 labov s úlohami a automatickou kontrolou: switch, router, IPv6, SSH, ARP, hľadanie chýb, malá sieť','Sandbox – mini Packet Tracer: pridávaj zariadenia, zapájaj káble, konfiguruj','Panely zariadení so svietiacimi portami, zapnutie a vypnutie, animácia paketov pri pingu','Krátke cvičenia v konzole občas medzi otázkami – počítajú sa v Lab, nie v pokroku otázok','Prehľad, ako ti to ide prakticky aj teoreticky']],['2.3','" + VDATE + "',['Nových vyše 230 otázok – teraz " + str(len(Q)) + ", aj viac otázok na tú istú vec z iného uhla','Každá otázka má vysvetlenie, prečo je odpoveď správna','Vyrovnané možnosti – správna odpoveď sa už nedá uhádnuť podľa dĺžky','Nové učivo: ARP a Neighbor Discovery (M9), ICMPv6 (M13)']],['2.2','" + VDATE + "',['Nová záložka Hlupák – z čoho si ešte hlupák, kde si neistý, čo ti ide a na čom sa zasekávaš','Opravené prázdne farebné pruhy pokroku v kartách exámov']],['2.1.1','" + VDATE + "',['Z testu sa dá odísť tlačidlom ✕, časovač je pod názvom testu','Skrytý posuvník medzi otázkami – na pohyb slúžia šípky alebo potiahnutie']],['2.1','" + VDATE + "',['Účet s menom a PINom – pokrok sa ukladá automaticky a prenesie sa na iné zariadenia','Zmena PINu a odhlásenie z ostatných zariadení v Nastaveniach']],['2.0','" + VDATE + "',['Učenie podľa 17 modulov CCNA 1 v7 v 6 skupinách','Checkpoint exam za každú skupinu a Final exam zo všetkých modulov','Vysvetlenie pri každej otázke – " + str(len(Q)) + " otázok','Nové učivo: Siete dnes (M1) a Číselné sústavy (M5)','Odstránené ústne skúšanie – appka je čisto na učenie']],['1.0','" + VDATE + "',['Prvá verzia podľa kapitol učebnice']]];")
RX(r"const DSET=\{n:25,min:30,pass:80,", "const DSET={n:50,min:60,pass:70,")
R("acc:'re',bg:'black'", "acc:'bl',bg:'black'")
R("${S.set.acc==='re'?' (predvolená)':''}", "${S.set.acc==='bl'?' (predvolená)':''}")

# texty
R('Otázky sú zostavené z dokumentu „Vypracované otázky ZP členov“. Pokrok sa ukladá v tomto prehliadači.',
  'Otázky pokrývajú 17 modulov CCNA 1 v7 (ITN). Pri každej je vysvetlenie a odkaz na tému v učive. Pokrok sa ukladá v tomto prehliadači.')
R('Pozri vypracovanú otázku', 'Pozri učivo – téma', 3)
R('aria-label="Vypracovaná otázka"', 'aria-label="Učivo k otázke"')
R('<p>Vylosuj si otázku 1–${NUMS.length}, priprav si odpoveď na podotázky a, b, c a potom ju porovnaj s vypracovaním.</p><button class="cta" data-act="draw">Vylosovať otázku</button>',
  '<p>Vylosuj si kapitolu ${NUMS[0]}–${NUMS[NUMS.length-1]}, vysvetli nahlas jej témy a potom sa ohodnoť podľa učiva.</p><button class="cta" data-act="draw">Vylosovať kapitolu</button>')
R('Prehľad otázok – ťukni na číslo', 'Prehľad kapitol – ťukni na číslo')
R('${pl(S.or.length,\'odpovedaná otázka\',\'odpovedané otázky\',\'odpovedaných otázok\')}', '${pl(S.or.length,\'odpovedaná kapitola\',\'odpovedané kapitoly\',\'odpovedaných kapitol\')}')
R('Otázka č. ${k}', 'Kapitola ${k}')
R('Otázka č. ${o.n}', 'Kapitola ${o.n}')
R("Otázka č. '+n", "Kapitola '+n")
R('Premysli si odpoveď na všetky tri podotázky. Ak chceš, napíš si osnovu – uloží sa.', 'Premysli si, čo povieš ku každej téme kapitoly. Ak chceš, napíš si osnovu – uloží sa.')
R('Som pripravený – porovnať s vypracovaním', 'Som pripravený – porovnať s učivom')
R('Povedz si odpoveď nahlas a potom odkrývaj body vypracovania.', 'Povedz si odpoveď nahlas a potom odkrývaj body učiva.')
R('Prejdi si vypracovanie ešte raz a skús znova.', 'Prejdi si učivo ešte raz a skús znova.')
R('„Neovládnuté“ = aspoň jedna podotázka nie je „Viem“', '„Neovládnuté“ = aspoň jedna téma kapitoly nie je „Viem“')
R('Losovať otázky<small>', 'Losovať kapitoly<small>')
R('<span class="mid">Vypracované otázky</span>', '<span class="mid">Celé učivo</span>')
R('${M.length} vypracovaných tém v ${NUMS.length} otázkach a ${Q.length} testových ot', '${M.length} tém v ${NUMS.length} kapitolách a ${Q.length} testových ot')
R('data-id="${id}">vypracovaná otázka ${id}</button>', 'data-id="${id}">téma ${id}</button>')
R('<h3 id="dh">Losujem otázku…</h3>', '<h3 id="dh">Losujem kapitolu…</h3>')
R("$('#dh').textContent='Vylosovaná otázka č. '+pick;", "$('#dh').textContent='Vylosovaná kapitola '+pick;", 1)
R('Účet a automatické ukladanie fungujú v appke na <a href="https://hasici.makol.eu/" target="_blank" rel="noopener" style="color:var(--red);font-weight:600">hasici.makol.eu</a>. Tu sa pokrok ukladá len v tomto zariadení.',
  'Ukladanie do účtu zatiaľ nie je zapnuté. Pokrok sa ukladá v tomto zariadení – občas si ho zálohuj.')

R('${CH.length} kapitol${p.rec', "${CH.length} ${pl(CH.length,'téma','témy','tém')}${p.rec")
R('<span class="mid">Otázka ${m.id}</span>', '<span class="mid">Téma ${m.id}</span>')
R('</svg>Materiály</button>', '</svg>Učivo</button>')
# ---------- moduly, skupiny, exámy ----------
R("const CATS=", "const GRP=" + json.dumps(GRPJ, ensure_ascii=False) + ";\nconst grpQ=g=>Q.filter(q=>g.m.includes(q.c));\nconst CATS=")
# Otázky: moduly podľa skupín
R("""<h2 class="gh">Podľa témy</h2><div class="group">${CATS.map(c=>{const l=SETS[c.id].f();return row('list',`data-set="${c.id}"`,donut(l,32,4.5),c.n,l.length)}).join('')}</div>""",
  """${GRP.map(g=>`<h2 class="gh">Skupina ${g.k} · Moduly ${g.r}</h2><div class="group">${g.m.map(id=>{const c=catOf(id),l=SETS[id].f();return row('list',`data-set="${id}"`,donut(l,32,4.5),c.n,l.length)}).join('')}</div>`).join('')}""")
# Učivo: moduly podľa skupín
RX(r"V\.ma=\(\)=>`.*?`;\nV\.st=", """V.ma=()=>`<h1 class="lt">Učivo</h1>
 <button class="mhero" data-act="matList"><span class="mhi">${I.doc.replace('stroke="var(--red)"','stroke="#fff"').replace('width="28" height="28"','width="34" height="34"')}</span><span class="mht"><b>Celé učivo naraz</b><small>${M.length} tém zo všetkých 17 modulov</small></span>${I.chev.replace('class="chev"','class="chev" style="color:#fff;opacity:.9"')}</button>
 ${GRP.map(g=>`<h2 class="gh">Skupina ${g.k} · Moduly ${g.r} · ${esc(g.t)}</h2><div class="group">${g.m.map(id=>{const c=catOf(id),n=UCIVO[id].length;return row('ucivo',`data-c="${id}"`,`<i class="cdot" style="background:${c.c}"></i>`,`${esc(c.n)}<small>${n} ${pl(n,'téma','témy','tém')} · ${Q.filter(q=>q.c===id).length} otázok</small>`)}).join('')}</div>`).join('')}
 <h2 class="gh">Ďalšie</h2><div class="group">${row('gloss','',I.abc,'Slovníček skratiek<small>'+GL.length+' skratiek a pojmov</small>')}</div>
 <p class="note">Ako sa učiť: otvor modul, prečítaj učivo (alebo režim „Učiť sa“), potom „Precvičiť otázky“. Keď zvládneš celú skupinu, urob jej checkpoint exam v karte Exámy.</p>`;
V.st=""")
R('<span class="mid">Celé učivo</span>', '<span class="mid">Celé učivo</span>') if False else None
# Exámy namiesto ústnej skúšky
RX(r"V\.sk=\(\)=>\{.*?`\};\nfunction chart\(H\)", r"""V.sk=()=>{const H=S.ex.filter(e=>e.n),ps=H.filter(e=>e.pass??e.ok).length,l5=H.slice(-5),avg=l5.length?Math.round(l5.reduce((a,e)=>a+e.s/e.n,0)/l5.length*100):0,fn=Math.min(S.set.n,Q.length),fneed=Math.ceil(fn*S.set.pass/100);
 const best=g=>{const e=H.filter(x=>x.g===g);return e.length?Math.max(...e.map(x=>Math.round(x.s/x.n*100))):null},passed=g=>H.some(x=>x.g===g&&(x.pass??x.ok));
 const gcard=g=>{const qs=grpQ(g),c=counts(qs),n=qs.length,k=Math.min(30,n),b=best(g.id);
  return `<div class="card exg anim"><div class="exh"><span class="exn" style="background:${g.c}">${g.k}</span><div class="ext2"><b>${esc(g.t)}</b><small>Moduly ${g.r} · ${n} otázok · ${Math.round(c.u/n*100)} % vieš</small></div>${passed(g.id)?`<span class="exok">${I.check}</span>`:''}</div>
  <span class="segbar">${['u','l','x'].map(s=>`<i style="--w:${c[s]/n*100}%;background:${STL[s][1]}"></i>`).join('')}</span>
  <div class="exm">${g.m.map(id=>`<button class="chip" data-act="ucivo" data-c="${id}">${esc(catOf(id).n)}</button>`).join('')}</div>
  <div class="exb"><button class="btn sec" data-act="gprac" data-g="${g.id}">Precvičiť skupinu</button><button class="btn" data-act="gexam" data-g="${g.id}">Checkpoint exam</button></div>
  <small class="exi">${k} otázok · ${k} min · treba ${Math.ceil(k*S.set.pass/100)} správnych${b!=null?` · najlepšie ${b} %`:''}</small></div>`};
 return `<h1 class="lt">Exámy</h1>
 <p class="note" style="margin:0 4px 14px;text-align:left">Postup ako na NetAcad: nauč sa moduly skupiny → precvič otázky → urob <b>checkpoint exam</b>. Keď zvládneš všetkých 6 skupín, choď na <b>Final exam</b>.</p>
 ${GRP.map(gcard).join('')}
 <div class="card exg exf anim"><div class="exh"><span class="exn" style="background:linear-gradient(135deg,var(--h1),var(--h2))">★</span><div class="ext2"><b>Final exam</b><small>Všetkých 17 modulov · ${GRP.filter(g=>passed(g.id)).length}/6 skupín zvládnutých</small></div>${passed('final')?`<span class="exok">${I.check}</span>`:''}</div>
 <div class="trio"><div><b>${fn}</b><small>otázok</small></div><div><b>${S.set.min}</b><small>minút</small></div><div><b>${fneed}/${fn}</b><small>správnych potreba</small></div></div><button class="btn" data-act="fexam">Spustiť Final exam</button></div>
 <div class="card"><h3>História testov ${H.length?`<button class="ib0" data-act="askReset" data-w="ex" aria-label="Vymazať históriu">${I.trash}</button>`:''}</h3>${chart(H)}
 <div class="leg"><span><i></i>úspešnosť</span><span><i class="d"></i>potrebné minimum</span></div>
 <div class="q4"><div><b data-count="${H.length}">0</b><small>celkom</small></div><div><b style="color:var(--ok)" data-count="${ps}">0</b><small>prospel</small></div><div><b style="color:var(--bad)" data-count="${H.length-ps}">0</b><small>neprospel</small></div><div><b data-count="${avg}" data-suf=" %">0 %</b><small>priemer posl. 5</small></div></div></div>
 ${H.length?`<h2 class="gh">Moje testy</h2><div class="group">${H.slice().reverse().slice(0,30).map(e=>{const ok=e.pass??e.ok;return `<button class="row" data-act="hist" data-i="${S.ex.indexOf(e)}"><span class="hico ${ok?'g':'r'}">${ok?I.check:I.cross}</span><span class="t">${esc(e.ti||'Test')}<small>${e.t?rel(e.t)+' · '+absd(e.t):''}${e.dur?' · '+fmt(e.dur):''}</small></span><span class="score">${e.s}/${e.n}</span>${e.items?I.chev:''}</button>`}).join('')}</div>`:''}`};
function chart(H)""")
R("startExam:()=>startExam(),", "startExam:()=>startExam(),\n gexam:b=>{const g=GRP.find(x=>x.id===b.dataset.g),qs=grpQ(g),k=Math.min(30,qs.length);startExam(qs,{title:'Checkpoint '+g.r,n:k,min:k,g:g.id})},\n gprac:b=>{const g=GRP.find(x=>x.id===b.dataset.g);const pr={x:0,n:1,l:2,u:3};startQuiz(shuf(grpQ(g)).sort((a,c)=>pr[stat(a.id)]-pr[stat(c.id)]),{keep:true,title:'Moduly '+g.r})},\n fexam:()=>startExam(Q,{title:'Final exam',g:'final'}),")
R('data-act="startExam">Nová skúška</button>', 'data-act="back">Späť na exámy</button>')
R("</svg>Skúška</button>", "</svg>Exámy</button>")
R("['sk','Skúška']", "['sk','Exámy']")

# ---------- Hlupák ----------
R('<button data-tab="ad" hidden>', '<button data-tab="hl"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="3" r="1.8"/><path d="M12 5.2 5.4 19.5h13.2z"/><rect x="3.5" y="19" width="17" height="3" rx="1.5"/></svg>Hlupák</button>\n<button data-tab="ad" hidden>')
R("['ot','sk','ma','st','na'].includes(S.set.start)", "['ot','sk','ma','st','hl','na'].includes(S.set.start)")
R("const V={};", r"""const V={};
const HLV=[[0,'Totálny hlupák','Zatiaľ si v CCNA čistý hlupák. Ale aj Cisco raz začínal ako jeden router v garáži.'],[15,'Hlupák v rozbehu','Už vieš, že sieť nie je len heslo od Wi-Fi. Začiatok to je.'],[35,'Polohlupák','Niečo už vieš, niečo tipuješ. Kamoš by sa ešte smial.'],[55,'Skoro nie hlupák','Ide ti to. Ešte pár dier a kamoš príde o argumenty.'],[75,'Hlupák už len miestami','Väčšinu dáš. Hlupák si už len tu a tam.'],[90,'Bývalý hlupák','CCNA ťa už nerozhodí. Hlupák si už len vo vtipoch.']];
const HLB=['Tu je hlupák doma.','Toto ti zatiaľ hovorí asi ako čínština.','Tu by ťa kamoš rozdrvil.','Tu sa ešte strácaš ako paket bez brány.','Tu je hlupákovo kráľovstvo.'];
const HLU=['Niečo tušíš, ale istota to nie je.','Raz vieš, raz nie – ako Wi-Fi v pivnici.','Tu ešte tipuješ.','Napoly hlupák, napoly génius.','Ešte to nesedí naisto.'];
const HLG=['Tu hlupák nie si.','Toto dáš aj o polnoci.','Tu by si kamoša porazil.','Tu si už pán.'];
function hlStats(){return M.map((m,i)=>{const qs=Q.filter(q=>q.t===m.id),a=qs.filter(q=>S.st[q.id]),r=a.reduce((s,q)=>s+(S.st[q.id].r||0),0),w=a.reduce((s,q)=>s+(S.st[q.id].w||0),0);return{m,i,qs,a:a.length,r,w,acc:r+w?r/(r+w):0,k:counts(qs)}})}
V.hl=()=>{const c=counts(Q),pv=Math.round(c.u/Q.length*100),na=Q.filter(q=>S.st[q.id]).length,v=HLV.filter(x=>pv>=x[0]).pop();
 const T=hlStats().filter(t=>t.a>=2),bad=T.filter(t=>t.k.x>0||t.acc<.6).sort((a,b)=>b.k.x/b.qs.length-a.k.x/a.qs.length||a.acc-b.acc).slice(0,5),
  uns=T.filter(t=>!bad.includes(t)&&t.k.l>0).sort((a,b)=>b.k.l/b.qs.length-a.k.l/a.qs.length).slice(0,5),
  good=T.filter(t=>t.k.u>0&&t.acc>=.75&&!bad.includes(t)).sort((a,b)=>b.k.u/b.qs.length-a.k.u/a.qs.length||b.acc-a.acc).slice(0,4),
  hq=Q.filter(q=>S.st[q.id]&&(S.st[q.id].w||0)>0&&stat(q.id)!=='u').sort((a,b)=>S.st[b.id].w-S.st[a.id].w).slice(0,5),
  nt=CATS.filter(x=>!Q.some(q=>q.c===x.id&&S.st[q.id]));
 const trow=(t,sub,pick,col)=>`<button class="row hlr" data-act="list" data-set="m${t.m.id}"><span class="hlb" style="background:${col}">${t.m.id}</span><span class="t">${esc(t.m.t)}<small>${pick[t.i%pick.length]} · ${sub}</small></span>${I.chev}</button>`;
 if(na<10)return `<h1 class="lt">Hlupák</h1><div class="card hlh anim"><div class="hlcap">🎓</div><b>Zatiaľ nevieme, aký veľký si hlupák</b><p>Odpovedz aspoň na 10 otázok a ukážem ti, z čoho si ešte hlupák, kde si neistý a čo ti ide.</p><button class="btn" data-act="smart">Začať odhlupovanie</button></div>`;
 return `<h1 class="lt">Hlupák</h1>
 <div class="card hlh anim"><div class="hlm"><b style="color:${pv>=75?'var(--ok)':pv>=35?'var(--or)':'var(--bad)'}">${100-pv} %</b><small>hlupákovosť</small></div><b class="hlv">${v[1]}</b><p>${v[2]}</p>
 <span class="segbar" style="height:10px">${['u','l','x'].map(s=>`<i style="--w:${c[s]/Q.length*100}%;background:${STL[s][1]}"></i>`).join('')}</span>
 <small class="hls">${c.u} vieš · ${c.l} napoly · ${c.x} zle · ${c.n} ešte nevidené</small>
 ${(c.x+c.l)?`<button class="btn" data-act="odhlup">Odhlúpiť sa · ${c.x+c.l} otázok</button>`:''}</div>
 ${bad.length?`<h2 class="gh">Tu si ešte hlupák</h2><div class="group">${bad.map(t=>trow(t,`${t.k.x} z ${t.qs.length} zle · úspešnosť ${Math.round(t.acc*100)} %`,HLB,'var(--bad)')).join('')}</div>`:''}
 ${uns.length?`<h2 class="gh">Tu si ešte neistý</h2><div class="group">${uns.map(t=>trow(t,`${t.k.l} z ${t.qs.length} vieš len napoly`,HLU,'var(--or)')).join('')}</div>`:''}
 ${good.length?`<h2 class="gh">Tu už hlupák nie si</h2><div class="group">${good.map(t=>trow(t,`${t.k.u} z ${t.qs.length} vieš naisto`,HLG,'var(--ok)')).join('')}</div>`:''}
 ${hq.length?`<h2 class="gh">Na tomto sa stále zasekávaš</h2><div class="group">${hq.map(q=>`<div class="hlq"><b>${esc(q.q)}</b><small>Správne: <span>${esc(q.a[0])}</span> · zle ${S.st[q.id].w}×</small></div>`).join('')}<button class="row" data-act="hlq" style="justify-content:center;color:var(--red);font-weight:600">Precvičiť tieto otázky</button></div>`:''}
 ${nt.length?`<h2 class="gh">Sem si ešte ani nenazrel</h2><div class="card"><div class="exm" style="margin:0">${nt.map(x=>`<button data-act="ucivo" data-c="${x.id}">${esc(x.n)}</button>`).join('')}</div></div>`:''}
 <p class="note">Hlupák sa počíta z tvojich odpovedí – čím viac odpovedáš, tým presnejšie ti povie, kde si ešte hlupák.</p>`};""")
R("fexam:()=>startExam(Q,{title:'Final exam',g:'final'}),", "fexam:()=>startExam(Q,{title:'Final exam',g:'final'}),\n odhlup:()=>{const pr={x:0,l:1};startQuiz(shuf(Q.filter(q=>stat(q.id) in pr)).sort((a,b)=>pr[stat(a.id)]-pr[stat(b.id)]),{keep:true,title:'Odhlupovanie'})},\n hlq:()=>{const hq=Q.filter(q=>S.st[q.id]&&(S.st[q.id].w||0)>0&&stat(q.id)!=='u').sort((a,b)=>S.st[b.id].w-S.st[a.id].w).slice(0,5);startQuiz(hq,{keep:true,title:'Zaseknuté otázky'})},")
R("['st','Štatistiky']]", "['st','Štatistiky'],['hl','Hlupák']]")
R("['ma','Materiály']", "['ma','Učivo']")
# nastavenia: bez ústnej skúšky, Final exam
RX(r'<h2 class="gh">Ústna skúška</h2><div class="group">.*?</div></div>\n <h2 class="gh">Test nanečisto</h2>', '<h2 class="gh">Final exam</h2>')
R("${seg('n',[[20,'20'],[25,'25'],[30,'30'],[40,'40']])}", "${seg('n',[[30,'30'],[40,'40'],[50,'50'],[60,'60']])}")
R("${seg('min',[[20,'20 min'],[30,'30 min'],[45,'45 min']])}", "${seg('min',[[45,'45 min'],[60,'60 min'],[75,'75 min']])}")
RX(r'<button class="row danger" data-act="askReset" data-w="or">[^<]*</button>', '')
# štatistiky: bez karty ústnej skúšky
RX(r'\n <div class="card anim"><h3>Ústna skúška</h3>\$\{\(\(\)=>\{.*?\}\)\(\)\}</div>`\};', '`};')
# ---------- Lab: simulátor, laby, cvičenia ----------
LABJS = ''
for f in ['net.js', 'labs.js']:
    LABJS += re.sub(r"\nif \(typeof module !== 'undefined'\) module\.exports = \w+;\n?", '\n', open(f'{ROOT}/lab/{f}', encoding='utf8').read())
LABJS += open(f'{ROOT}/lab/lab_ui.js', encoding='utf8').read()
LABJS += """
function mergeLab(a, b) { if (!b) return a; if (!a) return JSON.parse(JSON.stringify(b)); const o = JSON.parse(JSON.stringify(a)); o.st = o.st || {}; o.done = o.done || {}; o.ex = o.ex || {}; o.h = o.h || [];
 for (const k in b.st || {}) { const x = o.st[k], y = b.st[k]; if (!x || (y && (y.ts || 0) > (x.ts || 0))) o.st[k] = y }
 for (const k in b.done || {}) if (!o.done[k] || b.done[k] < o.done[k]) o.done[k] = b.done[k];
 for (const k in b.ex || {}) { const x = o.ex[k], y = b.ex[k]; if (!x || (y.r + y.w) > (x.r + x.w)) o.ex[k] = y }
 const hs = new Map(); [...o.h, ...(b.h || [])].forEach(e => hs.set(e.join('|'), e)); o.h = [...hs.values()].sort((x, y) => x[0] - y[0]).slice(-120); return o }
"""
R("renderMain();\nif(C.token)", LABJS + "\nrenderMain();\nif(C.token)")
R("o.star=[...new Set([...(o.star||[]),...(b.star||[])])];", "o.star=[...new Set([...(o.star||[]),...(b.star||[])])];o.lab=mergeLab(o.lab,b.lab);")
R("const hasProg=()=>Object.keys(S.st||{}).length||", "const hasProg=()=>Object.keys(S.st||{}).length||Object.keys((S.lab||{}).st||{}).length||Object.keys((S.lab||{}).ex||{}).length||")
R('<nav class="tabs" id="tabs"', '<nav class="tabs t7" id="tabs"')
R('<button data-tab="st">', '<button data-tab="lab"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="2" y="3.5" width="20" height="17" rx="3.5"/><path d="m6.5 9 3.2 3-3.2 3M12 15.5h5" fill="none" stroke="var(--glass-ink,#fff)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>Lab</button>\n<button data-tab="st">')
R("['ot','sk','ma','st','hl','na'].includes(S.set.start)", "['ot','sk','ma','lab','st','hl','na'].includes(S.set.start)")
R("['st','Štatistiky'],['hl','Hlupák']]", "['lab','Lab'],['st','Štatistiky'],['hl','Hlupák']]")
# kvíz: cvičenia v konzole
R("function qHtml(z,just){const it=z.items[z.i],q=it.q,", "function qHtml(z,just){const it0=z.items[z.i];if(it0.cli)return exHTML(z,it0);const it=it0,q=it.q,")
R("qb.innerHTML=qHtml(z,just);", "qb.innerHTML=qHtml(z,just);if(it.cli)exMount(p,it);")
R("$('#qpi',el).style.width=", "$('#qst',el).style.visibility=$('#qstar',el).style.visibility=it.cli?'hidden':'';$('#qpi',el).style.width=")
R("function answer(p,k){const z=p.z,it=z.items[z.i],n=z.items.length,i=z.i;", "function answer(p,k){const z=p.z,it=z.items[z.i],n=z.items.length,i=z.i;if(it.cli)return;")
R("items:arr.map(q=>({q,o:S.set.mix?shuf([0,1,2]):[0,1,2],a:null})),", "items:o.exOnly?o.exOnly.map(exItem):(ex||o.noEx?x=>x:exInsert)(arr.map(q=>({q,o:S.set.mix?shuf([0,1,2]):[0,1,2],a:null}))),")
R("pdone:()=>{const z=top().z,a=z.items.filter(x=>x.a!==null);", "pdone:()=>{const z=top().z;if(z.items.every(x=>x.cli)){const d=z.items.filter(x=>x.a!==null),ok=d.filter(x=>x.a===0).length;pop();if(d.length)toast(`Konzola: ${ok} z ${d.length} úloh splnených`);return}const a=z.items.filter(x=>x.a!==null&&!x.cli);")
R("qb.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;", "qb.addEventListener('touchstart',e=>{if(e.target.closest('.term,.tkeys,.tsug')){sx=null;return}sx=e.touches[0].clientX;")
R("qb.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-sx;", "qb.addEventListener('touchend',e=>{if(sx===null)return;const t=e.changedTouches[0],dx=t.clientX-sx;")
s = s.replace('</style>\n\n<script>\n/*DATA*/', open(f'{ROOT}/lab/lab.css', encoding='utf8').read() + '</style>\n\n<script>\n/*DATA*/', 1)
# CSS pre exámy
k = s.find("</style>\n\n<script>\n/*DATA*/")
s = s[:k] + ".exg .exh{display:flex;align-items:center;gap:12px;margin-bottom:12px}.exn{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:18px;flex:none}.ext2{flex:1;min-width:0}.ext2 b{display:block;font-size:17px}.ext2 small{color:var(--mut);font-size:13px}.exok{color:var(--ok);flex:none}.exok svg{width:26px;height:26px}.exm{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.exm button{font-size:12.5px;font-weight:600;padding:6px 11px;border-radius:999px;background:var(--card2);color:inherit;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.exb{display:grid;grid-template-columns:1fr 1fr;gap:8px}.exb .btn{margin:0;padding-left:8px;padding-right:8px}.exb .btn.sec{background:var(--card2)}.hlh{text-align:center}.hlh p{color:var(--mut);margin:6px 0 14px;font-size:15px}.hlh .btn{margin-top:14px}.hlcap{font-size:44px;margin-bottom:6px}.hlm b{display:block;font-size:54px;font-weight:800;line-height:1;letter-spacing:-.03em}.hlm small{color:var(--mut);font-weight:600}.hlv{display:block;font-size:22px;margin-top:12px}.hls{display:block;color:var(--mut);font-size:12.5px;margin-top:8px}.hlb{min-width:38px;height:30px;padding:0 6px;border-radius:9px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:12.5px;flex:none;margin-right:12px}.hlq{padding:12px 16px;border-bottom:1px solid var(--line)}.hlq b{display:block;font-size:15px;line-height:1.35}.hlq small{display:block;color:var(--mut);font-size:13px;margin-top:4px}.hlq small span{color:var(--ok);font-weight:600}#qr{visibility:hidden}.exi{display:block;text-align:center;color:var(--mut);font-size:12.5px;margin-top:8px}.exf .trio{margin:4px 0 12px}\n" + s[k:]

# dáta
data = 'const MIG={};\nconst Q=' + json.dumps(Q, ensure_ascii=False, separators=(',', ':')) + ';\nconst M=' + json.dumps(M, ensure_ascii=False, separators=(',', ':')) + ';'
s = s.replace('/*DATA*/', data).replace('__VER__', VERSION).replace('__VDATE__', VDATE).replace('__CLOUD_URL__', CLOUD['url']).replace('__CLOUD_KEY__', CLOUD['key']).replace('__CLOUD_PFX__', 'ccna_')
# zvyšky hasičských slov (kontrola)
left = [w for w in ['Hasič', 'hasič', 'DHZO', 'vypracovan', 'podotáz'] if w in s.split('const Q=')[0]]
print('zostatky:', left)
os.makedirs(SITE, exist_ok=True)
open(f'{ROOT}/index_dev.html', 'w', encoding='utf8').write(s)

# ---------- PWA ----------
p = s.replace('<link rel="preconnect" href="https://fonts.googleapis.com">\n', '')
p = re.sub(r'<link href="https://fonts.googleapis.com[^>]*>\n', '', p)
head = '''<meta name="theme-color" content="#0a66d8">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="CCNA 1">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
'''
p = p.replace('<style>', head + '<style>', 1)
p = p.replace('</body>', '''<script>
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
</script>
</body>''')
open(f'{SITE}/index.html', 'w', encoding='utf8').write(p)
os.makedirs(f'{SITE}/img', exist_ok=True)
for f in glob.glob(f'{ROOT}/src/img/*.webp'):
    shutil.copy(f, f'{SITE}/img/')
imgs = sorted("'./img/" + os.path.basename(f) + "'" for f in glob.glob(f'{SITE}/img/*.webp'))
sw = open('/home/claude/hasici-skuska/sw.js', encoding='utf8').read()
sw = re.sub(r"const CACHE = '[^']+';", f"const CACHE = 'ccna1-v{VERSION.replace('.', '-')}';", sw)
sw = re.sub(r"const FILES = \[.*?\];", "const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', " + ', '.join(imgs) + "];", sw, flags=re.S)
open(f'{SITE}/sw.js', 'w', encoding='utf8').write(sw)
json.dump({"name": "CCNA 1 – Siete", "short_name": "CCNA 1", "description": "Príprava na CCNA 1 – otázky podľa modulov, exámy, učivo a praktický lab so simulátorom Cisco IOS.",
           "lang": "sk", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
           "background_color": "#f2f2f7", "theme_color": "#0a66d8",
           "icons": [{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
                     {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
                     {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]},
          open(f'{SITE}/manifest.webmanifest', 'w', encoding='utf8'), ensure_ascii=False, indent=2)
print('hotovo:', len(Q), 'otázok,', len(M), 'tém,', len(imgs), 'obrázkov, verzia', VERSION, '| index', len(p) // 1024, 'kB')

# ---------- uzamknutie (kým používateľ nepovie „odomkni“) ----------
if os.path.exists(f'{ROOT}/LOCKED'):
    os.makedirs(f'{ROOT}/full', exist_ok=True)
    shutil.copy(f'{SITE}/index.html', f'{ROOT}/full/index.html'); shutil.copy(f'{SITE}/sw.js', f'{ROOT}/full/sw.js')
    open(f'{SITE}/index.html', 'w', encoding='utf8').write("""<!DOCTYPE html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>CCNA 1 – uzamknuté</title><meta name="theme-color" content="#0a66d8"><meta name="robots" content="noindex">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<style>:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;font:16px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif;background:light-dark(#f2f2f7,#000);color:light-dark(#111114,#f2f2f7);padding:24px}
.c{max-width:360px;width:100%;text-align:center;background:light-dark(#fff,#1c1c1e);border-radius:28px;padding:36px 26px 30px;box-shadow:0 10px 40px rgba(0,0,0,.08)}
.i{width:78px;height:78px;margin:0 auto 18px;border-radius:24px;display:grid;place-items:center;background:linear-gradient(160deg,#2f80ed,#0a4a9e);color:#fff;animation:p 2.6s ease-in-out infinite}
.i svg{width:40px;height:40px}@keyframes p{50%{transform:translateY(-4px) rotate(-3deg)}}
h1{font-size:23px;margin:0 0 8px;letter-spacing:-.02em}p{margin:0;color:light-dark(#6e6e73,#98989f)}small{display:block;margin-top:22px;font-size:13px;color:light-dark(#8e8e93,#6e6e73)}</style></head>
<body><div class="c"><div class="i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor"/></svg></div>
<h1>Aplikácia je dočasne uzamknutá</h1><p>CCNA 1 – Siete sa práve pripravuje na novú verziu. Čoskoro bude opäť dostupná.</p><small>Tvoj pokrok ostáva uložený.</small></div>
<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})</script></body></html>
""")
    open(f'{SITE}/sw.js', 'w', encoding='utf8').write("""const CACHE = 'ccna1-lock-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html']))) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))) });
""")
    print('UZAMKNUTÉ: v site/ je zámok, plná verzia v full/')
