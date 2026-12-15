const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
let stopFlight=()=>{};
let lastPage;
function activateScene(){
 stopFlight();
 const world=document.querySelector('.world');
 if(lastPage!==page&&!motionPreference.matches){
  document.querySelector('main').animate([{opacity:.35,filter:'blur(6px)'},{opacity:1,filter:'blur(0px)'}],{duration:380});
 }
 lastPage=page;
 if(!world)return;
 const scene=world.parentElement;
 const flight=world.querySelector('.flight');
 const canvas=world.querySelector('canvas'),ctx=canvas.getContext('2d');
 const motes=Array.from({length:48},()=>({x:Math.random(),y:Math.random(),speed:.02+Math.random()*.06,z:Math.random()}));
 let x=0,y=0,targetX=0,targetY=0,last=0,frame,started=performance.now(),burst=-10000;
 function resize(){canvas.width=world.clientWidth;canvas.height=world.clientHeight}
 const observer=new ResizeObserver(resize);
 observer.observe(scene);
 function follow(event){
  const box=scene.getBoundingClientRect();
  targetX=(event.clientX-box.left)/box.width-.5;
  targetY=(event.clientY-box.top)/box.height-.5;
 }
 scene.onpointermove=follow;
 scene.onpointerleave=()=>{targetX=targetY=0};
 scene.onpointerdown=e=>{
  if(e.target.closest('button,input,select,textarea'))return;
  burst=performance.now();
 };
 function draw(now){
  if(motionPreference.matches)return;
  frame=requestAnimationFrame(draw);
  if(now-last<30||document.hidden)return;
  last=now;
  const t=(now-started)/1000,w=canvas.width,h=canvas.height;
  x+=(targetX-x)*.065;y+=(targetY-y)*.065;
  world.style.setProperty('--dx',(-x*26)+'px');
  world.style.setProperty('--dy',(-y*18)+'px');
  const dash=Math.min(1,(now-burst)/1600);
  const dive=Math.sin(dash*Math.PI);
  const entry=Math.exp(-t*2.7);
  const dx=x*48+Math.sin(t*.72)*w*.033+w*.35*entry-w*.12*dive;
  const dy=y*37+Math.sin(t*1.7)*h*.043+Math.cos(t*3.1)*h*.014+h*.19*Math.sin(2*Math.PI*dash);
  flight.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+(x*13+Math.sin(t)*5+30*dive)+'deg) scale('+(1-.58*entry+.38*dive+.043*Math.sin(t*.9))+')';
  ctx.clearRect(0,0,w,h);
  for(const p of motes){
   const u=((p.x+t*p.speed*.42)%1)*w;
   const v=((p.y+t*p.speed)%1)*h;
   ctx.save();
   ctx.translate(u+Math.cos(t+p.y*20)*22-x*p.z*60,v-y*p.z*55);
   ctx.rotate(t*1.4+p.x*9);
   ctx.globalAlpha=Math.min(.86,Math.sin(v/h*Math.PI)*.82);
   ctx.fillStyle=p.z>.84?(p.x>.5?'#feb832':'#69982c'):'#fffde5';
   ctx.beginPath();
   if(p.z>.84){
    ctx.scale(1,.25+Math.abs(Math.cos(t+p.y*11)));
    ctx.moveTo(-9,0);ctx.quadraticCurveTo(0,-7,10,0);ctx.quadraticCurveTo(0,6,-9,0);
   }else ctx.arc(0,0,1+p.z*2,0,Math.PI*2);
   ctx.fill();ctx.restore();
  }
 }
 resize();draw(started);
 stopFlight=()=>{cancelAnimationFrame(frame);observer.disconnect()};
}
document.addEventListener('pointermove',event=>{
 if(motionPreference.matches||event.pointerType!=='mouse')return;
 const element=event.target.closest('.card,.tile,.metrics button');
 if(!element)return;
 const r=element.getBoundingClientRect();
 const x=(event.clientX-r.left)/r.width-.5,y=(event.clientY-r.top)/r.height-.5;
 element.style.transform='perspective(650px) rotateY('+x*10+'deg) rotateX('+(-y*10)+'deg) translateY(-3px)';
 element.onpointerleave=()=>element.style.transform='';
});
document.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button||motionPreference.matches)return;
 const r=button.getBoundingClientRect();
 if(!r.width)return;
 button.animate([{scale:'.93'},{scale:'1.03'},{scale:'1'}],{duration:300});
},true);
