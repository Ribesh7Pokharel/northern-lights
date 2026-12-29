import {notFound} from 'next/navigation';
import {card,size} from '../../../../../lib/card.js';
import {findTown} from '../../../../../lib/towns.js';
import {assess} from '../../../../../lib/town.js';

export {size};
export const contentType='image/jpeg',alt='The aurora over a dark lake, with this town’s chance of seeing it';
export default async function Image({params}){
  const p=findTown(await params); if(!p)notFound(); const A=assess(p,null);
  return card(`Can you see the ${A.lights} from ${p.name}?`,A.head);
}
