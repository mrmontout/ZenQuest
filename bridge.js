 const makeDb=()=>window.supabase.createClient('https://afterlxyowjgeoeiijec.supabase.co','sb_publishable_YIt7fyla9Uf0dOhPJYAOOA_PBfyCWqw',{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false},global:{fetch:(url,opts)=>fetch(url,{...opts,cache:'no-store',signal:AbortSignal.timeout(18000)})}});
const trialData=new Map(),trialStore={getItem:k=>trialData.get(k)||null,setItem:(k,v)=>trialData.set(k,v),removeItem:k=>trialData.delete(k)};
let liveDb=null;
async function loadOfficial(db,user){
 const read=async q=>{const r=await q;if(r.error)throw Error('Lecture impossible. '+r.error.message);return r.data};
 const profile=await read(db.from('profiles').select('role').eq('id',user.id).maybeSingle());
 if(profile?.role==='student')return ownAccount(db,user,read);
 if(profile?.role!=='teacher')throw Error('Compte professeur requis.');
 const rows=await read(db.from('classes').select('id,name,collective_stars,collective_diamonds,group1_stars,group2_stars,group1_diamonds,group2_diamonds,v7_sessions').eq('teacher_id',user.id).order('name'));
 if(!rows.length)return {owner:user.id,classes:[],favs:[],group:0};
 const ids=rows.map(c=>c.id);
 const [students,periods]=await Promise.all([
 read(db.from('students').select('id,class_id,first_name,group_name,points,level,stars,diamonds,progress,current_streak,homeworks,v7_lesson,avatar_gear').in('class_id',ids).order('first_name').order('id').limit(1000)),
 read(db.from('periods').select('id,class_id,name,is_current,closed_at').in('class_id',ids).order('created_at',{ascending:false}))]);
 if(students.length>=1000)throw Error('Limite de lecture atteinte. Chargement interrompu.');
 const classes=rows.map(row=>{
 const c=makeClass(row.name);
 c.cloud=true;c.id=String(row.id);c.sessions=row.v7_sessions;teamZ(c,row);
 const period=periods.find(p=>p.is_current&&p.class_id===row.id);
 c.closed=periods.filter(p=>p.class_id===row.id&&!p.is_current);
 c.periodId=period?.id;c.period=period?.name||'Sans période';
 c.students=students.filter(s=>s.class_id===row.id).map((s,i)=>{
 if(s.points==null||!Number.isFinite(+s.points))throw Error('Score manquant. Chargement interrompu.');
 const mapped={...makeStudent(s.first_name||'Élève',i),cloud:true,id:String(s.id),streak:+s.current_streak||0,homeworks:s.homeworks,group:({g1:1,g2:2})[s.group_name]||0,points:+s.points,stars:+s.stars||0,diamonds:+s.diamonds||0,progress:+s.progress||0,level:+s.level||1,gear:s.avatar_gear};applyLesson(mapped,s.v7_lesson);return mapped;
 });
 return c;
 });
 let partial=false;
 const queue=[...classes];
 async function worker(){
 while(queue.length){
 const c=queue.shift(),period=periods.find(p=>p.is_current&&String(p.class_id)===c.id);
 if(!period)continue;
 try{
 const scores=await read(db.from('lesson_scores').select('student_id,score').eq('period_id',period.id).eq('was_absent',false).order('created_at',{ascending:false}).limit(1000));
 for(const s of c.students)s.history=scores.filter(x=>String(x.student_id)===s.id).slice(0,5).reverse().map(x=>Number(x.score));
 }catch{partial=true}
 }
 }
 await Promise.all([worker(),worker(),worker()]);
 try{await loadAvatarLooks(db,classes.flatMap(c=>c.students))}catch{}
 const keep=classes.some(c=>c.id===state.currentClassId);
 return await loadCloudExtras(db,{owner:user.id,classes,currentClassId:keep?state.currentClassId:classes[0].id,teacher:JSON.parse(localStorage.getItem('v7-prof-'+user.id)||'null'),group:keep?state.group:0,favs:[],loaded:new Date().toLocaleString('fr-FR',{timeZone:'America/Cayenne'})+(partial?' · Historique incomplet':'')});
}
function showClasses(next){
 state=next;startAvatarSync();selected.clear();undo=null;pupil=null;deadline=0;seconds=0;clockTitle='';reward=false;trialData.clear();journalTab=0;if(next.own)pupil=next.classes[0].students[0];changePage(next.own?'student':'home');
}
async function logoutV7(){
 ambiance.pause();
 const db=liveDb;liveDb=null;app.replaceChildren();panel.close();
 try{await db?.auth.signOut({scope:'local'})}finally{location.reload()}
}
async function reloadOfficial(){
 if(!confirm('Recharger toutes les classes depuis Supabase ? Les modifications de cette session seront effacées.'))return;
 const db=liveDb;
 modal('Actualisation','<p>Lecture des classes et des élèves…</p>');
 const node=panel.querySelector('p');
 try{
 const next=await loadOfficial(db,{id:state.owner});
 if(db===liveDb&&panel.open&&node.isConnected)showClasses(next);
 }catch(e){if(node.isConnected)node.textContent=e.message+' Les données précédentes ont été conservées.'}
}
function connectTest(){
 app.innerHTML=`<section id="gate"><form id="importTest"><small>TON EXPÉDITION COMMENCE ICI</small><h1>ZenQuest</h1><p>Retrouve ta progression, tes réussites et toute la vie de ta classe.</p><label>Identifiant ZenQuest<input required autocomplete="username" id="zuser"></label><label>Mot de passe<input required type="password" autocomplete="current-password" id="zpass"></label><button class="primary">Se connecter</button><p role="status" id="syncmsg"></p></form></section>`;
 const form=$('importTest'),msg=$('syncmsg'),submit=form.querySelector('button');
 form.onsubmit=async e=>{
 e.preventDefault();submit.disabled=true;msg.textContent='Connexion…';
 try{
 const db=makeDb();
 let email=$('zuser').value.trim().toLowerCase();
 if(!email.includes('@'))email=email.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9._-]/g,'')+'@zenquest.local';
 const login=db.auth.signInWithPassword({email,password:$('zpass').value});
 $('zpass').value='';
 const {data,error}=await login;
 if(error)throw Error(error.status===400?'Identifiant ou mot de passe incorrect.':'Connexion à Supabase impossible. Réessaie.');
 msg.textContent='Chargement de ton espace…';
 const next=await loadOfficial(db,data.user);
 liveDb=db;showClasses(next);
 if(next.own)db.from('student_login_events').insert({student_user_id:data.user.id}).then(({error})=>{if(error)console.warn(error.message)});
 }catch(e){msg.textContent=e.message;submit.disabled=false}
 };
}
