'use client';
import {useEffect} from 'react';
import {start} from '../lib/page.js';

// Starts the sky, the controls and the search once the page is on screen.
export default function Live(){
  useEffect(()=>start(),[]);
  return null;
}
