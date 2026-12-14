# MaxiEditor website

The landing page for [MaxiEditor](https://github.com/Williamug/maxi-editor): a plain HTML, CSS and JavaScript site with no build step, served by [Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/) on the free plan. The demo in the hero is the real editor, loaded from npm through jsDelivr (`maxi-editor@3`), so it always shows the latest 3.x release.

The documentation is a separate site: [maxi-editor-docs](https://github.com/Williamug/maxi-editor-docs).

## Files

| File | What it is |
| --- | --- |
| `index.html`, `styles.css`, `script.js` | The page |
| `404.html` | Shown for unknown paths (`not_found_handling: "404-page"`) |
| `assets/` | Logo, social preview image, and screenshots in light and dark (`assets/shots/<name>-<theme>.webp`, swapped with the page theme) |
| `wrangler.jsonc` | Cloudflare config |
| `.assetsignore` | Files that are not published |

## Develop

```bash
npm install
npm run dev      # http://127.0.0.1:8151, with Cloudflare's routing (404 page, .assetsignore)
npm test         # Playwright and axe tests against wrangler dev
```

Run `npx playwright install chromium` once before the first test run.

## Deploy

Either connect the repository in the Cloudflare dashboard (**Workers & Pages → Create → Import a repository**, deploy command `npx wrangler deploy`, no build command), so every push to `main` deploys; or deploy from your machine:

```bash
npx wrangler login
npm run deploy
```

The site is then at `https://maxi-editor.<your-subdomain>.workers.dev`.

### Links to the docs

Docs links work out the docs site's address from the website's own, so nothing needs editing after a deploy:

| The website is on | Docs links go to |
| --- | --- |
| `maxi-editor.<account>.workers.dev` (or a preview URL) | `maxi-editor-docs.<account>.workers.dev` |
| `127.0.0.1` or `localhost` (`npm run dev`) | `http://127.0.0.1:8150` (the docs' `npm run dev`) |
| a custom domain, such as `maxieditor.dev` | `docs.maxieditor.dev` |

This relies on the Workers being named `maxi-editor` and `maxi-editor-docs` (their `wrangler.jsonc`), in the same Cloudflare account. If the docs live somewhere else, set `DOCS_URL` at the top of `script.js`. Without JavaScript, docs links go to the guides on GitHub.

### After the first deploy

In `index.html`, make `og:image` absolute (for example `https://maxi-editor.<account>.workers.dev/assets/og.png`): social networks don't accept relative image URLs.

With a custom domain, add it under the Worker's **Settings → Domains & Routes**, and the docs as `docs.` on the same domain.

## Updating the screenshots

The screenshots come from `images/` in the main repository, converted to WebP at 1400px wide. Each feature needs a `-light` and a `-dark` file; the tests check that both exist.
