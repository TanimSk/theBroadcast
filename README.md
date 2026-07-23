<div align="center">

# 播报

### theBroadcast

A quiet, typographic hideout for short texts and downloadable files.

`Node.js` · `Express` · `Vanilla JS` · `JSON`

</div>

<p align="center">
  <img src="docs/images/thebroadcast-home.png" alt="theBroadcast content stream" width="48%" />
  <img src="docs/images/thebroadcast-password.png" alt="theBroadcast password gate" width="48%" />
</p>

## What it does

theBroadcast hides shared content inside a continuous stream of lorem ipsum and generated words.

- Type inline and press **Enter** to protect and store a sentence.
- Drag a file anywhere onto the page to upload it.
- Text becomes a **bold random word**; files become an *italic random word*.
- Click a word to reveal its text or download link at the bottom—without changing scroll position.
- Hover a word to see when it was created.
- Entries expire automatically after 24 hours.

The board is public to read. Creating or deleting content requires the current rotating code.

## Run locally

```bash
npm install
cp .env.example .env
npm start
```

Add the upload-service key to `.env`, then open [http://localhost:3000](http://localhost:3000).

```dotenv
TRANSFER_API_KEY=replace_me
PORT=3000
BASE_PATH=
MAX_FILE_SIZE_MB=25
```

Use `?words=` to control the lorem ipsum length:

```text
/?words=100
```

The default is 50 words and the maximum is 500.

## Rotating code

The server uses 24-hour time and adds the two digits in the minute, then the two digits in the hour:

```text
19:40 → (4 + 0)_(1 + 9) → 4_10
```

The current and immediately previous minute are accepted to avoid failures at minute boundaries. This is a lightweight posting gate, not strong authentication.

## Under the surface

```text
Browser  →  Express API  →  data.json
                    └───→  transfer.raphysicsedu.com
```

- Entry metadata lives in `data.json`.
- Uploaded files are proxied through the server, so the API key never reaches the browser.
- Structured events are written to `logs/events.jsonl` and printed to the server console.
- JSON writes are queued and saved through atomic file replacement.

More detail is available in [ARCHITECTURE.md](ARCHITECTURE.md).

## Verify

```bash
npm test
```

The test suite covers rotating codes, lorem word limits, and upload-response parsing.

## Deploy with PM2 and Nginx

This repo includes a PM2 config for hosting the app at `https://2devs.net/lorem-ipsum/`.

```bash
npm install --omit=dev
pm2 start ecosystem.config.cjs
pm2 save
```

The PM2 app listens on `127.0.0.1:3001` and sets:

```dotenv
PORT=3001
BASE_PATH=/lorem-ipsum
MAX_FILE_SIZE_MB=25
```

Keep `TRANSFER_API_KEY` in `.env` on the server. PM2 supplies the deployment values above; `.env` supplies secrets and any values that are not already set by the process environment.

Add the locations from [docs/nginx-2devs-lorem-ipsum.conf](docs/nginx-2devs-lorem-ipsum.conf) inside the existing `2devs.net` Nginx server block, then reload Nginx:

```bash
sudo nginx -t
sudo systemctl reload nginx
```
