let fxOn=localStorage.getItem('wild-sound')==='on',synth;
function model(s){
 const i=Math.max(0,currentClass().students.findIndex(x=>x.id===s.id));
 const first=String(s.name||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[ -]/)[0];
 const girls=/(ella|issa|ette|ienne|line|ina|euse)$/.test(first);
 const boys=/(rick|enzo|eph|aldo)$/.test(first);
 const hair=girls?2*(i%2):boys?1+2*(i%2):i%4;
 let stored;try{stored=JSON.parse(localStorage.getItem('zq-avatar:'+s.id)||'null')}catch{}
 return s.look||stored||{hair,skin:(i+2+Math.floor(i/4))%4,shirt:0};
}
function portrait(s){
 const {hair,skin,shirt}=model(s);
 return '<span class="portrait' + (s.adult?' adult'+(hair===4?' personal':'')+(s.look.receding&&hair%2?' receding':''):'') + '" aria-hidden="true" style="--row:'+hair+';--col:'+skin+';--hue:'+shirt+'deg"></span>';
}
function closet(s){
 const draft={...model(s)};
 const redraw=()=>{
  const choices=(key,values,labels)=>values.map((n,i)=>'<button data-look="'+key+'" data-val="'+n+'" aria-label="'+labels[i]+'" aria-pressed="'+(draft[key]===n)+'">'+(key==='hair'?portrait({...s,look:{...draft,hair:n}}):key==='skin'?'<i style="background:'+['#ffceaa','#d69056','#9b5028','#532a1d'][i]+'"></i>':portrait({...s,look:{...draft,shirt:n}}))+'</button>').join('');
  modal('Mon avatar',`<div class="studio"><div class="mirror">${portrait({...s,look:draft})}<b>${esc(s.name)}</b></div><div>${!state.own&&!s.adult?'<h3>Avatar élève</h3><div class="actions">'+['Garçon','Fille'].map((label,i)=>'<button data-gender="'+i+'" aria-pressed="'+(draft.hair%2===(i===0?1:0))+'">'+label+'</button>').join('')+'</div>':''}<h3>Personnage</h3><div>${choices('hair',s.adult?[0,1,2,3,4]:[0,1,2,3],s.adult?['Femme, tresses','Homme, barbe','Femme, cheveux longs','Homme sans barbe','Cheveux ras, tempes dégarnies et barbe']:['Tresses','Boucles','Cheveux longs','Cheveux crépus'])}</div>${s.adult&&draft.hair%2?'<h3>Implantation</h3><div>'+[0,1].map(n=>'<button data-look="receding" data-val="'+n+'" aria-pressed="'+(Number(draft.receding||0)===n)+'">'+(n?'Tempes dégarnies':'Classique')+'</button>').join('')+'</div>':''}${draft.hair===4?"<p>Portrait personnalisé</p>":`<h3>Teinte de peau</h3><div>${choices('skin',[0,1,2,3],['Claire','Dorée','Brune','Foncée'])}</div><h3>Couleur du haut</h3><div>${choices('shirt',[0,80,170,260],['Original','A','B','C'])}</div>`}</div></div><p data-avatar-status role="status">Les changements seront partagés avec le professeur et l’élève.</p><button class="primary" data-apply>Enregistrer mon avatar</button>`);
  panel.querySelectorAll('[data-gender]').forEach(b=>b.onclick=()=>{draft.hair=Number(b.dataset.gender)===0?1:0;redraw()});
  panel.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{draft[b.dataset.look]=Number(b.dataset.val);redraw();panel.querySelector('[data-look="'+b.dataset.look+'"][aria-pressed=true]').focus({preventScroll:true})});
  panel.querySelector('[data-apply]').onclick=async()=>{
   const button=panel.querySelector('[data-apply]'),status=panel.querySelector('[data-avatar-status]');
   button.disabled=true;status.textContent='Enregistrement…';
   try{
    if(s.adult){state.teacher=draft;save()}else await saveSharedAvatar(s,draft);
    panel.close();render();notify('Avatar enregistré et partagé')
   }catch(e){if(status.isConnected)status.textContent=e.message}finally{if(button.isConnected)button.disabled=false}
  };
 };
 redraw();
}
function music(notes){
 if(!fxOn)return;
 try{
 synth??=new AudioContext();if(synth.state==='suspended')synth.resume();
 notes.forEach((f,i)=>{
 const osc=synth.createOscillator(),gain=synth.createGain(),t=synth.currentTime+.075*i;
 osc.type='sine';osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*1.04,t+.1);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.052,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
 osc.connect(gain).connect(synth.destination);osc.start(t);osc.stop(t+.34);
 });
 }catch{}
}
function spark(x,y,big=false){
 if(motionPreference.matches)return;
 const root=document.querySelector('dialog[open]')||document.body,box=root===document.body?{left:0,top:0}:root.getBoundingClientRect();
 const count=big?34:12;
 for(let i=0;i<count;i++){
 const a=(i+Math.random()*.7)*Math.PI*2/count,r=(.45+Math.random())*(big?180:66);
 const p=document.createElement('i');p.className='sunbit';p.setAttribute('aria-hidden','true');
 p.style.cssText='left:'+(x-box.left+(root===document.body?0:root.scrollLeft))+'px;top:'+(y-box.top+(root===document.body?0:root.scrollTop))+'px;color:'+['#ffbc34','#fff7a4','#00d7b6','#ff7048'][i%4];
 p.textContent=i%3?'✦':'★';root.append(p);
 const frames=[0,.42,1].map(k=>({opacity:k===1?0:1,transform:'translate('+Math.cos(a)*r*k+'px,'+(Math.sin(a)*r*k+55*k*k)+'px) rotate('+k*240+'deg) scale('+(k===.42?1.2:.26)+')'}));
 p.animate(frames,{duration:520+Math.random()*350,easing:'ease-out'}).onfinish=()=>p.remove();
 }
}
function soundLabel(){
 document.querySelectorAll('.soundkey').forEach(b=>{b.textContent='♫';b.title='Musique et sons';b.setAttribute('aria-label',b.title);b.setAttribute('aria-haspopup','dialog')});
}
function wildUI(){
 const main=document.querySelector('main');
 if(['tools','stats','summary','welcome','student'].includes(page)&&!main.querySelector('.world')){
 const row=main.querySelector('.row,.greeting');
 if(row)row.insertAdjacentHTML('beforeend','<button class="pet" data-fx="ara" aria-label="Faire voler l’ara"><img class="ara" src="ara.webp" alt=""></button>');
 }
 const bar=main.querySelector('.projectbar,.immersive.sky>.row,.board>.row');
 if(bar)bar.insertAdjacentHTML('beforeend','<button class="soundkey" data-fx="sound"></button>');
 soundLabel();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button,summary,.world,.sky,.landscape');
 if(!b||b.disabled||e.target.closest('input,textarea,select'))return;
 const action=b.dataset.go||b.dataset.fx||'';
 if(action==='sound'){soundMenu();return}
 const win=/^(plus:|confirm|level:|arrival|ara)/.test(action)||b.hasAttribute('data-apply')||b.id==='zqRewardsNext';
 const loss=/^(minus|abs|batch|deduct)/.test(action);
 if(!loss){
 const r=b.getBoundingClientRect();
 spark(e.detail?e.clientX:r.x+r.width/2,e.detail?e.clientY:r.y+r.height/2,win);
 music(win?[523,659,784,1046]:b.matches('.sky,.landscape')?[880,1320,1046]:[587,784]);
 }else music([330]);
 if(!motionPreference.matches&&(win||action==='project'||action.startsWith('pupil:'))){
 const bird=new Image();bird.src='ara.webp';bird.alt='';bird.className='flypast';document.body.append(bird);
 bird.animate([{transform:'translate(100vw,5vh) scale(.5)'},{transform:'translate(42vw,-9vh) scale(1.1) rotate(-8deg)'},{transform:'translate(-32vw,6vh) scale(.65)'}],{duration:1650,easing:'ease-in-out'}).onfinish=()=>bird.remove();
 }
},true);

const tracks = {ile:'Île tranquille',crique:'Ondes douces',canopee:'Nappe profonde'};
const ambiance = new Audio();
ambiance.loop = true;
ambiance.preload = 'none';
let track = localStorage.getItem('ambiance-track');
if (!localStorage.getItem('ambiance-ile-v1')) {track='ile';localStorage.setItem('ambiance-track',track);localStorage.setItem('ambiance-ile-v1','1')}
if (!Object.hasOwn(tracks,track)) track = 'ile';
ambiance.volume = Math.min(1,Math.max(0,Number(localStorage.getItem('ambiance-volume') ?? 0.25) || 0));

function soundMenu(){
 modal('Musique et sons',`<div class="audio-controls"><label>Ambiance <select id="track"></select></label>
 <button class="primary" id="listen"></button>
 <label>Volume de la musique <input type="range" min="0" max="100" id="volume"></label>
 <label><input type="checkbox" id="fx-choice"> Effets sonores des animations</label></div>`);
 const list=panel.querySelector('#track'), listen=panel.querySelector('#listen');
 for(const [key,name] of Object.entries(tracks)) list.add(new Option(name,key,false,key===track));
 const label=()=>{listen.textContent=ambiance.paused?'▶ Écouter':'Ⅱ Mettre en pause';listen.setAttribute('aria-pressed',String(!ambiance.paused))};
 ambiance.onplay=ambiance.onpause=label;
 const play=async()=>{try{await ambiance.play()}catch{notify('Lecture indisponible',true)}label()};
 label();
 listen.onclick=()=>{if(!ambiance.src) ambiance.src=track+'-doux.mp3';
  if(ambiance.paused)play();else{ambiance.pause();label()}};
 list.onchange=()=>{const playing=!ambiance.paused;track=list.value;localStorage.setItem('ambiance-track',track);
  ambiance.src=track+'-doux.mp3';if(playing)play();else label()};
 const volume=panel.querySelector('#volume');volume.value=ambiance.volume*100;
 volume.oninput=()=>{ambiance.volume=volume.value/100;localStorage.setItem('ambiance-volume',ambiance.volume)};
 const effects=panel.querySelector('#fx-choice');effects.checked=fxOn;
 effects.onchange=()=>{fxOn=effects.checked;localStorage.setItem('wild-sound',fxOn?'on':'off')};
}
