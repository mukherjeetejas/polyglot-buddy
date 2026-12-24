# Database export (content only)

A snapshot of the **content** collections of the `wortweg` MongoDB database, as MongoDB Extended JSON
(one JSON array per collection):

| File | Collection | Documents |
|---|---|---|
| `wortweg/words.json` | `words` | 450 |
| `wortweg/exercises.json` | `exercises` | 180 |
| `wortweg/lessons.json` | `lessons` | 100 |
| `wortweg/content_meta.json` | `content_meta` | 1 (version 1.0.1 + seed checksum) |
| `wortweg/_indexes.json` | – | index definitions, for reference |

**No user data is included**: no accounts, emails, password hashes, progress or attempts.

## You usually don't need this

The backend builds these collections itself: on start it seeds MongoDB from `content/seed/` whenever the seed
checksum differs from `content_meta`. Just run the backend (see the main README). This export is for inspecting
the data, or for loading it into a database without running the backend.

## Restore

Requires [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools) (`mongoimport`).
`--drop` replaces each collection; user collections are not touched.

```bash
# from the repo root (bash / macOS / Linux / Git Bash)
for c in words exercises lessons content_meta; do
  mongoimport --uri "mongodb://localhost:27017/wortweg" --collection "$c" --drop --jsonArray --file "db/wortweg/$c.json"
done
```

```powershell
# from the repo root (PowerShell)
foreach ($c in 'words','exercises','lessons','content_meta') {
  mongoimport --uri "mongodb://localhost:27017/wortweg" --collection $c --drop --jsonArray --file "db/wortweg/$c.json"
}
```

Because `content_meta` holds the matching checksum, the backend will log `Content up to date (version 1.0.1)`
and leave the restored data as it is. If the seed files change later, the backend re-seeds on its next start.
