function flightBadge(label,detail,legend=false,date=''){
 const kind=legend?'sun':/entraide/i.test(label)?'lagoon':/pers.v.rance/i.test(label)?'ember':/autonomie/i.test(label)?'sky':'sun';
 const star='<svg aria-hidden="true" viewBox="0 0 100 100"><path fill="#f79528" d="M50 6 63 34 95 39 72 61 78 93 50 78 22 93 28 61 5 39 37 34Z"/><path fill="#ffdd6c" d="M50 3 63 31 95 36 72 58 78 90 50 75 22 90 28 58 5 36 37 31Z"/><path fill="#fff6bb" d="M50 3 50 49 37 31 5 36 38 29ZM50 49 63 31 95 36Z"/><path fill="#ffad37" d="M50 49 72 58 78 90ZM50 49 50 75 22 90Z"/></svg>';
 return `<section class="zf-scene ${kind}"><div class="zf-ticket">
 <div class="zf-face"><div class="zf-seal">${star}</div>
 <small>${legend?'Carte légendaire':'Carte Réussite'}</small><h2>${esc(label)}</h2>
 <div class="zf-name">${esc(detail)}</div>${date?'<time>'+esc(dayZ(date))+'</time>':''}</div>
 <div aria-hidden="true" class="zf-back">${icon('compass')}</div></div>
 <picture class="zf-bird"><source media="(prefers-reduced-motion: reduce)" srcset="still.png"><img alt="" src="ara.webp"></picture>
 <div class="zf-burst" aria-hidden="true">${Array.from({length:14},(_,i)=>'<i style="--angle:'+i*360/14+'deg;--reach:'+(i%2?108:82)+'px;--delay:'+(i%3)*52+'ms"></i>').join('')}</div></section>`
}
function openFlight(label,detail,legend,date){
 modal('Mes cartes',flightBadge(label,detail,legend,date)+'<div class="zf-ctrl"><button type="button">'+icon('back')+' Revoir le vol</button></div>');
 panel.querySelector('.zf-ctrl button').onclick=()=>{
  const scene=panel.querySelector('.zf-scene');
  scene.replaceWith(scene.cloneNode(true));
 }
}
function celebrateCard(name,label){
 const el=document.createElement('aside');el.className='zf-stage';el.setAttribute('role','status');
 el.innerHTML=flightBadge(label,name);if(name.length>60){el.style.setProperty('--hold','7.22s');el.querySelector('.zf-name').style.fontSize='clamp(14px,1.65vw,22px)'}
 document.querySelector('.zf-stage')?.remove();document.body.append(el);
 setTimeout(()=>el.remove(),name.length>60?7600:4600)
}
function cardOptions(students){
 return liveDb&&students.length&&students.every(s=>s.cloud)?'<label class="zf-publish"><input type="checkbox" id="zf-share" checked disabled> Enregistrer dans les carnets élèves</label><p role="status"></p>':''
}
async function giveFlight(targets,label){
 if(!targets.length||state.own)return;
 const share=$('zf-share');
 if(liveDb&&targets.every(s=>s.cloud)){
  const db=liveDb;
  const stamp=Date.now();
  panel.querySelectorAll('button[data-go^="applycard:"],button[data-go^="award:"]').forEach(b=>b.disabled=true);
  try{
   const {error}=await db.from('teacher_remarks').insert(targets.map((s,i)=>({
    student_id:s.id,teacher_id:state.owner,remark:'ZQEVENT|success_card|success_'+stamp+'_'+i+'|'+label+'|1'
   })));
   if(error)throw error;
   targets.forEach(s=>delete s.book);
   if(!share.isConnected||!panel.open||liveDb!==db)return;
   undo=null;
  }catch{
   if(share.isConnected){
    panel.querySelector('[role=status]').textContent='Envoi non confirmé. Vérifie le carnet avant de réessayer.';
    panel.querySelectorAll('button[data-go^="applycard:"],button[data-go^="award:"]').forEach(b=>b.disabled=false);
   }
   return;
  }
 }else{
  undo=structuredClone(state);targets.forEach(s=>s.badges.push(label))
 }
 selected.clear();panel.close();save();render();celebrateCard(targets.map(x=>x.name).join(' · '),label)
}
