# Embeddable chat widget

A standalone, framework-free TypeScript widget. It is bundled with esbuild into a single
`build/widget.js` file, so customers add one `<script>` tag and do not install React or any
other dependency. The UI is mounted in a host element appended to `<body>` and rendered inside
a shadow root; all CSS lives in the shadow root and server data is only ever written with
`textContent`.

## Build

```bash
cd widget
npm install
npm run build      # -> build/widget.js (minified, ES2018)
npm run typecheck  # optional, tsc --noEmit
```

The backend also serves the built file at `GET /widget.js` (see `backend/src/app.ts`). If the
bundle is missing, that endpoint returns 404 with a message asking you to build it.

## Loading snippet

```html
<script src="https://YOUR-DOMAIN.com/widget.js" data-bot-id="BOT_1001" defer></script>
```

- `data-bot-id` is required. It is read from `document.currentScript.dataset.botId`.
  The fallback `window.CHATBOT_SAAS_BOT_ID` is also supported, as is a script with
  `data-bot-id` when `currentScript` is unavailable. IDs are uppercased and validated against
  the backend's `^[A-Z0-9_]{4,32}$` rule.
- The API base defaults to **the script's origin + `/api/v1`**. For the snippet above that is
  `https://YOUR-DOMAIN.com/api/v1`. Override it with `data-api-base` on the script tag or with
  `window.CHATBOT_SAAS_API_BASE`; the script attribute wins.
  In local development, point at the backend explicitly:
  `data-api-base="http://localhost:4000/api/v1"`.
- A second script tag for the same bot replaces the first widget instance, which makes
  framework remounts safe.

### Request flow

1. `GET {API_BASE}/chat/config/{botId}` loads the public config. While it is in flight the
   panel shows a typing indicator; on failure an error message with a **Retry** button is shown.
2. The config response uses the API envelope: `{ success: true, data: { id, name, welcomeMessage, appearance } }`.
3. Sending a message posts
   `{ chatbotId, sessionId, message, pageUrl: location.href }` to `{API_BASE}/chat/message`.
   On a network or API failure, an error bubble with **Retry** appears and resends the same
   text without duplicating the user bubble.
4. The session ID is stored in `localStorage` under `chatbot-saas:session:<botId>` (a
   per-page random ID is used if storage is blocked). Conversation history is kept in memory,
   capped at 20 entries, and is never persisted by the widget.

### Appearance mapping

Values come from `data.appearance` in the config response (`backend/src/modules/chatbots/chatbot.service.ts`):

| Config field | Widget behaviour |
| --- | --- |
| `primaryColor` | Validated as `#RRGGBB`, applied as a CSS custom property |
| `position` | `bottom-left` or `bottom-right` (default) |
| `buttonText` | Launcher label and accessible name |
| `headerText`, `chatbotName`, `name` | Panel header title (first non-empty value wins) |
| `icon` | One of `MessageCircle`, `Chat`, `Bot`, `Headphones`; unknown values use the default |
| `avatar` | HTTP(S) URL shown in the header; anything else is ignored |
| `welcomeMessage` (config or appearance) | First assistant bubble |
| `initialSuggestions` | Up to 10 chips; clicking a chip sends that message |
| `fontFamily` | Sanitized to safe font characters, with a system-font fallback |

## Installation

### Plain HTML

Place the snippet just before `</body>`, or keep `defer` in `<head>`. Replace the domain and bot
ID:

```html
<script
  src="https://YOUR-DOMAIN.com/widget.js"
  data-bot-id="BOT_1001"
  data-api-base="https://api.example.com/api/v1"
  defer
></script>
```

For a local `index.html` served over HTTP (for example `http://localhost:8080`):

```html
<script
  src="http://localhost:4000/widget.js"
  data-bot-id="YOUR_ACTIVE_BOT_ID"
  data-api-base="http://localhost:4000/api/v1"
  defer
></script>
```

The bot must be `ACTIVE`. If you have configured allowed domains, add and verify `localhost`
so `http://localhost:8080` is permitted. Opening the file with `file://` is not recommended
because the browser reports an empty hostname.

### WordPress

Add this to the active theme's `functions.php` (or a small site-specific plugin). Changing the
bot ID or API base means editing these two string literals; no JavaScript editing is needed on
pages or posts.

```php
add_action('wp_enqueue_scripts', function (): void {
    wp_enqueue_script(
        'chatbot-saas-widget',
        'https://YOUR-DOMAIN.com/widget.js',
        [],
        '1.0.0',
        true
    );
});

add_filter('script_loader_tag', function (string $tag, string $handle): string {
    if ('chatbot-saas-widget' !== $handle) {
        return $tag;
    }
    return str_replace(
        '<script ',
        '<script defer data-bot-id="BOT_1001" data-api-base="https://api.example.com/api/v1" ',
        $tag
    );
}, 10, 2);
```

If a caching/minification plugin rewrites script tags, exclude `chatbot-saas-widget` or add the
attributes again in the plugin's allow-list.

### React

Inject the script from an effect rather than using a JSX `<script>` tag (React does not execute
script elements rendered as JSX):

```tsx
useEffect(() => {
  const script = document.createElement('script');
  script.src = 'https://YOUR-DOMAIN.com/widget.js';
  script.dataset.botId = 'BOT_1001';
  script.dataset.apiBase = 'https://api.example.com/api/v1';
  script.defer = true;
  document.body.appendChild(script);

  return () => {
    script.remove();
    document.querySelector('[data-chatbot-saas-widget="BOT_1001"]')?.remove();
  };
}, []);
```

The cleanup matters with React StrictMode's double effect invocation; adding the script again
re-mounts a fresh widget.

### Shopify

1. Go to **Online Store → Themes → Edit code**.
2. Open `layout/theme.liquid` and paste the snippet immediately before `</body>`.
3. Alternatively, add a **Custom HTML** section with the same snippet if your theme supports it.
4. Replace the domain with the URL where `widget.js` is served; do not use a Shopify asset URL
   unless it serves the built JavaScript with the correct MIME type.

Theme editors may strip unknown attributes from arbitrary HTML blocks, so verify the rendered
page source contains `data-bot-id` after publishing.

## Allowed domains

The widget posts `pageUrl: location.href`; the backend derives the hostname from that URL and
checks it against the chatbot's verified domains before answering. To allow a site:

1. In the customer dashboard, add the domain to the chatbot (e.g. `example.com`, no scheme or
   `www.`).
2. Copy the verification token and add a DNS TXT record:
   `_chatbot-saas.example.com` → `chatbot-saas=<token>`. Then run verification in the dashboard.
   If DNS cannot be queried from the backend, the dashboard token can be supplied as a manual
   verification fallback.
3. Make sure the chatbot is `ACTIVE` and its subscription is usable. `GET /chat/config/:botId`
   only returns ACTIVE bots, and `POST /chat/message` also checks subscription and usage limits.

If a chatbot has **no domains configured**, the backend currently allows any hostname. Once any
domain is added and verified, only those hostnames are accepted. CORS is intentionally permissive
because the widget runs on third-party origins; the domain check, not CORS, is the security
control.

## Host page notes

- Content Security Policy: allow the widget script host in `script-src` and the API base in
  `connect-src`. The widget injects its CSS as a `<style>` element inside the shadow root, so a
  strict `style-src` without `'unsafe-inline'` (or a hash/nonce matching that style content)
  will block styling; check your page's CSP reporting.
- The widget uses `fetch`, `AbortController`, shadow DOM via `attachShadow`, `localStorage`,
  and `crypto.getRandomValues` when available, with a fallback for the last one.
- Multiple widgets with different bot IDs can coexist; each has its own host, shadow root and
  session key.
