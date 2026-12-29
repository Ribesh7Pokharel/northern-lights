import {permanentRedirect} from 'next/navigation';

// A region is a heading on its country's page.
export default async function Region({params}){const {country,region}=await params;permanentRedirect(`/aurora/${country}#${region}`)}
