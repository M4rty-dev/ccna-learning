# CCNA 1 – Siete (príprava)

Mobilná webová aplikácia (PWA) na prípravu na **CCNA 1 – Introduction to Networks**, spracovaná z učiva 2. ročníka (Siete), kapitoly 2–11.

**Adresa:** https://ccna.makol.eu

## Čo vie
- **373 testových otázok** podľa kapitol a tém, inteligentné učenie (opakuje to, čo nevieš), hviezdičky, vyhľadávanie
- **Test nanečisto** (30 otázok, 30 minút, 70 % na úspech) s históriou a grafom
- **Ústne skúšanie** – losovanie kapitoly, príprava osnovy, sebahodnotenie podľa učiva
- **Učivo** – 40 tém so 248 obrázkami a výpismi príkazov Cisco IOS, režim „Učiť sa“, slovníček skratiek
- Štatistiky, tmavý režim, farby, veľkosť písma, rozloženie pre počítač, funguje offline

## Technika
- Jeden súbor `index.html` (HTML, CSS, vanilla JavaScript), bez frameworku
- Progressive Web App: `manifest.webmanifest`, service worker `sw.js` (offline, network-first)
- Zostavuje sa skriptom zo spoločnej šablóny s aplikáciou [Hasičská skúška](https://github.com/M4rty-dev/hasici-skuska)
- Učivo vytiahnuté z PDF (PyMuPDF): nadpisy, odseky, zoznamy, obrázky (WebP) a bloky príkazov
- Hosting: GitHub Pages + vlastná doména cez Cloudflare DNS
