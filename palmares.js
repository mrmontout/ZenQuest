// Les rangs sont calculés dans la session du professeur, sur la classe entière.
// Un carnet ne reçoit que son rang, avec la référence classe/période.
function kitMark(kit){
 const missing=SCHOOL_MATERIALS.filter(([key])=>kit[key]===false);
 return {mark:Math.max(0,20-2*missing.length),missing};
}
function classStandings(students,records){
 const byStudent=new Map(students.map(s=>[s.id,[]]));
 for(const r of records)byStudent.get(String(r.student_id))?.push(r);
 const sorted=students.map(s=>{
  const {mark,missing}=kitMark(materialStateFromRemarks(byStudent.get(s.id)));
  const total=Math.round((4*s.points+mark)*20)/100;
  return {s,mark,total,missing}
 }).sort((a,b)=>b.total-a.total||a.s.name.localeCompare(b.s.name,'fr'));
 sorted.forEach((row,i)=>row.rank=i&&row.total===sorted[i-1].total?sorted[i-1].rank:i+1);
 return sorted;
}
const rankNumber=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
const rankLabel=n=>n+(n===1?'er':'e');
function rankSheet(rows){
 return `<section class="rq">
 <div class="rq-sky"><strong>${icon('medal')} Classe entière · ${rows.length} élèves</strong>
 <span>80 % score actuel + 20 % matériel</span></div>
 <details><summary>Comment se calcule le classement ?</summary>
 Le matériel démarre à 20/20. Chaque objet signalé manquant retire 2 points, jusqu’à 0. Un retour validé rend les points. Les objets non vérifiés ne pénalisent personne. Les ex æquo partagent le même rang. Les notes officielles et la cérémonie restent inchangées.</details>
 <table><thead><tr><th>Rang</th><th>Élève</th><th>Score</th><th>Matériel</th><th>Total /20</th></tr></thead>
 <tbody>${rows.map(({s,rank,mark,total,missing})=>`<tr><td><span class="rank${rank}">${rankLabel(rank)}</span></td>
 <th scope="row">${esc(s.name)}${missing.length?'<small>'+missing.map(x=>esc(x[2])).join(' · ')+'</small>':''}</th>
 <td>${rankNumber(s.points)}</td><td class="${missing.length?'rq-lack':''}">${mark}</td><td><b>${rankNumber(total)}</b></td></tr>`).join('')}</tbody></table>
 </section>`
}
function personalRank(c,b,period){
 const key=rankScope(c,period?.id);
 const row=b.events.find(e=>e.type==='personal_rank'&&e.code===key&&Number.isInteger(e.scoreAfter)&&e.scoreAfter>0);
 return `<div class="rq-mine">${icon('medal')}<div>Mon rang dans la classe${row?'<small>Publié le '+dayZ(row.date)+'</small>':''}</div><b>${row?rankLabel(row.scoreAfter):'En attente'}</b></div>`;
}
const rankScope=(c,id)=>c.id+':'+(id??'none');
function kitPanel(b){
 if(b.failed.includes('événements et matériel'))return '<p>Matériel indisponible.</p>';
 const {mark}=kitMark(b.kit);
 return '<div class="rq-mine">'+icon('check')+'<div>Ma note de matériel<small>20 % du classement · 2 points récupérés par objet rapporté et vérifié.</small></div><b>'+mark+'/20</b></div>'
}
async function teacherStandings(){
 if(state.own||page==='student'||!liveDb||!state.owner)return;
 const c=currentClass(),db=liveDb,owner=state.owner;
 if(!c.students.length)return modal('Classement','Aucun élève dans cette classe.');
 modal('Classement · '+esc(c.name),'<div id="rq-load" role="status">Lecture des carnets de matériel…</div>');
 const node=$('rq-load');
 const valid=()=>node.isConnected&&panel.open&&liveDb===db&&!state.own&&owner===state.owner&&currentClass()===c;
 const ids=c.students.map(s=>s.id);
 async function readKits(){
  return pagesZ(()=>db.from('teacher_remarks').select('id,student_id,created_at,remark').eq('teacher_id',owner).in('student_id',ids).like('remark','ZQEVENT|school_material|%'));
 }
 try{
  const records=await readKits();
  if(!valid())return;
  const rows=classStandings(c.students,records);
  node.removeAttribute('role');
  node.innerHTML=rankSheet(rows);
  if(!c.cloud||c.archives.length||c.students.some(x=>!x.cloud)){
   node.insertAdjacentHTML('beforeend','<p>Classe ou période simulée · publication désactivée.</p>');return
  }
  node.insertAdjacentHTML('beforeend','<div class="rq-send"><p>Chaque élève verra uniquement son rang à la prochaine ouverture de son carnet. Republie après une modification.</p>'+submitRow('Publier les rangs')+'</div>');
  commitAction(async()=>{
   try{
    const [fresh,periods,kits]=await Promise.all([
     db.from('students').select('id').eq('class_id',c.id),
     db.from('periods').select('id').eq('class_id',c.id).eq('is_current',true),readKits()]);
    if(!valid())return;
    if(fresh.error||periods.error)throw Error();
    const scope=rankScope(c,c.periodId);
    if(fresh.data.length!==ids.length||fresh.data.some(r=>!ids.includes(String(r.id)))||
       periods.data.length>1||rankScope(c,periods.data[0]?.id)!==scope||
       classStandings(c.students,kits).some((r,i)=>r.s.id!==rows[i].s.id||r.mark!==rows[i].mark||r.total!==rows[i].total)){
     node.querySelector('.rq-send').innerHTML='La classe a changé. '+btn('ranking','Recalculer');return;
    }
    const remarks=rows.map(({s,rank})=>({teacher_id:owner,student_id:s.id,remark:'ZQEVENT|personal_rank|'+scope+'|Rang|'+rank}));
    const {error}=await db.from('teacher_remarks').insert(remarks);
    if(error)throw error;
    for(const s of c.students)delete s.book;
    if(valid())node.querySelector('.rq-send').innerHTML='<b>✓ Rangs publiés dans les carnets individuels.</b>';
   }catch{throw Error('Publication non confirmée. Vérifie la connexion et réessaie.')}
  });
 }catch{if(valid())node.innerHTML='Impossible de vérifier le matériel. '+btn('ranking','Réessayer')}
}
