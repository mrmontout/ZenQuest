    const ZEN_COLLECTION=[
      {id:"badge",icon:"🌿",name:"Explorateur",need:0,label:"Disponible dès le départ"},
      {id:"fire",icon:"🔥",name:"Aura de feu",need:2,label:"Débloqué à 2 étoiles"},
      {id:"spark",icon:"✨",name:"Éclats",need:4,label:"Débloqué à 4 étoiles"},
      {id:"crown",icon:"👑",name:"Couronne",need:6,label:"Débloqué à 6 étoiles"},
      {id:"diamond",icon:"💎",name:"Cadre diamant",diamonds:1,label:"Débloqué avec 1 diamant"},
      {id:"jungle",icon:"🌴",name:"Fond jungle",diamonds:2,label:"Débloqué avec 2 diamants"},
      {id:"jaguar",icon:"🐆",name:"Badge jaguar",diamonds:3,label:"Débloqué avec 3 diamants"},
      {id:"legend",icon:"🏆",name:"Légende Zen",diamonds:5,label:"Débloqué avec 5 diamants"}
    ];
const gearOpen=(x,s)=>x.diamonds!=null?s.diamonds>=x.diamonds:s.stars>=x.need;
function worn(s){return ZEN_COLLECTION.find(x=>x.id===s.gear&&gearOpen(x,s))||ZEN_COLLECTION[0]}
function heroGear(s){
 const x=worn(s);
 return `<span class="gearface ${x.id}">${portrait(s)}<i>${x.icon}</i></span>`
}
function bag(s){
 return '<section class="box"><h2>Mon sac d’exploration</h2><p>Équipé · '+worn(s).icon+' '+worn(s).name+'　·　⭐ '+s.stars+'　💎 '+s.diamonds+'</p><div class="deck">'+ZEN_COLLECTION.map((x,i)=>btn('gear:'+i,`<span>${x.icon}</span><b>${x.name}</b><small>${!gearOpen(x,s)?'🔒 '+x.label:x===worn(s)?'✓ Équipé':'Équiper'}</small>`,'','collect '+(gearOpen(x,s)?'':'locked'))).join('')+'</div></section>'
}
function loot(s){
 const b=s.book,start=b.periods.find(p=>p.is_current)?.created_at,hw=b.events.filter(e=>e.type==='homework_done'&&(!start||Date.parse(e.date)>=Date.parse(start))).reverse();
 return [
 ['Travail accompli',hw.map((e,i)=>[['✏️','📚','✅','🎯','🔥'][i%5],['Travail accompli','Mission faite','Devoir validé','Régularité','Travail sérieux'][i%5],e.date,e.label||'Devoir vérifié en classe'])],
 ['Mes Trésors ZenQuest',(b.treasures||[]).map(r=>[r.card_emoji||(r.reward_type==='point'?'💚':'⭐'),r.card_name||(r.reward_type==='point'?'+1 point':r.reward_type==='card'?'Carte ZenQuest':'+1 progression'),r.created_at,r.card_rarity==='rare'?'Carte rare · Défi réussi':'Défi réussi'])],
 ['Cartes Réussite',b.events.filter(e=>['success_card','success_card_legendary'].includes(e.type)).map(e=>[e.type.endsWith('legendary')?'👑':'🏆',e.label||'Réussite',e.date,e.type.endsWith('legendary')?'Carte légendaire':'Bravo pour tes efforts !']).concat(s.badges.map(x=>['🏆',x,null,'Réussite']))]]
}
function trophies(s,all=false){
 return '<section class="box"><h2>Mes missions et réussites</h2>'+loot(s).map(([label,rows],k)=>`<h3>${label} · ${rows.length}</h3><div class="deck">${rows.slice(0,all?undefined:4).map(([emoji,name,date],i)=>btn('loot:'+k+':'+i,'<span>'+esc(emoji)+'</span><b>'+esc(name)+'</b><small>'+(date?dayZ(date):'Réussite')+'</small>','','collect tier'+k)).join('')||'Aucune carte reçue pour le moment.'}</div>`).join('')+(all?esc(currentClass().notes.mission||''):btn('journal:5','Voir toutes mes cartes','medal','primary'))+'</section>'
}
function teams(s,c){
 return '<section class="box"><h2>Mon équipe</h2><div class="zgrid">'+[c.collectiveStars,s.group?c.groups?.[s.group]:null].map((n,i)=>`<article><h3>${i?'Mon groupe'+(s.group?' · G'+s.group:''):'Ma classe · '+esc(c.name)}</h3>${n==null?'Aucun groupe attribué':`<strong>${n} étoile${n>1?'s':''} au total</strong><p style="color:#916000">${'★'.repeat(n%8)}${'☆'.repeat(8-n%8)}　💎 × ${Math.floor(n/8)}</p>`}</article>`).join('')+'</div><p>Chaque équipe avance à son rythme. Huit étoiles collectives forment un diamant.</p></section>'
}
function packAction(a,id,opt){
 const s=pupil;if(!s||page!=='student')return;
 if(a==='loot'){
 const [label,rows]=loot(s)[+id], [emoji,name,date,detail]=rows[+opt];
 if(+id===2)return openFlight(name,detail,emoji==="👑",date);
 modal(label,`<div class="reveal"><span>${esc(emoji)}</span><h2>${esc(name)}</h2><p>${esc(detail)}</p>${date?dayZ(date):''}</div>`);return
 }
 const x=ZEN_COLLECTION[+id];if(!x)return;
 if(a==='equip'&&gearOpen(x,s)){s.gear=x.id;panel.close();render();notify(x.name+' équipé');return}
 modal(x.name,`<div class="reveal"><span>${x.icon}</span><p>${x.label}</p>${gearOpen(x,s)?btn('equip:'+id,'Équiper','check','primary'):'🔒 Encore '+(x.diamonds!=null?x.diamonds-s.diamonds+' 💎':x.need-s.stars+' ⭐')}</div>`)
}
let groupDraft;
function editGroups(reset){
 const c=currentClass();if(reset)groupDraft=new Set();
 modal('Groupes · '+esc(c.name),'<p>Sélectionne les élèves, puis choisis leur groupe. </p><div class="actions">'+['Tous','G1','G2','Effacer'].map((l,i)=>btn('pickteam:'+i,l)).join('')+'</div><div class="grid">'+c.students.map(x=>btn('markteam:'+x.id,esc(x.name)+' · '+(x.group?'G'+x.group:'Sans groupe')+(groupDraft.has(x.id)?' ✓':''),'',groupDraft.has(x.id)?'selected':'')).join('')+'</div><p>'+groupDraft.size+' sélectionné(s)</p><div class="actions">'+['Retirer du groupe','Mettre en G1','Mettre en G2'].map((l,i)=>btn('assignteam:'+i,l,'','primary')).join('')+'</div>')
}
const bonusReasons=['Travail sérieux','Participation','Effort et persévérance','Entraide','Exercice réussi'];
async function cloudShelf(){
 modal('Mes PDF',btn('pdf','Ouvrir un PDF de cet ordinateur','screen')+(pdf?btn('dropPDF','Fermer le document'): '')+'<div id="docs">Chargement…</div>');
 const list=$('docs');
 try{
 const {data,error}=await liveDb.from('projection_files').select('id,name,storage_path,created_at').order('created_at',{ascending:false});
 if(error)throw error;
 list.textContent=data.length?'':'Aucun PDF enregistré.';
 for(const file of data){
 const button=document.createElement('button');button.type='button';button.textContent=file.name;list.append(button);
 button.onclick=async()=>{
 list.inert=true;button.textContent='Ouverture…';
 try{
 const {data,error}=await liveDb.storage.from('projection-files').download(file.storage_path);
 if(error)throw error;
 if(!list.isConnected||!panel.open)return;
 if(pdf)URL.revokeObjectURL(pdf);boardOn=false;pdf=URL.createObjectURL(new Blob([data],{type:'application/pdf'}));panel.close();render();
 }catch{button.textContent=file.name+' · Réessayer'}finally{list.inert=false}
 }
 }
 }catch{list.innerHTML=btn('cloudpdf','Chargement impossible · Réessayer')}
}
function setupFamily(){
 const root=document.querySelector('.family'),select=root.querySelector('select');
 const nav=document.createElement('div');nav.className='guidebar';
 nav.innerHTML='<button aria-label="Précédent">←</button><b aria-live="polite"></b><button aria-label="Suivant">→</button>';root.append(nav);
 const panels=[...root.querySelectorAll('.parent-lang-panel')];
 for(const p of panels){
 if(p.children.length===1){
 const box=p.firstElementChild,heads=[...box.querySelectorAll('h2,h3')];
 if(heads.length>1){let section;for(const child of [...box.childNodes]){
 if(!section||heads.includes(child)){section=document.createElement('article');section.className='box';p.append(section)}section.append(child)
 }box.remove()}
 }
 }
 let step=0;
 function draw(){
 const pages=[...panels.find(p=>p.dataset.lang===select.value).children].filter(x=>x.textContent.trim());
 step=Math.min(step,pages.length-1);pages.forEach((p,i)=>{p.hidden=i!==step});
 nav.firstChild.disabled=step<=0;nav.lastChild.disabled=step===pages.length-1;
 nav.querySelector('b').textContent=(step+1)+' / '+pages.length;
 }
 nav.firstChild.onclick=()=>{step--;draw()};nav.lastChild.onclick=()=>{step++;draw()};select.addEventListener('change',()=>{step=0;draw()});draw()
}
