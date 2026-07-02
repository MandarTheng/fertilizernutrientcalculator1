# 🚀 Deployment Guide

The app builds to a **single self-contained `dist/index.html`** (~240 kB). There is **no backend, no environment variables, no API keys** required — any static host works.

## ✅ Pre-flight checklist

Before deploying, confirm locally:

```bash
npm install
npm run build
npm run preview   # open the URL it prints and test
```

If `npm run build` succeeds, you're ready to deploy.

---

## 1️⃣ Vercel (easiest)

**Easiest path — connect GitHub:**

1. Push your code to a GitHub repo.
2. Go to <https://vercel.com/new> and sign in with GitHub.
3. Click **Import** next to your repo.
4. Vercel auto-detects **Vite**:
   - Build command: `npm run build`
   - Output directory: `dist`
5. Click **Deploy** → live in ~30 seconds at `https://<project>.vercel.app`.

**No GitHub? Use the Vercel CLI:**

```bash
npm i -g vercel
vercel login
vercel        # preview deploy
vercel --prod # production deploy
```

The `vercel.json` in this repo configures rewrites and security headers automatically.

---

## 2️⃣ Netlify (drag-and-drop)

**No Git, no CLI — fastest option:**

1. Run `npm run build` locally.
2. Go to <https://app.netlify.com/drop>.
3. Drag the **`dist/`** folder onto the page.
4. You get a URL immediately. Done.

**With Git:**

1. Push to GitHub.
2. Go to <https://app.netlify.com/start> and import the repo.
3. Netlify auto-detects settings from `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Click **Deploy**.

---

## 3️⃣ Cloudflare Pages

1. Push to GitHub.
2. Go to <https://pages.cloudflare.com> → **Create a project** → **Connect to Git**.
3. Configure:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variables: *none*
   - Node version: `20` (set under *Environment → Compatibility flags* or via `.nvmrc`)
4. Click **Save and Deploy**.

`public/_headers` is applied automatically for security headers.

---

## 4️⃣ GitHub Pages

```bash
npm install -D gh-pages
```

Add to `package.json`:

```json
"scripts": {
  "predeploy": "npm run build",
  "deploy": "gh-pages -d dist"
}
```

Then:

```bash
npm run deploy
```

In your repo's **Settings → Pages**, set the source to the `gh-pages` branch, root folder.

> ⚠️ GitHub Pages serves at `https://<user>.github.io/<repo>/`, so if you ever add client-side routing you'll need a `404.html` fallback (not needed for this single-page app — all routes resolve to `index.html` via the included `_redirects`-equivalent behaviour in the SPA).

---

## 5️⃣ Any static host (S3, Nginx, Firebase, Surge, etc.)

```bash
npm run build
# upload everything inside dist/ to your host
```

For SPAs, configure a fallback to `index.html` for unknown routes:
- **Nginx**: `try_files $uri $uri/ /index.html;`
- **Apache**: include an `.htaccess` with a RewriteRule
- **Firebase Hosting**: add `"rewrites": [{ "source": "**", "destination": "/index.html" }]`

---

## 🔁 Continuous deployment

Once your repo is connected to Vercel / Netlify / Cloudflare, every `git push` to `main` automatically triggers a new production deploy. Pull requests get preview URLs for free.

---

## 🩺 Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm run build` fails | Make sure Node ≥ 18. Delete `node_modules` and run `npm install` again. |
| Host shows 404 on refresh | SPA fallback isn't configured. Vercel/Netlify/Cloudflare handle this automatically with the included config files. |
| Styles missing | Confirm `src/index.css` is imported in `src/main.tsx` (it is by default). |
| Custom fertilizers disappear | They're saved in `localStorage`. They won't sync across browsers/devices — that's by design (no backend). |

That's it — pick a host above and you're live in under a minute. 🌱
