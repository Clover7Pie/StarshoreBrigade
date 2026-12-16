import { swords, type Weapon } from './rules';
import type { Skill } from './skills';

export function skillFlash(skill: Skill, els: HTMLElement[]){
 if(skill==='flame')swordFlash('crab',els,'#ff8861');
 if(skill==='frost')swordFlash('dragon',els,'#54e4ff');
}

export function swordFlash(weapon: Weapon, els: HTMLElement[], color: string = swords[weapon].color){
 if(weapon==='basic'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(const el of els){
  const r=el.getBoundingClientRect(),size=Math.max(34,Math.min(106,r.width*1.75));
  const f=document.createElement('span');
  const path=weapon==='crab'?'M4 91 52 26 45 43 92 4 40 72 46 55Z M36 96 64 56 95 31 74 60Z':'M10 8Q-1 86 95 44Q27 96 10 8Z M80 2 83 13 94 16 83 19 80 31 77 19 66 16 77 13Z';
  f.innerHTML='<svg viewBox="0 0 100 100" style="width:100%;height:100%"><path d="'+path+'" fill="#fff9d6" stroke="'+color+'" stroke-width="2"/></svg>';
  Object.assign(f.style,{position:'fixed',zIndex:"99",pointerEvents:'none',width:size+'px',height:size+'px',left:r.left+(r.width-size)/2+'px',top:r.top+(r.height-size)/2+'px',filter:'drop-shadow(0 0 6px '+color+')'});
  const parent=el.closest('dialog')||document.body;
  parent.appendChild(f);
  const animation=f.animate([{transform:'scale(.5) rotate(-28deg)',opacity:0},{transform:'scale(1.04) rotate(0deg)',opacity:1,offset:.29},{transform:'scale(1.38) rotate(16deg)',opacity:0}],{duration:370,easing:'ease-out'});
  animation.onfinish=animation.oncancel=()=>f.remove();
 }
}
