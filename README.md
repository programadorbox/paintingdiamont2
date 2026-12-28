# Diamond Painting Pastel (v2)

Versión adaptada a **móvil, tablet y computadora**, con estética pastel cálida y **lista desplegable con miniaturas** (integrada en la página, sin pop-up).

## Novedades de esta v2
- **10 láminas en `boards.json`** (2 por cada uno de los 5 grupos de vertebrados):
  - **Aves:** Ave Tropical, Pingüino
  - **Mamíferos:** Zorro, Ballena
  - **Peces:** Pez Payaso, Pez Betta
  - **Reptiles:** Tortuga, Camaleón
  - **Anfibios:** Rana Verde, Ajolote
- **Lista desplegable inline con miniaturas** y filtro por grupo animal (sin modales ni pop-ups).
- **Diseño móvil primero**: bandeja de colores fija abajo en celular y lateral en tablet/PC, escalado HiDPI (`devicePixelRatio`) y controles de zoom (`−` / `+`).
- **Guías con tinte de color real** para ubicar cada número rápido, más efecto de resina brillante al pegar.
- **Dopamina cada 10 aciertos**: sonido cristalino con Web Audio API y confeti con `canvas-confetti` por CDN (no hay que instalar nada).

## Cómo desplegar en GitHub Pages
1. Reemplaza `index.html`, `style.css`, `app.js`, `boards.json` y `README.md` en la **raíz** de tu repositorio.
2. En Git Bash:
   ```bash
   git add .
   git commit -m "Update Diamond Painting to v2 pastel mobile"
   git push origin main
   ```
