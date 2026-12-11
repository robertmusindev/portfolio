# Robert Musin, portfolio

Sito personale in un'unica pagina: `index.html` contiene HTML, CSS, JavaScript, gli shader WebGL del dithering e le immagini del collage.

## Aprirlo

- Doppio clic su `index.html`, oppure `npx serve` dentro la cartella se ci lavori.
- Il font Archivo arriva da Google Fonts e lo scorrimento morbido (Lenis) da jsDelivr. Senza connessione il sito funziona lo stesso, con un font di sistema e lo scorrimento normale.

## Prima di pubblicarlo

- Sostituisci l'email di esempio `ciao@robertmusin.it`: è nella costante `MAIL` dello script e nel link della sezione Contatti.
- Rivedi le descrizioni dei progetti nella sezione Lavori.

## Pubblicarlo su Cloudflare Pages

1. In Cloudflare: Workers & Pages, poi Crea, scheda Pages, Collega a Git.
2. Scegli questo repository. Preset framework: nessuno, comando di build vuoto, cartella di output `/`.
3. Da lì ogni push su `main` rimette online il sito.
