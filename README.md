# 🌱 Fertilizer Nutrient Calculator

A single-page web app that converts an applied fertilizer rate (kg/ha) into **elemental Nitrogen (N), Phosphorus (P) and Sulfur (S)** contributed per hectare. Includes a built-in database of common fertilizers (DAP, Urea, NPK 19‑19‑19, 20‑20‑0‑13, 10‑26‑26, ammonium sulphate, zinc sulphate, magnesium sulphate), fuzzy name matching, lb/acre ↔ kg/ha conversion, a custom-fertilizer editor, and CSV export.

> The whole app builds to a **single self-contained `dist/index.html` file** thanks to `vite-plugin-singlefile`. There is no backend — custom entries are stored in `localStorage`.

---

## 🚀 One-click deploy

| Platform        | Button |
| --------------- | ------ |
| **Vercel**      | [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-username/fertilizer-calculator) |
| **Netlify**     | [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/your-username/fertilizer-calculator) |
| **Cloudflare**  | [![Deploy to Cloudflare Pages](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/your-username/fertilizer-calculator) |

> Replace `your-username/fertilizer-calculator` in the URLs above with your actual GitHub repo path.

---

## 🛠️ Local development

```bash
npm install
npm run dev        # start the dev server (http://localhost:5173)
npm run build      # production build → dist/index.html
npm run preview    # preview the production build locally
```

Requires **Node.js ≥ 18**.

---

## 🌐 Deploy manually (any static host)

The build output is a single file: `dist/index.html` (≈ 240 kB, gzip ≈ 72 kB). You can host it literally anywhere — S3, GitHub Pages, Firebase Hosting, an Nginx box, etc.

### Drag-and-drop (no Git required)
1. `npm install && npm run build`
2. Go to **https://app.netlify.com/drop**
3. Drag the `dist/` folder onto the page → instant URL.

### GitHub Pages
```bash
npm install -D gh-pages
# add to package.json scripts:
#   "predeploy": "npm run build"
#   "deploy":    "gh-pages -d dist"
npm run deploy
```
Then enable Pages on the `gh-pages` branch in your repo settings.

### Cloudflare Pages
- Connect your repo at <https://pages.cloudflare.com>
- Build command: `npm run build`
- Build output: `dist`
- Node version: `20`

### Vercel
- Import the repo at <https://vercel.com/new>
- Framework is auto-detected as **Vite** — just click **Deploy**.

### Plain Nginx
```
server {
  listen 80;
  server_name yourdomain.com;
  root /var/www/fertilizer/dist;
  index index.html;
  location / { try_files $uri $uri/ /index.html; }
}
```

---

## 📦 What's included

- `vercel.json` — auto-detected by Vercel (rewrites + security headers)
- `netlify.toml` + `_redirects` — auto-detected by Netlify
- `public/_headers` — used by Cloudflare Pages
- `.github/workflows/deploy.yml` — CI build + artifact upload
- `.gitignore` — keeps `node_modules` and `dist` out of Git

Every host will simply run `npm run build` and serve `dist/`. No environment variables are required.

---

## 🧪 Tests

The app includes 22 built-in unit tests covering every mapping (Urea 100 → 46 N, DAP 100 → 18 N & 19.78 P, 20-20-0-13 150 → 30/30/19.5, NPK 19 phosphate-P, etc.). The green badge in the header shows pass count; click it to view every test.

---

## 📝 License

MIT
