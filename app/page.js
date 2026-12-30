import Live from './live.js';
import Credits from './credits.js';

export const metadata={alternates:{canonical:'/'}};

export default function Page(){
  return <>
<a className="skip" href="#town">Skip to your own town</a>

<main>
<section id="hero" aria-label="The sky">
  <canvas id="sky" tabIndex={0} role="img" aria-label="A moving aurora over a lake. Use the arrow keys to look around and plus or minus to zoom." aria-describedby="desc"></canvas>
  <div className="shade" aria-hidden="true"></div>
  <p id="hint" role="status"></p>
  <header>
    <a className="brand" href="#hero">Northern lights tonight</a>
    <nav><a href="#when">Compare places</a><a href="#town">Your town</a><a href="#home">Watch from home</a></nav>
  </header>
  <div id="kind"><span id="drawn" role="status">A drawing of a good, clear night</span><button id="mode" className="link" hidden></button></div>

  <div id="verdict">
    <h1 id="lead" className="lead">Where can you see the northern lights tonight?</h1>
    <p id="place" className="wait" role="status">Checking tonight’s sky…</p>
    <p id="land"></p>
    <p id="call"></p>
    <dl id="hours"></dl>
    <p id="better" hidden></p>
    <p id="ending" hidden></p>
    <div className="acts"><a id="ask" className="btn main" href="#town">Check your town</a><button id="tobest" hidden></button></div>
    <a id="mytown" href="#town" hidden></a>
    <details id="why" hidden>
      <summary>Why this place?</summary>
      <p id="facts"></p>
      <p id="tip"></p>
      <a id="cam" target="_blank" rel="noopener" hidden></a>
    </details>
  </div>

  <div id="dock">
    <p id="desc" hidden></p>
    <div id="compass" aria-hidden="true"><div></div></div>
    <div className="row">
      <div className="group extra" role="group" aria-label="Look around">
        <button data-look="left" aria-label="Look left"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button data-look="right" aria-label="Look right"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
        <button data-look="up" aria-label="Look up"><svg viewBox="0 0 24 24"><path d="M5 15l7-7 7 7"/></svg></button>
        <button data-look="down" aria-label="Look down"><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></button>
        <button data-look="in" aria-label="Zoom in"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
        <button data-look="out" aria-label="Zoom out"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      </div>
      <div className="group">
        <button id="pause" className="extra">Pause</button>
        <button id="sound" className="extra" aria-pressed="false">Wind sound</button>
        <button id="tour" aria-pressed="false">Tour all 12</button>
        <button id="only">Just the sky</button>
        <button id="more" aria-expanded="false" aria-controls="dock">Time and view</button>
      </div>
    </div>
    <div className="sliders">
      <label htmlFor="day"><span>Day</span><output id="dayOut" htmlFor="day"></output><input id="day" type="range" min="1" max="365" step="1" /></label>
      <label htmlFor="hour"><span>Hour, your time</span><output id="hourOut" htmlFor="hour"></output><input id="hour" type="range" min="0" max="1435" step="5" /></label>
      <button id="now">Back to now</button>
    </div>
    <div className="foot"><p id="status">Loading live aurora and cloud data…</p><button id="retry" className="link" hidden>Try again</button></div>
  </div>
</section>

<section id="nights">
  <h2>The next three nights</h2>
  <p className="sub">The best of the 12 places each night. Dates are the evening the night starts there, which can be the day before yours. Pick one to see its sky.</p>
  <ul id="nightlist"><li className="wait">Checking the forecast…</li></ul>
</section>

<section id="when">
  <h2>When each place is at its best</h2>
  <p className="sub" id="chartsub"></p>
  <div id="chart"><p className="wait">Checking the forecast…</p></div>
  <div className="key"><span><i className="k0"></i>Too bright</span><span><i className="k1"></i>Dark, poor chance</span><span><i className="k2"></i>Fair</span><span><i className="k3"></i>Good</span><span><i className="k4"></i>Very good</span></div>
  <p className="fine" id="chartnote"></p>
</section>

<section id="town">
  <div className="ask">
    <h2>Can you see it from your town?</h2>
    <p className="sub">Search any town or suburb, or type coordinates such as 27.78, 85.36. You can also <a href="/aurora">browse towns by country</a>.</p>
    <form id="find" role="search">
      <div className="combo">
        <input id="q" type="text" role="combobox" aria-label="Town, suburb or coordinates" aria-expanded="false" aria-controls="list" aria-autocomplete="list" autoComplete="off" spellCheck={false} placeholder="Try Wollert, Inverness or Duluth" />
        <ul id="list" role="listbox" aria-label="Matching places" hidden></ul>
      </div>
      <button type="submit">Check</button>
      <button type="button" id="locate" className="ghost">Use my location</button>
    </form>
    <p id="findmsg" role="status"></p>
  </div>
  <div id="answer" aria-live="polite"></div>
</section>

<section id="home">
  <h2>Can’t travel? Watch from home</h2>
  <p className="sub">These are real cameras under the aurora. The hours are the best ones of the night there, in your time.</p>
  <figure id="kiruna" hidden>
    <img id="kirunaPic" alt="Whole-sky camera picture from Kiruna, Sweden" width="760" height="760" />
    <figcaption>
      <h3>The real sky over Kiruna, Sweden</h3>
      <p className="t" id="kirunaTime"></p>
      <p>The circle is the whole sky, from horizon to horizon. North is at the top and east is on the left, as if you were lying on your back. Aurora shows as green bands or patches. On a cloudy night you see only grey or yellow cloud.</p>
      <p className="fine">Data from <a href="https://www.irf.se/en/forskning/kago/firmamentkamera/" target="_blank" rel="noopener">Kiruna allsky camera</a> provided by Kiruna Atmospheric and Geophysical Observatory at Swedish Institute of Space Physics under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. The picture is made smaller here.</p>
    </figcaption>
  </figure>
  <ul id="cams"><li className="wait">Checking which skies are dark…</li></ul>
  <p className="fine">Other people run these cameras, so one can be offline, cloudy or switched off for summer.</p>
</section>
</main>

<footer>
  <h2>How this works</h2>
  <div className="cols">
    <p>The best place is a score. It multiplies darkness, position under the aurora, clear sky, closeness to magnetic midnight and moonlight. Sun and moon are calculated for the exact date and time.</p>
    <p>Kp measures how disturbed the Earth’s magnetic field is, from 0 to 9. The aurora’s edge sits near 66° magnetic latitude at Kp 0 and moves about 2° closer to the equator with each step. The Kp a town needs is an estimate from that rule.</p>
    <p>The sky is a drawing. Its shape and colour follow the calendar, and its light, moon and direction follow the real sky. It opens on a good, clear night, unless the aurora is strong right now. Press “See it as it is now” and its brightness follows NOAA’s aurora figures and its cloud follows Open-Meteo. The curtains and stars are invented, so it is not a photo.</p>
  </div>
  <Credits />
</footer>
<dialog id="card" aria-labelledby="cardTitle">
  <h2 id="cardTitle">Your postcard</h2>
  <img id="cardPic" alt="" />
  <div className="acts"><button id="cardShare" className="main">Share</button><a id="cardSave" className="btn">Save picture</a><button id="cardSky"></button><button id="cardClose">Close</button></div>
</dialog>
<div id="tipbox" hidden />
<Live />
  </>;
}
