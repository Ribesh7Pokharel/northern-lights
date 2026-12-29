# Northern lights tonight

A living aurora you can look around in, and where, when and how to see the real one. Plain HTML, CSS and JavaScript: no build step, server code or API key.

## Host it

Upload everything inside `site/` together. On Netlify, drag the `site` folder onto the deploy page. On Vercel, set `site` as the root directory. The `places` and `fonts` folders must stay next to `index.html`.

Then open the site and look for "Using live aurora and cloud data." at the bottom of the first screen.

To run it on your own computer: `npm run dev`, then open http://localhost:8000. There is nothing to install, but it needs Python 3. Opening `index.html` directly breaks the town search.

## Files

- `site/sky.js`: the WebGL sky
- `site/astro.js`: sun, moon and magnetic latitude
- `site/data.js`: the 12 places, webcams, typical cloud and the magnetic grid
- `site/app.js`: scoring, live data, controls and town search
- `site/places/`: about 238,000 towns, split by first letters
- `tools/`: the scripts that made `places/` and the tables in `data.js`

## Terms

- Open-Meteo is free for non-commercial use, up to 10,000 calls a day. Each new visitor uses about 12, plus 1 for each town they check.
- GeoNames and Open-Meteo are CC BY 4.0, so keep the credits in the footer.
- The Familjen Grotesk font is under the Open Font License (`site/fonts/OFL.txt`).
