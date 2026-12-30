import localFont from 'next/font/local';
import './globals.css';
import Visits from './visits.js';
import {SITE} from '../lib/site.js';

const font=localFont({src:'./fonts/familjen-grotesk.ttf',weight:'400 700',variable:'--font'});

export const metadata={
  metadataBase:new URL(SITE),
  title:'Northern lights tonight',
  description:'A living aurora you can look around in, and where, when and how to see the real one.',
  openGraph:{siteName:'Northern lights tonight',type:'website'},
  twitter:{card:'summary_large_image'},
  verification:{google:'tljhdPc8kBTGUWgpnBUkNpjiyDZAb64qdxdgLfBZotU'} // Google Search Console: keep this, or the site loses its verification
};
export const viewport={themeColor:'#07131a',colorScheme:'dark'};

export default function Layout({children}){
  return <html lang="en" className={font.variable} data-scroll-behavior="smooth"><body>{children}<Visits /></body></html>;
}
