const $ = id => document.getElementById(id);
const pdfViewer=document.createElement('div');
pdfViewer.title='Document projeté';
const app = $('app'), panel = $('panel');
const uid = () => crypto.randomUUID();
const esc = value => String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const dateText = new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Cayenne'});
const icons = {
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 chart:'M4 20V10m6 10V4m6 16v-7m5 7H2',
 screen:'M2 4h20v13H2zM12 17v4m-5 0h10',
 people:'M15 21v-2a6 5 0 0 0-12 0v2M9 4a4 4 0 1 0 .1 0M17 5a4 4 0 0 1 0 7m1 3q4 1 4 6',
 tools:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 hat:'M1 9 12 4l11 5-11 5zM5 11v6q7 5 14 0v-6m3 0v7',
 play:'M6 4v16l13-8Z',down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
 star:'m12 2 3 6.4 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 check:'m4 12 5 5L20 6', close:'M5 5l14 14M5 19 19 5',back:'M20 12H4m7-7-7 7 7 7',
 calendar:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
 leaf:'M4 18C-1 3 15 7 21 2c1 10-1 21-15 17M3 22 15 10',
 medal:'M8 10 4 2h6l2 5 2-5h6l-4 8M19 15a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
 edit:'M4 17 17 4l3 3L7 20H4Z',list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 7l-2 7-7 3 3-7Z'
};
const icon = name => icons[name]?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`:'';
const btn = (act,label,symbol='',style='')=>`<button class="${style}" data-go="${act}">${icon(symbol)}${label}</button>`;
const avatars='🦜 🐆 🐒 🦋 🦥 🐢 🐸 🐬 🦉 🐯 🦎 🦦'.split(' ');
function makeStudent(name,i){
 return {id:uid(),name,avatar:avatars[i%avatars.length],group:i%2+1,points:15,level:1,progress:0,stars:0,diamonds:0,history:[],badges:[],climateEventsThisLesson:[]};
}
function makeClass(name){
 return {id:uid(),name,students:[],period:'Pré-Carnaval',collectiveStars:0,history:[],archives:[],notes:{},log:[]};
}
const hour=Number(new Date().toLocaleString('fr-FR',{hour:'2-digit',timeZone:'America/Cayenne'}));
document.body.dataset.light=hour<7?'dawn':hour>=18?'night':'day';
const key='expedition-simulation-v7';
let state={classes:[],favs:[],group:0};
const currentClass=()=>state.classes.find(c=>c.id===state.currentClassId);
const roster=()=>currentClass().students.filter(s=>!state.group||s.group===state.group);
const present=()=>roster().filter(s=>!s.isAbsent);
const avg=list=>list.length?(list.reduce((v,s)=>v+s.points,0)/list.length).toLocaleString('fr-FR',{maximumFractionDigits:1,minimumFractionDigits:1}):'—';
let save=()=>{if(state.teacher)localStorage.setItem('v7-prof-'+state.owner,JSON.stringify(state.teacher))};
save();
let page='home', selected=new Set(), pupil, undo, toastTimer, pdf, timer, seconds=0, deadline=0, clockTitle='', reward=false, instruction='', mode='classic';
function letters(){
 return Array.from('Bonjour').map((l,i)=>`<span style="--i:${i}">${l}</span>`).join('');
}
function forest(){
 return `<div class="world" aria-hidden="true"><div class="valley"></div><div class="mist"></div><canvas></canvas><div class="flight"><img class="ara" src="ara.webp" alt=""></div><div class="flock"><img src="ara.webp" alt=""><img src="ara.webp" alt=""></div></div>`;
}
const menu=[['home','Accueil','home'],['stats','Suivi','chart'],['project','Projection','screen'],['life','Vie de classe','people'],['tools','Outils','tools'],['student','Vue élève','hat']];
function header(){
 if(state.own)return '<header class="top"><div class="wrap"><b>ZenQuest · Mon carnet</b><div class="actions"><button class="soundkey" data-fx="sound"></button>'+btn('logout','Déconnexion')+'</div></div></header>';
 return `<header class="top"><div class="wrap"><button data-go="home" class="brand"><i>${icon('compass')}</i>ZenQuest</button><nav>${menu.map(([a,b,i])=>btn(a,b,i,page===a?'active':'')).join('')}</nav><div class="soundgroup"><button data-fx="sound" class="soundkey"></button><button data-go="profile" class="profile" aria-label="Profil professeur">Mon compte</button></div></div></header>`;
}
const groups=()=>`<div class="tabs">${['Classe entière','Groupe 1','Groupe 2'].map((n,i)=>btn('group:'+i,n,'',state.group===i?'on':'')).join('')}</div>`;
const choose=()=>btn('classes',esc(currentClass().name)+icon('down'),'','choose');
const title=(label,action='')=>`<div class="row"><h2>${label}</h2>${action}</div>`;
const particles=()=>'<div class="flies">'+Array.from({length:16},(_,i)=>`<i style="left:${(i*37)%99}%;top:${(i*61)%95}%;animation-delay:-${i*.71}s"></i>`).join('')+'</div>';
function dashboard(){
 const c=currentClass(), list=roster(), climate=classClimateFromStudents(list);
 const metrics=[['people','Présence',present().length+' <small>/ '+list.length+'</small>','call'],['chart','Implication',avg(list)+' <small>/ 20</small>','stats'],['leaf','Climat de la classe',climate.label,'climate'],['star','Étoiles collectives',c.collectiveStars,'stars']];
 return `${archipelago.scene(state.classes,c,hour,dateText)}
 <div class="row classbar"><div class="actions"><h2>Ma classe</h2>${choose()}${groups()}${btn('grouping','Modifier les groupes','people')}${btn('period','Périodes · '+esc(c.period),'calendar')}</div>${btn('finish','Terminer le cours','check','outline')}</div>
 <div class="actions">${btn('ranking','Classement','medal','gold')}${btn('syncTest','Actualiser depuis Supabase','people','glass')}<span>${'Dernière actualisation · '+esc(state.loaded)+' · Session en cours'}</span></div>
 <div class="metrics">${metrics.map(([i,l,v,a])=>`<button data-go="${a}"><i>${icon(i)}</i><div>${l}<strong>${v}</strong></div></button>`).join('')}</div>
 ${pastWeather(c,false)}
 ${c.notes.reminder?`<p>${esc(c.notes.reminder)}</p>`:''}
 <section id="live"><div class="row"><h2>Élèves <small>${list.length}</small></h2><div class="actions">${undo?btn('undo','Annuler','back'):''}${btn('call','Faire l’appel','list')+btn('batch','Retirer des points à plusieurs élèves','people')}</div></div>
 ${cards(list)}</section>`;
}
function cards(list){
 return list.length?'<div class="cards">'+list.map(s=>`<article class="card ${s.isAbsent?'absent':''}"><button data-go="info:${s.id}" class="identity">${portrait(s)}<b>${esc(s.name)}</b></button>${s.isAbsent?btn('abs:'+s.id,'Absent · Rétablir'):`<div class="counter"><button data-go="minus:${s.id}" aria-label="Retirer à ${esc(s.name)}">−</button><b>${s.points}<small>/20</small></b><button data-go="plus:${s.id}" aria-label="Ajouter à ${esc(s.name)}">+</button></div><div class="track"><div style="width:${s.points*5}%;background:${color(s)}"></div></div>`}</article>`).join('')+'</div>':btn('organize','Organiser la classe','people');
}
function color(s){return s.points>=16?'#139775':s.points>=13?'#409ac9':s.points>=10?'#df8b2f':'#e05459'}
function modal(label,html){
 if($('toast'))document.body.append($('toast'));
 panel.innerHTML=title(label,btn('close','<span class="sr">Fermer</span>','close'))+html;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
}
function notify(text,bad=false){
 if(!$('toast'))document.body.insertAdjacentHTML('beforeend','<div id="toast" role="status"></div>');
 document.body.append($('toast'));
 clearTimeout(toastTimer);
 $('toast').textContent=text;
 $('toast').className=bad?'bad show':'show';
 toastTimer=setTimeout(()=>{if($('toast'))$('toast').className=''},3200);
}
function changePage(next){
 panel.close();page=next;render();scrollTo(0,0);
}
let boardOn=false,boardFrame,boardKey,pendingSheet;
window.zenBoardScope=()=>state.owner+'-'+currentClass()?.id;
window.copyToBoard=(...data)=>{if(page!=='project'||state.own)return;pendingSheet=data;boardOn=true;render()};
function mountBoard(){
 const key=state.owner+'-'+currentClass()?.id;
 if(boardFrame)boardFrame.hidden=true;
 if(!boardOn||state.own||page!=='project')return;
 if(!boardFrame||boardKey!==key){
  boardFrame?.remove();boardFrame=document.createElement('iframe');boardFrame.title='Tableau de mathématiques';boardFrame.allowFullscreen=true;
  boardFrame.src='tableau.html?id='+encodeURIComponent(key);boardKey=key;
  boardFrame.onload=sendSheet;document.body.append(boardFrame)
 }
 boardFrame.hidden=false;sendSheet()
}
function sendSheet(){
 if(pendingSheet&&boardFrame?.contentWindow?.importSheet){
  boardFrame.contentWindow.importSheet(...pendingSheet);pendingSheet=null
 }
}
function render(){
 if(state.owner&&!state.classes.length){emptyClasses();return}
 if(state.own){page='student';pupil=currentClass().students[0]}
 document.body.dataset.page=page;
 const screens={home:dashboard,stats,student,life,tools,project:projection,arrival,welcome,summary,lesson};
 pdfViewer.hidden=page!=='project'||!pdf||boardOn;

 const full=['project','arrival','welcome','summary','lesson'].includes(page);
 app.innerHTML=(full?'':header())+`<main class="${full?'full':'wrap'}">${screens[page]()}</main>`;
 archipelago.mount(app.querySelector('.atlas'),state.classes,currentClass(),id=>go('select:'+id),render,setup);
 activateScene();wildUI();if(document.querySelector('.family'))setupFamily();
 mountCanopy(app.querySelector('.cq'));
 mountBoard();positionPDF();
 if(!pdfViewer.hidden) zqFrame.open(pdfViewer,pdf);else if(!pdf)zqFrame.clear();
 if(page==='student')window.zqOfficialGradesSeen(currentClass(),pupil);
 tick();
}

function positionPDF(){
 const space=$('pdf-space');
 if(!space)return;
 const box=space.getBoundingClientRect();
 Object.assign(boardOn&&boardFrame?boardFrame.style:pdfViewer.style,{border:0},{position:'fixed',top:box.top+'px',left:'0',width:'100%',height:box.height+'px'});
}
window.addEventListener('resize',positionPDF);
document.body.append(pdfViewer);
function classGrid(arrive=false){
 return '<div class="grid">'+state.classes.filter(c=>!arrive||!c.hidden).map(c=>`<button class="tile" data-go="${arrive?'pick':'select'}:${c.id}"><strong>${esc(c.name)}</strong>${c.students.length} élèves · ${avg(c.students)}/20<small>${esc(c.history[0]?.label||'Premier cours')} · ★ ${c.collectiveStars}</small></button>`).join('')+'</div>';
}
const back=()=>btn('home','Accueil','back','glass');
function arrival(){
 return `<section class="immersive sky">${forest()}<div class="row">${back()}${btn('visible','Classes affichées','tools','glass')}</div><div class="greeting"><div class="date">${dateText}</div><h1 aria-label="Bonjour">${letters()}</h1><div class="steps">${['Installe-toi','Reste en silence','Sors tes affaires','Patiente'].map((l,i)=>`<b style="--d:${i*.12}s">${l}</b>`).join('')}</div></div><div class="tray"><h2>Choisis ta classe</h2>${classGrid(true)}</div></section>`;
}
function setup(){
 modal(esc(currentClass().name),groups()+`<div class="stack">${btn('classic','Accueil classique · 3 min','clock','primary')}<label>Consigne personnalisée<textarea id="custom" placeholder="Ouvre ton cahier à la page 42.">${esc(instruction)}</textarea></label>${btn('personal','Accueil personnalisé · 3 min','edit')}</div>`);
}
function scoreGrid(list,summary=false){
 return `<div class="scores ${summary?'finals':welcomeIntro?'opening':''}" style="--n:${Math.max(3,Math.min(6,Math.ceil(list.length/5)))}">${list.map((s,i)=>`<button data-go="${summary?'noop':'abs:'+s.id}" style="--d:${i*.024}s;--tone:${s.isAbsent?'#677078':color(s)}" ${summary?'disabled':''}><b>${esc(s.name)}</b><strong>${s.isAbsent?'Absent':s.points+'/20'}</strong>${summary?meter(s,true):''}</button>`).join('')}</div>`;
}
const groupName=()=>esc(currentClass().name)+(state.group?' · Groupe '+state.group:' · Classe entière');
function welcome(){
 return `<section class="board"><div class="row">${btn('returnGroup','Groupe','back')}<b>${groupName()}</b>${btn('project','Projection','screen','primary')}</div><div class="greeting"><div class="date">${dateText}</div><h1 aria-label="Bonjour">${letters()}</h1><h2>${esc(mode==='classic'?'Sors ton cahier et écris la date.':instruction)}</h2></div>${scoreGrid(roster())}<div class="row bottom"><span></span>${clockTitle?clock():''}${btn('home','Accueil','home')}</div></section>`;
}
function clock(){
 return `<div class="clock"><b>${esc(clockTitle)} ${reward?'· +1 en jeu':''}</b><button id="clock" data-go="pause"></button>${btn('stop','<span class="sr">Arrêter</span>','close')}</div>`;
}
function tick(){
 if(deadline){
  seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  if(!seconds){deadline=0;notify('Temps écoulé');}
 }
 if($('clock')){
  $('clock').style.setProperty('--remaining',(seconds/(timer||1))*360+'deg');
  $('clock').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')+(deadline?' Ⅱ':' ▶');
  $('clock').classList.toggle('urgent',seconds<=15);
 }
}
setInterval(tick,250);
function begin(sec,title,bonus=false){
 timer=sec;seconds=sec;clockTitle=title;reward=bonus;deadline=Date.now()+sec*1000;
}
function projection(){
 return `<section class="project"><div class="projectbar ${pdf?'reading':''}">${pdf&&!boardOn?'<button data-fx="ara" class="cornerbird" aria-label="Faire voler l’ara"><img class="ara" src="ara.webp" alt=""></button>':''}${back()}<b>${groupName()}</b>${btn('whiteboard',boardOn?(pdf?'Retour au PDF':'Projection'):'Tableau','edit','gold')}${btn('cloudpdf','Mes PDF','list','glass')}${boardOn&&clockTitle?'<button id="clock" data-go="pause"></button>':''}${btn('lesson','Partie leçon','edit','glass')}${btn('challenge','Défi express','bolt','glass')}${btn('points','Points','star','glass')}${btn('call','Appel','people','glass')}${btn('material','Matériel','tools','glass')}${btn('finish','Fin du cours','check','glass')}</div>
 ${pdf||boardOn?`<div id="pdf-space"></div>`:`<div class="landscape center">${forest()}<h1>${esc(clockTitle||'Projection')}</h1>${reward?'<h2>Un bon point à gagner !</h2>':''}${btn('cloudpdf','Ouvrir un PDF','screen','gold')}</div>`}
 ${!boardOn&&!pdf&&clockTitle?clock():''}</section>`;
}
function lesson(){
 return `<section class="landscape center immersive">${forest()}<h1>Partie Leçon !</h1><h2>Derrière à l’envers !</h2><h2>C’est parti !</h2>${btn('project','Retour à la projection','back','gold')}</section>`;
}
function summary(){
 const c=currentClass(),last=c.history[0];
 return `<section class="board"><div class="greeting"><h1>Cours terminé !</h1><h2>${last.emoji} ${last.label} · ${last.loss} point${last.loss>1?'s':''} perdu${last.loss>1?'s':''}</h2><h2 class="starwin ${last.won?'earned':''}"><span>★</span> Étoile collective ${last.won?'gagnée':'non gagnée'} · ${last.group?c.groups?.[last.group]||0:c.collectiveStars} au total ${last.group?'· G'+last.group:''}</h2></div>${scoreGrid(last.results,true)}<div class="actions centered">${btn('home','Continuer','check','primary')}${btn('undo','Annuler la validation','back')}</div></section>`;
}
function finish(){
 const c=currentClass(),p=present();
 if(!p.length)return notify('Aucun élève présent',true);
 undo=structuredClone(state);
 const climate=classClimateFromStudents(p);
 const won=p.every(s=>!s.lostThisLesson);
 const loss=p.reduce((n,s)=>n+(s.pointsLostThisLesson||0),0);
 const riverBefore=zeko.progress(c);undo.classes.find(x=>x.id===c.id).zekoBefore=zeko.snapshot(c);
 if(won){if(state.group){c.groups??=[0,0,0];c.groups[state.group]++}else c.collectiveStars++}
 for(const s of p){
  s.promoted=false;s.beforeStars=s.stars;s.beforeDiamonds=s.diamonds;
  s.previousStep=s.progress;
  if(!s.lostThisLesson){s.streak=(s.streak||0)+1;
   s.points=Math.min(20,s.points+1);
   if(++s.progress>=3){s.promoted=true;s.progress=0;s.level++;s.stars=Math.min(6,s.stars+1);s.diamonds=getDiamondsForLevel(s.level)}
  }
  if(s.lostThisLesson)s.streak=0;
  s.history.push(s.points);
 }
 c.history.unshift({...climate,loss,won,discovery:zeko.progress(c)>riverBefore,group:state.group,results:structuredClone(p)});
 for(const s of roster())Object.assign(s,{noKit:false,lostThisLesson:false,isAbsent:false,pointsLostThisLesson:0,climateEventsThisLesson:[]});
 deadline=0;clockTitle='';save();changePage('summary');
}
function chart(values){
 return `<div class="bars">${values.slice(-8).map((v,i)=>`<div style="height:${Math.max(v*4,2)}%;--d:${i*.06}s"><b>${v}</b></div>`).join('')}</div>`;
}
function stats(){
 const c=currentClass(),list=roster();
 const trend=Array.from({length:5},(_,i)=>list.map(s=>s.history.at(i-5)).filter(Number.isFinite)).filter(h=>h.length).map(h=>+(h.reduce((a,b)=>a+b)/h.length).toFixed(1));
 return title('Suivi de la classe',choose())+groups()+alertsFor(c)+pastWeather(c,true)+followZ(list)+`<div class="split"><section class="box"><h2>Implication · ${avg(list)}/20</h2>${chart(trend)}<small>Évolution de la moyenne sur les cinq derniers cours</small></section><section class="box"><h2>À accompagner</h2>${list.filter(s=>s.points<10).map(s=>btn('info:'+s.id,esc(s.name)+' · '+s.points+'/20')).join('')||'Aucun élève sous 10/20.'}<h3>Climat du cours</h3>${climateInfo()}</section></div>${title('Historique',btn('export','Exporter en CSV','list'))}${c.history.map(h=>`<details><summary>${new Date(h.createdAt).toLocaleDateString('fr-FR')} · ${h.group?'Groupe '+h.group:'Classe entière'} · ${h.label} · −${h.loss}</summary>${esc(h.detail)}${scoreGrid(h.results,true)}</details>`).join('')||'<p>La première séance validée apparaîtra ici.</p>'}${cards(list)}`;
}
function climateInfo(){
 const cl=classClimateFromStudents(roster());
 return `<p>${cl.label} · ${cl.affectedStudents} élève(s) concerné(s)</p>${cl.detail}`;
}
function student(){
 const c=currentClass(),s=pupil;
 if(!s)return title('Vue élève',choose())+cardsPicker(c.students,'pupil');
 const levels=['Camp de départ','Sentier','Fleuve','Cascade','Canopée','Sommet','Cité légendaire'];
 return title('Mon carnet',state.own?'':btn('student','Changer d’élève','people'))+`<div class="hero sky">${forest()}<div class="date">${esc(c.name)} · Niveau ${s.level}</div><h1>${heroGear(s)} ${esc(s.name)} · ${s.points}/20</h1><h2>★ ${s.stars}/6　💎 ${s.diamonds}</h2>${btn('wardrobe:'+s.id,'Mon avatar','people','gold')}</div>
 ${c.notes.message?`<div class="box">${esc(c.notes.message)}</div>`:''}
 <div class="box">${title('Mon expédition','Encore '+(3-s.progress)+' cours sans perte pour avancer')}${meter(s)}<p>Chaque cours sans perte de point remplit une case. À 3/3, tu gagnes un niveau et la jauge repart à zéro. Les cases déjà remplies restent acquises.</p><div class="journey">${levels.map((n,i)=>btn('level:'+i,'<b>'+(i<s.level?'★':'·')+'</b>'+n,'',i<s.level?'done':'')).join('')}</div></div>
 ${zeko.entry(c)}${journalView(c,s)}`;
}
function cardsPicker(list,action){
 return '<div class="grid">'+list.map(s=>btn(action+':'+s.id,portrait(s)+' '+esc(s.name),'','tile')).join('')+'</div>';
}
function life(){
 return title('Vie de classe',choose())+`<div class="hero sky">${forest()}<div class="date">Atelier · 15 questions</div><h1>Parlons de la classe</h1>${btn('workshop','Lancer la discussion','play','gold')}</div><div class="actions">${btn('survey','Questionnaires','list')}${btn('election','Élections','people')}${btn('message','Message de classe','edit')}${btn('climate','Climat de la classe','leaf')}</div>`;
}

const sections={
 'En classe':{call:'Faire l’appel',points:'Gestion des points',material:'Vérification du matériel',books:'Vérification des cahiers',rules:'Règles',project:'Projection PDF',arrival:'Mode attente',challenge:'Défi express'},
 'Organisation':{organize:'Classes et élèves',grouping:'Gestion des groupes',period:'Périodes',roles:'Rôles',schedule:'Mes créneaux',reminder:'À ne pas oublier',resources:'Ressources'},
 'Suivi et résultats':{ranking:'Classement',history:'Historique des cours',stats:'Analyse et suivi',indices:'Indices d’implication',grades:'Notes de trimestre',awards:'Récompenses',merit:'Élèves méritants',success:'Cartes Réussite'},
 'Vie de classe':{message:'Message classe',mission:'Publier un défi',survey:'Questionnaires',election:'Élections',workshop:'Atelier climat',access:'Codes, connexions et accès établissement'}
};
const labels=Object.assign({},...Object.values(sections));
function tools(){
 const tile=k=>`<div class="tool">${btn(k,labels[k])}${btn('pin:'+k,state.favs.includes(k)?'★':'☆','','pin')}</div>`;
 return title('Outils',choose())+'<input id="search" placeholder="Rechercher un outil…" aria-label="Rechercher un outil">'+(state.favs.length?'<h3>Favoris</h3><div class="toolgrid">'+state.favs.map(tile).join('')+'</div>':'')+Object.entries(sections).map(([name,items])=>'<h3>'+name+'</h3><div class="toolgrid">'+Object.keys(items).map(tile).join('')+'</div>').join('');
}
let batchMode='batch';
const batchLabels={batch:'Retirer des points',addbatch:'Ajouter un point',projectcards:'Attribuer une carte'};
function pickList(a){
 const list=roster(),multi=Object.hasOwn(batchLabels,a);if(multi)batchMode=a;
 modal(batchLabels[a]||labels[a]||'Sélection multiple',`<p>${groupName()}</p>${a==='material'?'<p>Clique sur les élèves qui ont oublié leur matériel. Un second clic annule.</p><b>Oublis · '+list.filter(s=>!s.isAbsent&&s.noKit).length+'</b>':''}${multi?groups().replaceAll('group:', 'batchscope:')+btn('all','Tous les présents','check')+btn('unselect','Effacer'):''}<div class="grid">${list.map(s=>{
 if(multi&&s.isAbsent)return '<button disabled>'+esc(s.name)+' · Absent</button>';if(a==='material')return s.isAbsent?'<button disabled>'+esc(s.name)+' · Absent</button>':btn('toggle:'+s.id+':material',esc(s.name)+(s.noKit?' · Manquant':' · OK'),'',s.noKit?'missing':'');
 const on=a==='call'?s.isAbsent:multi?selected.has(s.id):s[a];
 return btn('toggle:'+s.id+':'+a,esc(s.name)+(a==='call'?(on?' · Absent':' · Présent'):on?' ✓':''),'',on?'selected':'');
 }).join('')}</div>${multi?btn(({batch:'reason',addbatch:'groupbonus',projectcards:'groupcard'})[a],batchLabels[a]+' ('+selected.size+')','edit','primary'):btn('close','Terminé','check','primary')}`);
}
function reasons(){
 if(!selected.size)return notify('Choisis au moins un élève',true);
 modal('Retirer des points',`<p>${selected.size} élève(s) sélectionné(s)</p><div class="grid">${Object.entries({bavardage:'Bavardage',concentration:'Concentration',travail:'Travail insuffisant',materiel:'Matériel',consigne:'Consigne',custom:'Autre'}).map(([key,l])=>btn('loss:'+key,l)).join('')}</div><input id="reason" placeholder="Précision facultative"><label>Points à retirer <select id="amount"><option>1</option><option>2</option><option>3</option></select></label>`);
}
function adjust(delta,code,label){
 const list=present().filter(s=>selected.has(s.id));
 const changes=[];
 undo=structuredClone(state);
 for(const s of list){
  const next=Math.min(20,Math.max(0,s.points+delta)), diff=next-s.points;
  if(!diff)continue;
  s.points=next;
  if(diff<0){
   s.lostThisLesson=true;s.pointsLostThisLesson=(s.pointsLostThisLesson||0)-diff;
   s.climateEventsThisLesson.push({code,label,points:-diff});
  }
  changes.push(s.name+' '+(diff>0?'+':'')+diff);
  currentClass().log.unshift({id:s.id,label,delta:diff});
 }
 selected.clear();panel.close();save();render();
 notify(changes.join('  ·  ')||'Limite atteinte',delta<0);
 if(page==='project'){go('points');panel.prepend($('toast'))}
}
function info(s){
 modal(portrait(s)+' '+esc(s.name),btn('correct:'+s.id,'Ajuster la note')+btn('last:'+s.id,'Corriger le dernier cours')+btn('write:'+s.id,'Message')+btn('wardrobe:'+s.id,'Personnaliser l’avatar','people')+`<h2>${s.points}/20 · Niveau ${s.level} · ★ ${s.stars}</h2>${chart(s.history)}<div class="actions">${btn('abs:'+s.id,s.isAbsent?'Rétablir':'Marquer absent')}${btn('pupil:'+s.id,'Vue élève','hat')}${btn('give:'+s.id,'Carte Réussite','medal')}</div>${currentClass().log.filter(e=>e.id===s.id).map(e=>'<p>'+esc(e.label)+' · '+e.delta+'</p>').join('')}`)
}
function go(command,button){
 if(command.split(':')[0]==='zeko')return zeko.open(currentClass(),command.split(':')[1]);
 if(command==='studentLife'&&state.own)return launchTool(command);

 if(state.own&&!['logout','close','wardrobe','level','journal','retryJournal','badge','equip','loot','gear'].includes(command.split(':')[0]))return;
 if(command.startsWith('journal:')){journalTab=Number(command.split(':')[1]);render();$('booknav')?.scrollIntoView({block:'start'});return}
 if(command==='retryJournal'){delete pupil.book;render();return}
 if(command==='retryClimate'){delete currentClass().skyLog;render();return}
 if(command.startsWith('pupil:'))journalTab=0;
 const [a,id,option]=command.split(':'),c=currentClass(),s=c.students.find(x=>x.id===id);
 if(Object.hasOwn(serviceNames,a))return launchTool(a,id);
 if(a==='access')return modal('Accès',btn('codes','Codes élèves')+btn('school','Accès établissement')+btn('visits','Connexions élèves'));
 if(a==='ranking')return teacherStandings();
 if(a==='material')return checkKit();
 if(a==='manageStudent')return manageRecord(c,s);
 if(a==='removeClass')return manageRecord(c);
 if(a==='correct')return correctScore(s);
 if(a==='write')return writeMessage(s);
 if(['reminder','message','mission'].includes(a)){
  modal(labels[a],`<textarea id="note">${esc(c.notes[a])}</textarea>${btn('saveNote:'+a,'Enregistrer','check','primary')}`);return;
 }
 switch(a){
 case 'close':panel.close();return;
 case 'wardrobe':closet(s);return;
 case 'syncTest':reloadOfficial();return;
 case 'profile':modal('Profil professeur',btn('syncTest','Actualiser depuis Supabase')+'<p>Les données enregistrées sont partagées avec Supabase.</p>'+btn('logout','Se déconnecter'));return;
 case 'logout':logoutV7();return;
 case 'student':pupil=null;changePage(a);return;
 case 'pupil':pupil=s;changePage('student');return;
 case 'home':case 'tools':case 'stats':case 'arrival':case 'project':case 'life':case 'lesson':changePage(a);return;
 case 'classes':modal('Mes classes',btn('syncTest','Actualiser depuis Supabase','people','primary')+classGrid()+btn('organize','Organiser la classe','tools'));return;
 case 'visible':modal('Classes affichées',state.classes.map(x=>btn('hide:'+x.id,esc(x.name)+(x.hidden?' · Masquée':' ✓'))).join(''));return;
 case 'hide':{const cls=state.classes.find(x=>x.id===id);cls.hidden=!cls.hidden;save();render();go('visible');return}
 case 'pick':case 'select':
 state.currentClassId=id;state.group=0;selected.clear();undo=null;panel.close();save();render();if(a==='pick')setup();return;
 case 'group':state.group=+id;selected.clear();save();render();if(page==='arrival')setup();return;
 case 'returnGroup':changePage('arrival');setup();return;
 case 'classic':case 'personal':welcomeIntro=true;
 mode=a;instruction=$('custom').value.trim()||'Prépare tes affaires.';begin(180,'Installation');changePage('welcome');return;
 case 'challenge':modal('Défi express',`<input id="exercise" placeholder="Exercice 2"><label><input id="bonus" type="checkbox"> Un bon point à gagner</label><div class="actions">${[5,10,15].map(t=>btn('begin:'+t,t+' min','clock','primary')).join('')}</div>`);return;
 case 'begin':begin(+id*60,$('exercise').value||'Travail individuel',$('bonus').checked);changePage('project');return;
 case 'pause':if(seconds){deadline=deadline?0:Date.now()+seconds*1000;tick()}return;
 case 'stop':deadline=0;clockTitle='';reward=false;seconds=0;render();return;
 case 'whiteboard':boardOn=!boardOn;render();return;
 case 'cloudpdf':cloudShelf();return;
 case 'pdf':{const input=document.createElement('input');input.type='file';input.accept='application/pdf';input.onchange=()=>{if(input.files[0]){if(pdf)URL.revokeObjectURL(pdf);boardOn=false;pdf=URL.createObjectURL(input.files[0]);panel.close();render()}};input.click();return}
 case 'dropPDF':panel.close();URL.revokeObjectURL(pdf);pdf=null;render();return;
 case 'finish':modal('Terminer le cours ?',`<p>${groupName()} · ${present().length} présents</p><p>Les élèves présents sans perte gagnent un point, dans la limite de 20.</p>${btn('confirm','Valider le bilan','check','primary')}`);return;
 case 'confirm':finish();return;
 case 'undo':if(undo){state=undo;zeko.restore(currentClass());undo=null;save();changePage('home')}return;
 case 'awards':case 'grades':case 'workshop':panel.close();$(({awards:'zqRewardsOpen',grades:'zqOpenOfficialGrades',workshop:'zqClimateWorkshop'})[a]).click();return;
 case 'pin':state.favs=state.favs.includes(id)?state.favs.filter(k=>k!==id):[...state.favs,id];break;
 case 'saveNote':c.notes[id]=$('note').value;panel.close();notify('Enregistré');break;
 case 'call':case 'books':case 'projectcards':case 'addbatch':case 'batch':selected.clear();pickList(a);return;
 case 'all':selected=new Set(present().map(x=>x.id));pickList(batchMode);return;
 case 'toggle':
 if(Object.hasOwn(batchLabels,option)){if(s.isAbsent)return notify('Élève absent');selected.has(id)?selected.delete(id):selected.add(id)}
 else if(option==='call')s.isAbsent=!s.isAbsent;
 else if(option==='material')s.noKit=!s.noKit;
 else s[option]=!s[option];
 {const pos=panel.scrollTop;save();render();pickList(option);panel.scrollTop=pos;return}
 case 'abs':welcomeIntro=false;s.isAbsent=!s.isAbsent;save();render();if(panel.open)go('points');return;
 case 'points':modal('Points · '+groupName(),btn('projectcards','Cartes Réussite','medal')+btn('addbatch','Ajouter des points à plusieurs élèves','star')+btn('batch','Retirer des points à plusieurs élèves','people')+btn('call','Appel','list')+cards(roster()));return;
 case 'info':info(s);return;
 case 'minus':selected=new Set([id]);reasons();return;
 case 'plus':modal('+1 · '+esc(s.name),'<div class="grid">'+bonusReasons.map((label,i)=>btn('bonus:'+id+':'+i,label)).join('')+'</div>');return;
 case 'bonus':selected=new Set([id]);adjust(1,'bonus',bonusReasons[+option]);return;
 case 'groupbonus':case 'groupcard':{
 if(!selected.size)return notify('Sélectionne au moins un élève',true);
 const bonus=a==='groupbonus';
 modal((bonus?'Motif du point':'Carte Réussite')+' · '+selected.size+' élève(s)',(bonus?bonusReasons:['Entraide','Persévérance','Autonomie','Travail remarquable']).map((name,i)=>btn((bonus?'applybonus:':'applycard:')+i,name)).join('')+(bonus?'':cardOptions(present().filter(x=>selected.has(x.id)))));return}
 case 'applybonus':adjust(1,'bonus',bonusReasons[+id]);return;
 case 'applycard':return giveFlight(present().filter(x=>selected.has(x.id)),button.textContent);
 case 'loss':adjust(-Number($('amount').value),id,$('reason').value||button.textContent);return;
 case 'reason':reasons();return;
 case 'stars':modal('Étoiles collectives','<h2>★ '+c.collectiveStars+'</h2><p>Une étoile quand tous les présents terminent le cours sans perte.</p>');return;
 case 'climate':modal('Climat de la classe',climateInfo());return;
 case 'success':modal(labels[a],cardsPicker(present(),'give'));return;
 case 'give':modal(esc(s.name),['Entraide','Persévérance','Autonomie','Travail remarquable'].map((l,i)=>btn('award:'+id+':'+i,l,'medal')).join('')+cardOptions([s]));return;
 case 'award':return giveFlight([s],button.textContent);
 case 'level':modal('Niveau '+(+id+1),+id<pupil.level?'Étape atteinte !':'Trois cours sans perte pour avancer d’une étape.');return;
 case 'badge':openFlight(button.textContent,'Bravo pour tes efforts !');return;
 case 'organize':modal('Organiser la classe',choose()+`<div class="organize-grid"><section class="organize-piece"><h3>Nouvelle classe</h3><input id="newclass" placeholder="Nom de la classe">${btn('addclass','Créer','','primary')}</section><section class="organize-piece"><h3>Ajouter à ${esc(c.name)}</h3><textarea id="newnames" placeholder="Un prénom par ligne"></textarea>${btn('addnames','Ajouter','check','primary')}</section></div>${btn('grouping','Groupes')}${btn('period','Périodes')}<section class="organize-piece"><h3>Modifier ou supprimer un élève</h3>${c.students.map(x=>btn('manageStudent:'+x.id,esc(x.name))).join('')}</section>${btn('removeClass','Supprimer la classe '+esc(c.name))}`);return;
 case 'addclass':{const name=$('newclass').value.trim();if(!name)return;const cls=makeClass(name);state.classes.push(cls);state.currentClassId=cls.id;state.group=0;save();render();go('organize');return}
 case 'addnames':for(const n of $('newnames').value.split('\n').map(n=>n.trim()).filter(Boolean))c.students.push(makeStudent(n,c.students.length));panel.close();break;
 case 'gear':case 'equip':case 'loot':packAction(a,id,option);return;
 case 'grouping':editGroups(true);return;
 case 'markteam':{const pos=panel.scrollTop;groupDraft.has(id)?groupDraft.delete(id):groupDraft.add(id);editGroups(false);panel.scrollTop=pos;return}
 case 'pickteam':groupDraft=new Set(c.students.filter(x=>id==='0'||(+id<3&&x.group===+id)).map(x=>x.id));editGroups(false);return;
 case 'assignteam':if(!groupDraft.size){panel.prepend($('toast'));notify('Choisis au moins un élève',true);return}
 undo=structuredClone(state);c.students.filter(x=>groupDraft.has(x.id)).forEach(x=>x.group=+id);selected.clear();state.group=+id;panel.close();save();render();notify('Groupes mis à jour');return;
 case 'batchscope':state.group=+id;selected.clear();render();pickList(batchMode);return;
 case 'unselect':selected.clear();pickList(batchMode);return;
 case 'roles':{
 const choices=a==='grouping'?['1','2']:a==='roles'?['Aucun','Responsable','Tuteur','Secrétaire']:['Aucun','Délégué','Suppléant','Éco-délégué'];
 const field=a==='grouping'?'group':a;
 modal(labels[a],c.students.map(x=>`<label class="row">${esc(x.name)}<select data-field="${field}" data-id="${x.id}">${choices.map(v=>`<option value="${v}" ${String(x[field])===v?'selected':''}>${field==='group'?'Groupe ':''}${v}</option>`).join('')}</select></label>`).join('')+btn('close','Terminé','check','primary'));return}
 case 'renameperiod':{const name=$('periodname').value.trim();if(!name)return;c.period=name;panel.close();save();render();return}
 case 'period':modal('Périodes · '+esc(c.name),'<p>Les données enregistrées sont partagées avec Supabase.</p><label>Période en cours<input id="periodname" value="'+esc(c.period)+'"></label>'+btn('renameperiod','Renommer')+(c.closed?.length?'<details><summary>Anciennes périodes · '+c.closed.length+'</summary>'+c.closed.map(p=>'<p>'+esc(p.name)+(p.closed_at?' · '+dayZ(p.closed_at):'')+'</p>').join('')+'</details>':'')+c.archives.map(r=>'<details><summary>'+esc(r.name)+'</summary>'+c.students.map(x=>'<p>'+esc(x.name)+' · '+(r.scores[x.id]??'—')+'/20</p>').join('')+'</details>').join('')+'<p>La clôture archive les scores et fait repartir la classe à 15.</p><input id="newperiod" placeholder="Prochaine période">'+btn('archive','Clôturer et démarrer'));return;
 case 'archive':{const v=$('newperiod').value.trim();if(!v||!confirm('Clôturer la période pour toute la classe ?'))return;undo=structuredClone(state);c.archives.unshift({name:c.period,scores:Object.fromEntries(c.students.map(x=>[x.id,x.points]))});c.period=v;c.students.forEach(x=>Object.assign(x,{points:15,history:[],lostThisLesson:false,pointsLostThisLesson:0,climateEventsThisLesson:[]}));panel.close();break}
 case 'indices':modal('Implication · 5 derniers cours',roster().map(x=>{const h=x.history.slice(-5);const v=h.length?h.reduce((n,p,i)=>n+p*(i+1),0)/(h.length*(h.length+1)/2):x.points;return `<p>${esc(x.name)} · ${v.toFixed(1)}/20</p>`}).join(''));return;
 case 'export':{const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeffPrénom;Points\n'+roster().map(x=>'"'+x.name.replaceAll('"','""')+'";'+x.points).join('\n')],{type:'text/csv'}));link.download='scores.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return}
 default:return;
 }
 save();render();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go,b)});
document.addEventListener('change',e=>{
 const {field,id}=e.target.dataset;
 if(field){currentClass().students.find(x=>x.id===id)[field]=field==='group'?Number(e.target.value):e.target.value;save();render()}
});
document.addEventListener('input',e=>{
 if(e.target.id==='search')document.querySelectorAll('.tool').forEach(t=>t.hidden=!t.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
});
connectTest();
