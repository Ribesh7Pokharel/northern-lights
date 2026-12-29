import {Top,Bottom} from './frame.js';

export const metadata={title:'Page not found'};
export default function NotFound(){
  return <div className="listpage"><Top /><main><h1>There’s no page here</h1>
    <p className="sub">Only towns where the aurora is realistically possible have their own page. The search covers every other town.</p>
    <div className="acts"><a className="btn main" href="/#town">Search for a town</a><a className="btn" href="/aurora">Browse towns</a></div></main><Bottom /></div>;
}
