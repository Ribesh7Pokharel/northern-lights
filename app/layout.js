import localFont from 'next/font/local';
import './globals.css';

const font=localFont({src:'./fonts/familjen-grotesk.ttf',weight:'400 700',variable:'--font'});

export const metadata={
  title:'Northern lights tonight',
  description:'A living aurora you can look around in, and where, when and how to see the real one.'
};
export const viewport={themeColor:'#07131a',colorScheme:'dark'};

export default function Layout({children}){
  return <html lang="en" className={font.variable} data-scroll-behavior="smooth"><body>{children}</body></html>;
}
