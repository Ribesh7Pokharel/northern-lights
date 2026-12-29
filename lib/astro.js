import {MAGLAT,DIPOLE} from './data.js';

// Sun, moon and magnetic field. Angles are degrees unless a name says otherwise.
export const D2R=Math.PI/180, HOUR=36e5, DAY=864e5;
export const sin=d=>Math.sin(d*D2R), cos=d=>Math.cos(d*D2R), mod=(a,n)=>((a%n)+n)%n, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const days=t=>t/DAY+2440587.5-2451545;
export const sidereal=t=>mod(280.46061837+360.98564736629*days(t),360); // Greenwich

export function sunPos(t){
  const n=days(t), L=280.46+.9856474*n, g=357.528+.9856003*n;
  const lon=L+1.915*sin(g)+.02*sin(2*g), e=23.439-4e-7*n;
  return {lon:mod(lon,360),ra:Math.atan2(cos(e)*sin(lon),cos(lon))/D2R,dec:Math.asin(sin(e)*sin(lon))/D2R};
}
export function moonPos(t){
  const T=days(t)/36525;
  const lon=218.32+481267.881*T+6.29*sin(134.9+477198.85*T)-1.27*sin(259.2-413335.38*T)+.66*sin(235.7+890534.23*T)+.21*sin(269.9+954397.7*T)-.19*sin(357.5+35999.05*T)-.11*sin(186.6+966404.05*T);
  const lat=5.13*sin(93.3+483202.03*T)+.28*sin(228.2+960400.87*T)-.28*sin(318.3+6003.18*T)-.17*sin(217.6-407332.2*T);
  const e=23.439, l=cos(lat)*cos(lon), m=cos(e)*cos(lat)*sin(lon)-sin(e)*sin(lat), n=sin(e)*cos(lat)*sin(lon)+cos(e)*sin(lat);
  return {lon:mod(lon,360),lat,ra:Math.atan2(m,l)/D2R,dec:Math.asin(n)/D2R};
}
export function altAz(b,t,lat,lon,moon){
  const H=sidereal(t)+lon-b.ra;
  let alt=Math.asin(sin(lat)*sin(b.dec)+cos(lat)*cos(b.dec)*cos(H))/D2R;
  const az=mod(Math.atan2(-cos(b.dec)*sin(H),cos(lat)*sin(b.dec)-sin(lat)*cos(b.dec)*cos(H))/D2R,360);
  if(moon)alt-=.95*cos(alt); // parallax
  return {alt,az};
}
export const sunAt=(t,p)=>altAz(sunPos(t),t,p.lat,p.lon);
export const moonAt=(t,p)=>altAz(moonPos(t),t,p.lat,p.lon,true);
export function moonPhase(t){
  const s=sunPos(t), m=moonPos(t), age=mod(m.lon-s.lon,360), lit=(1-cos(m.lat)*cos(age))/2;
  const name=lit<.03?'new moon':lit>.97?'full moon':(age<180?'waxing ':'waning ')+(lit<.45?'crescent moon':lit>.55?'gibbous moon':'half moon');
  return {age,lit,name};
}

export function magLat(lat,lon){
  const y=(clamp(lat,-90,90)+90)/5, x=mod(lon+180,360)/10, i=Math.min(35,Math.floor(y)), j=Math.floor(x)%36, v=y-i, u=x-Math.floor(x), k=(j+1)%36;
  return ((MAGLAT[i][j]*(1-u)+MAGLAT[i][k]*u)*(1-v)+(MAGLAT[i+1][j]*(1-u)+MAGLAT[i+1][k]*u)*v)/10;
}
// Compass direction of the nearer magnetic pole: the way magnetic latitude grows.
export function polewardAz(p){
  const s=Math.sign(magLat(p.lat,p.lon))||1, d=2;
  const n=magLat(p.lat+d,p.lon)-magLat(p.lat-d,p.lon), e=(magLat(p.lat,p.lon+d)-magLat(p.lat,p.lon-d))/Math.max(.05,cos(p.lat));
  return mod(Math.atan2(e*s,n*s)/D2R,360);
}
export function dipoleLon(lat,lon){
  const [a,b]=DIPOLE, l=lon-b;
  return Math.atan2(cos(lat)*sin(l),cos(lat)*cos(l)*sin(a)-sin(lat)*cos(a))/D2R;
}
// Hours from magnetic midnight, -12 to 12.
export function fromMagMidnight(t,p){
  const s=sunPos(t), d=dipoleLon(p.lat,p.lon)-dipoleLon(s.dec,s.ra-sidereal(t));
  return mod(d/15+24,24)-12;
}
export function distKm(a,b){
  const h=sin((b.lat-a.lat)/2)**2+cos(a.lat)*cos(b.lat)*sin((b.lon-a.lon)/2)**2;
  return 12742*Math.asin(Math.sqrt(h));
}
export const bearing=(a,b)=>mod(Math.atan2(sin(b.lon-a.lon)*cos(b.lat),cos(a.lat)*sin(b.lat)-sin(a.lat)*cos(b.lat)*cos(b.lon-a.lon))/D2R,360);
export const angleGap=(a,b)=>Math.abs(mod(a-b+180,360)-180);
export const WINDS=['north','north-east','east','south-east','south','south-west','west','north-west'];
export const wind=az=>WINDS[Math.round(mod(az,360)/45)%8];
