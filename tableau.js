'use strict';
const $=id=>document.getElementById(id),sheet=$('sheet'),scrollBox=$('scroll'),work=$('work'),props=$('properties'),dock=$('dock'),pop=$('pop'),modal=$('modal');
const W=1400,blank=()=>({items:[],bg:'Blanc',h:800,step:40});
let book={pages:[blank()],index:0},selected=-1,mode='pen',zoom=1,drag,space=false,poly,undo=[],redo=[],tone='#153b48',weight=4,alpha=1,dash=false,hideInk=false,zeko='Discret',lastPage,loaded=false;
const pg=()=>book.pages[book.index],items=()=>pg().items,obj=()=>items()[selected],copy=structuredClone,cap=(v,a,b)=>Math.max(a,Math.min(v,b));
const scope=new URLSearchParams(location.search).get('id')||'atelier';
if(new URLSearchParams(location.search).has('pdf'))document.body.classList.add('pdf-mode');
const icons={
 pen:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',high:'M5 16l8-13 8 5-9 12zM3 21h9',erase:'M3 14 14 3l7 7-11 11H8zM8 9l7 7M10 21h12',
 select:'M5 3l15 10-7 1-3 7z',pan:'M4 12V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-9a1.5 1.5 0 0 1 3 0v9-7a1.5 1.5 0 0 1 3 0v10l3-4q3-1 2 3l-5 8H8Z',
 shapes:'M3 17V4h13v6M13 21a7 7 0 1 1 .01 0',
 geo:'M5 21 12 5l7 16M12 5V2M4 11Q12 21 20 11',graphs:'M4 2v18h18M8 15l4-6 4 3 5-8',
 image:'M3 4h18v16H3zM4 17l6-6 4 4 3-3 4 4M16 8h1',text:'M4 8V4h16v4M12 4v16M8 20h8',
 laser:'M10 14 3 21M16 2v4m0 8v4M8 10h4m8 0h3M14 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 undo:'M9 5 3 11l6 6M3 11h12q7 0 6 9',redo:'M15 5l6 6-6 6M21 11H9q-7 0-6 9',
 bg:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',add:'M12 4v16M4 12h16',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',line:'M3 19 21 5',rect:'M3 5h18v14H3z',circle:'M12 3a9 9 0 1 0 .1 0',more:'M4 12h1m6 0h1m6 0h1'
};
const svg=k=>icons[k]?'<svg viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>':'';
const B=(k,t,i='',only=false)=>'<button data-k="'+k+'" title="'+t+'" aria-label="'+t+'">'+svg(i)+(only?'':t)+'</button>';
const tools={select:'Sélection',pen:'Stylo',high:'Fluo',erase:'Gomme',line:'Trait',shapes:'Formes',geo:'Instruments',graphs:'Graphiques',text:'Texte',image:'Image',laser:'Laser',pan:'Main'};
const shapes={arrow:'Flèche',rect:'Rectangle',square:'Carré',circle:'Cercle',triangle:'Triangle',polygon:'Polygone',point:'Point',right:'Angle droit',angle:'Arc d’angle',frame:'Encadrer'};
const geo={rule:'Règle',squareTool:'Équerre',pro:'Rapporteur',compass:'Compas'};
const graphs={axis:'Droite graduée',plane:'Repère',curve:'Courbe',bars:'Bâtons'};
const instrumentOf=o=>o&&Object.hasOwn(geo,o.type),isGraph=o=>o&&Object.hasOwn(graphs,o.type);
$('tools').innerHTML=Object.entries(tools).map(([k,v])=>(['line','text'].includes(k)?'<hr>':'')+B(k,v,k)).join('')+'<hr>'+B('ink','Encre');
$('view').innerHTML=B('undo','Annuler','undo',true)+B('redo','Rétablir','redo',true)+'<hr>'+B('out','−')+B('fit','100 %')+B('in','+')+B('home','Recentrer')+'<hr>'+B('calculator','Calculatrice')+B('bg','Fond','bg')+B('full','Plein écran','full',true)+B('more','Options','more',true);
const button=k=>document.querySelector('[data-k="'+k+'"]');
let hintTimer;
function say(t){clearTimeout(hintTimer);$('hint').textContent=t;$('hint').hidden=false;hintTimer=setTimeout(()=>$('hint').hidden=true,3300)}
function checkpoint(){undo.push(copy(book));if(undo.length>45)undo.shift();redo=[]}
let db,boardCloudReady=false,boardCloudTask=Promise.resolve();
const boardCloudContext=()=>{try{return window.parent!==window?window.parent.zenWhiteboardContext?.():null}catch{return null}};
function save(){
 pg().camera=structuredClone(camera());book.modifiedAt=Date.now();
 if(boardCloudReady)saveBoardCloud();

 if(!db||!loaded)return;
 try{const tr=db.transaction('boards','readwrite');tr.objectStore('boards').put(book,scope);tr.onabort=()=>say('Stockage local saturé. Exporte tes pages.')}catch{say('Sauvegarde locale indisponible.')}
}
function start(){
 try{
 const req=indexedDB.open('zen-tableau-1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('boards');
 req.onsuccess=()=>{db=req.result;const r=db.transaction('boards').objectStore('boards').get(scope);r.onsuccess=()=>{if(r.result&&!undo.length)book=r.result;loaded=true;render();loadBoardCloud().then(()=>{if(undo.length)save()})};r.onerror=()=>{loaded=true;say('Ouverture locale impossible');loadBoardCloud()}};
 req.onerror=()=>{loaded=true;say('Sauvegarde locale indisponible');loadBoardCloud()}
 }catch{loaded=true;say('Sauvegarde locale indisponible');loadBoardCloud()}
 render()
}
function commit(){render();save()}
const defs='<linearGradient id="glass" x2="0" y2="1"><stop stop-color="#bdeee9" stop-opacity=".7"/><stop offset=".6" stop-color="#e0f4f4" stop-opacity=".38"/><stop offset="1" stop-color="#9fc9c9" stop-opacity=".63"/></linearGradient>';
const camera=()=>pg().camera??=({x:0,y:0});
function viewport(){const w=W/zoom;return {x:camera().x,y:camera().y,w,h:scrollBox.clientHeight*w/Math.max(1,scrollBox.clientWidth)}}
function aim(){const v=viewport();sheet.setAttribute('viewBox',[v.x,v.y,v.w,v.h].join(' '))}
let cameraTimer;
function rememberCamera(){clearTimeout(cameraTimer);cameraTimer=setTimeout(save,350)}
const dark=p=>['Noir','Vert'].includes(p.bg);
function bg(p){
 let k=p.bg,s=k==='Petits carreaux'?20:k==='Grands carreaux'?40:k==='Millimétré'?40:p.step;
 let g=['Blanc','Vert','Noir'].includes(k)?'':k==='Pointillé'?dot(2,2,2,'#9fb5bb'):path('M0 '+s+'H'+s+(k==='Ligné'?'':'V0'),'#9bbdc9',1.8);
 if(k==='Millimétré')for(let i=4;i<40;i+=4)g+=path('M0 '+i+'H40M'+i+' 0V40','#c3d6e0',i===20?1:.5);
 return '<rect x="-10000000" y="-10000000" width="20000000" height="20000000" fill="'+(dark(p)?k==='Noir'?'#19202a':'#12463e':'#fff')+'"/><pattern id="grid" patternUnits="userSpaceOnUse" width="'+s+'" height="'+s+'">'+g+'</pattern><rect x="-10000000" y="-10000000" width="20000000" height="20000000" fill="url(#grid)"/>'+(p.source?'<image href="'+p.source+'" width="1400" height="'+p.h+'"/>':'')
}
function shape(o){
 const {type:t,w,h,color:c}=o,style='stroke-linecap="round" stroke-linejoin="round" '+(o.dash?'stroke-dasharray="12 10"':'');
 const stroke=d=>path(d,c,o.size,style);
 if(instrumentOf(o))return instrument(o);
 if(isGraph(o))return graph(o);
 if(t==='image')return '<image href="'+o.src+'" width="'+w+'" height="'+h+'"/>';
 if(t==='text')return text(0,0,o.label,o.font,c,'style="text-anchor:start"');
 if(t==='point')return dot(0,0,6,c)+text(0,-14,o.label,22,c);
 if(t==='circle')return (o.center?dot(0,0,4,c):'')+'<circle r="'+o.r+'" stroke="'+c+'" stroke-width="'+o.size+'" fill="none" '+style+'/>';
 if(t==='arc')return stroke(arc(o.r,o.start,o.end));
 if(t==='polygon'||t==='pen'||t==='high')return stroke('M'+o.pts.join('L')+(t==='polygon'?'Z':'l.01 .01'));
 if(t==='angle')return stroke(arc(35,-o.deg,0))+text(...polar(64,-o.deg/2),o.deg+'°',18,c);
 if(t==='right')return stroke('M0 -24h24v24');
 if(['rect','frame','square'].includes(t))return stroke('M0 0H'+w+'V'+h+'H0Z');
 if(t==='triangle')return stroke('M0 '+h+'L'+w/2+' 0L'+w+' '+h+'Z');
 let s=stroke('M0 0L'+[w,h]),len=Math.hypot(w,h),a=Math.atan2(h,w)/rad;
 if(t==='arrow')s+=stroke('M'+[w,h]+'l'+polar(18,a+150)+'M'+[w,h]+'l'+polar(18,a-150));
 if(o.measure)s+=text(w/2,h/2-14,num(Math.round(len*25)/1000)+' cm',20,c);
 if(o.code)s+='<g transform="translate('+w/2+' '+h/2+') rotate('+a+')">'+stroke(['','M0 -10v20','M-4 -10v20M4 -10v20','M-10 -8L0 0 -10 8M0 -8L10 0 0 8'][o.code])+'</g>';
 return s
}
const transform=o=>'translate('+o.x+' '+o.y+') rotate('+o.a+') scale('+o.z+')';
const renderObject=(o,i)=>'<g data-i="'+i+'" transform="'+transform(o)+'" opacity="'+o.alpha+'" style="pointer-events:visiblePainted">'+shape(o)+'</g>';
function refresh(){
 work.innerHTML=hideInk?'':items().map(renderObject).join('');
 $('effects').innerHTML='';
 if(items().length){const b=work.getBBox();pg().bounds={x:Math.min(0,b.x-35),y:Math.min(0,b.y-35),r:Math.max(W,b.x+b.width+35),b:Math.max(pg().h,b.y+b.height+35)}}else delete pg().bounds;
 let o=obj();if(!o||hideInk)return;
 const target=work.children[selected],box=target.getBBox();
 if(mode==='select'&&!instrumentOf(o)){
  const {x,y,width:w,height:h}=box;
  let outline='<rect x="'+(x-10)+'" y="'+(y-10)+'" width="'+(w+20)+'" height="'+(h+20)+'" fill="none" stroke="#009487" stroke-width="1.7" stroke-dasharray="6 4"/>';
  if(!o.lock)outline+=knob(x+w+10,y+h+10,'grow','Redimensionner')+knob(x+w+10,y-10,'turn','Rotation',orange)+knob(x-10,y-10,'move','Déplacer');
  target.insertAdjacentHTML('beforeend',outline)
 }
 if((zeko==='Assistant'&&instrumentOf(o)||o.type==='frame'&&zeko!=='Masqué')&&!drag){
  const u=o.type==='frame'?[o.w*.8,Math.min(0,o.h)]:[0,0],v=turn(u,o.a);
  $('effects').innerHTML='<image href="ara.webp" x="'+(o.x+v[0]-57)+'" y="'+(o.y+v[1]-82)+'" width="115" height="94"/>'
 }
}
function resize(){sheet.style.width=scrollBox.clientWidth+'px';sheet.style.height=scrollBox.clientHeight+'px';aim()}
function render(){
 $('pages').innerHTML=B('prev','Précédente','prev',true)+B('pages','Page '+(book.index+1)+' / '+book.pages.length)+B('next','Suivante','next',true)+B('blank','Page blanche','add');
 button('blank').className='primary';button('prev').disabled=!book.index;button('next').disabled=book.index===book.pages.length-1;
 button('undo').disabled=!undo.length;button('redo').disabled=!redo.length;
 button('fit').textContent=Math.round(zoom*100)+' %';
 button('ink').innerHTML='<i style="background:'+tone+';width:21px;height:21px;border-radius:50%;border:2px solid white"></i>Encre';
 for(const b of $('tools').children)if(b.dataset.k)b.setAttribute('aria-pressed',mode===b.dataset.k||b.dataset.k==='shapes'&&!!shapes[mode]);
 sheet.style.cursor=mode==='pan'?'grab':mode==='select'?'default':'crosshair';
 sheet.setAttribute('viewBox','0 0 1400 '+pg().h);
 $('defs').innerHTML=defs;$('paper').innerHTML=bg(pg());resize();refresh();properties()
}
function properties(){
 let o=obj(),html='';
 if(o&&mode==='select'&&!hideInk){
  html='<b>'+(geo[o.type]||graphs[o.type]||shapes[o.type]||tools[o.type]||'Tracé')+'</b>';
  if(instrumentOf(o)){
   if(o.type==='compass')html+=B('radius',num(o.radius/unit)+' cm')+B('round','Cercle complet');
   else html+=B('rotate',num(o.a)+'°');
   if(o.type==='rule'||o.type==='squareTool')html+=B('length',o.len+' cm');
   if(o.type==='squareTool')html+=B('flip','Retourner')+B('slope',o.ang+'°')+B('slide',o.slide?'Libérer':'Glisser sur règle');
   if(o.type==='pro')html+=B('scales',['Double','Extérieur','Intérieur'][o.scaleLine||0])+B('mark','Repère');
  }else if(isGraph(o))html+=B('editgraph','Réglages')+B('coords',o.coords?'Cacher valeurs':'Valeurs')+B('delpt','− Point');
  else if(['line','arrow'].includes(o.type))html+=B('measure','Longueur')+B('code','Codage');
  else if(o.type==='circle')html+=B('center','Centre');
  else if(['text','point','angle'].includes(o.type))html+=B('edit','Modifier');
  html+=B('lock',o.lock?'Déverrouiller':'Bloquer')+B('copy','Dupliquer')+B('remove',instrumentOf(o)?'Ranger':'Supprimer')+B('close','✕')
 }
 if(poly)html=B('endpoly','Fermer le polygone')+B('close','Annuler');
 props.innerHTML=html;props.hidden=!html
}
function tool(k){mode=k;selected=-1;hideInk=false;poly=null;render()}
function make(type,x,y){return {type,x,y,w:0,h:0,z:1,a:0,color:tone,alpha,size:weight,dash}}
function add(o){
 checkpoint();items().push(o);selected=items().length-1;mode='select';hideInk=false;commit()
}
function center(){const v=viewport();return [v.x+v.w/2,v.y+v.h/2]}
function deploy(k){
 const [x,y]=center(),o=Object.assign(make(k,x,y),{alpha:1,len:16,radius:180,ang:45});
 if(k==='rule'){o.x-=320;o.y-=40}
 if(k==='squareTool'){o.len=11;o.x-=210;o.y+=130}
 if(k==='pro')o.y+=120;
 if(k==='compass')o.x-=90;
 add(o);
 say(k==='compass'?'Pointe verte fixe · poignée verte pour le rayon · tourne le crayon orange.':k==='pro'?'Place le centre sur le sommet et pivote avec la poignée orange.':'Glisse sur un bord pour tracer. Déplace le corps ou tourne la poignée orange.')
}
function popup(b,html){
 pop.innerHTML=html;pop.hidden=false;const r=b.getBoundingClientRect(),a=$('stage').getBoundingClientRect();
 pop.style.left=cap(r.left+r.width/2-pop.offsetWidth/2,4,a.width-pop.offsetWidth-4)+'px';
 pop.style.top=cap(r.top-a.top>pop.offsetHeight+6?r.top-a.top-pop.offsetHeight-6:r.bottom-a.top+6,3,a.height-pop.offsetHeight-3)+'px'
}
function form(title,fields,accept){
 modal.innerHTML='<form><h2>'+title+'</h2><div class="fields">'+fields.map(([name,label,v,options])=>'<label class="'+(options?'':'wide')+'">'+label+(Array.isArray(options)?'<select name="'+name+'">'+options.map(t=>'<option '+(v===t?'selected':'')+'>'+safe(t)+'</option>').join('')+'</select>':'<input name="'+name+'" value="'+safe(v)+'" '+(options?'type="number" step="any" required':'')+'>')+'</label>').join('')+'</div><p role="alert"></p><footer><button type="button" data-k="cancel">Annuler</button><button class="primary">Valider</button></footer></form>';
 modal.showModal();const f=modal.querySelector('form');
 f.onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(f));for(const [n,,,opt]of fields)if(opt===true)data[n]=+data[n];const error=accept(data);if(error)f.querySelector('p').textContent=error;else modal.close()}
}
function graphForm(k,old){
 const single=k==='axis',bars=k==='bars',values=old?.points.map(v=>v.map(num).join(' ')).join(' ; ')??(bars||k==='curve'?'1 2 ; 2 4 ; 3 3 ; 4 5':'');
 const o=old||Object.assign(make(k,0,0),{min:single?0:bars?0:-5,max:single?10:5,step:1,sub:single?2:1,low:bars?0:-3,high:bars?6:5,dy:1,grid:true,link:k==='curve',xlabel:'x',ylabel:'y'});
 const yn=['Oui','Non'];
 form(graphs[k],[['min','Début X',o.min,true],['max','Fin X',o.max,true],['step','Pas X',o.step,true],['sub','Subdivisions',o.sub,true],
 ...(single?[['orient','Orientation',o.a===-90?'Verticale':'Horizontale',['Horizontale','Verticale']]]:[['low','Début Y',o.low,true],['high','Fin Y',o.high,true],['dy','Pas Y',o.dy,true],['grid','Quadrillage',o.grid?'Oui':'Non',yn],['link','Relier les points',o.link?'Oui':'Non',yn],['xlabel','Axe X',o.xlabel],['ylabel','Axe Y',o.ylabel]]),
 ['format','Écriture',o.format,['Décimale','Fraction']],['labels','Graduations',o.labels,['Toutes','Une sur deux','Aucune']],['title','Titre',o.title||''],['values',single?'Abscisses séparées par ;':'Points x y séparés par ;',values]],v=>{
 if(!(v.max>v.min&&v.step>0&&Number.isInteger(v.sub)&&v.sub>0&&(v.max-v.min)*v.sub/v.step<=1200&&(single||v.high>v.low&&v.dy>0&&(v.high-v.low)/v.dy<=300)))return 'Vérifie les limites, le pas et le nombre de graduations.';
 const pts=v.values.split(';').filter(t=>t.trim()).map(t=>t.trim().replaceAll(',','.').split(/\s+/).map(Number));
 if(pts.some(a=>a.length!==(single?1:2)||!a.every(Number.isFinite)||a[0]<v.min||a[0]>v.max||!single&&(a[1]<v.low||a[1]>v.high)))return 'Vérifie les coordonnées et les limites des axes.';
 const vertical=v.orient==='Verticale',w=vertical?480:900,h=single?0:430;
 if(old)checkpoint();
 Object.assign(o,v,{w,h,a:vertical?-90:0,grid:v.grid==='Oui',link:v.link==='Oui',points:pts});
 if(!old){const [x,y]=center();o.x=x-(vertical?0:w/2);o.y=y+(vertical?w/2:-h/2);add(o)}else commit();
 say('Clique dans le graphique pour placer un point. Glisse le point pour le déplacer.')
 })
}

function change(fn){checkpoint();fn();commit()}
function goPage(i){book.index=cap(i,0,book.pages.length-1);zoom=1;tool('pen');tone=dark(pg())?'#ffffff':'#153b48';render();save()}
function newPage(p=blank()){checkpoint();book.pages.splice(book.index+1,0,p);goPage(book.index+1)}
function bounds(p){const b=p.bounds||{x:0,y:0,r:W,b:p.h};return {x:b.x,y:b.y,w:b.r-b.x,h:b.b-b.y}}
function serialize(p){
 const v=bounds(p);
 const raw='<svg xmlns="http://www.w3.org/2000/svg" width="'+v.w+'" height="'+v.h+'" viewBox="'+[v.x,v.y,v.w,v.h].join(' ')+'"><defs>'+defs+'</defs>'+bg(p)+p.items.filter(o=>!instrumentOf(o)).map(renderObject).join('')+'</svg>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(raw)
}
function pagesPanel(){
 modal.innerHTML='<h2>Mes pages</h2><div class="thumb">'+book.pages.map((p,i)=>'<button data-k="page'+i+'" aria-pressed="'+(i===book.index)+'"><img alt="" src="'+serialize(p)+'">Page '+(i+1)+'</button>').join('')+'</div><div class="row">'+B('earlier','← Déplacer')+B('later','Déplacer →')+B('duplicate','Dupliquer')+B('deletepage','Supprimer')+B('cancel','Fermer')+'</div>';modal.showModal()
}
async function placeImage(file,at=center()){
 if(!file?.type.startsWith('image/'))return say('Choisis une image.');
 const page=pg(),url=URL.createObjectURL(file);
 try{
 const img=new Image();img.src=url;await img.decode();
 if(page!==pg())return say('Reviens sur la page et réessaie.');
 const canvas=document.createElement('canvas'),s=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
 canvas.width=Math.max(1,img.naturalWidth*s);canvas.height=Math.max(1,img.naturalHeight*s);
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 const scale=Math.min(850/canvas.width,500/canvas.height,1.5),w=canvas.width*scale,h=canvas.height*scale;
 add({...make('image',at[0]-w/2,at[1]-h/2),src:canvas.toDataURL('image/webp',.94),w,h,alpha:1});
 say('Vert pour la taille, orange pour pivoter. Bloque l’image pour écrire dessus.')
 }catch{say('Image illisible. Essaie un PNG ou un JPEG.')}finally{URL.revokeObjectURL(url)}
}
$('file').onchange=e=>{if(e.target.files[0])placeImage(e.target.files[0]);e.target.value=''};
document.addEventListener('paste',e=>{if(!modal.open&&e.clipboardData.files[0]){e.preventDefault();placeImage(e.clipboardData.files[0])}});
document.ondragover=e=>{e.preventDefault();$('drop').hidden=false};
document.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true};
document.ondrop=e=>{e.preventDefault();$('drop').hidden=true;placeImage(e.dataTransfer.files[0],at(e))};
window.importSheet=(src,h,id,exclusive=false)=>{
 if(!loaded||(boardCloudContext()?.db&&!boardCloudReady))return setTimeout(()=>window.importSheet(src,h,id,exclusive),80);
 const found=book.pages.findIndex(p=>p.pdfKey===id);
 if(found>=0)return goPage(found);
 if(exclusive){checkpoint();book.pages=[{...blank(),source:src,h,pdfKey:id}];book.index=0;goPage(0)}else newPage({...blank(),source:src,h,pdfKey:id});say('Copie de la page · écris directement sur la fiche.')
};
function setZoom(v,anchor){const before=viewport(),f=anchor||[.5,.5],point=[before.x+before.w*f[0],before.y+before.h*f[1]];zoom=cap(v,.15,8);const after=viewport();camera().x=point[0]-after.w*f[0];camera().y=point[1]-after.h*f[1];render();rememberCamera()}
function inkMenu(b){
 popup(b,'<small>Couleur du tracé</small><div class="row">'+['#153b48','#1555b9','#d42b3d','#008761','#743cc7','#efa415','#ffffff'].map(c=>'<button class="swatch" aria-label="'+c+'" style="background:'+c+'" aria-pressed="'+(tone===c)+'" data-k="'+c+'"></button>').join('')+'</div><div class="row">'+[2,4,7,12].map(n=>B('size'+n,n+' px')).join('')+B('dash',dash?'Continu':'Pointillé')+'</div><div class="row">'+[25,50,75,100].map(n=>B('alpha'+n,n+' %')).join('')+'</div>')
}
function menu(b,map){popup(b,'<div class="grid">'+Object.entries(map).map(([k,t])=>B(k,t,icons[k]?k:'')).join('')+'</div>')}
function command(k,b){
 pop.hidden=true;
 if(k==='cancel')return modal.close();
 if(k==='pages')return pagesPanel();
 if(k.startsWith('page')){modal.close();return goPage(+k.slice(4))}
 if(['earlier','later','duplicate','deletepage'].includes(k)){
  const i=book.index;modal.close();
  if(k==='duplicate')return newPage({...copy(pg()),pdfKey:null});
  if(k==='deletepage'){if(confirm('Supprimer cette page ?')){checkpoint();book.pages.splice(i,1);if(!book.pages.length)book.pages.push(blank());goPage(i)}return}
  let j=cap(i+(k==='earlier'?-1:1),0,book.pages.length-1);
  checkpoint();book.pages.splice(j,0,...book.pages.splice(i,1));goPage(j);return pagesPanel()
 }
 if(k==='blank')return newPage();
 if(k==='next'||k==='prev')return goPage(book.index+(k==='next'?1:-1));
 if(k==='undo'||k==='redo'){
  const [a,b]=k==='undo'?[undo,redo]:[redo,undo];if(!a.length)return;
  b.push(copy(book));book=a.pop();selected=-1;poly=null;commit();return
 }
 if(k==='home'){camera().x=0;camera().y=0;zoom=1;render();rememberCamera();return}
 if(k==='calculator')return window.toggleZenCalculator?.();
 if(k==='fit'||k==='in'||k==='out')return setZoom(k==='fit'?1:zoom+(k==='in'?.25:-.25));
 if(k==='full')return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>say('Utilise le plein écran du navigateur.'));
 if(k==='ink')return inkMenu(b);
 if(k==='bg')return menu(b,Object.fromEntries(['Blanc','Noir','Vert','Petits carreaux','Grands carreaux','Millimétré','Pointillé','Ligné','Sur mesure'].map(x=>['bg'+x,x])));
 if(k.startsWith('bg')){
  let bg=k.slice(2),step=40;if(bg==='Sur mesure'){step=cap(+prompt('Espacement en unités du tableau',40)||40,8,200)}
  if(pg().source)return say('Le fond de cette page est un PDF. Ajoute une page blanche.');
  return change(()=>{Object.assign(pg(),{bg,step});tone=dark(pg())?'#ffffff':'#153b48'})
 }
 if(k==='more')return menu(b,{pages:'Mes pages',hide:hideInk?'Afficher les tracés':'Masquer les tracés',clear:'Effacer la page',export:'Exporter en PDF',bird:'Zéko · '+zeko,help:'Aide'});
 if(k==='bird')return menu(b,{quiet:'Discret',assist:'Assistant',off:'Masqué'});
 if(['quiet','assist','off'].includes(k)){zeko=b.textContent;document.querySelector('#mascot').hidden=zeko==='Masqué';refresh();return}
 if(k==='help'){modal.innerHTML='<h2>Le tableau</h2><p>Déplace un instrument par son corps et fais-le pivoter avec la poignée orange. Trace en glissant sur le bord gradué.</p><p>Sur le compas, déplace la pointe verte à gauche, ajuste le rayon avec la seconde poignée verte et tire la pointe orange pour tracer un arc.</p><p>Utilise Sélection pour modifier un tracé. Glisse une image ou colle-la avec Ctrl ou Cmd + V.</p><p>P stylo · G gomme · R règle · E équerre · C compas · A rapporteur · T texte · Espace pour déplacer la page · Échap pour désélectionner.</p>'+B('cancel','Fermer');return modal.showModal()}
 if(k==='export')return exportPDF();
 if(k==='hide'){hideInk=!hideInk;selected=-1;render();return}
 if(k==='clear'){if(confirm('Effacer tous les tracés et objets de cette page ?'))change(()=>{pg().items=[];selected=-1});return}
 if(k==='shapes')return menu(b,shapes);
 if(k==='geo')return menu(b,geo);
 if(k==='graphs')return menu(b,graphs);
 if(k in geo)return deploy(k);
 if(k in graphs)return graphForm(k);
 if(k==='image')return $('file').click();
 if(k==='erase')return menu(b,{rub:'Gomme fine',eraseall:'Objet entier'});
 if(k==='eraseall'||k==='rub'){tool('erase');sheet.dataset.eraser=k;return}
 if(k in shapes||k in tools){tool(k);if(k==='polygon')say('Place les sommets puis ferme le polygone.');return}
 if(k==='endpoly'&&poly?.pts.length>=3){const p=poly;poly=null;return add(p)}
 if(k==='close')return tool('select');
 const o=obj();
 if(k.startsWith('#')||k.startsWith('size')||k.startsWith('alpha')||k==='dash'){
  let field,v;
  if(k[0]==='#'){field='color';v=tone=k}
  if(k.startsWith('size')){field='size';v=weight=+k.slice(4)}
  if(k.startsWith('alpha')){field='alpha';v=alpha=+k.slice(5)/100}
  if(k==='dash'){field='dash';v=dash=!dash}
  if(o&&!o.lock&&!instrumentOf(o))change(()=>o[field]=v);else render();return
 }
 if(!o)return;
 if(k==='editgraph')return graphForm(o.type,o);
 if(['length','rotate','mark','radius','edit'].includes(k)){
  const [field,label,min,max]=({length:['len','Longueur en cm',5,30],rotate:['a','Rotation en degrés',-360,360],mark:['mark','Angle depuis le zéro de droite',0,180],radius:['radius','Rayon en cm',.5,15],edit:o.type==='angle'?['deg','Angle en degrés',1,180]:['label','Texte']})[k];
  return form(label,[[field,label,field==='radius'?o.radius/unit:o[field]??0,field!=='label']],v=>{
   if(v[field]<min||v[field]>max)return 'Choisis une valeur entre '+min+' et '+max;
   change(()=>o[field]=field==='radius'?v[field]*unit:field==='len'?Math.round(v[field]):v[field])
  })
 }
 if(k==='round')return add({...make('circle',o.x,o.y),r:o.radius});
 if(k==='slide'&&!o.slide&&!items().some(t=>t.type==='rule'))return say('Sors d’abord la règle.');
 change(()=>{
  if(k==='remove'){items().splice(selected,1);selected=-1}
  if(k==='copy'){items().push({...copy(o),x:o.x+24,y:o.y+24,lock:false});selected=items().length-1}
  if(k==='scales')o.scaleLine=((o.scaleLine||0)+1)%3;
  if(k==='slope')o.ang=o.ang===45?30:45;
  if(k==='code')o.code=((o.code||0)+1)%4;
  if(k==='delpt')o.points.pop();
  if(['lock','flip','measure','coords','center','slide'].includes(k))o[k]=!o[k];
  if(o.slide&&k==='slide'){const ruler=items().find(t=>t.type==='rule');o.a=ruler.a;[o.x,o.y]=world(ruler,[80,o.flip?86:0])}
 })
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b&&!drag)command(b.dataset.k,b)});
$('fold').onclick=()=>{$('fold').textContent=dock.classList.toggle('folded')?'⌃':'⌄';pop.hidden=true};
$('handle').onpointerdown=e=>{
 const r=dock.getBoundingClientRect(),a=$('stage').getBoundingClientRect();
 const el=e.currentTarget;el.setPointerCapture(e.pointerId);
 el.onpointermove=v=>Object.assign(dock.style,{transform:'none',bottom:'auto',left:cap(r.left+v.clientX-e.clientX,0,a.width-r.width)+'px',top:cap(r.top-a.top+v.clientY-e.clientY,0,a.height-r.height)+'px'});
 el.onpointerup=()=>el.onpointermove=null
};

function at(e){
 const r=sheet.getBoundingClientRect(),v=viewport();return [v.x+(e.clientX-r.left)*v.w/r.width,v.y+(e.clientY-r.top)*v.h/r.height]
}
const local=(o,[x,y])=>turn([(x-o.x)/o.z,(y-o.y)/o.z],-o.a);
const world=(o,p)=>turn(p,o.a).map((v,i)=>v*o.z+(i?o.y:o.x));
const bearing=(o,[x,y])=>Math.atan2(y-o.y,x-o.x)/rad;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function project(o,edge,p){
 const [x,y,a,b]=edge,[u,v]=local(o,p),dx=a-x,dy=b-y;
 const t=cap(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy),0,1);
 return world(o,[x+t*dx,y+t*dy])
}
function setPoint(o,i,p){
 const [x,y]=local(o,p);
 const a=o.min+cap(Math.round(x/o.w*(o.max-o.min)*o.sub/o.step)*o.step/o.sub,0,o.max-o.min);
 const b=o.low+cap(Math.round((1-y/o.h)*(o.high-o.low)/o.dy)*o.dy,0,o.high-o.low);
 o.points[i]=o.type==='axis'?[a]:[a,b]
}
function erase(e){
 const p=at(e),hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-i]');
 if(!hit)return;
 const i=+hit.dataset.i,o=items()[i];if(!o||o.lock)return;
 if(sheet.dataset.eraser==='rub'&&['pen','high'].includes(o.type)){
  const chunks=[[]];for(const v of o.pts){if(distance(world(o,v),p)<16)chunks.push([]);else chunks.at(-1).push(v)}
  items().splice(i,1,...chunks.filter(c=>c.length).map(pts=>({...o,pts})))
 }else items().splice(i,1);
 refresh()
}
function begin(e,kind,params={}){
 sheet.setPointerCapture(e.pointerId);
 drag={kind,id:e.pointerId,start:at(e),...params}
}
function startStroke(e,k,p,extra={}){
 checkpoint();
 const o={...make(k,...p),r:0,...extra};items().push(o);
 if(k==='pen'||k==='high'){o.pts=[[0,0]];if(k==='high'){o.color=tone==='#153b48'?'#ffcd00':tone;o.size=Math.max(22,weight*5);o.alpha=.35}}
 selected=-1;begin(e,'stroke',{o,...extra.dragData});delete o.dragData;refresh()
}
sheet.onpointerdown=e=>{
 if(!e.isPrimary||drag||e.button>1||modal.open)return;
 e.preventDefault();pop.hidden=true;
 const p=at(e),[x,y]=p,t=e.target,el=t.closest('[data-i]'),i=el?+el.dataset.i:-1,o=items()[i],grip=t.closest('[data-grip]')?.dataset.grip;
 if(space||mode==='pan'||e.button===1)return begin(e,'pan',{cx:camera().x,cy:camera().y,scale:viewport().w/scrollBox.clientWidth,x:e.clientX,y:e.clientY});
 if(mode==='laser'){begin(e,'laser');return laser(p)}
 if(hideInk){hideInk=false;render()}
 if(mode==='erase'){checkpoint();begin(e,'erase');return erase(e)}
 if(t.dataset.edge&&['select','line','pen'].includes(mode)){
  const edge=t.dataset.edge.split(',').map(Number);
  return startStroke(e,'line',project(o,edge,p),{dragData:{edge,guide:o}})
 }
 if(mode==='select'||instrumentOf(o)&&grip){
  selected=i;
  if(!o){render();return}
  if(grip==='trace'){
   checkpoint();const arcObj={...make('arc',o.x,o.y),r:o.radius,start:o.a,end:o.a};
   items().splice(i,0,arcObj);selected=i+1;begin(e,'trace',{o,arcObj,angle:o.a});return
  }
  if(o.lock){render();return}
  checkpoint();
  let kind=grip||'move',index;
  if(isGraph(o)&&!grip){
   if(t.dataset.dot!=null){index=+t.dataset.dot;kind='dot'}
   else {kind='plot';index=o.points.length}
  }
  begin(e,kind,{o,base:copy(o),angle:bearing(o,p),index});render();return
 }
 if(['text','point','angle'].includes(mode)){
  const k=mode;return form(shapes[k]||tools[k],k==='angle'?[['deg','Mesure en degrés',45,true]]:[['label',k==='point'?'Nom du point':'Texte',k==='point'?'A':''],['font','Taille',32,true]],v=>{
   if(k==='angle'&&(v.deg<=0||v.deg>180))return 'Entre 0 et 180°';
   if(k!=='angle'&&!v.label.trim())return 'Écris un texte.';
   add({...make(k,x,y),...v,font:cap(v.font||22,10,160)})
  })
 }
 if(mode==='right')return add(make('right',x,y));
 if(mode==='polygon'){
  if(!poly)poly={...make('polygon',0,0),pts:[]};
  if(poly.pts.length>2&&distance(p,poly.pts[0])<15)return command('endpoly');
  poly.pts.push(p);$('effects').innerHTML=path('M'+poly.pts.join('L'),tone,weight)+dot(...p,6,tone);properties();return
 }
 startStroke(e,mode,p)
};
function laser(p){
 const trail=document.createElementNS('http://www.w3.org/2000/svg','circle');
 for(const [k,v]of Object.entries({cx:p[0],cy:p[1],r:10,fill:'#fd3f32',stroke:'#ffb98a','stroke-width':5}))trail.setAttribute(k,v);
 $('effects').append(trail);trail.animate([{opacity:1},{opacity:0}],{duration:420,fill:'forwards'}).onfinish=()=>trail.remove();
 if(zeko==='Assistant'){$('effects').querySelector('image')?.remove();$('effects').insertAdjacentHTML('beforeend','<image href="ara.webp" x="'+p[0]+'" y="'+(p[1]-76)+'" width="100" height="82"/>')}
}
sheet.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const {kind,o,start,base,edge,guide,index}=drag;
 let p=at(e),dx=p[0]-start[0],dy=p[1]-start[1];
 if(kind==='pan'){camera().x=drag.cx+(drag.x-e.clientX)*drag.scale;camera().y=drag.cy+(drag.y-e.clientY)*drag.scale;aim();return}
 if(kind==='laser')return laser(p);
 if(kind==='erase')return erase(e);
 if(kind==='stroke'){
  if(edge)p=project(guide,edge,p);
  o.w=p[0]-o.x;o.h=p[1]-o.y;
  if(o.pts){
   const last=o.pts.at(-1),d=Math.hypot(last[0]-o.w,last[1]-o.h);
   if(d<1.6)return;
   for(let j=1;j<d/6;j++)o.pts.push([last[0]+(o.w-last[0])*j*6/d,last[1]+(o.h-last[1])*j*6/d]);
   o.pts.push([o.w,o.h]);
  }
  if(o.type==='circle')o.r=Math.hypot(o.w,o.h);
  if(o.type==='square')o.h=Math.abs(o.w)*(o.h<0?-1:1);
  if(e.shiftKey&&['arrow','line'].includes(o.type)&&!edge)[o.w,o.h]=polar(Math.hypot(o.w,o.h),Math.round(bearing(o,p)/15)*15);
  if(work.lastElementChild)work.lastElementChild.innerHTML=shape(o);
  return
 }
 if(kind==='trace'){
  const a=bearing(o,p);o.a+=(a-drag.angle+540)%360-180;drag.angle=a;
  drag.arcObj.end=cap(o.a,drag.arcObj.start-359.99,drag.arcObj.start+359.99)
 }
 if(kind==='turn'){o.a=+(base.a+bearing(o,p)-drag.angle).toFixed(1);if(e.shiftKey)o.a=Math.round(o.a/15)*15}
 if(kind==='radius')o.radius=cap(Math.round(distance([o.x,o.y],p)/4)*4,20,600);
 if(kind==='grow')o.z=cap(base.z*distance([o.x,o.y],p)/Math.max(1,distance([o.x,o.y],start)),.08,10);
 if(kind==='move'||kind==='plot'&&distance(p,start)>6){
  if(o.slide)[dx,dy]=polar(dx*Math.cos(o.a*rad)+dy*Math.sin(o.a*rad),o.a);
  o.x=base.x+dx;o.y=base.y+dy
 }
 if(kind==='dot')setPoint(o,index,p);
 refresh()
};
function finish(e){
 if(!drag||drag.id!==e.pointerId)return;
 const {kind,o,start,index}=drag;
 if(kind==='plot'&&distance(start,at(e))<=6)setPoint(o,index,at(e));
 if(kind==='stroke'&&o.type==='frame'){selected=items().length-1;mode='select'}
 if(kind==='stroke'&&o.type==='circle')o.r||=1;
 drag=null;
 if(kind==='laser'||kind==='pan'){$('effects').innerHTML='';if(kind==='pan')rememberCamera();return}
 commit()
}
sheet.onpointerup=finish;sheet.onpointercancel=finish;sheet.onlostpointercapture=finish;
document.onkeydown=e=>{
 if(modal.open||e.target.matches('input,select')||e.target.closest('#calculator')||drag)return;
 const k=e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){if(k==='z'){e.preventDefault();command(e.shiftKey?'redo':'undo')}return}
 if(k===' '){e.preventDefault();space=true;return}
 if(k==='escape'){pop.hidden=true;return tool('select')}
 if(k==='delete'&&obj())return command('remove');
 const t={p:'pen',g:'eraseall',r:'rule',e:'squareTool',c:'compass',a:'pro',t:'text'}[k];if(t)command(t)
};
document.onkeyup=e=>{if(e.key===' ')space=false};
window.onblur=()=>space=false;
sheet.addEventListener('wheel',e=>{e.preventDefault();const r=sheet.getBoundingClientRect();if(e.ctrlKey||e.metaKey)setZoom(zoom*Math.exp(-e.deltaY*.002),[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]);else{const scale=viewport().w/r.width,m=e.deltaMode===1?20:e.deltaMode===2?r.height:1;camera().x+=(e.shiftKey?e.deltaY:e.deltaX)*m*scale;camera().y+=(e.shiftKey?0:e.deltaY)*m*scale;aim();rememberCamera()}},{passive:false});
new ResizeObserver(()=>{resize();pop.hidden=true;dock.style.cssText=''}).observe($('stage'));
start();


// One JPEG per page keeps the PDF independent of fonts installed on the classroom PC.
async function exportPDF(){
 const list=copy(book.pages),parts=[],offsets=[0];let offset=0;
 const bytes=s=>new TextEncoder().encode(s);
 function push(v){if(typeof v==='string')v=bytes(v);parts.push(v);offset+=v.length}
 function head(i){offsets[i]=offset;push(i+' 0 obj\n')}
 try{
 push('%PDF-1.4\n');head(1);push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
 head(2);push('<< /Type /Pages /Count '+list.length+' /Kids ['+list.map((_,i)=>3+3*i+' 0 R').join(' ')+'] >>\nendobj\n');
 for(const [j,p]of list.entries()){
  say('Export · page '+(j+1)+' / '+list.length);
  const img=new Image();img.src=serialize(p);await img.decode();
  const v=bounds(p),canvas=document.createElement('canvas'),s=Math.min(1.6,4000/Math.max(v.w,v.h));
  canvas.width=Math.max(1,Math.round(v.w*s));canvas.height=Math.max(1,Math.round(v.h*s));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  const jpg=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.95));
  const i=3+3*j,h=Math.round(840*v.h/v.w),draw='q 840 0 0 '+h+' 0 0 cm /P Do Q\n';
  head(i);push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 840 '+h+'] /Resources << /XObject << /P '+(i+2)+' 0 R >> >> /Contents '+(i+1)+' 0 R >>\nendobj\n');
  head(i+1);push('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n');
  head(i+2);push('<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Width '+canvas.width+' /Height '+canvas.height+' /Filter /DCTDecode /Length '+jpg.size+' >>\nstream\n');
  push(new Uint8Array(await jpg.arrayBuffer()));push('\nendstream\nendobj\n')
 }
 const x=offset;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 offsets.slice(1).forEach(n=>push((''+n).padStart(10,'0')+' 00000 n \n'));
 push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:'application/pdf'}));a.download='Tableau-ZenQuest.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);say('PDF prêt')
 }catch{say('Export indisponible. Tes pages restent dans le tableau.')}
}

async function loadBoardCloud(){
 const context=boardCloudContext();if(!context?.db||!context.user)return;
 try{
  const {data,error}=await context.db.from('zenquest_whiteboards').select('payload').eq('owner_id',context.user).eq('scope',scope).maybeSingle();
  if(error)throw error;
  if(data?.payload&&!undo.length&&(data.payload.modifiedAt||0)>=(book.modifiedAt||0)){book=data.payload;selected=-1;render();const t=db?.transaction('boards','readwrite');t?.objectStore('boards').put(book,scope)}
  boardCloudReady=true;if(!data||undo.length)saveBoardCloud();
 }catch{say('Sauvegarde Supabase indisponible. Copie locale conservée.');boardCloudReady=true}
}
function saveBoardCloud(){
 const context=boardCloudContext();if(!context?.db||!context.user)return boardCloudTask;
 const payload=structuredClone(book),key=scope;
 boardCloudTask=boardCloudTask.catch(()=>{}).then(async()=>{
  const {error}=await context.db.from('zenquest_whiteboards').upsert({owner_id:context.user,scope:key,payload,updated_at:new Date().toISOString()});
  if(error){say('Sauvegarde Supabase non confirmée. Copie locale conservée.');throw error}
 });
 boardCloudTask.catch(()=>{});return boardCloudTask;
}
window.flushWhiteboard=()=>saveBoardCloud();
