# Robert Musin, portfolio

Sito statico in italiano e in inglese: home, sei servizi, tre pagine per mestiere (associazioni sportive, imprese edili, artisti), i lavori, Milano e Zurigo, i prezzi, le collaborazioni, un laboratorio di retino, la privacy e la 404. Tutto quello che si muove è disegnato dal browser: l'occhio, i manifesti, gli oggetti 3D. Nessun cookie. L'unica parte che non è un file è il modulo dei contatti (vedi «Il modulo»).

La cartella **`dist/`** è il sito finito, pronto da pubblicare così com'è. Tutto il resto serve a generarla.

## Pubblicarlo

Il sito sta su **Cloudflare Pages**, collegato a questo repository: ogni push su `main` pubblica la cartella `dist/` su https://robertmusin.dev, senza comandi di build. Intestazioni, cache e reindirizzamenti sono in `src/static/_headers` e `src/static/_redirects`, che la build copia in `dist/`. `www.robertmusin.dev` rimanda al dominio principale; la posta resta su OVH.

Si lavora sul ramo `v3`: finché le modifiche non arrivano su `main` il sito non cambia. Ogni versione pubblicata resta nel pannello di Cloudflare e si può ripristinare da lì.

`index.html` nella radice serve solo a chi arriva dal vecchio indirizzo di GitHub Pages: rimanda a https://robertmusin.dev.

## Il modulo

Quattro domande: cosa ti serve (un riquadro per servizio, con il suo colore), come ti chiami, dove ti rispondo, due righe facoltative. Nella pagina di un servizio il suo riquadro è già scelto. `functions/api/contatto.js` è l'unico indirizzo che risponde un programma (Cloudflare Pages Functions); il lavoro lo fa `contatti/`:

- `ricevi.js` controlla la richiesta, la salva nel database D1 del Radar (tabella `requests` in `radar/schema.sql`) e fa partire due email con Resend: una a Robert, una di conferma a chi ha scritto.
- `email.js` disegna le due email. I testi della conferma stanno in `src/content/site.json`, voce `brief.mail`.
- `testi.js` lo scrive la build: non si tocca a mano.

Se Resend non risponde, entro un'ora l'email la manda il Radar per un'altra strada (`radar/src/requests.js`), che cancella anche le richieste dopo dodici mesi. Lo spam si ferma senza immagini da cliccare: un campo nascosto, il tempo di scrittura, un limite di richieste all'ora. Nella conferma il testo libero non compare mai, così nessuno può usarla per scrivere ad altri.

Sul progetto Pages servono due cose: il segreto `RESEND_API_KEY` e il database `radar` collegato con il nome `DB`. Le email partono da `mail.robertmusin.dev`, i cui record DNS sono quelli di Resend.

Le prove (Resend, DNS e IP finti, il codice è quello vero): `cd radar && npm install && npm test`.

## Cambiare i testi

Tutti i testi stanno in `src/content/`, in file JSON:

| File | Cosa contiene |
| --- | --- |
| `site.json` | Nome, email, numero di WhatsApp (`phone`: il link della chat nasce da qui), GitHub, menu, modulo dei contatti (`brief`, con la promessa delle 24 ore), P.IVA, testi dell'interfaccia (`ui`) |
| `voci.json` | Le parole dei clienti: chi parla, il lavoro collegato, la frase breve (home, città, mestieri) e quella lunga (pagina del lavoro). Si copiano come le hanno scritte: i tagli si segnano con […] |
| `home.json` | Tutti i testi della home, titolo e descrizione per Google |
| `servizi/*.json` | Una pagina per servizio: il colore (`theme`, lo stesso in home, menu, città e prezzi), titolo, testi, i testi dei disegni (`scene`), a chi serve (`for`: per ogni frase, in `sheets`, l'oggetto 3D e il colore del foglio), la prova interattiva (`demo`), domande frequenti, lavori collegati |
| `lavori/*.json` | Una pagina per lavoro: testi, immagini, strumenti, link, e il manifesto (`poster`). Con `"page": false` il lavoro compare solo in home. In `did` ogni punto ha il suo disegno in `x` (vedi «I disegni») |
| `settori/*.json` | Le pagine «Per chi»: testi, colori della carta (`theme`), oggetto 3D (`obj`), prova interattiva (`demo_id`) e i lavori già fatti da mostrare (`cases`). Compaiono anche in home, nel menu e nel piede |
| `citta/*.json` | Milano e Zurigo: il colore (`theme`) e la scritta sul tram (`tram`) |
| `pagine/prices.json` | La pagina Prezzi. I numeri stanno solo qui, nella voce `list`, in euro e in franchi: negli altri testi si scrive `{vetrina.it}` o `{negozio.ch}` e la build mette la cifra |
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
- `src/js/`: il motore, in moduli numerati che la build unisce in `site.js`. `pages/` contiene gli script che servono solo ad alcune pagine (`demo.js`, `lab.js`, `prices.js`, `scene.js`).
  - `10-type.js` titoli in caratteri di legno e in pixel; `20-shaders.js`, `21-objects.js`, `22-engine.js` l'occhio e gli oggetti 3D (raymarching, un solo contesto WebGL, cinque retini)
  - `30-posters.js` i manifesti; `45-tunnel.js` sul telefono, il tunnel di manifesti dentro la pupilla (mentre va, `50-home.js` allunga la strada con `--run`: per quanto si scorra veloce la pagina non lo sorpassa); `31-wall.js` il muro che si strappa; `32-press.js` i quattro rulli d'inchiostro di «Come lavoro» (WebGL2)
  - `40-lids.js` le palpebre fra una pagina e l'altra; `50-home.js` le scene della home; `60-contact.js` il modulo dei contatti e il suo volo nella pupilla; `70-ui.js` menu, cursore, retini; `90-main.js` il ciclo principale
- I disegni: ogni punto di una pagina è una piccola scena che parte quando si vede. Stile in `src/assets/css/scene.css` (lo stato finale è quello scritto, con JavaScript si parte da prima: `.sc:not(.go)`), movimento in `src/js/pages/scene.js`.
  - servizi: un modello per pagina in `src/templates/scene/<servizio>/`
  - tutte le altre: `src/templates/_scenes.html`, dove `x.k` nel JSON sceglie il disegno e gli altri campi sono i suoi testi. I numeri e i nomi inventati vanno detti in `note`
  - pezzi veri dei lavori in `src/assets/img/pezzi/`, i sei oggetti dei servizi in `src/assets/img/oggetti/`
- `src/og/`: le immagini per i social, fotografate dalle pagine vere con `tools/capture.py` (serve Chrome con Playwright). Rifalle se cambi un titolo.
- `tools/build.py`: pagine, dati strutturati (JSON-LD), `sitemap.xml`, `robots.txt`, `llms.txt`, manifest e icone (`tools/icons.py`).
- `tools/glyphs.py`: i contorni delle lettere di legno, da rifare solo se cambia il font.
- Font Archivo (licenza SIL OFL, in `src/assets/fonts/OFL.txt`) e Lenis (licenza MIT) sono inclusi nel sito.

## Accessibilità e prestazioni

- Con "riduci movimento" niente animazioni: i manifesti diventano un elenco e l'occhio resta aperto e fermo.
- I titoli disegnati hanno sempre il testo vero accanto, per lettori di schermo e motori di ricerca.
- Senza WebGL o senza JavaScript il sito resta leggibile e navigabile.
- Ogni disegno misura quanto costa: su un computer lento i punti si ingrandiscono, la pagina resta fluida. Aggiungendo `?hq` all'indirizzo resta sempre al massimo dettaglio.
