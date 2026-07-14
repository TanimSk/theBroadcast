# theBroadcast / 播报 — System Architecture

## 1. Architecture overview

The application is a small Node.js web server with a static browser UI. The browser can read public board entries, but all writes pass through the server. The server owns password validation, JSON persistence, expiration, and the external upload API key.

```mermaid
flowchart TD
    User[Visitor browser]
    UI[Static UI\nHTML + CSS + vanilla JS]
    API[Node.js / Express server]
    Auth[Time-code validator\nHH:MM digit-sum code]
    Store[(data.json\nentries + metadata)]
    Upload[Upload proxy]
    Transfer[transfer.raphysicsedu.com\nexternal file storage]
    Env[.env\nTRANSFER_API_KEY]
    Cleanup[Expiry cleanup\n24-hour retention]

    User --> UI
    UI -->|GET /api/entries| API
    API -->|read/filter active entries| Store
    Store --> API
    API -->|public entries| UI

    UI -->|POST text + password| API
    UI -->|POST file + word + password| API
    UI -->|DELETE entry + password| API
    API --> Auth
    Auth -->|valid / invalid| API
    API -->|write text metadata| Store
    API --> Upload
    Upload -->|API key stays server-side| Env
    Upload --> Transfer
    Transfer -->|download URL| Upload
    Upload --> Store

    Cleanup --> Store
```

## 2. Request flows

### Public read

1. Browser requests `GET /api/entries`.
2. Server reads `data.json`.
3. Server removes or ignores entries older than 24 hours.
4. Server returns active entries without exposing secrets.
5. Browser renders text words as bold and file words as italic.

### Text creation

1. Visitor types text and presses Enter.
2. UI asks for the current posting password.
3. Browser sends `POST /api/entries/text`.
4. Server calculates the expected code from server time.
5. On success, server writes the text entry to `data.json`.
6. UI reloads the active entry list.

### File creation

1. Visitor drops a file into the drop zone.
2. UI asks for a display word and the current posting password.
3. Browser sends the file to `POST /api/entries/file`.
4. Server validates the password and file constraints.
5. Server uploads the file to the external transfer service using `TRANSFER_API_KEY`.
6. Server stores the returned download URL and display word in `data.json`.
7. UI reloads the active entry list.

### Reveal interaction

- Clicking a bold word updates one bottom reveal area with the stored text.
- Clicking an italic word updates the same reveal area with a download link.
- The UI scrolls to the reveal area, located after roughly two viewport heights.

## 3. Minimal API

```text
GET    /api/entries
POST   /api/entries/text
POST   /api/entries/file
DELETE /api/entries/:id
```

The server should validate all request bodies, generate IDs and timestamps, and never trust client-provided expiration dates or entry types.

## 4. Data model

```json
{
  "id": "uuid",
  "type": "text | file",
  "word": "display-word",
  "content": "text content or download URL",
  "createdAt": "2026-07-14T12:00:00.000Z",
  "expiresAt": "2026-07-15T12:00:00.000Z"
}
```

For a time of `08:37`, the code is `10_8` because `(3 + 7)_(0 + 8) = 10_8`. Validation should allow the current server minute and the immediately preceding minute to reduce failures at minute boundaries.

## 5. Security and reliability boundaries

- Keep `TRANSFER_API_KEY` in `.env`; never send it to the browser or commit it.
- Keep password validation entirely server-side.
- Apply upload size and MIME-type limits before proxying files.
- Sanitize display words before rendering them to prevent HTML injection.
- Escape stored text when inserting it into the DOM.
- Serialize JSON writes or use a write queue so concurrent submissions do not overwrite one another.
- Use atomic temporary-file replacement when saving `data.json`.
- Treat the rotating code as a lightweight posting gate, not strong authentication.
- Return generic upload errors to visitors while logging detailed server-side failures.

## 6. Deployment shape

```mermaid
flowchart LR
    Browser[Browser]
    Server[Persistent Node.js host\nExpress + static files]
    Disk[(Persistent disk\ndata.json)]
    External[Transfer service]

    Browser <--> Server
    Server <--> Disk
    Server --> External
```

The host must provide a persistent filesystem because the first version stores metadata in `data.json`. A VPS, home server, or persistent container is suitable. A serverless deployment is not suitable without replacing the JSON file with durable object/database storage.

## 7. Main tradeoff

This design minimizes code and dependencies, but JSON storage is appropriate only for a low-volume shared board. If concurrent writes, multiple instances, backups, or larger traffic become important, replace `data.json` with SQLite or Postgres while keeping the browser API unchanged.
