const serviceNames={
 codes:'Codes élèves',visits:'Connexions',school:'Accès établissement',resources:'Ressources',
 schedule:'Mes créneaux',merit:'Élèves méritants',election:'Élections',rules:'Règles',
 contacts:'Suivi des familles',survey:'Questionnaires',history:'Historique',last:'Dernier cours'
};
function zenSession(){return liveDb}
function launchTool(action,id){
 const cls=currentClass();
 panel.close();
 const root=document.createElement('dialog');
 root.className='service-shell';
 const label=serviceNames[action]||'Vie de classe';
 root.setAttribute('aria-label',label);
 root.innerHTML=`<header class="service-nav"><button>← Retour</button>
 <div><small>ZenQuest · ${esc(cls.name)}</small><strong>${label}</strong></div>
 <img src="ara.webp" alt=""></header>
 <span role="status" class="service-loading">Chargement…</span>
 <iframe title="${label}" style="visibility:hidden"></iframe>`;
 document.body.append(root);
 root.showModal();
 root.querySelector('button').onclick=()=>root.close();
 let observer,closeTimer;
 root.onclose=()=>{observer?.disconnect();clearTimeout(closeTimer);root.remove()};
 const frame=root.querySelector('iframe');
 frame.onload=async()=>{
  try{
   await frame.contentWindow.launchService(action,cls.id,id);
   if(!root.open)return;
   root.querySelector('span').hidden=true;
   if(action!=='studentLife'){
    const doc=frame.contentDocument;
    const visible=()=>doc.querySelector('.modal.show,#zqFollowupModal,dialog[open]');
    observer=new MutationObserver(()=>{
     clearTimeout(closeTimer);
     if(!visible())closeTimer=setTimeout(()=>{if(!visible())root.close()},350);
    });
    observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','open']});
    if(!visible())throw Error('Cet outil est indisponible pour le moment.');
   }
   frame.style.visibility='visible';
  }catch(e){root.querySelector('span').hidden=false;root.querySelector('span').textContent='Ouverture impossible. '+e.message}
 };
 frame.src='services/index.html';
}
function alertsFor(c){
 const rows=c.students.filter(s=>s.points<10);
 return '<section class="box"><h2>À contacter · '+rows.length+'</h2><div class="actions">'+rows.map(s=>btn('write:'+s.id,esc(s.name)+' · '+s.points+'/20 · Écrire')).join('')+btn('contacts','Suivi des familles')+btn('history','Historique')+btn('grades','Notes de trimestre')+'</div></section>';
}
function commitAction(task){
 const send=panel.querySelector('[data-send]');
 const error=panel.querySelector('[role=status]');
 send.onclick=async()=>{
  send.disabled=true;
  try{await task()}catch(e){error.textContent=e.message;send.disabled=false}
 };
}
function submitRow(label){
 return '<p role="status"></p><button class="primary" data-send>'+label+'</button>';
}
function correctScore(s){
 modal('Ajuster · '+esc(s.name),'<label>Score actuel sur 20<input type="number" min="0" max="20" step="1" required id="newScore" value="'+s.points+'"></label>'+submitRow('Enregistrer dans ZenQuest'));
 commitAction(async()=>{
  const input=$('newScore');
  if(!input.checkValidity())throw Error('Indique une note entre 0 et 20.');
  const points=input.valueAsNumber;
  const {error,data}=await liveDb.from('students').update({points}).eq('id',s.id).eq('points',s.points).select('points').single();
  if(error)throw Error('Note non modifiée. Actualise la classe et vérifie le score.');
  s.points=Number(data.points);undo=null;panel.close();render();notify('Score enregistré');
 });
}
async function sendRemarks(s,remarks){
 const {error}=await liveDb.from('teacher_remarks').insert(remarks.map(remark=>({student_id:s.id,teacher_id:state.owner,remark})));
 if(error)throw Error('Enregistrement impossible. '+error.message);
 delete s.book;
}
function writeMessage(s){
 modal('Message à '+esc(s.name),'<textarea maxlength="1200" id="personal">Bonjour '+esc(s.name)+', ton score d’implication est de '+s.points+'/20. Parlons ensemble de ce que tu peux améliorer au prochain cours.</textarea>'+submitRow('Envoyer dans le carnet élève'));
 commitAction(async()=>{
  const value=$('personal').value.trim().replaceAll('|','/');
  if(!value)throw Error('Écris un message.');
  await sendRemarks(s,['ZQEVENT|personal_note|message|'+value+'|0']);
  panel.close();notify('Message envoyé');
 });
}
function checkKit(){
 modal('Matériel · '+groupName(),'<p>Choisis un élève pour signaler ou corriger un oubli.</p><div class="grid">'+present().map(s=>'<button data-kit="'+esc(s.id)+'">'+esc(s.name)+(s.noKit?' · Manquant':'')+'</button>').join('')+'</div>');
 panel.querySelectorAll('[data-kit]').forEach(button=>button.onclick=async()=>{
  const s=present().find(x=>x.id===button.dataset.kit);
  button.disabled=true;
  let data;
  try{data=await pagesZ(()=>liveDb.from('teacher_remarks').select('id,remark,created_at').eq('student_id',s.id).eq('teacher_id',state.owner).like('remark','ZQEVENT|school_material|%'))}
  catch{button.disabled=false;notify('Matériel indisponible',true);return}
  if(!button.isConnected)return;

  const before=materialStateFromRemarks(data);
  const missing=new Set(SCHOOL_MATERIALS.filter(([key])=>before[key]===false).map(([key])=>key));
  modal(esc(s.name)+' · Matériel','<p>Sélectionne les objets manquants. Clique à nouveau pour signaler leur retour.</p><div class="rq-mine">Matériel <b id="kitMark"></b><small>20 % du classement · −2 par objet manquant</small></div><div class="grid">'+SCHOOL_MATERIALS.map(([key,icon,name])=>'<button data-item="'+key+'">'+icon+' '+name+'</button>').join('')+'</div>'+submitRow('Mettre à jour le carnet · 0 point retiré')+btn('minus:'+s.id,'Retirer un point séparément'));
  panel.querySelectorAll('[data-item]').forEach(b=>{
   const key=b.dataset.item;
   const refresh=()=>{$('kitMark').textContent=Math.max(0,20-2*missing.size)+'/20';b.classList.toggle('missing',missing.has(key));b.setAttribute('aria-pressed',String(missing.has(key)))};
   refresh();
   b.onclick=()=>{if(missing.has(key))missing.delete(key);else missing.add(key);refresh()};
  });
  commitAction(async()=>{
   const changes=SCHOOL_MATERIALS.filter(([key])=>(before[key]===false)!==missing.has(key));
   if(changes.length)await sendRemarks(s,changes.map(([key,,name])=>'ZQEVENT|school_material|'+key+'|'+name+'|'+(missing.has(key)?0:1)));
   s.noKit=missing.size>0;checkKit();notify('Matériel mis à jour');
  });
 });
}

function reflectCorrection(classId,studentId,points){
 const cls=currentClass();
 if(state.own||String(cls.id)!==String(classId))return;
 const student=cls.students.find(s=>String(s.id)===String(studentId));
 if(!student)return;
 student.points=points;
 if(student.history.length)student.history[student.history.length-1]=points;
 delete student.book;
 undo=null;
 render();
}
function emptyClasses(){
 app.innerHTML='<main class="wrap"><h1>Mes classes</h1><label>Nouvelle classe <input id="firstClass"></label><button id="createFirst">Créer</button><button id="leaveAccount">Déconnexion</button><p role="status"></p></main>';
 $('leaveAccount').onclick=logoutV7;
 $('createFirst').onclick=async e=>{
  const name=$('firstClass').value.trim();if(!name)return;
  const button=e.currentTarget;button.disabled=true;
  try{
   await createCloudClass(name);
  }catch(err){button.disabled=false;app.querySelector('[role=status]').textContent=err.message}
 };
}
function manageRecord(c,s){
 const record=s||c;
 modal(esc(record.name),(s?'<label>Prénom<input id="renamePupil" maxlength="100" value="'+esc(s.name)+'"></label>'+submitRow('Enregistrer le prénom'):'')+'<button id="deleteRecord" class="danger">Supprimer '+esc(record.name)+'</button>');
 if(s)commitAction(async()=>{
  const name=$('renamePupil').value.trim();if(!name)throw Error('Saisis un prénom.');
  if(s.cloud){
   const {error}=await liveDb.from('students').update({first_name:name}).eq('id',s.id).eq('class_id',c.id).select('id').single();if(error)throw error;
  }
  s.name=name;c.students.sort((a,b)=>a.name.localeCompare(b.name,'fr'));render();go('organize');
 });
 $('deleteRecord').onclick=()=>{
  modal('Confirmer la suppression','<p>Supprimer définitivement <strong>'+esc(record.name)+'</strong>'+(s?' de '+esc(c.name):' et les données associées à cette classe de '+c.students.length+' élèves')+' ?</p>'+btn('organize','Annuler')+submitRow('Supprimer définitivement'));
  commitAction(async()=>{
   if(record.cloud){
    await deleteCloudRecord(c,s);
   }
   if(s)c.students=c.students.filter(x=>x.id!==s.id);
   else{state.classes=state.classes.filter(x=>x.id!==c.id);state.currentClassId=state.classes[0]?.id;state.group=0}
   selected.clear();undo=null;pupil=null;panel.close();page='home';render();
  });
 };
}
