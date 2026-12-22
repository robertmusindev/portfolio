# Robert Musin, portfolio

Sito statico in italiano e in inglese: home, sei servizi, tre pagine per mestiere (associazioni sportive, imprese edili, artisti), i lavori, Milano e Zurigo, le collaborazioni, un laboratorio di retino, la privacy e la 404. Tutto quello che si muove è disegnato dal browser: l'occhio, i manifesti, gli oggetti 3D. Nessun servizio esterno, nessun cookie.

La cartella **`dist/`** è il sito finito, pronto da pubblicare così com'è. Tutto il resto serve a generarla.

## Pubblicarlo

Il sito sta su **Vercel**, collegato a questo repository: ogni push su `main` pubblica la cartella `dist/` su https://robertmusin.dev. Le impostazioni (cartella, intestazioni, cache, reindirizzamenti) sono in `vercel.json`, quindi nel pannello di Vercel non c'è niente da configurare. Il dominio principale è `robertmusin.dev`; `www.robertmusin.dev` ci rimanda.

`main` pubblica anche la copia su GitHub Pages (`.github/workflows/pages.yml`): le pagine dichiarano comunque `https://robertmusin.dev/` come indirizzo ufficiale, quindi Google vede un sito solo.

La stessa cartella `dist/` funziona anche su Cloudflare Pages: `_headers` e `_redirects` sono già pronti (preset *Nessuno*, comando di build vuoto, cartella `dist`).

Dopo il primo lancio: aggiungi il sito a Google Search Console e invia `https://robertmusin.dev/sitemap.xml`.

## Cose da confermare

- **Dominio.** Il sito dichiara `https://robertmusin.dev/` come indirizzo ufficiale (canonical, sitemap, dati strutturati). Se pubblichi altrove, cambia `url` in `src/content/site.json` e rigenera.
- **P.IVA.** Appena c'è, mettila in `piva` dentro `src/content/site.json`: compare nel piede della pagina.
- **Frasi da confermare**, perché parlano a nome tuo:
  - **ASD Puma, design.** Il caso studio e la pagina Collaborazioni dicono che le pagine le ha disegnate un designer e che il codice è tuo. Se vuoi metterci il suo nome: `credits` in `src/content/lavori/asd-puma.json` e `proof` in `src/content/pagine/collab.json` (e gli stessi file in `en/`).
  - **Collaborazioni.** "Il cliente resta mio? Sì", "Ognuno fa il suo preventivo", "posso restare dietro le quinte".
  - **Home.** "Posso affidarti solo una parte del lavoro?", il passo "Dopo" del metodo ("resto raggiungibile"), la frase sull'intelligenza artificiale in Chi sono.
  - **Siti web.** "Usi WordPress? Di solito no".
  - **Per chi.** Le frasi sugli obblighi delle associazioni sportive (modello organizzativo in home, contributi pubblici oltre 10.000 €) sono riassunti: valgono come orientamento, non come consulenza.
  - **Privacy.** Il testo descrive quello che il sito fa davvero (niente cookie, niente moduli che salvano dati, hosting su Vercel). Se aggiungi statistiche, un modulo o un altro servizio, aggiornalo; per sicurezza fallo rileggere a chi ti segue.
  - **Zurigo e servizi.** I testi in tedesco "con un traduttore professionista".
  - **Portfolio in WebGL.** "100 su 100 in accessibilità, buone pratiche e SEO su Lighthouse": vero alla data dell'ultima modifica, da ricontrollare se cambi le pagine.
- **Inglese.** La versione in `/en/` è scritta da zero: rileggila una volta. I testi stanno in `src/content/en/`.
- **GitHub.** Nel profilo e nel repository metti `https://robertmusin.dev` come sito.

## Cambiare i testi

Tutti i testi stanno in `src/content/`, in file JSON:

| File | Cosa contiene |
| --- | --- |
| `site.json` | Nome, email, GitHub, menu, frase dei contatti (`brief`), P.IVA, testi dell'interfaccia (`ui`) |
| `home.json` | Tutti i testi della home, titolo e descrizione per Google |
| `servizi/*.json` | Una pagina per servizio: titolo, testi, la prova interattiva (`demo`), domande frequenti, lavori collegati |
| `lavori/*.json` | Una pagina per lavoro: testi, immagini, strumenti, link, e il manifesto (`poster`). Con `"page": false` il lavoro compare solo in home |
| `settori/*.json` | Le pagine «Per chi»: testi, colori della carta (`theme`), oggetto 3D (`obj`), prova interattiva (`demo_id`) e i lavori già fatti da mostrare (`cases`). Compaiono anche in home, nel menu e nel piede |
| `citta/*.json` | Milano e Zurigo |
| `pagine/*.json` | Collaborazioni, Laboratorio e Privacy |
| `en/...` | La versione inglese: stessi nomi di file, ma con **solo i testi** (e lo `slug` inglese). Quello che manca resta uguale all'italiano |

Nei titoli il carattere `|` manda a capo. `wood` è il titolo grande in caratteri di legno, `wood_narrow` la sua versione per il telefono. Nei testi un link si scrive `[testo](servizi/seo/)`; per portare all'altra lingua `[testo](it:)` o `[testo](en:)`.

Dopo una modifica rigenera il sito:

```bash
pip install jinja2 pillow             # una volta sola
python3 tools/build.py                # rigenera dist/
python3 tools/build.py --preview      # copia in preview/ con link a index.html, da aprire dal disco
```

Per vederlo in locale: `cd dist && python3 -m http.server 8000`, poi apri http://localhost:8000.

## Aggiungere un lavoro

1. Metti le schermate in `src/assets/img/lavori/` in WebP, larghe 1600, 800 e 480 pixel: `nome-1600.webp`, `nome-800.webp`, `nome-480.webp`.
2. Copia un file di `src/content/lavori/` e cambia testi, `order`, `images` e `poster`:
   - `big`: la parola gigante; `paper`: il colore della carta; `ink`: quello della parola; `ink2`: quello dei puntini; `cloud`: da quale angolo arrivano (0,0 è in alto a sinistra, 1,1 in basso a destra).
3. Fai lo stesso con i soli testi in `src/content/en/lavori/`, poi rigenera.

## Come è fatto

- `src/templates/`: le pagine in Jinja. Le prove dei servizi stanno in `demo/`.
- `src/js/`: il motore, in moduli numerati che la build unisce in `site.js`. `pages/` contiene gli script di una pagina sola (`demo.js`, `lab.js`).
  - `10-type.js` titoli in caratteri di legno e in pixel; `20-shaders.js`, `21-objects.js`, `22-engine.js` l'occhio e gli oggetti 3D (raymarching, un solo contesto WebGL, cinque retini)
  - `30-posters.js` i manifesti; `31-wall.js` il muro che si strappa; `32-plates.js` la quadricromia del metodo
  - `40-lids.js` le palpebre fra una pagina e l'altra; `50-home.js` le scene della home; `60-contact.js` la frase dei contatti; `70-ui.js` menu, cursore, retini; `90-main.js` il ciclo principale
- `src/og/`: le immagini per i social, fotografate dalle pagine vere con `tools/capture.py` (serve Chrome con Playwright). Rifalle se cambi un titolo.
- `tools/build.py`: pagine, dati strutturati (JSON-LD), `sitemap.xml`, `robots.txt`, `llms.txt`, manifest e icone (`tools/icons.py`).
- `tools/glyphs.py`: i contorni delle lettere di legno, da rifare solo se cambia il font.
- Font Archivo (licenza SIL OFL, in `src/assets/fonts/OFL.txt`) e Lenis (licenza MIT) sono inclusi nel sito.

## Accessibilità e prestazioni

- Con "riduci movimento" niente animazioni: i manifesti diventano un elenco e l'occhio resta aperto e fermo.
- I titoli disegnati hanno sempre il testo vero accanto, per lettori di schermo e motori di ricerca.
- Senza WebGL o senza JavaScript il sito resta leggibile e navigabile.
- Ogni disegno misura quanto costa: su un computer lento i punti si ingrandiscono, la pagina resta fluida. Aggiungendo `?hq` all'indirizzo resta sempre al massimo dettaglio.
