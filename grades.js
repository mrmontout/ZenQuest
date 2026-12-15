(() => {
  const el = id => document.getElementById(id);
  const dialog = el('zqOfficialGradesDialog');
  const date = el('zqT1Date');
  const rows = el('zqT1Rows');
  const status = el('zqT1Status');
  const term = el('zqGradeTerm');
  const terms = ['1','2','3'];
  const defaultDate = '2026-12-07';
  const keyFor = (cls, trimester) => 'zenquest-test-t' + trimester + '-scheduled:' + cls.id;
  let selectedClass;

  function read(cls, trimester = term.value) {
    return structuredClone(cls.officialGrades?.[trimester]||{date:'',grades:{}});
  }
  let gradeQueue=Promise.resolve();

  function visibleGrade(record, id, now = Date.now()) {
    const grade = record.grades[id];
    const release = Date.parse(record.date + 'T00:00:00-03:00');
    return Number.isFinite(grade) && now >= release ? grade : null;
  }

  const display = grade => grade === null ? 'Bientôt disponible' : grade.toLocaleString('fr-FR') + '/20';

  function save(record,changes={}) {
    const cls=selectedClass,trimester=Number(term.value),when=record.date||null;
    status.textContent='Enregistrement dans Supabase…';
    gradeQueue=gradeQueue.catch(()=>{}).then(async()=>{
      const {error}=await liveDb.rpc('zenquest_v7_save_grades',{p_class:cls.id,p_term:trimester,p_date:when,p_changes:changes});
      if(error)throw error;
      cls.officialGrades||={};const latest=read(cls,String(trimester));
      for(const [id,value]of Object.entries(changes))if(value==null)delete latest.grades[id];else latest.grades[id]=value;
      latest.date=record.date;cls.officialGrades[trimester]=latest;
      if(cls===selectedClass&&Number(term.value)===trimester){status.textContent='Enregistré dans Supabase.';for(const preview of rows.querySelectorAll('small'))preview.textContent=display(visibleGrade(latest,preview.dataset.studentId));}
    }).catch(()=>{status.textContent='Enregistrement non confirmé. Ressaisis la note ou la date pour réessayer.';});
    return gradeQueue;
  }

  function renderTeacher() {
    const record = read(selectedClass);
    el('zqT1Class').textContent = selectedClass.name;
    date.value = record.date;
    status.textContent = '';
    rows.replaceChildren();
    const old=localStorage.getItem(keyFor(selectedClass,term.value));
    if(old){const importButton=document.createElement('button');importButton.textContent='Importer mes anciennes notes de ce navigateur';importButton.onclick=()=>{try{const data=JSON.parse(old);if(!data.grades)throw Error();save(data,data.grades).then(renderTeacher)}catch{status.textContent='Ancienne sauvegarde illisible.'}};rows.append(importButton);}

    for (const student of selectedClass.students) {
      const row = document.createElement('label');
      const name = document.createElement('span');
      const input = document.createElement('input');
      const preview = document.createElement('small');
      name.textContent = student.name;
      input.inputMode = 'decimal';
      input.placeholder = '/20';
      input.value = record.grades[student.id]?.toLocaleString('fr-FR') ?? '';
      preview.dataset.studentId = student.id;
      preview.textContent = display(visibleGrade(record,student.id));
      row.append(name,input,preview);
      rows.append(row);
      input.onchange = () => {
        const value = input.value.trim();
        const grade = Number(value.replace(',', '.'));
        if (value && (!/^\d+(?:[.,]\d+)?$/.test(value) || grade < 0 || grade > 20)) {
          status.textContent = 'Entre une note entre 0 et 20.';
          input.setAttribute('aria-invalid','true');
          return;
        }
        input.removeAttribute('aria-invalid');
        const updated = read(selectedClass);
        if (value) updated.grades[student.id] = grade;
        else delete updated.grades[student.id];
        save(updated,{[student.id]:value?grade:null});
      };
    }
  }

  term.onchange = renderTeacher;
  el('zqOpenOfficialGrades').onclick = () => {
    selectedClass = currentClass();
    if (!selectedClass) return;
    renderTeacher();
    dialog.showModal();
  };

  date.onchange = () => {
    save({...read(selectedClass),date:date.value});
  };

  const seenKey = (cls, student, trimester) => 'zenquest-seen-note:' + JSON.stringify([cls.id,student.id,trimester]);
  function published(cls, student) {
    return terms.map(trimester => {
      const record = cls?.id ? read(cls,trimester) : {grades:{}};
      return {trimester, grade:visibleGrade(record,student.id), date:record.date};
    });
  }
  const signature = note => JSON.stringify([note.date,note.grade]);
  window.zqOfficialGradeBadge = (cls, student) => {
    try {
      const unread = published(cls,student).filter(note => note.grade !== null &&
        localStorage.getItem(seenKey(cls,student,note.trimester)) !== signature(note)).length;
      return unread ? '<span id="zqOfficialGradeBadge" class="zq-term-badge" aria-label="Nouvelles notes officielles">' + unread + '</span>' : '';
    } catch { return ''; }
  };
  window.zqOfficialGradesSeen = (cls, student) => {
    try {
      for (const note of published(cls,student)) {
        if (note.grade !== null) localStorage.setItem(seenKey(cls,student,note.trimester),signature(note));
      }
      el('zqOfficialGradeBadge')?.remove();
    } catch {}
  };
  function feedback(grade) {
    if (grade >= 18) return ['🏆', 'Super trimestre !', 'Bravo pour ton implication. Garde le cap !'];
    if (grade >= 16) return ['🌟', 'Très beau trimestre !', 'Continue sur ta lancée.'];
    if (grade >= 15) return ['💪', 'Bien joué !', 'Tu es proche de 16. Choisis une habitude à garder au prochain trimestre.'];
    if (grade >= 12) return ['🌿', 'Tu peux encore progresser !', 'Choisis un petit objectif pour le prochain cours, par exemple préparer ton matériel avant de commencer.'];
    return ['🧭', 'Un nouveau départ t’attend', 'Choisis une chose à essayer au prochain cours. Tu peux aussi demander de l’aide à ton professeur.'];
  }

  const confetti = Array.from({length:14}, (_, i) =>
    '<i style="--x:' + (8+i*6) + '%;--delay:' + (i%5)*36 + 'ms;--hue:' + (i*57)%360 + '"></i>'
  ).join('');
  window.zqOfficialT1History = (cls, student) => '<section class="zq-term-section"><h3>Mes notes officielles</h3><div class="zq-term-grid">' +
    published(cls,student).map(({trimester,grade}) => {
      const title = 'Trimestre ' + trimester;
      if (grade === null) {
        return '<article class="zq-term-card"><span class="zq-term-icon" aria-hidden="true">🔒</span><b>' +
          title + '</b><strong>Bientôt disponible</strong></article>';
      }
      const [icon, headline, message] = feedback(grade);
      const explanation = trimester === '1'
        ? 'Cette note tient compte des notes d’implication avant la Toussaint et avant Noël, ainsi que de l’ajustement du professeur.'
        : 'Note officielle après ajustement du professeur.';
      return '<details class="zq-term-card is-published"><summary><span class="zq-term-icon" aria-hidden="true">' +
        icon + '</span><b>' + title + '</b><strong>' + display(grade) +
        '</strong><span class="zq-term-action"><span>Découvrir mon bilan</span><span>Refermer le bilan</span></span></summary>' +
        '<div class="zq-term-feedback">' + (grade >= 15 ? '<span class="zq-term-confetti" aria-hidden="true">' + confetti + '</span>' : '') +
        '<h4>' + headline + '</h4><p>' + message + '</p><small>' + explanation + '</small></div></details>';
    }).join('') + '</div></section>';
  const setup = el('zqRewardsSetup');
  const stage = el('zqRewardsStage');
  const preview = el('zqRewardsPreview');
  const previewPanel = document.createElement('details');
  const previewToggle = document.createElement('summary');
  previewToggle.textContent = 'Afficher la liste des lauréats';
  preview.before(previewPanel);
  const manualForm = document.createElement('form');
  const manualLabel = document.createElement('label');
  const manualNames = document.createElement('textarea');
  const manualSave = document.createElement('button');
  const manualStatus = document.createElement('p');
  manualLabel.textContent = 'De la 1re à la 5e place, une ligne par élève. Exemple avec note facultative : Léa 19,8';
  manualNames.rows = 5;
  manualNames.maxLength = 400;
  manualNames.style.cssText = 'display:block;width:100%;margin:8px 0;box-sizing:border-box;font:inherit';
  manualSave.className = 'btn outline';
  manualSave.textContent = 'Enregistrer la liste';
  manualStatus.setAttribute('role', 'status');
  manualLabel.append(manualNames);
  manualForm.append(manualLabel, manualSave, manualStatus);
  previewPanel.append(previewToggle, preview, manualForm);
  const classSelect = el('zqRewardsClass');
  const rewardTerm = el('zqRewardsTerm');
  const start = el('zqRewardsStart');
  const next = el('zqRewardsNext');
  const reveal = el('zqRewardsReveal');
  const confettiBox = el('zqRewardsConfetti');
  const medals = ['🥇', '🥈', '🥉'];
  let ranking = [];
  let manualRanking = [];
  let winners = [];
  let announced = 0;

  function rankStudents(cls, trimester) {
    const {grades = {}} = read(cls, trimester);
    return cls.students
      .map(student => ({student, grade:grades?.[student.id]}))
      .filter(({grade}) => Number.isFinite(grade) && grade >= 0 && grade <= 20)
      .sort((a,b) => b.grade - a.grade || a.student.name.localeCompare(b.student.name, 'fr'));
  }

  function rewardsClass() {
    return state.classes.find(cls => String(cls.id) === classSelect.value);
  }

  function manualKey(cls) {
    return 'zenquest-rewards-manual:' + rewardTerm.value + ':' + cls.id;
  }

  function readManualRanking(cls) {
    try {
      return (window.zenCeremonyStore.getItem(manualKey(cls)) || '').split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }

  function renderRewardNames() {
    previewToggle.textContent = previewPanel.open ? 'Masquer la liste des lauréats' : 'Afficher ou saisir les lauréats';
    manualNames.value = previewPanel.open ? manualRanking.join('\n') : '';
    manualStatus.textContent = '';
    const items = previewPanel.open && !manualRanking.length ? ranking.slice(0, 5).map(({student, grade}) => {
      const row = document.createElement('li');
      row.textContent = student.name + ' · ' + display(grade);
      return row;
    }) : [];
    preview.replaceChildren(...items);
  }

  function previewRewards() {
    previewPanel.open = false;
    const cls = rewardsClass();
    ranking = cls ? rankStudents(cls, rewardTerm.value) : [];
    manualRanking = cls ? readManualRanking(cls) : [];
    renderRewardNames();
    previewPanel.hidden = !cls;
    const count = manualRanking.length || Math.min(ranking.length, 5);
    const tiedAtCutoff = !manualRanking.length && ranking.length > 5 && ranking[4].grade === ranking[5].grade;
    el('zqRewardsHint').textContent = tiedAtCutoff
      ? 'Égalité à la 5e place. Les élèves à égalité sont départagés par ordre alphabétique du prénom.'
      : (count ? count + (count === 1 ? ' élève à récompenser.' : ' élèves à récompenser.') : 'Aucun lauréat pour ce trimestre. Tu peux saisir les prénoms dans le volet.');
    start.disabled = !count;
  }

  manualForm.addEventListener('submit', event => {
    event.preventDefault();
    const cls = rewardsClass();
    if (!cls) return;
    const names = manualNames.value.split('\n').map(name => name.trim()).filter(Boolean);
    if (names.some(line => {
      const {grade} = manualWinner(line);
      return grade < 0 || grade > 20;
    })) {
      manualStatus.textContent = 'La note doit être comprise entre 0 et 20.';
      return;
    }
    if (names.length > 5) {
      manualStatus.textContent = 'Saisis cinq prénoms au maximum.';
      return;
    }
    try {
      if (names.length) window.zenCeremonyStore.setItem(manualKey(cls), names.join('\n'));
      else window.zenCeremonyStore.removeItem(manualKey(cls));
    } catch {
      manualStatus.textContent = 'Enregistrement impossible sur ce navigateur.';
      return;
    }
    previewRewards();
    start.focus();
  });

  previewPanel.addEventListener('toggle', renderRewardNames);
  setup.addEventListener('close', () => {
    previewPanel.open = false;
    renderRewardNames();
  });

  el('zqRewardsOpen').onclick = () => {
    classSelect.replaceChildren(...state.classes.map(cls => new Option(cls.name, cls.id)));
    if (currentClass()) classSelect.value = currentClass().id;
    previewRewards();
    setup.showModal();
  };
  classSelect.onchange = rewardTerm.onchange = previewRewards;

  function manualWinner(line) {
    const match = line.match(/^(.+?)\s+([+-]?\d+(?:[,.]\d+)?)(?:\s*\/\s*20)?$/);
    const name = match ? match[1].trim() : line;
    const matches = rewardsClass().students.filter(student =>
      student.name.trim().localeCompare(name, 'fr', {sensitivity:'accent'}) === 0);
    const official = matches.length === 1
      ? ranking.find(entry => entry.student === matches[0]) : null;
    const grade = match ? Number(match[2].replace(',', '.')) : official?.grade;
    return {name, grade, avatar:'🎓'};
  }

  function winnerCard(winner, rank, isHero) {
    const card = document.createElement('div');
    card.className = isHero ? 'zq-reward-hero' : 'zq-reward-card';
    card.dataset.rank = rank;
    const label = document.createElement('span');
    label.textContent = (medals[rank - 1] || '⭐') + ' ' + rank + (rank === 1 ? 're' : 'e') + ' place';
    card.append(label, document.createTextNode(winner.avatar + ' ' + winner.name));
    if (Number.isFinite(winner.grade)) {
      const score = document.createElement('strong');
      score.textContent = display(winner.grade);
      score.style.cssText = 'display:inline-block;font-size:.82em;white-space:nowrap';
      card.append(' ', score);
    }
    return card;
  }

  function resetCeremony() {
    announced = 0;
    confettiBox.replaceChildren();
    reveal.textContent = '✨';
    el('zqRewardsHeading').textContent = 'Cérémonie des récompenses';
    next.textContent = 'Révéler la ' + winners.length + (winners.length === 1 ? 're' : 'e') + ' place';
  }

  function celebrate() {
    for (let i = 0; i < 42; i++) {
      const piece = document.createElement('i');
      piece.style.setProperty('--x', Math.random() * 100 + '%');
      piece.style.setProperty('--color', ['#ffd873','#6ce5ce','#ff97b0','#a2bcff'][i % 4]);
      piece.style.setProperty('--delay', Math.random() * .5 + 's');
      confettiBox.append(piece);
    }
  }

  start.onclick = () => {
    previewRewards();
    if (start.disabled) return;
    winners = manualRanking.length
      ? manualRanking.slice(0, 5).map(manualWinner)
      : ranking.slice(0, 5).map(({student, grade}) => ({
          name:student.name,
          grade,
          avatar:student.avatar || '🎓'
        }));
    el('zqRewardsSubtitle').textContent = rewardsClass().name + ' · Trimestre ' + rewardTerm.value;
    setup.close();
    resetCeremony();
    stage.showModal();
    next.focus();
  };

  next.onclick = () => {
    if (announced > winners.length) {
      resetCeremony();
      return;
    }
    const rank = winners.length - announced++;
    if (rank > 0) {
      reveal.replaceChildren(winnerCard(winners[rank - 1], rank, true));
      next.textContent = rank > 2 ? 'Révéler la ' + (rank - 1) + 'e place'
        : rank === 2 ? 'Révéler la 1re place' : 'Voir le palmarès';
      if (rank === 1) celebrate();
      return;
    }
    const podium = document.createElement('div');
    podium.className = 'zq-reward-podium';
    for (const index of [3, 1, 0, 2, 4]) {
      if (winners[index]) podium.append(winnerCard(winners[index], index + 1, false));
    }
    el('zqRewardsHeading').textContent = 'Bravo à vous !';
    reveal.replaceChildren(podium);
    next.textContent = 'Rejouer la cérémonie';
  };

  stage.addEventListener('close', () => {
    winners = [];
    reveal.replaceChildren();
    confettiBox.replaceChildren();
    previewRewards();
    setup.showModal();
    start.focus();
  });
})();

