// Chapitre collectif, indépendant des niveaux et des notes individuelles.
const zeko = (() => {
 const stops = [
  ['Campement','Une carte sous la pluie','Cette nuit, la pluie a effacé le chemin sur ma carte. Il reste trois étoiles dessinées dans un coin. Vous m’aidez à retrouver le fleuve ?'],
  ['Sentier','Une trace dans la boue','Une empreinte, deux empreintes… Les pattes d’un jaguar ! Elles suivent un sentier sous les fougères. Je passe devant.'],
  ['Crique','Un drôle de courant','Écoutez… Ça coule sous nos pieds ! Une petite crique traverse le sentier. Suivons la feuille qui flotte, elle connaît le chemin.'],
  ['Fleuve','La pirogue cachée','On a retrouvé le fleuve ! Sous les branches, une pirogue nous attend. Sur la pagaie, quelqu’un a gravé une plume identique à la mienne…']
 ];
 const key=c=>'zeko:river:1:'+c.id;
 function progress(c){
  let best=0;
  try { best=Number(localStorage.getItem(key(c)))||0 } catch {}
  const total=[c.collectiveStars,c.groups?.[1],c.groups?.[2]].reduce((a,b)=>a+(Number(b)||0),0);
  const step=Math.min(3,Math.max(0,best,total));
  if(step>best)try{localStorage.setItem(key(c),String(step))}catch{}
  return step;
 }
 function snapshot(c){
  try{return localStorage.getItem(key(c))}catch{return null}
 }
 function restore(c){
  if(!Object.hasOwn(c,'zekoBefore'))return;
  try{if(c.zekoBefore===null)localStorage.removeItem(key(c));else localStorage.setItem(key(c),c.zekoBefore)}catch{}
  delete c.zekoBefore;
 }
 function entry(c){
  const n=progress(c);
  return `<button class="zk-entry" data-go="zeko"><img src="ara.webp" alt=""><span><small>Chapitre 1 · Toute la classe</small><strong>La carte de Zéko</strong></span><b>${n===3?'Fleuve atteint':n+' / 3 ★'}　›</b></button>`;
 }
 function open(c,id){
  const n=progress(c), i=/^[0-3]$/.test(id)?Math.min(n,+id):n;
  const [place,title,text]=stops[i];
  modal('La carte de Zéko',`<div class="zk-head">Chapitre 1 · ${esc(c.name)} <b>${n}/3 ★</b></div>
  <div class="zk-map" style="--step:${n};--pos:${[58,21,49,19][i]}%;--pick:${i}">
   <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
   <path id="zk-path" pathLength="3" d="M12 69 C22 69 26 32 37 32 S51 60 63 60 S75 30 88 30" fill="none" stroke="#fff9" stroke-width="3" vector-effect="non-scaling-stroke" stroke-dasharray=".04 .04"/>
   <path pathLength="3" d="M12 69 C22 69 26 32 37 32 S51 60 63 60 S75 30 88 30" fill="none" stroke="#ffdb6b" stroke-width="5" vector-effect="non-scaling-stroke" stroke-dasharray="${n} 4"/>
   </svg>
   ${stops.map(([label],j)=>`<button style="left:${[12,37,63,88][j]}%;top:${[69,32,60,30][j]}%" data-go="zeko:${j}" aria-current="${j===i?'step':'false'}" ${j>n?'disabled':''}><b>${j>n?j+'★':j?'★':'⌂'}</b><span>${label}</span></button>`).join('')}
   <img alt="" src="ara.webp" style="left:${[12,37,63,88][i]}%">
  </div>
  <section class="zk-story" aria-live="polite"><small>${place} · Zéko</small><h2>${title}</h2><p>« ${text} »</p></section>
  <div class="actions">${i?btn('zeko:'+(i-1),'Précédent','back'):''}${i<n?btn('zeko:'+(i+1),'Suite','play','primary'):btn('close','Fermer la carte','check','primary')}</div>
  <p>${n===3?'Chapitre terminé. Tu peux relire chaque étape sur la carte.':'Chaque étoile collective de la classe ou d’un groupe révèle une étape. Les étapes découvertes restent ouvertes.'}</p>`);
 }
 function scene(page,c){
  if(!['lesson','summary','welcome'].includes(page))return;
  const n=progress(c);
  if(page==='summary'&&!c.history[0]?.won)return;
  const msg=page==='lesson'?'Je garde la carte. À vos cahiers !':page==='welcome'?['Cap sur le fleuve !','Suivons les traces !','Le fleuve est tout près !','Bienvenue au bord du fleuve !'][n]:c.history[0].discovery?stops[n][1]+' !':'Une étoile pour l’équipe !';
  const node=document.createElement('button');
  node.className='zk-scene';node.dataset.go='zeko';
  node.innerHTML='<img alt="" src="ara.webp"><strong>'+msg+'</strong>';
  const anchor=document.querySelector(page==='lesson'?'.landscape h1':'.board .greeting h1');
  if(!anchor)return;
  // Occupy only the title line, leaving instructions, marks and controls in place.
  anchor.style.position='relative';
  const original=document.createElement('span');
  original.className='zk-old';original.append(...anchor.childNodes);anchor.append(original,node);
  setTimeout(()=>{node.remove();original.replaceWith(...original.childNodes)},4600);
 }
 return {progress,entry,open,scene,snapshot,restore};
})();
