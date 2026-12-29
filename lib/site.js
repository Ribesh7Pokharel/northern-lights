// The public web address, used in the sitemap, preview images and canonical links.
// Set SITE_URL once you have a domain. Vercel and Netlify addresses are picked up by themselves.
const e=process.env,host=e.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE=(e.SITE_URL||(host&&'https://'+host)||(e.NETLIFY&&e.URL)||'http://localhost:3000').replace(/\/$/,'');
