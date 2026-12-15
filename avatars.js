'use strict';
function cleanAvatar(value){
 if(!value||![0,1,2,3].includes(value.hair)||![0,1,2,3].includes(value.skin)||![0,80,170,260].includes(value.shirt))return null;
 return {hair:value.hair,skin:value.skin,shirt:value.shirt}
}
async function loadAvatarLooks(db,students){
 let changed=false;
 for(let offset=0;offset<students.length;offset+=100){
  const batch=students.slice(offset,offset+100),revisions=new Map(batch.map(s=>[s.id,s.avatarRevision||0])),{data,error}=await db.from('students').select('id,avatar_appearance').in('id',batch.map(s=>s.id));
  if(error)throw error;
  const rows=new Map((data||[]).map(r=>[String(r.id),r]));
  for(const s of batch){if(s.savingAvatar||(s.avatarRevision||0)!==revisions.get(s.id))continue;const row=rows.get(String(s.id));if(!row)continue;const look=cleanAvatar(row.avatar_appearance);if(JSON.stringify(s.look||null)!==JSON.stringify(look)){s.look=look;changed=true}s.avatarCloud=true}
 }
 return changed
}
async function saveSharedAvatar(s,draft){
 const look=cleanAvatar(draft);if(!look)throw Error('Choisis un personnage, un teint et une couleur valides.');
 const db=liveDb;if(!db)throw Error('Connecte-toi pour enregistrer ton avatar.');
 s.savingAvatar=true;s.avatarRevision=(s.avatarRevision||0)+1;
 let response;try{response=await db.rpc('zenquest_save_avatar',{p_student_id:s.id,p_appearance:look})}finally{s.savingAvatar=false;s.avatarRevision++}
 const {data,error}=response;
 if(error){if(['PGRST202','42703'].includes(error.code))throw Error('La sauvegarde partagée des avatars doit encore être activée dans Supabase.');throw Error('Avatar non enregistré. Vérifie ta connexion et réessaie.');}
 if(db!==liveDb)throw Error('La session a changé. Reconnecte-toi.');
 const saved=cleanAvatar(data);if(!saved)throw Error('Supabase n’a pas confirmé la sauvegarde. Réessaie.');
 s.look=saved;s.avatarCloud=true;
 try{localStorage.setItem('zq-avatar:'+s.id,JSON.stringify(saved))}catch{}
 return saved
}
let avatarSyncTimer,avatarSyncBusy=false;
function startAvatarSync(){
 clearInterval(avatarSyncTimer);
 const db=liveDb;let needsRender=false;
 const sync=async()=>{
  if(avatarSyncBusy||document.hidden||liveDb!==db||!db)return;
  avatarSyncBusy=true;
  try{const c=currentClass();if(c){const changed=await loadAvatarLooks(db,c.students);needsRender ||= changed;if(needsRender&&db===liveDb&&!panel.open){render();needsRender=false}}}catch{}finally{avatarSyncBusy=false}
 };
 avatarSyncTimer=setInterval(sync,15000);sync();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&liveDb)startAvatarSync()});
