let unmountCanopy, canopyData;
const flightSeen=new Set();
function canopyGraph(rows,student,events){
 const scores=rows.filter(r=>r.score!=null&&Number.isFinite(+r.score)&&+r.score>=0&&+r.score<=20);
 if(!scores.length)return '<section class="box"><h2>Ma progression</h2><p>Ton premier point apparaîtra après un cours enregistré.</p></section>';
 const vals=scores.map(r=>+r.score),last=vals.at(-1),delta=last-vals[0],best=Math.max(...vals);
 const fmt=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
 const change=n=>(n>0?'+':'')+fmt(n)+' pt'+(Math.abs(n)>1?'s':'');
 const days=new Map();
 for(const e of events){
  if(!['minus','plus'].includes(e.type)||!e.label)continue;
  const day=dayZ(e.date);
  if(!days.has(day))days.set(day,[]);
  days.get(day).push((e.type==='minus'?'− ':'+ ')+e.label);
 }
 const info=scores.map((r,i)=>{
  const day=dayZ(r.created_at),diff=i?vals[i]-vals[i-1]:0;
  const after=last-vals[i];
  const msg=i<vals.length-1?(after>0?'Depuis ce cours, tu as gagné '+change(after).slice(1)+'.':after<0?'Évolution depuis ce cours · '+change(after):'Tu as retrouvé ce même score au dernier cours.'):
  i===0?'Voici ton premier repère de la période.':last>Math.max(...vals.slice(0,-1))?'Nouveau record sur cette période !':diff>0?'Tu remontes ! Continue sur cette lancée.':diff<0?'Prochain objectif · retrouver ton score de '+fmt(vals[i-1])+'/20.':'Ton score est stable depuis le cours précédent.';
  return {day,score:fmt(vals[i]),diff:i?change(diff):'Premier cours',msg,events:days.get(day)||[]};
 });
 canopyData={info,vals,key:student.id+'-'+scores.at(-1).created_at,fmt};
 return `<section class="cq" aria-label="Ma progression">
 <div class="cq-head"><div><small>MON EXPÉDITION</small><h2>Ma progression</h2></div>
 <button class="cq-replay" type="button">↻ Revoir le vol</button></div>
 <div class="cq-stats"><div>Score actuel<strong>${fmt(+student.points)}<em>/20</em></strong></div><div>Évolution<strong>${vals.length>1?change(delta):'—'}</strong></div><div>Record<strong>${fmt(best)}<em>/20</em></strong></div></div>
 <div class="cq-forest">
 <div class="cq-axis" aria-hidden="true">${[20,15,10,5,0].map(v=>'<span style="top:'+(100-3.25*v)+'%">'+v+'</span>').join('')}</div>
 <div class="cq-scroll"><div class="cq-track"><svg class="cq-line" aria-hidden="true"><path class="cq-shadow"/><path class="cq-gold"/></svg>
 ${info.map((r,i)=>`<button type="button" class="cq-stop" aria-label="Cours du ${r.day}, ${r.score} sur 20"><b>${r.score}</b><i></i><time>${r.day.slice(0,5)}</time></button>`).join('')}
 <button class="cq-bird" type="button" aria-label="Faire voler Zéko"><img src="still.png" alt=""></button></div></div>
 <div class="cq-frond"></div><div class="cq-frond right"></div></div>
 <div class="cq-foot"><button aria-label="Cours précédent">‹</button><div aria-live="polite"></div><button aria-label="Cours suivant">›</button></div>
 <div class="cq-more"></div></section>`;
}
function mountCanopy(root){
 unmountCanopy?.();unmountCanopy=null;
 if(!root)return;
 const {info,vals,key}=canopyData,find=s=>root.querySelector(s),bird=find('.cq-bird'),img=bird.querySelector('img');
 const track=find('.cq-track'),scroll=find('.cq-scroll'),paths=root.querySelectorAll('path'),line=paths[1];
 const stops=[...root.querySelectorAll('.cq-stop')], [prev,next]=root.querySelectorAll('.cq-foot button');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const end=info.length-1,still='still.png',fly='ara.webp';
 let current=end,points=[],raf,visible=false,started=false,pos,turn=1;
 function place(x,y,angle=0){
  pos={x,y};bird.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scaleX('+turn+')';
 }
 function rest(){
  cancelAnimationFrame(raf);raf=0;
  paths.forEach(p=>p.style.strokeDasharray='none');
  img.src=still;turn=1;place(points[current].x,points[current].y);
 }
 function draw(){
  const width=Math.max(scroll.clientWidth,96+end*82);
  track.style.width=width+'px';
  const h=track.clientHeight;
  points=vals.map((v,i)=>({x:end?48+i*(width-96)/end:width/2,y:h*(1-v*.0325)}));
  let d='';
  points.forEach(({x,y},i)=>{
   const m=i?(points[i-1].x+x)/2:0;
   d+=i?' C '+m+' '+points[i-1].y+' '+m+' '+y+' '+x+' '+y:'M '+x+' '+y;
   stops[i].style.left=x+'px';stops[i].style.top=y+'px';
   stops[i].style.setProperty('--drop',(h-y+21)+'px');
  });
  paths.forEach(p=>p.setAttribute('d',d));rest();center(false);
 }
 function center(smooth){
  scroll.scrollTo({left:points[current].x-scroll.clientWidth/2,behavior:smooth&&!reduced?'smooth':'instant'});
 }
 function glide(replay=false){
  if(reduced||!visible){rest();return}
  cancelAnimationFrame(raf);img.src=fly;
  const start=performance.now(),dest=points[current],from=pos,dist=line.getTotalLength();
  const follow=replay&&dist>0;
  const duration=follow?Math.min(3800,1600+end*145):640;
  turn=follow||dest.x>=from.x?-1:1;
  paths.forEach(p=>p.style.strokeDasharray=follow?'0 '+(dist+1):'none');
  function tick(now){
   const t=Math.min(1,Math.max(0,(now-start)/duration)),u=t*t*(3-2*t);
   if(follow){
    const p=line.getPointAtLength(dist*u);
    paths.forEach(path=>path.style.strokeDasharray=dist*u+' '+(dist+1));
    place(p.x,p.y-7*Math.sin(t*Math.PI),-7*Math.sin(2*t*Math.PI));
    scroll.scrollLeft=p.x-scroll.clientWidth/2;
   }else{
    const arc=Math.sin(t*Math.PI);
    place(from.x+(dest.x-from.x)*u,from.y+(dest.y-from.y)*u-Math.max(0,Math.min(55,Math.min(from.y,dest.y)-98))*arc,arc*12*turn);
   }
   if(t<1)raf=requestAnimationFrame(tick);else rest();
  }
  raf=requestAnimationFrame(tick);
 }
 function select(i,move=true){
  current=i;const r=info[i];
  stops.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  prev.disabled=i===0;next.disabled=i===end;
  find('.cq-foot div').innerHTML='<small>'+r.day+' · Cours '+(i+1)+' sur '+info.length+'</small><strong>'+r.score+'/20　·　'+r.diff+'</strong>';
  find('.cq-more').innerHTML='<b>Zéko</b>　'+esc(r.msg)+(r.events.length?'<div>Événements du jour · '+r.events.map(esc).join(' · ')+'</div>':'');
  if(move){center(true);glide()}
 }
 stops.forEach((b,i)=>b.onclick=()=>select(i));
 prev.onclick=()=>select(current-1);next.onclick=()=>select(current+1);
 bird.onclick=()=>{if(current!==end)select(end);else glide()};
 find('.cq-replay').onclick=()=>{select(end,false);glide(true)};
 if(reduced)find('.cq-replay').hidden=true;
 select(end,false);draw();
 let lastWidth=scroll.clientWidth,lastHeight=track.clientHeight;
 const resize=new ResizeObserver(()=>{
  if(scroll.clientWidth!==lastWidth||track.clientHeight!==lastHeight){
   lastWidth=scroll.clientWidth;lastHeight=track.clientHeight;draw();
  }
 });
 resize.observe(scroll);
 const forest=find('.cq-forest');
 if(!reduced&&matchMedia('(pointer:fine)').matches){
  forest.onpointermove=e=>{
   const rect=forest.getBoundingClientRect();
   forest.style.setProperty('--shift',((e.clientX-rect.left)/rect.width-.5)*16+'px');
  };
  forest.onpointerleave=()=>forest.style.setProperty('--shift','0px');
 }
 const observer=new IntersectionObserver(([e])=>{
  visible=e.isIntersecting;
  if(!visible)rest();
  else if(!started){started=true;
   if(!flightSeen.has(key)&&!reduced){
    flightSeen.add(key);
    root.classList.add('cq-open');
    if(track.clientWidth<=scroll.clientWidth*2)glide(true);
    else{place(points[Math.max(0,end-2)].x,points[Math.max(0,end-2)].y);glide()}
   }
  }
 },{threshold:.15});
 observer.observe(scroll);
 scroll.addEventListener('pointerdown',()=>{if(raf)rest()},{passive:true});
 unmountCanopy=()=>{cancelAnimationFrame(raf);resize.disconnect();observer.disconnect()};
}
