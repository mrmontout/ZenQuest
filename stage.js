const stage=$('zqRewardsStage'), reveal=$('zqRewardsReveal');
let audioContext;
function chime(rank){
 if(!$('audio').checked)return;
 audioContext ||= new AudioContext();
 audioContext.resume();
 const tones=rank===1?[392,494,587,784,988,1175,1568]:[392,494,587,784];
 tones.forEach((hz,i)=>{
  const t=audioContext.currentTime+i*.14;
  const note=audioContext.createOscillator(),gain=audioContext.createGain();
  note.frequency.value=hz;
  gain.gain.setValueAtTime(.001,t);
  gain.gain.exponentialRampToValueAtTime(.105,t+.025);
  gain.gain.exponentialRampToValueAtTime(.001,t+1.15);
  note.connect(gain).connect(audioContext.destination);
  note.start(t);note.stop(t+1.2);
 });
}
function stageUpdate(){
 const card=reveal.querySelector('.zq-reward-hero');
 const podium=reveal.querySelector('.zq-reward-podium');
 stage.dataset.scene=card?card.dataset.rank:podium?'podium':'intro';
 if(!stage.open)return;
 if(!podium&&!card){
  reveal.innerHTML='<div class="seal">🏆</div><div class="intro">Un trimestre d’efforts. Des progrès à célébrer.</div>';
 }
 chime(podium?1:Number(card?.dataset.rank||0));
}
$('zqRewardsStart').addEventListener('click',stageUpdate);
$('zqRewardsNext').addEventListener('click',stageUpdate);
document.addEventListener('keydown',e=>{
 if(stage.open&&e.key==='ArrowRight'&&!e.repeat)$('zqRewardsNext').click();
 if(e.key==='Escape'&&!document.querySelector('dialog[open]')){
  if(page==='lesson')go('project');
  else if(['project','welcome','arrival','summary'].includes(page))go('home');
 }
});
