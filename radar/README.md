# Radar

Ogni lunedì mattina legge come va un sito su Google e manda un'email di poche righe con una sola cosa da fare.

Gira da solo su Cloudflare: un Worker, un database D1, Workers AI e l'invio email. Costo: zero, sta nel piano gratuito.

## Cosa fa

- **Ogni ora** guarda il sitemap. Se una pagina è cambiata avvisa Bing e gli altri motori con IndexNow.
- **Ogni giorno** chiede a Google lo stato di ogni pagina: l'ha presa, non l'ha ancora presa, ha un problema.
- **Il lunedì alle 8** mette insieme i numeri della settimana, Paese per Paese, e le visite dalle risposte AI. Poi sceglie l'occasione più grossa e propone una modifica.

I conti decidono dove intervenire. L'AI scrive solo la proposta (un titolo nuovo, una domanda da aggiungere) e delle regole fisse la controllano: lunghezza giusta, parole cercate presenti, nessun numero o promessa che nella pagina non c'è. Se l'AI non risponde, l'email parte lo stesso.

## Nessuna chiave di Google

Il Worker firma un documento che vale dieci minuti. Google controlla la firma con la chiave pubblica su `/jwks.json` e in cambio dà un permesso che scade in mezz'ora (workload identity federation). Non c'è nessuna chiave da copiare, incollare o perdere.

## File

| File | Cosa contiene |
| --- | --- |
| `src/index.js` | il giro di ogni ora e l'email del lunedì |
| `src/site.js` | sitemap, avvisi ai motori, lettura delle pagine |
| `src/google.js` | permessi, Search Console, stato delle pagine |
| `src/report.js` | i conti: cosa sale, cosa scende, dove conviene intervenire |
| `src/advice.js` | la proposta scritta dall'AI e le regole che la controllano |
| `src/mail.js` | l'email |
| `src/web.js` | l'indirizzo pubblico e il collegamento iniziale con Google |

## Provarlo

```
npm install
npm test
```

Le prove girano in un mondo finto: sito, Google, motori di ricerca, AI e posta sono simulati, il codice è quello vero.
