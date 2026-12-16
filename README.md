# Robert Musin, portfolio

Sito statico multipagina: home, una pagina per ogni servizio, una pagina per ogni lavoro e la 404. Grafica in dithering a cinque toni disegnata in tempo reale con WebGL, senza librerie grafiche.

La cartella **`dist/`** è il sito finito, pronto da pubblicare così com'è. Tutto il resto serve a generarla.

## Pubblicarlo

**GitHub Pages.** Il workflow in `.github/workflows/pages.yml` pubblica `dist/` a ogni push su `main`. In GitHub: Settings › Pages › Source: *GitHub Actions*.

**Cloudflare Pages** (consigliato per il dominio `robertmusin.dev`). Workers & Pages › Crea › Pages › Collega a Git, scegli questo repository, preset *Nessuno*, comando di build vuoto, cartella di output `dist`. Poi in *Domini personalizzati* aggiungi `robertmusin.dev`, e fai reindirizzare `www.robertmusin.dev` e l'indirizzo `*.pages.dev` verso `https://robertmusin.dev/` (Regole › Redirect), così Google vede un solo indirizzo.

Dopo il primo lancio: aggiungi il sito a Google Search Console e invia `https://robertmusin.dev/sitemap.xml`.

## Prima di pubblicare: cose da decidere

- **Unire il ramo `v2` in `main`.** Su GitHub: *Compare & pull request* da `v2` verso `main`, poi *Merge*. Il workflow pubblica `dist/` da solo.
- **Dominio.** Il sito dichiara `https://robertmusin.dev/` come indirizzo ufficiale (canonical, sitemap, dati strutturati). Se pubblichi altrove, cambia `url` in `src/content/site.json` e rigenera.
- **P.IVA.** Appena c'è, mettila in `piva` dentro `src/content/site.json`: compare nel footer.
- **Zona.** In `src/content/site.json` ci sono `area` (Milano e Zurigo, la zona servita) e `address` (Introbio, LC, senza via): finiscono nei dati strutturati. Se cambi mercato, cambiali lì e nei testi.
- **Tedesco.** Il sito promette testi in tedesco "con un traduttore professionista": se preferisci non dirlo, togli quella frase da home, Zurigo e servizi.
- **Frasi da confermare:**
  - FAQ della home "Posso affidarti solo una parte del lavoro?";
  - FAQ di Siti web "Usi WordPress? Di solito no";
  - il passo "Dopo" del metodo ("resto raggiungibile per modifiche e nuove funzioni");
  - nel caso studio del portfolio la frase sul punteggio pieno di Lighthouse, vera oggi: va ricontrollata dopo ogni modifica;
  - in Chi sono, la frase sugli strumenti di intelligenza artificiale (Claude Code).
- **Inglese.** La versione in `/en/` è tradotta da zero: rileggila una volta, soprattutto Chi sono e le domande frequenti. I testi stanno in `src/content/en/`.
- **GitHub.** Nel profilo e nel repository metti `https://robertmusin.dev` come sito.

## Cambiare i testi

Tutti i testi stanno in `src/content/`, in file JSON:

| File | Cosa contiene |
| --- | --- |
| `site.json` | Nome, email, GitHub, menu, blocco contatti, **P.IVA** (lasciala vuota finché non c'è: quando la compili compare nel footer, come richiesto per legge) |
| `home.json` | Tutti i testi della home, titolo e descrizione per Google |
| `servizi/*.json` | Una pagina per servizio: testi, domande frequenti, lavori collegati |
| `lavori/*.json` | Una pagina per lavoro: testi, immagini, strumenti, link al sito. Con `"page": false` il lavoro compare solo come scheda in home |
| `citta/*.json` | Le pagine Milano e Zurigo |
| `en/...` | La versione inglese: stessi nomi di file, ma con **solo i testi** (e lo `slug` inglese). Quello che manca resta uguale all'italiano |

Nei titoli il carattere `|` manda a capo.

I testi dell'interfaccia ("Leggi il caso studio", "Torna su", gli id delle sezioni...) stanno in `ui` dentro `site.json`, e in inglese in `en/site.json`. Nei testi un link si scrive `[testo](servizi/seo/)`; per portare all'altra lingua `[testo](it:)` o `[testo](en:)`.

Dopo una modifica rigenera il sito:

```bash
pip install jinja2 pillow fonttools brotli   # una volta sola
python3 tools/build.py                       # rigenera dist/
python3 tools/build.py --preview             # copia in preview/ con link a index.html, da aprire dal disco
```

Per vederlo in locale: `cd dist && python3 -m http.server 8000`, poi apri http://localhost:8000. Dal disco (doppio clic) Chrome blocca il font: usa il server oppure la copia in `preview/`.

## Come è fatto

- `src/templates/`: pagine in Jinja (`base.html` con head, menu e footer; `home.html`, `service.html`, `work.html`, `404.html`).
- `src/assets/js/site.js`: motore WebGL (shader dell'occhio e degli oggetti 3D in raymarching, dithering Bayer 4x4), titoli in pixel, griglia di puntini, cursore, scorrimento.
- `src/assets/js/tex.js`: collage e ingranaggio dell'occhio come dati inclusi, così le texture funzionano anche dal disco.
- `src/assets/img/lavori/`: screenshot dei lavori in WebP, in due misure (800 e 1600 px).
- `tools/build.py`: genera le pagine, i dati strutturati (JSON-LD), `sitemap.xml`, `robots.txt`, il manifest, le icone (`tools/icons.py`) e le immagini per i social (`tools/og.py`).
- Font Archivo (licenza SIL OFL, in `src/assets/fonts/OFL.txt`) e Lenis (licenza MIT) sono inclusi nel sito: nessuna richiesta a servizi esterni, nessun cookie.

## Accessibilità e prestazioni

- Chi ha attivato "riduci movimento" vede tutto subito, senza animazioni né sezioni bloccate.
- I titoli in pixel sono disegnati su canvas, ma il testo vero resta nella pagina per lettori di schermo e motori di ricerca.
- Senza WebGL il sito resta leggibile: spariscono solo i disegni.
