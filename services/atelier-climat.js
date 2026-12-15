(() => {
  const trigger = document.getElementById('zqClimateWorkshop');
  if (!trigger) return;

  const questions = [
    ["En entrant, qu’est-ce qu’on fait pour commencer vite le cours ?","Que fait-on dans les deux premières minutes ?"],
    ["De quel matériel as-tu besoin en maths ? Quand peux-tu vérifier que tu l’as ?","À quel moment peux-tu préparer ton sac ?"],
    ["De quel matériel as-tu besoin dans ta trousse et dans ton sac ? As-tu tout ton matériel ?","Sois honnête sur ce qu’il te manque."],
    ["Avant de dire « J’ai pas compris », qu’est-ce que tu peux essayer ?","Quelle première étape peux-tu tenter seul ?"],
    ["Ton voisin te raconte une histoire de crush en plein cours. Qu’est-ce que tu lui dis ?","Quelle phrase pourrais-tu lui dire pour en parler plus tard ?"],
    ["Tu veux parler, mais quelqu’un parle déjà. Tu fais quoi ?","Et si tu as déjà la réponse ?"],
    ["La classe fait du bruit. Quelqu’un crie et demande aux autres de se taire. Qu’est-ce que ça provoque ?","Qu’est-ce qui aiderait à retrouver le calme ?"],
    ["Un élève se trompe et les autres rigolent. Quel effet ça peut avoir sur lui ?","Aura-t-il envie de reprendre la parole ?"],
    ["Deux élèves se disputent. Qu’est-ce qui peut éviter que ça finisse en bagarre ?","Que peux-tu faire si tu es à côté ?"],
    ["Dans quelles matières les cours se passent-ils très bien ?","Pourquoi ?"],
    ["Dans quelles matières y a-t-il souvent du bruit ?","Pourquoi ?"],
    ["Y a-t-il des comportements entre élèves qui te gênent ou t’inquiètent ?","Si tu préfères, tu peux m’en parler en privé."],
    ["S’est-il passé quelque chose dans un autre cours dont tu aimerais me parler ?","Si tu préfères, tu peux m’en parler en privé."],
    ["Y a-t-il autre chose dont tu aimerais parler ?","Si tu préfères, tu peux m’en parler en privé."],
    ["Imagine le prochain cours. Que fait-on dès l’entrée pour que ça se passe bien ?","Qu’est-ce que chacun peut faire dès son arrivée ?"],
  ];

  const dialog = document.createElement('dialog');
  dialog.id = 'zqWorkshop';
  dialog.setAttribute('aria-labelledby', 'zqWorkshopTitle');
  dialog.innerHTML = `
    <style>
      #zqWorkshop{width:min(94vw,1150px);max-height:92dvh;border:0;border-radius:24px;padding:clamp(20px,4vw,48px);background:#f1fbf7;color:#103f3c;box-shadow:0 20px 80px #052d3666}
      #zqWorkshop::backdrop{background:#082d36dd}
      #zqWorkshop header,#zqWorkshop footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
      #zqWorkshop h2{font-size:clamp(28px,4.2vw,58px);line-height:1.12;margin:18px 0}
      #zqWorkshop section{min-height:min(36vh,340px);padding-block:24px}
      #zqWorkshop .workshop-relance{font-size:clamp(19px,2.5vw,32px);margin:20px 0 0}
      #zqWorkshop [hidden]{display:none!important}
    </style>
    <header><strong>🌿 Atelier climat · Test</strong><button type="button" class="btn outline" data-close>Fermer</button></header>
    <p>On parle chacun son tour, sans citer de prénoms.</p>
    <section aria-live="polite">
      <small data-counter></small>
      <h2 id="zqWorkshopTitle"></h2>
      <p data-matieres hidden>Français · Maths · Histoire-géo · Anglais · SVT · Physique-chimie · Technologie · EPS · Arts plastiques · Musique · Étude</p>
      <p class="workshop-relance" id="zqWorkshopPrompt" hidden></p>
      <div data-bilan hidden><p>Chacun complète les deux phrases à l’oral.</p><h2>J’ai compris que…</h2><h2>Au prochain cours, je vais…</h2></div>
    </section>
    <footer>
      <button type="button" class="btn outline" data-back>Précédente</button>
      <button type="button" class="btn outline" data-prompt aria-controls="zqWorkshopPrompt" aria-expanded="false">Afficher la relance</button>
      <button type="button" class="btn outline" data-end>Passer au bilan</button>
      <button type="button" class="btn green" data-next>Suivante</button>
    </footer>`;
  document.body.append(dialog);

  const title = dialog.querySelector('#zqWorkshopTitle');
  const prompt = dialog.querySelector('#zqWorkshopPrompt');
  const counter = dialog.querySelector('[data-counter]');
  const bilan = dialog.querySelector('[data-bilan]');
  const back = dialog.querySelector('[data-back]');
  const reveal = dialog.querySelector('[data-prompt]');
  const end = dialog.querySelector('[data-end]');
  const next = dialog.querySelector('[data-next]');
  let step = 0;
  let lastQuestion = 0;

  function showPrompt(visible) {
    prompt.hidden = !visible;
    reveal.setAttribute('aria-expanded', String(visible));
    reveal.textContent = visible ? 'Masquer la relance' : 'Afficher la relance';
  }

  function render() {
    const isBilan = step === questions.length;
    counter.hidden = isBilan;
    counter.textContent = isBilan ? '' : `Question ${step + 1} / ${questions.length}`;
    title.textContent = isBilan ? 'Pour finir, chacun son tour' : questions[step][0];
    prompt.textContent = isBilan ? '' : questions[step][1];
    dialog.querySelector('[data-matieres]').hidden = step !== 9 && step !== 10;
    showPrompt(false);
    reveal.hidden = isBilan;
    end.hidden = isBilan || step === questions.length - 1;
    bilan.hidden = !isBilan;
    back.disabled = step === 0;
    next.textContent = isBilan ? 'Terminer' : step === questions.length - 1 ? 'Passer au bilan' : 'Suivante';
  }

  function openBilan() {
    lastQuestion = step;
    step = questions.length;
    render();
    next.focus();
  }

  trigger.addEventListener('click', () => {
    step = 0;
    render();
    dialog.showModal();
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  reveal.addEventListener('click', () => showPrompt(prompt.hidden));
  end.addEventListener('click', openBilan);
  back.addEventListener('click', () => {
    step = step === questions.length ? lastQuestion : Math.max(0, step - 1);
    render();
    if (back.disabled) next.focus();
  });
  next.addEventListener('click', () => {
    if (step === questions.length) dialog.close();
    else if (step === questions.length - 1) openBilan();
    else {
      step += 1;
      render();
    }
  });
})();
