# CCNA 1 – Siete (príprava)

Mobilná webová aplikácia (PWA) na prípravu na **CCNA 1 – Introduction to Networks**, spracovaná z učiva 2. ročníka (Siete), kapitoly 2–11.

**Adresa:** https://ccna.makol.eu

## Čo vie
- **17 modulov CCNA 1 v7 (ITN)** v 6 skupinách – učiť sa dá každý modul zvlášť, celá skupina alebo všetko naraz
- **402 testových otázok s vysvetlením** pri každej odpovedi a odkazom na tému v učive; inteligentné učenie opakuje to, čo nevieš
- **Checkpoint exam** za každú skupinu (moduly 1–3, 4–7, 8–10, 11–13, 14–15, 16–17) a **Final exam** zo všetkých modulov, s históriou a grafom
- **Učivo** – 42 tém so 248 obrázkami a výpismi príkazov Cisco IOS, režim „Učiť sa“, slovníček skratiek
- Štatistiky podľa modulov, tmavý režim, farby, veľkosť písma, rozloženie pre počítač, funguje offline

## Technika
- Jeden súbor `index.html` (HTML, CSS, vanilla JavaScript), bez frameworku
- Progressive Web App: `manifest.webmanifest`, service worker `sw.js` (offline, network-first)
- Zostavuje sa skriptom zo spoločnej šablóny s aplikáciou [Hasičská skúška](https://github.com/M4rty-dev/hasici-skuska)
- Učivo vytiahnuté z PDF (PyMuPDF): nadpisy, odseky, zoznamy, obrázky (WebP) a bloky príkazov
- Hosting: GitHub Pages + vlastná doména cez Cloudflare DNS
