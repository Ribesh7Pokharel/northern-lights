import Link from 'next/link';
import Credits from './credits.js';

// Header and footer for every page except the front page, which has its own.
export function Top(){
  return <header>
    <Link className="brand" href="/">Northern lights tonight</Link>
    <nav><a href="/aurora">All towns</a><a href="/#town">Find a town</a><a href="/#home">Watch from home</a></nav>
  </header>;
}
export function Bottom(){
  return <footer>
    <p>Kp measures how disturbed the Earth’s magnetic field is, from 0 to 9. The Kp a town needs is an estimate. The aurora’s edge sits near 66° magnetic latitude at Kp 0 and moves about 2° closer to the equator with each step.</p>
    <Credits />
  </footer>;
}
