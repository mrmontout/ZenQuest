'use strict';
function zenCalculate(source){
 const s=source.replaceAll(',','.').replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replace(/\s/g,'');let i=0;
 function number(){if(s[i]==='+'){i++;return number()}if(s[i]==='-'){i++;return -number()}let v;
  if(s[i]==='('){i++;v=sum();if(s[i++]!==')')throw Error('Ferme la parenthèse')}
  else{const m=s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);if(!m)throw Error('Calcul incomplet');v=Number(m[0]);i+=m[0].length}
  while(s[i]==='%'){v/=100;i++}return v
 }
 function product(){let v=number();while(s[i]==='*'||s[i]==='/'){const op=s[i++],r=number();if(op==='/'&&r===0)throw Error('Division par zéro');v=op==='*'?v*r:v/r}return v}
 function sum(){let v=product();while(s[i]==='+'||s[i]==='-'){const op=s[i++],r=product();v=op==='+'?v+r:v-r}return v}
 if(!s||s.length>180)throw Error('Écris un calcul');const result=sum();if(i!==s.length||!Number.isFinite(result))throw Error('Calcul invalide');return Number(result.toPrecision(12))
}
(()=>{
 const panel=document.createElement('section');panel.id='calculator';panel.hidden=true;panel.setAttribute('aria-label','Mini calculatrice');
 panel.innerHTML='<div class="calc-head"><b>Calculatrice</b><button aria-label="Fermer la calculatrice" data-calc="close">✕</button></div><div class="calc-screen"><label>Calcul<input aria-label="Calcul" inputmode="decimal" autocomplete="off" placeholder="0"></label><output aria-live="polite">0</output></div><div class="calc-keys">'+['C','⌫','(',')','7','8','9','÷','4','5','6','×','1','2','3','−','0',',','%','+','±','='].map(t=>'<button data-calc="'+t+'" '+(t==='='?'class="calc-equal"':'')+'>'+t+'</button>').join('')+'</div><small>Clavier · Entrée pour calculer</small>';
 document.body.append(panel);const input=panel.querySelector('input'),out=panel.querySelector('output');let done=false;
 function calculate(){try{const result=zenCalculate(input.value);out.textContent=result.toLocaleString('fr-FR',{maximumSignificantDigits:12});input.value=String(result).replace('.',',');done=true}catch(e){out.textContent=e.message;done=false}}
 function append(key){if(done&&/^[0-9,(]$/.test(key))input.value='';done=false;input.setRangeText(key,input.selectionStart,input.selectionEnd,'end');input.focus()}
 panel.onclick=e=>{const key=e.target.closest('[data-calc]')?.dataset.calc;if(!key)return;if(key==='close'){panel.hidden=true;return}if(key==='=')return calculate();if(key==='C'){input.value='';out.textContent='0';done=false;input.focus();return}if(key==='⌫'){const a=input.selectionStart,b=input.selectionEnd;input.setRangeText('',a===b?Math.max(0,a-1):a,b,'end');done=false;input.focus();return}if(key==='±'){input.value=input.value.startsWith('-(')&&input.value.endsWith(')')?input.value.slice(2,-1):'-('+ (input.value||'0')+')';done=false;return}append(key)};
 input.oninput=()=>done=false;input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();calculate()}if(e.key==='Escape')panel.hidden=true};
 panel.addEventListener('keydown',e=>e.stopPropagation());
 const handle=panel.querySelector('.calc-head');handle.onpointerdown=e=>{if(e.target.closest('button'))return;const r=panel.getBoundingClientRect();handle.setPointerCapture(e.pointerId);e.preventDefault();handle.onpointermove=v=>{panel.style.left=Math.max(0,Math.min(innerWidth-r.width,r.left+v.clientX-e.clientX))+'px';panel.style.top=Math.max(0,Math.min(innerHeight-r.height,r.top+v.clientY-e.clientY))+'px';panel.style.right='auto';panel.style.bottom='auto'};handle.onpointerup=handle.onpointercancel=()=>handle.onpointermove=null};
 window.toggleZenCalculator=()=>{panel.hidden=!panel.hidden;if(!panel.hidden)input.focus()};
})();
