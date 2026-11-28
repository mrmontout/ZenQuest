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
    const empty = {date:trimester === '1' ? defaultDate : '', grades:{}};
    try {
      return JSON.parse(localStorage.getItem(keyFor(cls,trimester))) || empty;
    } catch {
      return empty;
    }
  }

  function visibleGrade(record, id, now = Date.now()) {
    const grade = record.grades[id];
    const release = Date.parse(record.date + 'T00:00:00-03:00');
    return Number.isFinite(grade) && now >= release ? grade : null;
  }

  const display = grade => grade === null ? 'Bientôt disponible' : grade.toLocaleString('fr-FR') + '/20';

  function save(record) {
    try {
      localStorage.setItem(keyFor(selectedClass,term.value),JSON.stringify(record));
      status.textContent = 'Enregistré sur ce navigateur.';
      for (const preview of rows.querySelectorAll('small')) {
        preview.textContent = display(visibleGrade(record,preview.dataset.studentId));
      }
    } catch {
      status.textContent = 'Enregistrement impossible sur ce navigateur.';
    }
  }

  function renderTeacher() {
    const record = read(selectedClass);
    el('zqT1Class').textContent = selectedClass.name;
    date.value = record.date;
    status.textContent = '';
    rows.replaceChildren();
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
        save(updated);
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
})();
