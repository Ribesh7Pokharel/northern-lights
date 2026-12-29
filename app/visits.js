'use client';
import {Analytics} from '@vercel/analytics/next';

// Counts page visits with Vercel Web Analytics. The part after # is removed first, because it can hold someone's rough location.
const strip=e=>({...e,url:e.url.split(/[?#]/)[0]});
export default function Visits(){return <Analytics beforeSend={strip} />}
