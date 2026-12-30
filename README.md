# Northern lights tonight

**Live site: https://northern-lights-azure-tau.vercel.app/**

A living aurora you can look around in, and where, when and how to see the real one.

![The front page: a drawn aurora over a lake, with a rating and the best hours for Fairbanks](docs/screenshot.jpg)

*The sky is a drawing, not a photo. This is its "good night" view. The site opens with it and says so, and one button shows the sky as it is now, which is often much fainter.*

## What it does

- Picks the best of 12 places to watch right now, with a plain rating and the best hours in your own time.
- Draws a moving sky you can turn and zoom, for any day and hour.
- Answers "can I see it from my town?" for about 238,000 towns, and has a page for each of 1,966 of them.
- Shows the best place for each of the next three nights, and three nights for your own town.
- Remembers your town if you ask it to, in your browser only. No account is needed.
- Suggests a camera where it is dark right now when your town has no chance.
- Makes a postcard of the sky on screen, to share or save.
- Shows the latest real sky picture from Kiruna, Sweden, when it is dark there, and links to six other cameras.

## How it works

- **The sky** is one WebGL fragment shader, with no graphics library. The sun, moon and stars are placed for the chosen place and time. The aurora's brightness follows NOAA's figures, and its cloud follows the forecast. Its exact shape is invented.
- **The rating** combines how close the aurora is, cloud, darkness, moonlight and the time of night. Around the current hour, NOAA's live reading limits it, so a weak aurora can't be rated "Good". That reading includes the sky towards the pole, because places like Hobart see the aurora low on the horizon and not overhead.
- **The data** is fetched by the server and shared by all visitors, so the free sources get few requests. Readings that are too old are fetched again, and the page says how old its data is.
- **The best hours** come from one calculation, so the top of the page, the chart, the cameras and the nights always agree.
- **When a source fails**, the site uses typical values for the time of year, says so and offers to try again. It never presents a guess as a forecast.

Built with Next.js, React and plain JavaScript. The data comes from NOAA, Open-Meteo, GeoNames and the Swedish Institute of Space Physics.

## Run it

    npm install
    npm run dev

Then open http://localhost:3000. For the version visitors get: `npm run build`, then `npm start`.

## Host it

Push the repository to GitHub and import it in Vercel or Netlify. No settings or keys are needed. Then open the site and look for "Live aurora and cloud data." at the bottom of the first screen.

When you have your own domain, set the environment variable `SITE_URL` to it, such as `https://example.com`, and deploy again. The sitemap, preview images and Google links use it. Then add `https://example.com/sitemap.xml` in Google Search Console.

Visits are counted with Vercel Web Analytics. Turn it on in the project's Analytics tab, then deploy once more. On another host, remove `app/visits.js` and its line in `app/layout.js`.

## Files

- `app/page.js`, `app/globals.css`: the page's text and look
- `app/live.js`: starts the browser code
- `app/api/`: live conditions, cloud for a town, the Kiruna picture, and the backup town search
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
