(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const avatars=window.MADGameAvatars;
 const chosenAvatar=avatars.picker($('avatars'));
 const audio=window.MADGameAudio?.mount($('sound'));
 const {checkAnswer}=window.MADGameAnswer;
 const {scoreForAnswer}=window.MADGameScoring;
 const families={mixto:'Todas las temáticas',calculo:'Cálculo con estrategia',jeroglificos:'Jeroglíficos',tableros:'Tableros numéricos',logica:'Patrones y lógica'};
 const levels=['','Inicial','Avanzado'];
 const formatNumber=new Intl.NumberFormat('es-ES');
 const formatDate=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'});
 const sessionKey='mad-acertijos-sesion';
 const historyPrefix='mad-acertijos-resultado-';
 const currentHistory=new Map();
 const socket=typeof io==='function'?io('/acertijos',{tryAllTransports:true,timeout:12000}):null;
 let state=null,session=null,practice=null,online=false,busy=false,settingsMode;
 let clockEnd=0,lastQuestion='',lastPhase='';
 try{session=JSON.parse(sessionStorage.getItem(sessionKey));}catch{}

 const invited=new URLSearchParams(location.search).get('sala');
 if(/^\d{6}$/.test(invited??''))$('room-code').value=invited;

 function message(id,text='',kind=''){
  $(id).textContent=text;
  $(id).dataset.kind=kind;
 }

 function remember(value){
  session=value;
  try{
   if(value)sessionStorage.setItem(sessionKey,JSON.stringify(value));
   else sessionStorage.removeItem(sessionKey);
  }catch{}
 }

 function node(tag,text,className){
  const element=document.createElement(tag);
  if(className)element.className=className;
  if(text!==undefined)element.textContent=text;
  return element;
 }

 function controls(){
  for(const id of ['create','join','next','reveal','finish'])$(id).disabled=busy||(!online&&!practice);
  $('practice').disabled=busy;
  $('save-settings').disabled=busy||(settingsMode==='host'&&!online);
  $('send-answer').disabled=busy||(!practice&&(!online||clockEnd<=performance.now()));
 }

 function updateClock(){
  const show=state?.phase==='question'&&!practice;
  $('countdown').hidden=!show;
  if(!show)return;
  const seconds=Math.max(0,Math.ceil((clockEnd-performance.now())/1000));
  $('countdown').textContent=seconds+' s';
  $('countdown').dataset.urgent=seconds<=10;
  controls();
 }
 setInterval(updateClock,200);

 function call(event,data={}){
  if(!socket?.connected)return Promise.reject(Error('Espera a que se recupere la conexión.'));
  return socket.timeout(10000).emitWithAck(event,data).then(reply=>{
   if(!reply?.ok)throw Error(reply?.error||'No se pudo completar la acción.');
   return reply;
  },()=>{throw Error('El servidor tarda en responder. Vuelve a intentarlo.');});
 }

 async function action(target,run){
  if(busy)return;
  busy=true;
  message(target);
  controls();
  try{await run();}
  catch(error){message(target,error.message,'error');}
  finally{busy=false;controls();}
 }

 function showVisual(visual){
  const box=$('puzzle-visual');
  box.replaceChildren();
  if(!visual)return;
  if(visual.kind==='equations')box.append(...visual.rows.map(row=>node('p',row,'equation')));
  if(visual.kind==='sequence'){
   const sequence=node('div',undefined,'riddle-sequence');
   sequence.append(...visual.values.map(value=>node('span',value,'riddle-tile'+(value==='?'?' riddle-missing':''))));
   box.append(sequence);
  }
  if(visual.kind==='grid'){
   const table=node('table',undefined,'riddle-grid');
   table.setAttribute('aria-label','Tablero numérico. La interrogación es la casilla buscada.');
   for(const values of visual.rows){
    const row=table.insertRow();
    for(const value of values){
     const cell=row.insertCell();
     cell.textContent=value;
     if(value==='?')cell.classList.add('riddle-missing');
    }
   }
   box.append(table);
  }
  if(visual.kind==='triangle'){
   const [ab,bc,ca]=visual.sides;
   const triangle=node('div',undefined,'riddle-triangle');
   triangle.setAttribute('role','img');
   triangle.setAttribute('aria-label',`Triángulo A, B y C. A más B vale ${ab}, B más C vale ${bc}, C más A vale ${ca}.`);
   const labels=['A','B','C',ab,bc,ca];
   for(const [index,label] of labels.entries()){
    const item=node('span',label);
    item.dataset.position=String(index);
    item.setAttribute('aria-hidden','true');
    triangle.append(item);
   }
   box.append(triangle);
  }
  if(visual.kind==='bars'){
   const bars=node('div',undefined,'riddle-bars');
   bars.setAttribute('role','img');
   bars.setAttribute('aria-label','Total '+visual.total+'. Parte conocida '+visual.known+'. Parte buscada, interrogación.');
   const whole=node('div',visual.total,'riddle-bar-whole');
   const parts=node('div',undefined,'riddle-bar-parts');
   parts.append(node('span',visual.known,'riddle-bar-known'),node('span','?','riddle-bar-missing'));
   whole.setAttribute('aria-hidden','true');
   parts.setAttribute('aria-hidden','true');
   bars.append(whole,parts);
   box.append(bars);
  }
 }

 function showRanking(list,ranking,me){
  const rows=ranking.map(row=>{
   const item=node('li');
   if(me?.id===row.id)item.setAttribute('aria-current','true');
   item.append(node('span',row.rank+'.º','riddle-rank'),avatars.badge(row.avatar),
    node('strong',row.name,'riddle-competitor'),node('span',formatNumber.format(row.points)+' pts','riddle-points'));
   return item;
  });
  list.replaceChildren(...rows);
 }

 function results(){
  const saved=new Map(currentHistory);
  try{
   for(const key of Object.keys(localStorage)){
    if(!key.startsWith(historyPrefix))continue;
    try{
     const result=JSON.parse(localStorage.getItem(key));
     if(result?.id&&Number.isFinite(result.finishedAt)&&Array.isArray(result.ranking))saved.set(result.id,result);
    }catch{}
   }
  }catch{}
  return [...saved.values()].sort((a,b)=>b.finishedAt-a.finishedAt);
 }

 function saveResult(result){
  if(!result||currentHistory.has(result.id))return;
  currentHistory.set(result.id,result);
  try{localStorage.setItem(historyPrefix+result.id,JSON.stringify(result));}
  catch{message('game-message','No se pudo guardar en el navegador. Descarga el CSV desde el historial.','error');}
 }

 function renderHistory(id=$('history-select').value){
  const list=results();
  const select=$('history-select');
  select.replaceChildren(...list.map(result=>new Option(
   formatDate.format(result.finishedAt)+' · Sala '+result.code+' · '+families[result.config.family],result.id)));
  const selected=list.find(result=>result.id===id)??list[0];
  select.value=selected?.id??'';
  $('history-picker').hidden=!selected;
  $('history-empty').hidden=!!selected;
  $('history-csv').disabled=!selected?.ranking.length;
  showRanking($('history-ranking'),selected?.ranking??[]);
 }

 function openHistory(){
  renderHistory(state?.result?.id);
  $('history').showModal();
 }
 $('history-entry').addEventListener('click',openHistory);
 $('history-host').addEventListener('click',openHistory);
 $('history-close').addEventListener('click',()=>$('history').close());
 $('history-select').addEventListener('change',()=>renderHistory());
 $('history-csv').addEventListener('click',()=>{
  const result=results().find(row=>row.id===$('history-select').value);
  if(!result)return;
  const csvCell=value=>'"'+String(value??'').replace(/"/g,'""')+'"';
  const lines=[['Fecha','Sala','Temática','Nivel','Rondas jugadas','Puesto','Participante','Aciertos','Puntos']];
  for(const row of result.ranking){
   const safeName=/^[=+@-]/.test(row.name)?"'"+row.name:row.name;
   lines.push([formatDate.format(result.finishedAt),result.code,families[result.config.family],
    levels[result.config.level],result.played,row.rank,safeName,row.correct,row.points]);
  }
  const csv='\uFEFF'+lines.map(line=>line.map(csvCell).join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=node('a');
  link.href=url;
  link.download='acertijos-'+result.code+'.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 });

 function resetView(text=''){
  state=null;
  practice=null;
  lastQuestion='';
  lastPhase='';
  remember(null);
  $('share-link').hidden=true;
  message('game-message');
  message('entry-message',text);
  render();
 }

 function render(){
  $('entry').hidden=!!state;
  $('game').hidden=!state;
  controls();
  if(!state)return;

  const {role,phase,question,config,me}=state;
  const host=role==='host';
  const solo=role==='practice';
  const currentQuestion=phase==='question'||phase==='reveal';
  const firstView=lastPhase!==phase||lastQuestion!==(state.code??'solo')+':'+state.index;
  $('game-title').textContent=solo?'Entrenamiento individual':'Concurso de acertijos';
  const roundText=phase==='lobby'?'En espera':phase==='finished'?'Clasificación final':'Pregunta '+(state.index+1)+' de '+config.length;
  $('game-caption').textContent=(state.code?'Sala '+state.code+' · ':'')+levels[config.level]+' · '+roundText;
  $('share').hidden=!host||phase!=='lobby';
  $('history-host').hidden=!host;
  $('leave').textContent=host?'Cerrar sala':'Salir';
  $('puzzle-family').textContent=currentQuestion?(families[question.family]??''):'';
  $('next').hidden=!(host&&phase==='lobby')&&!((host||solo)&&phase==='reveal');
  $('next').textContent=phase==='lobby'?'Empezar concurso':state.index+1===config.length?'Ver resultados':'Siguiente acertijo';
  $('reveal').hidden=!host||phase!=='question';
  $('finish').hidden=!host||phase!=='reveal'||state.index+1===config.length;
  $('hint').hidden=!solo||phase!=='question'||practice.hintShown;
  $('hint-text').hidden=!solo||phase!=='question'||!practice.hintShown;
  $('hint-text').textContent=solo&&currentQuestion?question.tip:'';
  $('answer-form').hidden=host||phase!=='question'||state.submitted;

  if(firstView){
   $('answer').value='';
   showVisual(currentQuestion?question.visual:null);
   $('puzzle-title').textContent=currentQuestion?question.title:phase==='lobby'?'Sala de espera':solo?'Práctica completada':'Concurso finalizado';
   if(lastPhase&&phase==='question')audio?.play('operation');
   if(phase==='finished')audio?.play('victory');
   $('puzzle-title').focus({preventScroll:true});
  }
  $('puzzle-text').textContent=phase==='lobby'?(host?'Comparte el código y comienza cuando esté la clase.':'La primera pregunta aparecerá cuando el profesor dé la salida.'):
   phase==='finished'?(solo?`Has acertado ${me.correct} de ${config.length} y has conseguido ${formatNumber.format(me.points)} puntos.`:
    host?'Puedes consultar y descargar esta clasificación desde el historial.':`Has quedado en el puesto ${me.rank} con ${formatNumber.format(me.points)} puntos.`):
   phase==='question'&&state.submitted?'Respuesta registrada. Espera la solución de la clase.':question.text;
  $('solution').hidden=phase!=='reveal';
  if(phase==='reveal'){
   const {solution,answer}=state;
   const value=solution.d===1?String(solution.n):solution.n+'/'+solution.d;
   const prefix=answer?(answer.correct?'¡Correcto! +'+formatNumber.format(answer.points)+' puntos. ':'Tu respuesta no encaja. '):'';
   $('solution').textContent=prefix+'Solución · '+value+'. '+solution.explanation;
  }
  $('ranking-title').textContent=solo?'Tu puntuación':'Clasificación';
  $('ranking-caption').textContent=solo?`${me.correct} aciertos · ${formatNumber.format(me.points)} puntos`:
   host&&phase==='question'?`${state.answered} de ${state.ranking.length} han respondido`:
   me?`Puesto ${me.rank} · ${me.correct} aciertos · ${formatNumber.format(me.points)} puntos`:'Cada acierto suma 1.000 puntos y hasta 30 más por rapidez.';
  showRanking($('ranking'),solo?[]:state.ranking,me);
  updateClock();
  lastQuestion=(state.code??'solo')+':'+state.index;
  lastPhase=phase;
 }

 function practiceRound(index){
  practice.hintShown=false;
  practice.started=performance.now();
  const finished=index>=practice.questions.length;
  state={role:'practice',config:practice.config,index,question:practice.questions[index],
   phase:finished?'finished':'question',me:{correct:practice.correct,points:practice.points}};
  render();
 }

 function openSettings(mode){
  settingsMode=mode;
  $('settings-title').textContent=mode==='practice'?'Prepara tu entrenamiento':'Configura el concurso';
  $('save-settings').textContent=mode==='practice'?'Empezar práctica':'Crear sala';
  message('settings-message');
  controls();
  $('settings').showModal();
 }

 $('create').addEventListener('click',()=>openSettings('host'));
 $('practice').addEventListener('click',()=>openSettings('practice'));
 $('cancel-settings').addEventListener('click',()=>$('settings').close());
 $('settings-form').addEventListener('submit',event=>{
  event.preventDefault();
  const config=Object.fromEntries(new FormData(event.currentTarget));
  action('settings-message',async()=>{
   if(settingsMode==='practice'){
    const response=await fetch('/api/acertijos/practica?'+new URLSearchParams(config));
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'No se pudo preparar la práctica.');
    practice={...data,correct:0,points:0};
    practiceRound(0);
   }else{
    const {code,key}=await call('create',config);
    remember({code,key});
   }
   $('settings').close();
  });
 });

 $('join-form').addEventListener('submit',event=>{
  event.preventDefault();
  action('entry-message',async()=>{
   const {code,key}=await call('join',{code:$('room-code').value.trim(),name:$('nickname').value,avatar:chosenAvatar()});
   remember({code,key});
  });
 });

 $('answer-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(state?.phase!=='question'||state.submitted)return;
  const value=$('answer').value;
  if(!practice){
   action('game-message',()=>call('answer',{index:state.index,value}));
   return;
  }
  const question=state.question;
  const correct=checkAnswer(question,value);
  if(correct===null){
   message('game-message','Escribe un número, un decimal o una fracción válida.','error');
   return;
  }
  const points=correct?scoreForAnswer(performance.now()-practice.started,practice.config.limit):0;
  practice.correct+=Number(correct);
  practice.points+=points;
  Object.assign(state,{phase:'reveal',solution:question,answer:{correct,points},me:{correct:practice.correct,points:practice.points}});
  message('game-message');
  render();
 });

 $('hint').addEventListener('click',()=>{
  practice.hintShown=true;
  render();
 });
 $('next').addEventListener('click',()=>{
  if(practice)practiceRound(state.index+1);
  else action('game-message',()=>call('next'));
 });
 $('reveal').addEventListener('click',()=>action('game-message',()=>call('reveal')));
 $('finish').addEventListener('click',()=>{
  if(confirm('¿Terminar el concurso y guardar la clasificación actual?'))action('game-message',()=>call('finish'));
 });
 $('leave').addEventListener('click',()=>{
  if(state?.role==='host'&&!confirm('¿Cerrar la sala para toda la clase?'))return;
  if(practice||!online)resetView();
  else action('game-message',async()=>{await call('leave');resetView();});
 });

 $('share').addEventListener('click',async()=>{
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('sala',state.code);
  try{
   await navigator.clipboard.writeText(url.href);
   message('game-message','Enlace copiado.','success');
  }catch{
   $('share-link').hidden=false;
   $('share-link').value=url.href;
   $('share-link').select();
  }
 });

 function connection(text,connected){
  online=connected;
  $('connection').textContent=text;
  $('connection').dataset.online=connected;
  controls();
 }

 if(socket){
  socket.on('connect',async()=>{
   connection('Servidor conectado',true);
   if(session){
    try{await call('resume',session);}
    catch(error){resetView(error.message);}
   }
  });
  socket.on('connect_error',()=>connection('Sin conexión con la sala. Reintentando…',false));
  socket.on('disconnect',()=>connection('Conexión perdida. Reconectando…',false));
  socket.on('state',value=>{
   if(practice)return;
   state=value;
   clockEnd=performance.now()+value.remaining;
   saveResult(value.result);
   render();
  });
  socket.on('closed',text=>resetView(text));
 }else connection('La conexión de las salas no está disponible.',false);
 render();
})();
