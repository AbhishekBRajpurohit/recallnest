# Operations

Everyday commands for running and checking Second Brain.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Start the server (reads `.env`). |
| `npm run dev` | Start the server and restart it whenever a file changes. |
| `npm run check` | Syntax-check every `.js`/`.mjs` file with `node --check`. |
| `npm test` | Run all tests. |

Stop the server with Ctrl+C. It closes the SQLite database cleanly before exiting.

## Environment variables

Set these in `.env` (see `.env.example`).

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on. |
| `HOST` | `127.0.0.1` | Interface to bind to. |
| `APP_ORIGIN` | `http://localhost:3000` | Exact origin allowed to send write requests. |
| `DB_PATH` | `data/brain.sqlite` | SQLite database file. |
| `LOG_REQUESTS` | off | Set to `true` to log `time METHOD path status duration` for every request. Query strings are dropped and long token-like path segments are shown as `:id`. |
| `AI_ENABLED` | `false` | Turn on local Ollama summaries and semantic search. |
| `OLLAMA_URL`, `CHAT_MODEL`, `EMBED_MODEL` | see `.env.example` | Ollama connection and models. |
| `RESEND_API_KEY`, `EMAIL_FROM` | empty | Credentials for the weekly digest email. |

## Static file caching

Files in `public/` are served with `Cache-Control: no-cache`, a weak `ETag` (the browser gets
`304 Not Modified` when nothing changed) and gzip for text files over 1 KB.
When you change a cached file, bump the cache name in `public/sw.js` so installed copies update.
