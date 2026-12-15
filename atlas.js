const archipelago=(()=>{
 const places=['Le Carbet','Les Cascades','Le Sommet','La Canopée','Le Phare','Le Temple','Le Campement'];
 const art=c=>({'5A':0,'5C':1,'6B':2,'6C':3,'6F':4,'Classe test':5,'Classe Test 2':6})[c.name]??([...c.name].reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%7);
 const weather=c=>{
  const log=c.history?.[0]||(Array.isArray(c.skyLog)?c.skyLog[0]:null);
  const label=log?.label||'Aucun bilan';
  const type=/très agit/i.test(label)?4:/agit/i.test(label)?3:/perturb/i.test(label)?2:/calme/i.test(label)?1:0;
  return {type,label};
 };
 const limit=()=>innerWidth<660?4:innerWidth<1050?5:6;
 let fold=false,offset=0,previousId='',off=()=>{},size=limit();
 const tones=['','calm','wind','rain','storm'];
 function scene(classes,c,h,date){
  size=limit();
  const idx=classes.indexOf(c);
  if(previousId!==c.id||offset>=classes.length)offset=Math.floor(Math.max(0,idx)/size)*size;
  previousId=c.id;
  const light=h<5||h>=18?'night':h<8?'dawn':h<16?'sun':'late';
  const part=classes.slice(offset,offset+size);
  const pageCount=Math.ceil(classes.length/size);
  const active=weather(c);
  const stamp=esc(c.name);
  const unit=n=>n+' élève'+(n>1?'s':'');
  const star=c=>'<span class="at-star">'+icon('star')+Number(c.collectiveStars||0)+'</span>';
  const used=new Set();
  const terrain=part.map(cl=>{
   let n=art(cl);
   while(used.has(n))n=(n+1)%places.length;
   used.add(n);return n;
  });
  const entries=part.map((cl,i)=>{
   const {label,type}=weather(cl),n=terrain[i],on=cl.id===c.id;
   return `<button type="button" class="at-isle ${tones[type]}" data-island="${esc(cl.id)}" aria-pressed="${on}" aria-label="${esc(cl.name)}, ${unit(cl.students.length)}, ${esc(label)}, ${+cl.collectiveStars} étoiles" title="${places[n]} · ${esc(label)}" style="--at-i:${i}">
    <span class="at-land"><i class="at-wave"></i><img draggable="false" alt="" src="atlas/${n}.webp">
    ${type>=2?'<i class="at-cloud"></i>':''}${type>=3?'<i class="at-rain"></i>':''}
    ${n===4?'<i class="at-beam"></i>':n===1?'<i class="at-fall"></i>':''}
    </span>
    <span class="at-tag"><i class="at-dot"></i><b>${esc(cl.name)}</b>${star(cl)}</span>
   </button>`;
  }).join('');
  const controls=pageCount>1?`<div class="at-pages"><button data-at="prev" aria-label="Îles précédentes" ${offset===0?'disabled':''}>${icon('back')}</button><b>${1+offset/size} / ${pageCount}</b><button data-at="next" aria-label="Îles suivantes" ${offset+size>=classes.length?'disabled':''}>${icon('right')}</button></div>`:'';
  return `<section class="atlas" data-time="${light}">
  <div class="at-view">
    <div class="at-scenery"></div><div class="at-haze"></div><div class="at-lamp"></div><div class="at-sparks" aria-hidden="true">${Array.from({length:10},(_,i)=>`<i style="left:${(i*13)%96}%;top:${(i*31)%89}%;animation-delay:-${i*.84}s"></i>`).join('')}</div>
    <div class="at-flight" aria-hidden="true"><picture><source media="(prefers-reduced-motion: reduce)" srcset="still.png"><img alt="" src="ara.webp"></picture></div>
    <div class="at-intro">
     <div class="at-date">${icon('calendar')}${esc(date)}</div>
     <h1>Bonjour<span>.</span></h1>
     <div class="at-buttons">${btn('arrival','Accueillir les élèves','play')}${btn('project','Projection','screen')}</div>
    </div>
    <aside class="at-panel ${tones[active.type]}"><small>CLASSE ACTIVE</small>
     <div class="at-title"><strong>${stamp}</strong>${star(c)}</div>
     <div>${unit(c.students.length)} · ${esc(c.period)}</div>
     <div class="at-climate"><i class="at-dot"></i>${esc(active.label)}</div>
     <button data-at="start">${icon('play')}Lancer le cours</button>
    </aside>
  </div>
  <div class="at-map ${fold?'at-fold':''}">
   <div class="at-bar"><h2>${icon('compass')} Mes classes <small>${classes.length}</small></h2>
   <div class="at-options">${fold?'':controls}<button data-at="switch">${icon(fold?'compass':'list')}${fold?'Carte':'Liste'}</button></div></div>
   ${fold?`<div class="at-list">${classes.map(cl=>`<button data-island="${esc(cl.id)}" aria-pressed="${cl===c}"><b>${esc(cl.name)}</b><span>${unit(cl.students.length)}</span>${star(cl)}</button>`).join('')}</div>`:
   `<div class="at-sea" data-count="${part.length}"><svg class="at-route" aria-hidden="true"><path/></svg>${entries}<img class="at-ara" src="still.png" alt=""></div>`}
  </div></section>`
 }
 function mount(root,classes,c,select,refresh,start){
  off();off=()=>{};if(!root)return;
  const sea=root.querySelector('.at-sea'),isles=[...root.querySelectorAll('[data-island]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coord=e=>{const s=sea.getBoundingClientRect(),b=e.getBoundingClientRect();return [b.x-s.x+b.width/2,b.y-s.y+b.height*.48]};
  const resize=()=>{
   if(limit()!==size){previousId='';refresh();return}
   if(!sea)return;
   const pts=isles.map(coord);
   let path='M'+pts[0].join(' ');
   pts.slice(1).forEach(([x,y],j)=>{
    const [px,py]=pts[j];const bend=(x+px)*.5;
    path+=' C'+bend+' '+py+' '+bend+' '+y+' '+x+' '+y;
   });
   sea.querySelector('path').setAttribute('d',path);
  };
  const obs=new ResizeObserver(resize);obs.observe(root);resize();
  const view=root.querySelector('.at-view');
  if(!reduced&&matchMedia('(pointer:fine)').matches)view.onpointermove=e=>view.style.setProperty('--at-x',(e.clientX/innerWidth-.5)*18+'px');
  
  const pause=new IntersectionObserver(([entry])=>root.classList.toggle('at-still',!entry.isIntersecting));pause.observe(root);
  off=()=>{pause.disconnect();obs.disconnect()};
  root.onclick=e=>{
   const click=e.target.closest('button');
   if(!click)return;
   const action=click.dataset.at,id=click.dataset.island;
   if(action==='start'){start();return}
   if(action==='switch'){fold=!fold;previousId='';refresh();return}
   if(action==='prev'||action==='next'){offset+=size*(action==='prev'?-1:1);refresh();return}
   if(!id)return;
   const from=isles.find(b=>b.getAttribute('aria-pressed')==='true');
   if(id===c.id){start();return}
   const before=sea&&from?coord(from):null;
   select(id);
   const target=document.querySelector('.atlas .at-sea');
   if(!target||reduced||!before)return;
   const dest=target.querySelector('[aria-pressed=true]'),fly=target.querySelector('.at-ara');
   if(!dest)return;
   const a=target.getBoundingClientRect(),d=dest.getBoundingClientRect();
   const x=d.x-a.x+d.width/2,y=d.y-a.y+d.height*.44;
   const scale=x>before[0]?-1:1;
   const at=(x,y,n)=>'translate('+x+'px,'+y+'px) scale('+scale*n+','+n+')';
   fly.src='ara.webp';
   fly.animate([{transform:at(before[0],before[1],.2),opacity:0},{offset:.2,opacity:1},{offset:.5,transform:at((x+before[0])/2,Math.min(y,before[1])-48,1.14)},{offset:.8,opacity:1},{transform:at(x,y,.38),opacity:0}],{duration:850,easing:'ease-in-out'});
   dest.querySelector('.at-land').animate([{transform:'scale(.96)'},{transform:'scale(1.09)'},{transform:'scale(1.04)'}],{duration:480,easing:'ease-out'});
   const info=document.querySelector('.at-panel');
   info.animate([{transform:'translateY(6px)'},{transform:'translateY(0)'}],{duration:280,easing:'ease-out'});
  };
 }
 return {scene,mount};
})();
