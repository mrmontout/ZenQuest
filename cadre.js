const zqFrame=(()=>{
 let active;
 function clear(){active?.dispose();active=null}
 function open(root,url){
  if(active?.url===url){active.sync();return}
  clear();active=reader(root,url)
 }
 function reader(root,url){
  let pdfBoard,annotation=false,annotationTask=0;
  let zoom=1,selected,visitor,focused,drawing=false,hidden=false,drag,task,dead=false,native=false,oldWidth=0;
  const colors=['#00b179','#ffbc00','#ed3045','#1783ff'];
  const labels=['Vert · Observer','Jaune · Consigne','Rouge · Attention','Bleu · Correction'];
  let ink=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const action=(id,label,html=label)=>'<button type="button" data-zf="'+id+'" title="'+label+'" aria-label="'+label+'">'+html+'</button>';
  root.className='zreader';
  root.innerHTML=`<div class="ztools">
   ${action('annotate','Outils du tableau','Outils du tableau')}
   ${action('draw','Encadrer','<i></i> Encadrer')}
   ${action('hide','Masquer les cadres','Masquer')}<span></span>
   ${action('back','Page précédente','‹')}<input type="number" aria-label="Page" min="1" value="1"><b>/ …</b>${action('next','Page suivante','›')}
   <span></span>${action('minus','Réduire','−')}${action('fit','Ajuster à la largeur','100 %')}${action('plus','Agrandir','+')}
   ${action('native','Changer de lecteur','Lecteur classique')}
  </div><div class="zroll" tabindex="0" aria-label="Pages du PDF"><div class="zpaper"></div></div>
  <div class="zpalette" hidden>${colors.map((c,i)=>action(i,labels[i],'<i style="background:'+c+'"></i>')).join('')}${action('focus','Focus')}${action('bird','Appeler Zéko','<img alt="" src="still.png">')}${action('remove','Supprimer','<svg viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>')}</div>
  <img class="zguest" hidden src="still.png" alt=""><div class="zhint" role="status">Ouverture du PDF…</div>`;
  const q=s=>root.querySelector(s),bar=q('.ztools'),roll=q('.zroll'),paper=q('.zpaper'),guest=q('.zguest'),menu=q('.zpalette'),hint=q('.zhint'),num=q('input'),pages=[];
  const btn=k=>q('[data-zf="'+k+'"]');
  let timer,paintTimer,raf,land;
  function tell(msg){clearTimeout(timer);hint.textContent=msg;hint.hidden=false;timer=setTimeout(()=>hint.hidden=true,2700)}
  function resetPage(p){p.rendering?.cancel();p.width=0;p.canvas.width=p.canvas.height=0;p.doc?.cleanup()}
  async function paint(p){
   if(!p.visible||dead||native||!p.el.clientWidth)return;
   try{
    const doc=p.doc??=await p.pdf.getPage(p.n);
    if(!p.visible||dead)return;
    const base=doc.getViewport({scale:1});
    const width=Math.round(Math.min(p.el.clientWidth*Math.min(devicePixelRatio,2),Math.sqrt(5000000*base.width/base.height)));
    if(width===p.width)return;
    p.rendering?.cancel();p.width=width;
    const viewport=doc.getViewport({scale:width/base.width});
    p.canvas.width=width;p.canvas.height=Math.round(viewport.height);
    p.rendering=doc.render({canvasContext:p.canvas.getContext('2d'),viewport});
    await p.rendering.promise;
   }catch(e){if(!dead&&e.name!=='RenderingCancelledException')tell('Lecture impossible. Essaie le lecteur classique.')}
  }
  const io=new IntersectionObserver(entries=>{
   for(const e of entries){
    const p=e.target.sheet;p.visible=e.isIntersecting;
    if(p.visible)paint(p);else resetPage(p)
   }
  },{root:roll,rootMargin:'350px 0px'});
  async function load(){
   try{
    const lib=await import('./lecteur/pdf.min.mjs');
    if(dead)return;
    const dir=new URL('lecteur/',document.baseURI).href;
    lib.GlobalWorkerOptions.workerSrc=dir+'pdf.worker.min.mjs';
    task=lib.getDocument({url,standardFontDataUrl:dir+'standard_fonts/',cMapUrl:dir+'cmaps/',cMapPacked:true,wasmUrl:dir+'wasm/',isEvalSupported:false});
    task.onPassword=()=>{task.destroy();fallback()};
    const pdf=await task.promise;
    if(dead)return;
    num.max=pdf.numPages;q('.ztools b').textContent='/ '+pdf.numPages;
    for(let n=1;n<=pdf.numPages&&!dead;n++){
     const doc=await pdf.getPage(n);if(dead)return;
     const view=doc.getViewport({scale:1}),el=document.createElement('div'),canvas=document.createElement('canvas');
     el.className='zsheet';el.style.aspectRatio=view.width+'/'+view.height;
     el.setAttribute('aria-label','Page '+n);el.append(canvas);paper.append(el);
     const p={el,canvas,n,pdf,doc};el.sheet=p;pages.push(p);io.observe(el);
     if(n===1){hint.hidden=true;layout()}
    }
   }catch{if(!dead)fallback()}
  }
  function fallback(){if(!native)switchReader();btn('native').disabled=true;tell('Document ouvert avec le lecteur classique.')}
  function switchReader(){
   native=!native;cancel();select(null);draw(false);root.classList.toggle('zclassic',native);hint.hidden=true;
   btn('native').textContent=native?'Revenir aux cadres':'Lecteur classique';
   if(native){const frame=document.createElement('iframe');frame.title='Document projeté';frame.src=url;root.append(frame)}
   else{q('iframe')?.remove();layout()}
   sync()
  }
  function layout(){
   if(!roll.clientWidth||native)return;
   const w=Math.round((roll.clientWidth-16)*zoom);
   if(w!==oldWidth){
    const ratio=oldWidth?w/oldWidth:1;
    const x=(roll.scrollLeft+roll.clientWidth/2)*ratio,y=(roll.scrollTop+roll.clientHeight/2)*ratio;
    paper.style.width=w+'px';oldWidth=w;
    roll.scrollLeft=x-roll.clientWidth/2;roll.scrollTop=y-roll.clientHeight/2;
    clearTimeout(paintTimer);paintTimer=setTimeout(()=>pages.forEach(p=>{if(p.visible)paint(p)}),100)
   }
   schedule()
  }
  const ro=new ResizeObserver(layout);ro.observe(roll);
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;sync()})}
  roll.addEventListener('scroll',schedule);
  function sync(fly=false){
   if(root.hidden||dead||annotation)return;
   const area=roll.getBoundingClientRect(),box=root.getBoundingClientRect();
   const corner=document.querySelector('.cornerbird');
   const r=visitor?.getBoundingClientRect();
   const show=!!r&&!native&&!hidden&&r.top>=area.top&&r.top<area.bottom&&r.right>area.left+25&&r.left<area.right-25;
   if(corner)corner.style.visibility=show?'hidden':'';
   if(show){
    const x=clamp(r.left+r.width*.73-41,0,box.width-82),below=r.top-area.top<48;
    const y=below?r.bottom-box.top-2:r.top-box.top-49;
    const start=guest.hidden?corner?.getBoundingClientRect():guest.getBoundingClientRect();
    guest.hidden=false;guest.style.left=x+'px';guest.style.top=y+'px';
    if(fly&&!reduced.matches){
     const dx=(start?.left??box.right)-box.left-x,dy=(start?.top??box.top)-box.top-y;
     guest.getAnimations().filter(a=>!a.animationName).forEach(a=>a.cancel());guest.src='ara.webp';
     guest.animate([{transform:'translate('+dx+'px,'+dy+'px) rotate(-12deg)'},{transform:'translate('+dx*.45+'px,'+(dy*.45-55)+'px) scale(1.45) rotate(9deg)',offset:.52},{transform:'translateY(4px) scale(.96)',offset:.92},{transform:'none'}],{duration:790,easing:'cubic-bezier(.27,.65,.38,1)'});
     clearTimeout(land);land=setTimeout(()=>guest.src='still.png',790)
    }
   }else guest.hidden=true;
   menu.hidden=true;
   if(selected&&!hidden&&!drag&&!native){
    const a=selected.getBoundingClientRect();
    if(a.bottom>area.top&&a.top<area.bottom&&a.left<area.right&&a.right>area.left){
     menu.hidden=false;
     menu.style.left=clamp(a.left+a.width/2-box.left-menu.offsetWidth/2,4,box.width-menu.offsetWidth-4)+'px';
     menu.style.top=clamp((a.bottom+100<area.bottom?a.bottom+(a.top-area.top<48?53:7):a.top-99)-box.top,area.top-box.top,box.height-menu.offsetHeight-3)+'px'
    }
   }
   if(!native&&document.activeElement!==num&&pages.length){
    const p=pages.find(p=>p.el.offsetTop+p.el.offsetHeight>roll.scrollTop+roll.clientHeight*.25)||pages.at(-1);
    num.value=p.n
   }
  }
  function draw(on){
   drawing=on;roll.classList.toggle('zdrawing',on);btn('draw').setAttribute('aria-pressed',on);
   if(on){hide(false);select(null);tell('Trace un cadre sur la page · Échap pour quitter')}
   else hint.hidden=true
  }
  function hide(flag){
   hidden=flag;roll.classList.toggle('zoff',flag);btn('hide').textContent=flag?'Afficher':'Masquer';btn('hide').title=flag?'Afficher les cadres':'Masquer les cadres';btn('hide').setAttribute('aria-label',flag?'Afficher les cadres':'Masquer les cadres');if(flag)select(null);sync()
  }
  function select(el,fly=false){
   selected?.classList.remove('zchosen');selected=el;
   if(el){
    el.classList.add('zchosen');visitor=el;
    if(focused&&focused!==el)focusBox(el);
    colors.forEach((v,i)=>btn(i).setAttribute('aria-pressed',el.dataset.ink==i));
    btn('focus').setAttribute('aria-pressed',focused===el)
   }
   sync(fly)
  }
  function focusBox(el){
   focused?.classList.remove('zspot');focused=el;focused?.classList.add('zspot');btn('focus').setAttribute('aria-pressed',!!el)
  }
  function remove(el){
   if(focused===el)focusBox(null);
   if(visitor===el){
    visitor=null;
    const dest=document.querySelector('.cornerbird');
    if(dest&&!guest.hidden&&!reduced.matches){
     const a=guest.getBoundingClientRect(),b=dest.getBoundingClientRect(),bird=guest.cloneNode();
     bird.src='ara.webp';Object.assign(bird.style,{position:'fixed',left:a.left+'px',top:a.top+'px',width:'82px',pointerEvents:'none',zIndex:12});
     document.body.append(bird);
     const dx=b.left-a.left,dy=b.top-a.top;
     const fly=bird.animate([{transform:'scaleX(-1)'},{transform:'translate('+dx*.45+'px,'+(dy*.65-54)+'px) scale(-1.35,1.35)'},{transform:'translate('+dx+'px,'+dy+'px) scale(-.7,.7)'}],{duration:630,easing:'ease-in-out'});
     fly.onfinish=()=>bird.remove()
    }
   }
   el.remove();select(null)
  }
  async function showAnnotation(p){
   if(!p){tell('Le PDF est encore en cours de chargement.');return}
   const ticket=++annotationTask;
   if(!pdfBoard){pdfBoard=document.createElement('iframe');pdfBoard.title='Outils sur le PDF';pdfBoard.style.cssText='border:0;min-height:0;flex:1';root.append(pdfBoard)}
   pdfBoard.hidden=false;pdfBoard.style.pointerEvents='none';tell('Préparation des outils…');
   const key=p.pdf.fingerprints[0]+'-'+p.n,scope=(window.zenBoardScope?.()||'projection')+'-pdf-'+key;
   const target='tableau.html?pdf=1&id='+encodeURIComponent(scope);
   try{
    if(pdfBoard.getAttribute('src')!==target&&pdfBoard.contentWindow?.flushWhiteboard)await pdfBoard.contentWindow.flushWhiteboard();
    const ready=pdfBoard.getAttribute('src')===target?Promise.resolve():new Promise(resolve=>{pdfBoard.onload=resolve;pdfBoard.src=target});
    const doc=p.doc??=await p.pdf.getPage(p.n),base=doc.getViewport({scale:1}),v=doc.getViewport({scale:Math.min(2200/base.width,3300/base.height)}),c=document.createElement('canvas');
    c.width=Math.round(v.width);c.height=Math.round(v.height);
    await doc.render({canvasContext:c.getContext('2d'),viewport:v}).promise;await ready;
    if(dead||!annotation||ticket!==annotationTask)return;
    pdfBoard.contentWindow.importSheet(c.toDataURL('image/png'),1400*base.height/base.width,key,true);pdfBoard.style.pointerEvents='';hint.hidden=true
   }catch{if(!dead)tell('Impossible de préparer les outils sur cette page.')}
  }
  function jump(n){const p=pages[clamp(n,1,pages.length)-1];if(p){num.value=p.n;roll.scrollTop=p.el.offsetTop-8;if(annotation)showAnnotation(p)}num.blur();schedule()}
  num.onchange=()=>jump(Number(num.value));
  num.onkeydown=e=>{if(e.key==='Enter')num.blur()};
  function command(e){
   const key=e.target.closest('button')?.dataset.zf;if(!key||drag)return;
   if(key==='native')return switchReader();
   if(key==='annotate'){annotation=!annotation;root.classList.toggle('zannotating',annotation);btn(key).textContent=annotation?'Fermer les outils':'Outils du tableau';btn(key).setAttribute('aria-pressed',annotation);if(annotation)showAnnotation(pages[+num.value-1]);else{annotationTask++;if(pdfBoard)pdfBoard.hidden=true;layout();schedule()}return}
   if(key==='draw')return draw(!drawing);
   if(key==='hide'){draw(false);return hide(!hidden)}
   if(key==='back'||key==='next')return jump(+num.value+(key==='next'?1:-1));
   if(['minus','plus','fit'].includes(key)){
    zoom=key==='fit'?1:clamp(zoom+(key==='plus'?.25:-.25),.5,4);
    btn('fit').textContent=Math.round(zoom*100)+' %';layout();return
   }
   if(!selected)return;
   if(key==='remove')return remove(selected);
   if(key==='bird')return sync(true);
   if(key==='focus'){focusBox(focused?null:selected);return}
   ink=+key;selected.dataset.ink=ink;selected.style.setProperty('--line',colors[ink]);select(selected)
  }
  bar.onclick=menu.onclick=command;
  const coords=(e,sheet)=>{
   const r=sheet.getBoundingClientRect();
   return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)]
  };
  function place(el,[x,y,w,h]){
   el.rect=[x,y,w,h];
   Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})
  }
  roll.onpointerdown=e=>{
   if(drag||!e.isPrimary||e.button!==0)return;
   const sheet=e.target.closest('.zsheet');if(!sheet)return;
   const [x,y]=coords(e,sheet);
   let el=e.target.closest('.zrect');
   if(drawing){
    el=document.createElement('div');el.className='zrect';el.dataset.ink=ink;el.style.setProperty('--line',colors[ink]);
    el.innerHTML=['nw','ne','se','sw'].map(d=>'<i data-edge="'+d+'"></i>').join('');
    sheet.append(el);place(el,[x,y,0,0]);hint.hidden=true
   }else if(!el){select(null);return}
   e.preventDefault();roll.setPointerCapture(e.pointerId);
   drag={el,sheet,id:e.pointerId,x,y,rect:el.rect,edge:e.target.dataset.edge,newBox:drawing};
   menu.hidden=true;
  };
  roll.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const {el,sheet,x,y,rect:[l,t,w,h],edge,newBox}=drag;
   const [u,v]=coords(e,sheet);
   if(newBox)place(el,[Math.min(x,u),Math.min(y,v),Math.abs(u-x),Math.abs(v-y)]);
   else if(!edge)place(el,[clamp(l+u-x,0,1-w),clamp(t+v-y,0,1-h),w,h]);
   else{
    const a=edge.includes('w')?l+w:l,b=edge.includes('n')?t+h:t;
    place(el,[Math.min(a,u),Math.min(b,v),Math.abs(u-a),Math.abs(v-b)])
   }
   schedule()
  };
  function cancel(){
   if(!drag)return;
   if(drag.newBox)drag.el.remove();else place(drag.el,drag.rect);
   drag=null;sync()
  }
  roll.onpointercancel=cancel;
  roll.onlostpointercapture=cancel;
  roll.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const {el,newBox}=drag;
   if(el.offsetWidth<24||el.offsetHeight<18){cancel();if(newBox)tell('Glisse pour dessiner un cadre plus grand.');return}
   drag=null;draw(false);select(el,true);
  };
  roll.ondblclick=e=>{const el=e.target.closest('.zrect');if(el)remove(el)};
  function keys(e){
   if(root.hidden||native||document.querySelector('dialog[open]'))return;
   if(e.key==='Escape'){
    e.stopImmediatePropagation();cancel();draw(false);select(null);focusBox(null)
   }else if(e.key==='Delete'&&selected&&!drag&&document.activeElement!==num)remove(selected)
  }
  document.addEventListener('keydown',keys,true);
  load();
  return {url,sync,dispose(){
   dead=true;ro.disconnect();io.disconnect();clearTimeout(timer);clearTimeout(land);clearTimeout(paintTimer);cancelAnimationFrame(raf);
   document.removeEventListener('keydown',keys,true);task?.destroy();root.replaceChildren()
  }}
 }
 return {open,clear}
})();
