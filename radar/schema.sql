-- Le pagine del sito, come le vede il sitemap e come le vede Google.
CREATE TABLE IF NOT EXISTS pages (
  url        TEXT PRIMARY KEY,
  place      INTEGER,          -- posizione nel sitemap: è l'ordine dei puntini nell'email
  lastmod    TEXT,             -- data scritta nel sitemap
  announced  TEXT,             -- ultima data già annunciata a Bing e agli altri motori
  first_seen TEXT NOT NULL,
  gone_at    TEXT,             -- da quando non è più nel sitemap
  verdict    TEXT,             -- PASS = la pagina è su Google
  coverage   TEXT,             -- la spiegazione di Google, in italiano
  fetch      TEXT,
  canonical  TEXT,             -- l'indirizzo che Google ha scelto per la pagina
  crawled_at TEXT,
  checked_at TEXT,
  on_google  TEXT              -- da quando il Radar la vede su Google
);

-- Un riepilogo a settimana.
CREATE TABLE IF NOT EXISTS reports (
  week     TEXT PRIMARY KEY,   -- il lunedì, AAAA-MM-GG
  made_at  TEXT NOT NULL,
  facts    TEXT,               -- i numeri da cui nasce l'email
  advice   TEXT,               -- la cosa da fare
  topic    TEXT,               -- per non ripetere lo stesso consiglio
  subject  TEXT,
  body     TEXT,
  tries    INTEGER NOT NULL DEFAULT 0,
  sent_at  TEXT
);

CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS log (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  at   TEXT NOT NULL,
  job  TEXT NOT NULL,
  ok   INTEGER NOT NULL,
  note TEXT
);

-- Le richieste arrivate dal modulo dei contatti (le scrive functions/api/contatto.js del sito).
CREATE TABLE IF NOT EXISTS requests (
  id      TEXT PRIMARY KEY,
  at      TEXT NOT NULL,
  lang    TEXT NOT NULL,
  page    TEXT NOT NULL,      -- la pagina da cui hanno scritto
  name    TEXT NOT NULL,
  job     TEXT,
  need    TEXT NOT NULL,      -- cosa serve: la chiave del servizio
  soon    INTEGER NOT NULL,   -- per quando: la posizione nell'elenco
  contact TEXT NOT NULL,      -- email o telefono, come l'hanno scritto
  mail    TEXT,               -- la casella, in forma semplice: per non mandare due conferme alla stessa persona
  more    TEXT,
  doubt   INTEGER NOT NULL,   -- 1 = forse spam
  who     TEXT,               -- codice ricavato dall'IP, solo per contare; il Radar lo cancella dopo un giorno
  mailed  TEXT,               -- quando è partita l'email a Robert: finché è vuoto ci pensa il Radar
  copied  TEXT,               -- quando è partita la conferma
  tries   INTEGER NOT NULL DEFAULT 0,
  error   TEXT
);
CREATE INDEX IF NOT EXISTS requests_at ON requests (at);
