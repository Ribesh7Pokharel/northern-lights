# Northern lights tonight

A living aurora you can look around in, and where, when and how to see the real one. Built with Next.js. The sky is plain WebGL, with no graphics library.

## Run it

    npm install
    npm run dev

Then open http://localhost:3000. For the version visitors get: `npm run build`, then `npm start`.

## Host it

Push the repository to GitHub and import it in Vercel or Netlify. No settings or keys are needed. Then open the site and look for "Using live aurora and cloud data." at the bottom of the first screen.

When you have your own domain, set the environment variable `SITE_URL` to it, such as `https://example.com`, and deploy again. The sitemap, preview images and Google links use it. Then add `https://example.com/sitemap.xml` in Google Search Console.

Visits are counted with Vercel Web Analytics. Turn it on in the project's Analytics tab, then deploy once more. On another host, remove `app/visits.js` and its line in `app/layout.js`.

## Files

- `app/page.js`, `app/globals.css`: the page's text and look
- `app/live.js`: starts the browser code
- `app/api/`: live conditions, cloud for a town, and the backup town search
- `app/aurora/`: a page for each country and for each of 1,966 towns
- `lib/town.js`: what a town needs, used by the search and the town pages (shared)
- `lib/towns.json`: the towns that have a page, chosen by `tools/build-towns.js`
- `lib/card.js`: the preview image for shared links
- `lib/page.js`: controls, chart, town search and answers (browser only)
- `lib/scene.js`: what the sky should show for a place, a time and the live conditions
- `lib/sky.js`: the WebGL sky (browser only)
- `lib/aurora.js`: scoring, best hours and verdicts (shared)
- `lib/astro.js`: sun, moon and magnetic latitude (shared)
- `lib/feeds.js`: NOAA and Open-Meteo, fetched by the server and reused for 10 to 40 minutes
- `lib/data.js`: the 12 places, webcams, typical cloud and the magnetic grid
- `public/places/`: about 238,000 towns, split by first letters
- `tools/`: the scripts that made `public/places/` and the tables in `lib/data.js`

## Terms

- Open-Meteo is free for non-commercial use, up to 10,000 calls a day. The server fetches cloud for the 12 places once for everyone, and towns within about 10 km share an answer.
- GeoNames and Open-Meteo are CC BY 4.0, so keep the credits in the footer.
- The Kiruna camera picture (`app/api/kiruna`) is CC BY 4.0. Keep its credit beside it, and keep the 5-minute shared copy, because the institute can block heavy use. The other cameras are links only: their owners have not given permission to show pictures.
- The Familjen Grotesk font is under the Open Font License (`app/fonts/OFL.txt`).
