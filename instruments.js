'use strict';
const rad=Math.PI/180,unit=40,ink='#103e42',accent='#007f72',orange='#d65626';
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=n=>(+n.toFixed(5)).toLocaleString('fr-FR',{maximumFractionDigits:5});
const path=(d,c=ink,w=1,extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" ${extra}/>`;
const text=(x,y,t,size=16,c=ink,extra='')=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-size="${size}" font-family="Arial" font-weight="600" ${extra}>${safe(t)}</text>`;
const dot=(x,y,r,c,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${extra}/>`;
const polar=(r,a)=>[r*Math.cos(a*rad),r*Math.sin(a*rad)];
const turn=([x,y],a)=>[x*Math.cos(a*rad)-y*Math.sin(a*rad),y*Math.cos(a*rad)+x*Math.sin(a*rad)];
function arc(r,a,b){
 const end=polar(r,b);
 return 'M'+polar(r,a)+' A'+r+' '+r+' 0 '+(+ (Math.abs(b-a)>180))+' '+(+(b>a))+' '+end
}
function knob(x,y,name,label,c=accent){
 return `<g data-grip="${name}"><title>${label}</title>${dot(x,y,17,'transparent')}${dot(x,y,11,c,'stroke="white" stroke-width="2"')}${dot(x,y,3,'white')}</g>`
}
function instrument(o){
 const w=o.len*unit,r=265,h=o.type==='squareTool'?(o.flip?1:-1)*w/(o.ang===45?1:Math.sqrt(3)):0;
 const edges=o.type==='rule'?[[0,0,w,0],[0,86,w,86]]:o.type==='squareTool'?[[0,0,w,0],[0,0,0,h],[0,h,w,0]]:[];
 let s='';
 const plastic='fill="url(#glass)" stroke="#497b79" stroke-width="1.6"';
 const spin=(x,y)=>o.lock?'':knob(x,y,'turn','Faire pivoter',orange);
 function ticks(len,sign){
  let d='',labels='';
  for(let i=0;i<=len*10;i++){
   d+='M'+(4*i)+' 0v'+sign*(i%10===0?18:i%5===0?12:7);
   if(i%10===0)labels+=text(i*4,sign*29+5,i/10,15)
  }
  return path(d)+labels
 }
 if(o.type==='rule'){
  s=`<rect x="-14" y="0" width="${w+28}" height="86" rx="5" ${plastic}/>`+ticks(o.len,1)+'<g transform="translate(0 86)">'+ticks(o.len,-1)+'</g>'+spin(w-10,43)
 }
 if(o.type==='squareTool'){
  const f=Math.sign(h);
  s=`<path d="M0 0H${w}L0 ${h}Z M48 ${f*46}H${w*.54}L48 ${h*.52}Z" fill-rule="evenodd" ${plastic}/>`+ticks(Math.max(1,o.len-2),f)+path('M0 '+23*f+'h23V0',orange,2.5)+spin(23,h*.72)
 }
 if(o.type==='pro'){
  s=`<path d="${arc(r,-180,0)}Z" ${plastic}/>`+path(arc(174,-180,0),'#477f83')+path('M-16 0H16M0 -16V12',orange,2)+dot(0,0,4,orange);
  for(let i=0;i<=180;i++){
   const a=-i;
   s+=path('M'+polar(r,a)+'L'+polar(r-(i%10?i%5?7:13:21),a),ink,i%10?1:2);
   if(i%10===0){
    for(const [j,v] of [[1,i],[2,180-i]]){
     if(o.scaleLine&&o.scaleLine!==j)continue;
     const [x,y]=polar(j===1?227:191,a);
     s+=text(x,y,v,15,j===1?'#004f50':'#a53412',`transform="rotate(${90-i} ${x} ${y})"`)
    }
    if(i===o.mark)s+=dot(...polar(r,a),5,orange)
   }
  }
  if(o.mark!=null)s+=path('M0 0L'+polar(r,-o.mark),orange,2,'stroke-dasharray="6 4"')+dot(...polar(r,-o.mark),5,orange);
  s+=spin(0,-82)
 }
 if(o.type==='compass'){
  const R=o.radius,m=R/2,Y=-Math.min(125,145-R*.17);
  s=path('M0 0L'+m+' '+Y+'L'+R+' 0','#063f41',15,'stroke-linejoin="round"')+path('M0 0L'+m+' '+Y+'L'+R+' 0','#acd3d0',8)+path('M'+m+' '+Y+'v-33',ink,15)+dot(m,Y,18,ink)+dot(m,Y,9,'#ffd688')+path('M0 0H'+R,'#017e77',1.5,'stroke-dasharray="4 5"')+
   knob(0,0,'move','Déplacer la pointe')+knob(R,0,'trace','Faire tourner le crayon',orange)+(o.lock?'':knob(R,-35,'radius','Régler le rayon'))+
   text(m,-12,num(R/unit)+' cm',16);
 }
 edges.forEach((v,i)=>{s+=path('M'+v.slice(0,2)+'L'+v.slice(2),'transparent',18,'data-edge="'+v.join(',')+'"')});
 return s
}
function axisLabel(v,o){
 if(o.format!=='Fraction')return num(v);
 let a=Math.round(v*100000),b=100000;
 for(let k=1;k<=1000;k++)if(Math.abs(Math.round(v*k)-v*k)<.00001){a=Math.round(v*k);b=k;break}
 return b===1?String(a):a+'/'+b
}
function graph(o){
 const single=o.type==='axis',X=v=>(v-o.min)*o.w/(o.max-o.min),Y=v=>single?0:(o.high-v)*o.h/(o.high-o.low);
 const X0=X(Math.min(o.max,Math.max(o.min,0))),Y0=Y(Math.min(o.high,Math.max(o.low,0)));
 const color=o.color;
 let g='',s='',p='',d='',bg='<rect data-plot="1" x="-14" y="'+(single?-32:-15)+'" width="'+(o.w+28)+'" height="'+(single?70:o.h+30)+'" fill="transparent"/>';
 const show=i=>o.labels==='Toutes'||o.labels==='Une sur deux'&&i%2===0;
 for(let i=0;i<1201;i++){
  const v=o.min+i*o.step/o.sub;if(v>o.max+1e-8)break;
  const x=X(v),l=i%o.sub?5:10;
  if(!single&&o.grid)g+='M'+x+' 0V'+o.h;
  d+='M'+x+' '+(Y0-l)+'v'+2*l;
  if(!(i%o.sub)&&show(i/o.sub))s+=text(x,Y0+31,axisLabel(v,o),18,color)
 }
 if(!single)for(let i=0;i<301;i++){
  const v=o.low+i*o.dy;if(v>o.high+1e-8)break;
  const y=Y(v);if(o.grid)g+='M0 '+y+'H'+o.w;
  d+='M'+(X0-7)+' '+y+'h14';
  if(Math.abs(v)>.00001&&show(i))s+=text(X0-25,y+6,num(v),16,color)
 }
 d+='M-10 '+Y0+'H'+(o.w+14)+'l-10 -6m10 6l-10 6';
 if(!single)d+='M'+X0+' '+(o.h+10)+'V-14l-6 10m6 -10l6 10';
 let pts=[];
 o.points.forEach(([a,b],i)=>{
  const x=X(a),y=Y(b);
  pts.push([x,y]);
  if(o.type==='bars')p+=path('M'+x+' '+Y0+'V'+y,'#11a893',Math.min(38,o.w*o.step/(o.max-o.min)*.6));
  if(o.guide&&!single)p+=path('M'+X0+' '+y+'H'+x+'V'+Y0,'#e06938',1.8,'stroke-dasharray="6 5"');
  p+=dot(x,y,8,'#da5125','stroke="white" stroke-width="2" data-dot="'+i+'"')+text(x,y-16,String.fromCharCode(65+i%26)+(o.coords?' ('+axisLabel(a,o)+(single?'':' ; '+num(b))+')':''),18,'#cf481f')
 });
 if(o.link&&pts.length>1)s+=path('M'+pts.join('L'),'#148d80',3);
 return bg+path(g,'#94b7b9',.8)+path(d,color,2.2)+s+p+text(o.w/2,-38,o.title,22,color)+text(o.w+35,Y0+5,o.xlabel,16,color)+(single?'':text(X0,-28,o.ylabel,16,color))
}
