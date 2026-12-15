# CCNA 1 – Siete (príprava)

Mobilná webová aplikácia (PWA) na prípravu na **CCNA 1 – Introduction to Networks**, spracovaná z učiva 2. ročníka (Siete), kapitoly 2–11.

**Adresa:** https://ccna.makol.eu

## Čo vie
- **17 modulov CCNA 1 v7 (ITN)** v 6 skupinách – učiť sa dá každý modul zvlášť, celá skupina alebo všetko naraz
- **634 testových otázok s vysvetlením** pri každej odpovedi a odkazom na tému v učive; inteligentné učenie opakuje to, čo nevieš
- **Checkpoint exam** za každú skupinu (moduly 1–3, 4–7, 8–10, 11–13, 14–15, 16–17) a **Final exam** zo všetkých modulov, s históriou a grafom
- **Učivo** – 44 tém so 248 obrázkami a výpismi príkazov Cisco IOS, režim „Učiť sa“, slovníček skratiek
- **Lab – simulátor Cisco IOS:** konzola routra, switcha a L3 switcha (režimy, skratky, `?`, Tab, show príkazy, running/startup-config, reload, SSH/Telnet) a reálny Linux terminál na PC, laptope a serveri (`ip`, `ping`, `traceroute`, `ssh`, `dhclient`, `nmcli`, `ss`, súbory, rúry `|` a `>`)
- **Konfigurácia CCNA 1 aj CCNA 2 (SRWE):** VLAN, trunky a DTP, router-on-a-stick, L3 switch, STP/Rapid PVST+, PortFast, BPDU Guard, EtherChannel (LACP/PAgP), DHCPv4 server a relay, SLAAC a DHCPv6, HSRP, port security, DHCP snooping, DAI, statické a plávajúce trasy IPv4/IPv6
- **22 labov s automatickou kontrolou úloh** – 11 pre CCNA 1 (zabezpečenie switchu, IP adresy, router, ARP/MAC, hľadanie chýb, IPv6, ping/traceroute, SSH, predvolené trasy, malá sieť) a 11 pre CCNA 2 (VLAN a trunk, router-on-a-stick, L3 switch, STP, EtherChannel, DHCP, DHCPv6, HSRP, port security, DHCP snooping a DAI, statické trasy) – a **sandbox – mini Packet Tracer** s pridávaním zariadení a káblov
- Smerovanie IPv4/IPv6, ARP a MAC tabuľky, animácia paketov, predné panely zariadení so svietiacimi portami
- Krátke cvičenia v konzole občas medzi otázkami; prehľad praktickej aj teoretickej pripravenosti
- Hlupák – vtipné zhrnutie, z čoho si ešte „hlupák“
- Štatistiky podľa modulov, tmavý režim, farby, veľkosť písma, rozloženie pre počítač, funguje offline

## Technika
- Jeden súbor `index.html` (HTML, CSS, vanilla JavaScript), bez frameworku; simulátor siete je vlastný (bez externých knižníc)
- Progressive Web App: `manifest.webmanifest`, service worker `sw.js` (offline, network-first)
- Zostavuje sa skriptom zo spoločnej šablóny s aplikáciou [Hasičská skúška](https://github.com/M4rty-dev/hasici-skuska)
- Učivo vytiahnuté z PDF (PyMuPDF): nadpisy, odseky, zoznamy, obrázky (WebP) a bloky príkazov
- Hosting: GitHub Pages + vlastná doména cez Cloudflare DNS
