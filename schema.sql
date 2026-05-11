-- Base de données KolibaPay — à exécuter dans Cloudflare D1 Console
CREATE TABLE IF NOT EXISTS leads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    email       TEXT    NOT NULL,
    subject     TEXT    DEFAULT '',
    message     TEXT    DEFAULT '',
    status      TEXT    DEFAULT 'nouveau',
    notes       TEXT    DEFAULT '',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);
