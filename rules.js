    function climateReasonCategory(code,label=""){
      const normalized=String(label||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
      if(code==="materiel")return "material";
      if(code==="custom"&&/(toilet|wc|infirmer|sortie|boire|eau)/.test(normalized))return "movement";
      if(code==="bavardage")return "talk";
      if(code==="concentration")return "focus";
      if(code==="travail")return "work";
      if(code==="consigne")return "instruction";
      return "behavior";
    }

    function classClimateFromStudents(students=[]){
      const present=(students||[]).filter(s=>!s.isAbsent);
      const reasons={talk:0,focus:0,work:0,instruction:0,behavior:0,material:0,movement:0};
      const behaviorLosses=present.map(s=>{
        const events=Array.isArray(s.climateEventsThisLesson)?s.climateEventsThisLesson:[];
        if(!events.length)return Math.max(0,Number(s.pointsLostThisLesson||0));
        return events.reduce((sum,e)=>{const category=climateReasonCategory(e.code,e.label),points=Math.max(0,Number(e.points||1));reasons[category]=(reasons[category]||0)+points;return sum+(category==="material"||category==="movement"?0:points);},0);
      });
      const totalPoints=behaviorLosses.reduce((a,b)=>a+b,0);
      const affectedStudents=behaviorLosses.filter(n=>n>0).length;
      const maxIndividualLoss=behaviorLosses.length?Math.max(...behaviorLosses):0;
      const strongLosses=behaviorLosses.filter(n=>n>=3);
      const concentrated=strongLosses.length>0&&strongLosses.length<=3&&strongLosses.reduce((a,b)=>a+b,0)>=totalPoints*.6;
      let level="calm",label="Calme",emoji="🌿",color="#16a34a",bg="#dcfce7";
      if(maxIndividualLoss>=3&&concentrated){level="localized";label=strongLosses.length===1?"Un perturbateur":"Quelques perturbateurs";emoji="⚠️";color="#b45309";bg="#fef3c7";}
      else if(totalPoints>=9){level="very-agitated";label="Très agité";emoji="🔴";color="#b91c1c";bg="#fee2e2";}
      else if(totalPoints>=6){level="agitated";label="Agité";emoji="🟠";color="#c2410c";bg="#ffedd5";}
      else if(totalPoints>=1){level="watch";label="Quelques perturbations";emoji="🟡";color="#a16207";bg="#fef9c3";}
      const behaviorReasons=Object.entries(reasons).filter(([k])=>!["material","movement"].includes(k)).sort((a,b)=>b[1]-a[1]);
      const reasonLabels={talk:"Principalement lié au bavardage",focus:"Rappels à la concentration",work:"Travail insuffisant",instruction:"Consignes non respectées",behavior:"Incidents de comportement"};
      const dominant=behaviorReasons[0]?.[1]>0?reasonLabels[behaviorReasons[0][0]]:"";
      const notes=[];
      if(dominant)notes.push(dominant);
      if(reasons.material)notes.push(`${reasons.material} point${reasons.material>1?"s":""} lié${reasons.material>1?"s":""} au matériel`);
      if(reasons.movement)notes.push(`${reasons.movement} sortie${reasons.movement>1?"s":""} ou déplacement${reasons.movement>1?"s":""}`);
      return {id:uid(),level,label,emoji,color,bg,score:totalPoints,totalPoints,affectedStudents,maxIndividualLoss,classSize:present.length,reasons,detail:notes.join(" · "),createdAt:new Date().toISOString()};
    }


    function getDiamondsForLevel(level){ if(level<7) return 0; return 1+Math.floor((level-7)/2); }