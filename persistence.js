'use strict';
let cloudBusy=false,pendingCloud=null,preferenceQueue=Promise.resolve(),preferenceTimer;
const LOCAL= {go,finish,adjust};
window.zenWhiteboardContext=()=>({db:liveDb,user:state.owner});
function preferenceData(){return {favs:state.favs||[],hidden:Object.fromEntries(state.classes.map(c=>[c.id,!!c.hidden])),notes:Object.fromEntries(state.classes.map(c=>[c.id,c.notes||{}])),currentClassId:state.currentClassId,group:state.group||0,ceremony:state.ceremony||{}}}
function savePreferences(){
 if(!liveDb||!state.owner||state.own)return;
 const db=liveDb,user=state.owner,payload=preferenceData();
 preferenceQueue=preferenceQueue.catch(()=>{}).then(async()=>{const {error}=await db.from('zenquest_v7_preferences').upsert({user_id:user,payload});if(error)throw Error('Préférences non sauvegardées. Vérifie la connexion.');});
 return preferenceQueue;
}
const oldSave=save;
save=()=>{oldSave();clearTimeout(preferenceTimer);preferenceTimer=setTimeout(()=>savePreferences()?.catch(e=>notify(e.message,true)),250)};
window.zenCeremonyStore={getItem:k=>state.ceremony?.[k]||null,setItem:(k,v)=>{state.ceremony||={};state.ceremony[k]=v;savePreferences()?.catch(e=>notify(e.message,true))},removeItem:k=>{delete state.ceremony?.[k];savePreferences()?.catch(e=>notify(e.message,true))}};
async function loadCloudExtras(db,next){
 const students=next.classes.flatMap(c=>c.students);
 for(const c of next.classes)c.officialGrades={};
 const [prefs,grades,roles]=await Promise.all([
  db.from('zenquest_v7_preferences').select('payload').eq('user_id',next.owner).maybeSingle(),
  students.length?db.from('zenquest_term_grades').select('student_id,trimester,grade,publish_on').in('student_id',students.map(s=>s.id)):Promise.resolve({data:[]}),
  students.length?db.from('teacher_remarks').select('student_id,remark,created_at').in('student_id',students.map(s=>s.id)).like('remark','ZQEVENT|class_role|%').order('created_at',{ascending:false}).limit(1000):Promise.resolve({data:[]})
 ]);
 if(prefs.error||grades.error)throw Error('Chargement incomplet des préférences ou des notes. Réessaie la connexion.');
 for(const s of students){const seen=new Set();for(const r of roles.data||[])if(r.student_id===s.id){const e=parseZQEventRemark(r.remark);if(e&&!seen.has(e.code)){s[e.code]=e.label;seen.add(e.code)}}}
 const p=prefs.data?.payload||{};next.favs=p.favs||[];next.ceremony=p.ceremony||{};
 if(next.classes.some(c=>c.id===p.currentClassId))next.currentClassId=p.currentClassId;
 next.group=[0,1,2].includes(p.group)?p.group:0;
 for(const c of next.classes){c.hidden=!!p.hidden?.[c.id];c.notes=p.notes?.[c.id]||{};
  for(const g of grades.data||[])if(c.students.some(s=>s.id===g.student_id)){const term=c.officialGrades[g.trimester]??={date:g.publish_on||'',grades:{}};if(g.grade!=null)term.grades[g.student_id]=Number(g.grade);}
 }
 return next;
}
function reflectCloud(c,result){
 for(const row of result.snapshot.students){const s=c.students.find(s=>s.id===row.id);if(!s)continue;
  Object.assign(s,{points:row.points,progress:row.progress,level:row.level,stars:row.stars,diamonds:row.diamonds,streak:row.current_streak,group:({g1:1,g2:2})[row.group_name]||0});
  applyLesson(s,row.v7_lesson);delete s.book;
 }
 teamZ(c,result.snapshot.class);c.sessions=result.snapshot.class.v7_sessions;delete c.skyLog;
}
function applyLesson(s,data){const d=data||{};s.isAbsent=!!d.absent;s.pointsLostThisLesson=Number(d.loss)||0;s.lostThisLesson=s.pointsLostThisLesson>0;s.climateEventsThisLesson=d.events||[]}
async function mutateCloud(action,data,c=currentClass()){
 if(cloudBusy)throw Error('Un enregistrement est déjà en cours.');
 if(pendingCloud&&(pendingCloud.action!==action||pendingCloud.classId!==c.id||JSON.stringify({...pendingCloud.data,climate:undefined})!==JSON.stringify({...data,climate:undefined})))throw Error('Réessaie la dernière action ou recharge les classes avant de continuer.');
 pendingCloud??={action,data,classId:c.id,id:crypto.randomUUID()};cloudBusy=true;
 try{
  const request=pendingCloud;
  let {data:result,error}=await liveDb.rpc('zenquest_v7_mutate',{p_class:c.id,p_action:action,p_data:request.data,p_operation:request.id});
  if(error){
   const check=await liveDb.from('zenquest_v7_operations').select('result').eq('id',request.id).maybeSingle();
   if(check.data)result=check.data.result;else{if(error.code&&!['57014','PGRST000'].includes(error.code))pendingCloud=null;throw Error(error.message||'Enregistrement non confirmé. Réessaie la même action.');}
  }
  pendingCloud=null;return result;
 }finally{cloudBusy=false}
}
async function freshClasses(keep=true){const id=state.currentClassId,g=state.group,db=liveDb;const next=await loadOfficial(db,{id:state.owner});if(keep&&next.classes.some(c=>c.id===id)){next.currentClassId=id;next.group=g}showClasses(next);pendingCloud=null}
function showCloudError(e){notify(e.message||'Enregistrement non confirmé. Réessaie.',true);if(panel.open&&$('toast'))panel.prepend($('toast'))}
adjust=async(delta,code,label)=>{
 const c=currentClass(),students=present().filter(s=>selected.has(s.id));if(!students.length)return notify('Choisis au moins un élève',true);
 try{const r=await mutateCloud('points',{period:c.periodId,delta,code,label,students:students.map(s=>({id:s.id,points:s.points}))},c);LOCAL.adjust(delta,code,label);reflectCloud(c,r);if(undo)undo.cloudOperation=r.operation;render()}catch(e){showCloudError(e)}
};
finish=async()=>{
 const c=currentClass();if(!present().length)return notify('Aucun élève présent',true);
 try{const r=await mutateCloud('finish',{period:c.periodId,group:state.group,session:c.sessions?.[state.group],students:roster().map(s=>({id:s.id,points:s.points})),climate:classClimateFromStudents(present())},c);
  LOCAL.finish();reflectCloud(c,r);const last=c.history[0];last.won=r.won;last.results=last.results.map(old=>({...old,...c.students.find(s=>s.id===old.id),beforeStars:old.beforeStars,beforeDiamonds:old.beforeDiamonds,previousStep:old.previousStep,promoted:old.promoted}));undo.cloudOperation=r.operation;render();
 }catch(e){showCloudError(e)}
};
let pendingRoster;
async function createCloudClass(name){
 if(!name.trim())throw Error('Saisis un nom de classe.');
 pendingRoster??={kind:'class',name,request_id:crypto.randomUUID()};if(pendingRoster.kind!=='class')throw Error('Termine le dernier ajout avant de continuer.');
 const {data,error}=await liveDb.rpc('zenquest_v7_create_class',{p_name:pendingRoster.name,p_operation:pendingRoster.request_id});if(error)throw error;
 await freshClasses(false);pendingRoster=null;state.currentClassId=data;render();go('organize');
}
async function addCloudStudents(c,names){
 if(!names.length)throw Error('Écris un prénom par ligne.');
 if(!pendingRoster)pendingRoster={kind:'students',classId:c.id,items:names.map(name=>({name,request_id:crypto.randomUUID(),done:false}))};
 if(pendingRoster.kind!=='students'||pendingRoster.classId!==c.id)throw Error('Termine le dernier ajout avant de continuer.');
 let count=0;
 for(const item of pendingRoster.items){if(item.done){count++;continue}
  const {data,error}=await liveDb.functions.invoke('v7-roster',{body:{action:'create',class_id:c.id,name:item.name,request_id:item.request_id}});
  if(error||!data?.success)throw Error('Ajout arrêté après '+count+' élève(s). Réappuie sur Ajouter pour reprendre sans doublon.');item.done=true;count++;
 }
 await freshClasses();pendingRoster=null;notify(count+' compte(s) créé(s). Retrouve les identifiants dans Outils → Codes élèves.');
}
let deletionId;
window.deleteCloudRecord=async(c,s)=>{
 deletionId??=crypto.randomUUID();const {data,error}=await liveDb.functions.invoke('v7-roster',{body:{action:'delete',class_id:c.id,student_id:s?.id,request_id:deletionId}});
 if(error||!data?.success)throw Error('Suppression non confirmée. Réappuie sur Supprimer pour terminer le nettoyage.');deletionId=null;
};
go=(command,button)=>{
 const [a,id,option]=command.split(':'),c=currentClass(),s=c?.students.find(s=>s.id===id);
 if(cloudBusy&&a!=='close')return notify('Enregistrement en cours…');
 if(state.own&&!['equip','loot','gear'].includes(a))return LOCAL.go(command,button);
 const task=async()=>{
  if(a==='undo'&&undo?.cloudOperation){const before=undo,r=await mutateCloud('undo',{operation:undo.cloudOperation},c);state=before;delete state.cloudOperation;undo=null;reflectCloud(currentClass(),r);changePage('home');return}
  if(a==='addclass')return createCloudClass($('newclass').value.trim());
  if(a==='addnames')return addCloudStudents(c,$('newnames').value.split('\n').map(n=>n.trim()).filter(Boolean));
  if(a==='assignteam'){
   if(!groupDraft.size)throw Error('Choisis au moins un élève.');const r=await mutateCloud('groups',{group:+id,students:[...groupDraft]},c);reflectCloud(c,r);state.group=+id;panel.close();save();render();notify('Groupes enregistrés');return;
  }
  if(a==='renameperiod'){const r=await mutateCloud('renameperiod',{name:$('periodname').value.trim()},c);await freshClasses();notify('Période renommée');return}
  if(a==='archive'){
   const name=$('newperiod').value.trim();if(!name)throw Error('Nomme la prochaine période.');if(!confirm('Clôturer réellement cette période, archiver les bilans et repartir à 15/20 ?'))return;
   await mutateCloud('archive',{period:c.periodId,name},c);await freshClasses();notify('Période archivée. Nouvelle période à 15/20.');return;
  }
  if(a==='abs'||a==='toggle'&&option==='call'){
   const pos=panel.scrollTop,r=await mutateCloud('attendance',{student:s.id,absent:!s.isAbsent},c);reflectCloud(c,r);render();if(a==='toggle'){pickList('call');panel.scrollTop=pos}else if(panel.open)go('points');return;
  }
  if(a==='equip'){
   const item=ZEN_COLLECTION[+id];if(!pupil||!item||!gearOpen(item,pupil))throw Error('Accessoire non débloqué');
   const {data,error}=await liveDb.rpc('zenquest_equip_gear',{p_student:pupil.id,p_gear:item.id});if(error)throw error;pupil.gear=data;panel.close();render();notify('Accessoire enregistré');return;
  }
  if(a==='saveNote'){
   const text=$('note').value.trim();if(id==='message'){const {error}=await liveDb.from('class_messages').insert({class_id:c.id,text});if(error)throw error}
   c.notes[id]=text;await savePreferences();panel.close();notify('Enregistré');return;
  }
 };
 if(['addclass','addnames','assignteam','renameperiod','archive','abs','equip','saveNote'].includes(a)||a==='toggle'&&option==='call'||a==='undo'&&undo?.cloudOperation){
  if(cloudBusy)return notify('Enregistrement en cours…');if(button?.disabled)return;button&&(button.disabled=true);
  return task().catch(showCloudError).finally(()=>{if(button?.isConnected)button.disabled=false});
 }
 return LOCAL.go(command,button);
};
document.addEventListener('change',async e=>{
 const {field,id}=e.target.dataset;if(!field)return;e.stopImmediatePropagation();
 const c=currentClass(),s=c.students.find(s=>s.id===id),value=e.target.value;if(!s)return;
 try{await sendRemarks(s,['ZQEVENT|class_role|'+field+'|'+value.replaceAll('|','/')+'|0']);s[field]=value;render()}catch(err){showCloudError(err)}
},true);

let gameplayTimer,gameplayBusy=false;
const oldShowClasses=showClasses;
showClasses=next=>{oldShowClasses(next);if(!next.own)resumeAccountCleanup().catch(()=>notify('Nettoyage des anciens comptes en attente. Il reprendra à la prochaine connexion.',true));clearInterval(gameplayTimer);gameplayTimer=setInterval(refreshGameplay,15000)};
async function refreshGameplay(){
 if(!liveDb||cloudBusy||pendingCloud||gameplayBusy||document.hidden||panel.open||['arrival','welcome','summary'].includes(page))return;
 const c=currentClass(),db=liveDb;if(!c?.cloud&&!state.own)return;
 gameplayBusy=true;
 try{
  const [ro,co,gr]=await Promise.all([
   db.from('students').select('id,points,level,stars,diamonds,progress,current_streak,group_name,v7_lesson,avatar_gear').eq('class_id',c.id),
   db.from('classes').select('collective_stars,collective_diamonds,group1_stars,group1_diamonds,group2_stars,group2_diamonds,v7_sessions').eq('id',c.id).single(),
   db.from('zenquest_term_grades').select('student_id,trimester,grade,publish_on').in('student_id',c.students.map(s=>s.id))
  ]);
  if(db!==liveDb||currentClass()!==c||ro.error||co.error||gr.error)return;
  let changed=false;
  for(const row of ro.data){const s=c.students.find(s=>s.id===row.id);if(!s)continue;const before=JSON.stringify([s.points,s.progress,s.level,s.stars,s.diamonds,s.group,s.isAbsent,s.gear]);Object.assign(s,{points:row.points,progress:row.progress,level:row.level,stars:row.stars,diamonds:row.diamonds,streak:row.current_streak,group:({g1:1,g2:2})[row.group_name]||0,gear:row.avatar_gear});applyLesson(s,row.v7_lesson);if(before!==JSON.stringify([s.points,s.progress,s.level,s.stars,s.diamonds,s.group,s.isAbsent,s.gear])){delete s.book;changed=true}}
  const was=JSON.stringify([c.collectiveStars,c.groups,c.sessions]);teamZ(c,co.data);c.sessions=co.data.v7_sessions;if(was!==JSON.stringify([c.collectiveStars,c.groups,c.sessions])){changed=true;delete c.skyLog}
  const grades={};for(const g of gr.data){const term=grades[g.trimester]??={date:g.publish_on||'',grades:{}};if(g.grade!=null)term.grades[g.student_id]=Number(g.grade)}
  if(JSON.stringify(grades)!==JSON.stringify(c.officialGrades)){c.officialGrades=grades;changed=true}
  if(changed&&!panel.open&&!cloudBusy)render();
 }catch{}finally{gameplayBusy=false}
}

let cleanupBusy=false;
async function resumeAccountCleanup(){
 if(cleanupBusy||!liveDb||state.own)return;cleanupBusy=true;
 try{const db=liveDb,{data,error}=await db.from('zenquest_v7_deletions').select('id,target_id,student_id').eq('teacher_id',state.owner).eq('completed',false);if(error)throw error;
  for(const job of data||[]){if(db!==liveDb)return;const response=await db.functions.invoke('v7-roster',{body:{action:'delete',class_id:job.target_id,student_id:job.student_id,request_id:job.id}});if(response.error||!response.data?.success)throw Error('Nettoyage incomplet');}
 }finally{cleanupBusy=false}
}
