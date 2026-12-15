const ZQ_EVENT_PREFIX="ZQEVENT|";
    function decodeZQData(value){
      const s=String(value||"");
      if(!s.startsWith("ZQDATA|")) return null;
      const p=s.split("|");
      try{
        const bin=atob(p.slice(2).join("|"));
        const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
        return {type:p[1],data:JSON.parse(new TextDecoder().decode(bytes))};
      }catch{return null;}
    }
    function parseZQEventRemark(value){
      const s=String(value||"");
      const dataEvent=decodeZQData(s);
      if(dataEvent) return {type:dataEvent.type,code:"data",label:"",scoreAfter:0,data:dataEvent.data};
      if(!s.startsWith(ZQ_EVENT_PREFIX)) return null;
      const parts=s.split("|");
      if(parts.length<5) return null;
      return {type:parts[1],code:parts[2],label:parts.slice(3,-1).join("|"),scoreAfter:Number(parts[parts.length-1])};
    }
    const SCHOOL_MATERIALS=[
      ["pen","🖊️","Stylos"],
      ["pencil","✏️","Crayon"],
      ["eraser","🧽","Gomme"],
      ["glue","🧴","Colle"],
      ["protractor","📐","Rapporteur"],
      ["set_square","📐","Équerre"],
      ["ruler","📏","Règle"],
      ["compass","🧭","Compas"],
      ["calculator","🧮","Calculatrice"],
      ["notebook","📘","Cahier"],
      ["agenda","📔","Agenda"]
    ];

    function materialStateFromRemarks(rows){
      const state={};
      const ordered=[...(rows||[])].sort((a,b)=>{
        const da=new Date(a.created_at||a.createdAt||a.date||0).getTime();
        const db=new Date(b.created_at||b.createdAt||b.date||0).getTime();
        return db-da;
      });
      for(const row of ordered){
        const e=parseZQEventRemark(row.remark ?? row.text);
        if(e?.type!=="school_material" || state[e.code]!==undefined) continue;
        state[e.code]=Number(e.scoreAfter)===1;
      }
      return state;
    }

let journalTab=0;
const dayZ=t=>new Date(t).toLocaleDateString('fr-FR',{timeZone:'America/Cayenne'});
function weightedZ(values){
 const a=values.filter(Number.isFinite).slice(-5);
 return a.length?(a.reduce((n,x,i)=>n+x*(i+1),0)*2/(a.length*(a.length+1))).toLocaleString('fr-FR',{maximumFractionDigits:1}):'—'
}
async function ownAccount(db,user,read){
 const x=await read(db.from('students').select('id,class_id,first_name,points,level,stars,diamonds,progress,homeworks,current_streak,group_name,avatar_gear,classes(id,name,collective_stars,collective_diamonds,group1_stars,group2_stars,group1_diamonds,group2_diamonds)').eq('user_id',user.id).single());
 const cls=Array.isArray(x.classes)?x.classes[0]:x.classes;
 const c=makeClass(cls?.name||'Ma classe');
 c.id=String(x.class_id);teamZ(c,cls||{});c.period='';
 c.students=[{...makeStudent(x.first_name,0),id:String(x.id),points:x.points,level:x.level,stars:x.stars,diamonds:x.diamonds,progress:x.progress,streak:+x.current_streak||0,group:({g1:1,g2:2})[x.group_name]||0,homeworks:x.homeworks,gear:x.avatar_gear}];
 try{await loadAvatarLooks(db,c.students)}catch{}
 return await loadCloudExtras(db,{owner:user.id,own:true,classes:[c],currentClassId:c.id,group:0,favs:[]})
}
async function pagesZ(build,stable=true){
 const rows=[];
 for(let i=0;;i+=200){
 const q=build().order('created_at',{ascending:false});const {data,error}=await (stable?q.order('id'):q).range(i,i+199);
 if(error)throw error;
 rows.push(...data);if(data.length<200)return rows;
 }
}
function pastWeather(c,full){
 if(!liveDb)return '';
 if(!c.skyLog){
 const db=liveDb;c.skyLog='wait';
 pagesZ(()=>db.from('teacher_remarks').select('id,created_at,remark').eq('teacher_id',state.owner).like('remark','ZQDATA|class_climate|%')).then(rows=>{
 const all=rows.map(r=>({...decodeZQData(r.remark)?.data,date:r.created_at}));
 if(db===liveDb)for(const cl of state.classes)cl.skyLog=all.filter(h=>String(h.classId)===cl.id)
 }).catch(()=>c.skyLog='error').finally(()=>{if(db===liveDb&&['home','stats'].includes(page)&&currentClass()===c)render()})
 }
 const rows=c.skyLog;
 return '<section class="box"><h3>Climat de classe · '+esc(c.name)+' · '+esc(c.period)+'</h3>'+
 (rows==='wait'?'Lecture des bilans…':rows==='error'?btn('retryClimate','Bilans indisponibles · Réessayer'):!rows.length?'Aucun bilan enregistré.':'<div class="zgrid">'+rows.slice(0,full?undefined:5).map(h=>`<article><strong>${esc(h.emoji)} ${esc(h.label)}</strong><p>${dayZ(h.date)} · ${({g1:'Groupe 1',g2:'Groupe 2'})[h.viewMode]||'Classe entière'}</p>${+h.totalPoints} pt(s) · ${+h.affectedStudents} élève(s)<p>${h.collectiveStarGained==null?'':h.collectiveStarGained?'⭐ Étoile gagnée':'☆ Étoile non gagnée'}</p></article>`).join('')+'</div>')+'</section>'
}
async function readBook(db,c,s){
 const query=(table,cols)=>db.from(table).select(cols).eq('student_id',s.id);
 const get=async q=>{const r=await q;if(r.error)throw r.error;return r.data};
 const parts=await Promise.allSettled([
 pagesZ(()=>query('teacher_remarks','id,created_at,remark')),
 pagesZ(()=>query('lesson_scores','period_id,score,created_at').eq('was_absent',false),false),
 get(db.from('periods').select('id,name,is_current,created_at,closed_at').eq('class_id',c.id).order('created_at',{ascending:false})),
 get(query('period_results','period_id,average,lesson_count,final_stars,final_diamonds')),
 get(db.from('class_messages').select('text,created_at').eq('class_id',c.id).order('created_at',{ascending:false}).limit(10)),
 get(query('homework_challenge_rewards','reward_type,card_name,card_emoji,card_rarity,created_at').order('created_at',{ascending:false}))]);
 const [rows,scores,periods,results,messages,treasures]=parts.map(p=>p.value||[]);
 const seenWork=new Set();
 const events=rows.map(r=>({...parseZQEventRemark(r.remark),date:r.created_at})).filter(e=>{
 if(!e.type)return false;
 if(e.type.startsWith('homework_')&&e.code){if(seenWork.has(e.code))return false;seenWork.add(e.code)}
 return true});
 const resources=new Map();
 for(const e of [...events].reverse()){
 const d=e.data;if(!d?.id||d.classId&&String(d.classId)!==c.id)continue;
 if(e.type==='resource_deleted')resources.delete(d.id);
 if(e.type==='resource'||e.type==='resource_update'&&resources.has(d.id))resources.set(d.id,{...resources.get(d.id),...d})
 }
 return {treasures,failed:parts.flatMap((p,i)=>p.status==='rejected'?[['événements et matériel','scores','périodes','bilans','messages','trésors'][i]]:[]),events,kit:materialStateFromRemarks(rows),scores,periods,results,messages:messages.filter(m=>m.text&&!/^\[ZQ(?!TYPE:)/.test(m.text)),resources:[...resources.values()]}
}
function journalView(c,s){
 if(!s.book){
 const db=liveDb;
 s.book='wait';
 readBook(db,c,s).then(b=>s.book=b).catch(()=>s.book='error').finally(()=>{if(db===liveDb&&page==='student'&&pupil===s)render()})
 }
 const b=s.book;
 if(b==='wait')return '<section class="box">Ouverture du carnet…</section>';
 if(b==='error')return btn('retryJournal','Réessayer');
 const missing=SCHOOL_MATERIALS.filter(([k])=>b.kit[k]===false);
 const period=b.periods.find(p=>p.is_current)||b.periods[0];
 const series=p=>b.scores.filter(r=>r.period_id===p?.id&&r.score!=null).reverse();
 const current=series(period),values=current.map(r=>+r.score);
 const records=b.events.filter(e=>Object.keys(eventNames).includes(e.type));
 const cards=b.events.filter(e=>['success_card','success_card_legendary'].includes(e.type));
 const box=(label,content)=>'<section class="box"><h2>'+label+'</h2>'+content+'</section>';
 const line=(date,label,v)=>`<p class="zline"><small>${dayZ(date)}</small> <span>${esc(label)}</span> <b>${esc(v)}</b></p>`;
 const log=items=>items.map(e=>line(e.date,eventNames[e.type]+e.label,['minus','plus'].includes(e.type)?e.scoreAfter+'/20 après':'')).join('')||'Aucun événement enregistré.';
 const graph=values.length?chart(values)+'<p>Du plus ancien au plus récent · 8 derniers cours maximum</p>':'Aucun score enregistré pour cette période.';
 const score=`<div class="zgrid"><article>Score actuel<h2>${+s.points}/20</h2></article><article>Indice d’implication<h2>${weightedZ(values)}/20</h2></article><article>5 derniers cours<h2>${values.slice(-5).join(' · ')||'—'}</h2></article></div><p>Les cours récents comptent davantage dans ton indice.</p>`;
 let html=(b.failed.length?'<p>Lecture incomplète · '+b.failed.join(', ')+' '+btn('retryJournal','Réessayer')+'</p>':'')+
 '<div class="actions znav" id="booknav">'+['Période actuelle','Suivi d’implication','Mes anciennes périodes','Ressources','Matériel scolaire'+(missing.length?' · '+missing.length:''),'Mes cartes · '+loot(s).reduce((n,r)=>n+r[1].length,0),'Espace parents'].map((l,i)=>btn('journal:'+i,l,'',journalTab===i?'primary':'outline')).join('')+'</div>';
 if(missing.length&&journalTab!==4)html+=btn('journal:4','🎒 À remettre dans ton sac · '+missing.map(x=>x[2]).join(', '),'','gold');

 const inbox=b.events.filter(e=>e.type==='personal_note');
 if(!journalTab&&inbox.length)html+=box('Messages du professeur',inbox.map(e=>line(e.date,e.label,'')).join(''));
 switch(journalTab){
 case 0:return html+box(esc(period?.name||'Période actuelle'),personalRank(c,b,period)+score+'⭐ '+Number(c.collectiveStars)+' étoiles de classe'+(s.homeworks!=null?' · '+Number(s.homeworks)+' devoir(s)':''))+canopyGraph(current,s,b.events)+overview(s,b,c,current,period,box,line)+teams(s,c)+box('Messages de classe',b.messages.map(m=>line(m.created_at,m.text.replace(/^\[ZQTYPE:\w+\]/,""),'')).join('')||'Aucun message.');
 case 1:return html+filtersZ(records,log)+box('Évolution de mon implication',score+graph+current.slice().reverse().map(r=>line(r.created_at,'Fin de cours',r.score+'/20')).join(''));
 case 2:return html+window.zqOfficialT1History(c,s)+box('Bilans de période',b.periods.filter(p=>!p.is_current).map(p=>{
 const a=b.results.find(x=>x.period_id===p.id),rows=series(p);
 return `<details><summary>${esc(p.name)} · ${a?.average!=null?Number(a.average).toLocaleString('fr-FR')+'/20':'Moyenne indisponible'}</summary>${a?Number(a.lesson_count)+' cours · ⭐ '+Number(a.final_stars)+' · 💎 '+Number(a.final_diamonds):''}${rows.length?chart(rows.map(r=>+r.score)):''}${rows.map(r=>line(r.created_at,'Score',r.score+'/20')).join('')}</details>`
 }).join('')||'Aucune période clôturée.')+c.archives.map(a=>`<details><summary>${esc(a.name)}</summary>${a.scores[s.id]??'—'}/20</details>`).join('');
 case 3:return html+box('Mes ressources',b.resources.slice().reverse().map(r=>/^https:\/\//i.test(r.url)?`<p>${r.type==='exercise'?'✏️ Exercice à faire dans ton cahier · ':r.type==='lesson'?'📘 Leçon · ':''}<a target="_blank" rel="noopener noreferrer" href="${esc(r.url)}">${esc(r.title||'Ouvrir la ressource')} ↗</a></p>`:'<p>'+esc(r.title)+'</p>').join('')||'Aucune ressource disponible.');
 case 4:return html+box('Dans mon sac',kitPanel(b)+'<div class="zgrid">'+SCHOOL_MATERIALS.map(([k,i,l])=>`<article>${i} ${l}<p>${b.kit[k]===undefined?'Non vérifié':b.kit[k]?'✓ Présent':'🔴 Manquant'}</p></article>`).join('')+'</div>'+b.events.filter(e=>e.type==='school_material'&&!e.scoreAfter).map(e=>line(e.date,e.label,'Manquant ce jour-là')).join(''));
 case 5:return html+trophies(s,true)+bag(s);
 case 6:return html+familyGuide()+box('Bilan pour la famille',score+graph+log(records.slice(0,5))+b.messages.filter(m=>m.text?.startsWith('[ZQTYPE:parents]')).map(m=>line(m.created_at,m.text.slice(16),'')).join(''))
 }
}
function followZ(list){
 return '<details><summary>Suivi individuel · '+list.length+' élèves · '+list.filter(s=>s.points<10).length+' sous 10/20</summary><div class="zgrid">'+list.map(s=>btn('pupil:'+s.id,esc(s.name)+' · '+s.points+'/20<br>Indice '+weightedZ(s.history)+'/20<br>'+s.history.slice(-5).join(' → '),'','tile')).join('')+'</div></details>'
}
