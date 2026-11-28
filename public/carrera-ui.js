(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const settingsForm=$('settings-form');
 const settingsDialog=$('settings');
 const storageKey='mad-carrera-cerebros';
 const audio=window.MADGameAudio?.mount($('sound'));
 const avatars=window.MADGameAvatars;
 const chosenAvatar=avatars.picker($('avatars'));
 const levels=['','Fácil','Intermedio','Difícil'];
 const lanes=new Map();
 const choiceButtons=[...$('choice').querySelectorAll('button')];
 const fromLink=new URLSearchParams(location.search).get('sala');
 let session=null,state=null,busy=false,answerPending=false,retryUntil=0,retryTimer=null,studentLane=null;
 let questionKey='',podiumKey='',confettiTimer=null;
 let online=false;
 if(/^\d{6}$/.test(fromLink||''))$('room-code').value=fromLink;
 try{session=JSON.parse(sessionStorage.getItem(storageKey));}catch{}

 function message(id,text='',kind=''){
  const node=$(id);
  node.textContent=text;
  node.dataset.kind=kind;
 }
 function remember(value){
  session=value;
  try{
   if(value)sessionStorage.setItem(storageKey,JSON.stringify(value));
   else sessionStorage.removeItem(storageKey);
  }catch{}
 }

 const socket=typeof io==='function'?io('/carrera',{tryAllTransports:true,timeout:15000}):null;

 function controls(){
  for(const id of ['create','join','save-settings','again','finish'])$(id).disabled=!online||busy;
  $('start').disabled=!online||busy||!state?.players?.some(player=>player.connected);
  const blocked=!online||answerPending||Date.now()<retryUntil;
  for(const button of [$('send-answer'),...choiceButtons])button.disabled=blocked;
 }

 function connection(text,connected,retry=false){
  online=connected;
  $('connection').dataset.online=connected;
  $('connection').textContent=text;
  $('retry').hidden=!retry;
  controls();
 }

 function leaveView(text=''){
  remember(null);
  state=null;
  questionKey='';
  podiumKey='';
  clearTimeout(confettiTimer);
  document.querySelector('.race-confetti')?.remove();
  retryUntil=0;
  clearTimeout(retryTimer);
  retryTimer=null;
  answerPending=false;
  if(settingsDialog.open)settingsDialog.close();
  lanes.clear();
  $('lanes').replaceChildren();
  $('student-track').replaceChildren();
  studentLane=null;
  $('share-fallback').hidden=true;
  for(const id of ['teacher-message','student-message'])message(id);
  message('entry-message',text);
  render();
 }

 function call(event,data={}){
  if(!socket?.connected)return Promise.reject(Error('Conexión interrumpida. Espera a que se recupere.'));
  return socket.timeout(10000).emitWithAck(event,data).then(reply=>{
   if(!reply?.ok)throw Error(reply?.error||'No se pudo completar la acción.');
   return reply;
  },()=>{throw Error('El servidor tarda en responder. Vuelve a intentarlo.');});
 }

 async function action(event,data,target,onDone){
  if(busy)return;
  busy=true;
  controls();
  message(target);
  try{
   const reply=await call(event,data);
   onDone?.(reply);
  }catch(error){message(target,error.message,'error');}
  finally{busy=false;controls();}
 }

 function makeLane(tag){
  const item=document.createElement(tag);
  item.className='lane';
  item.innerHTML='<div class="lane-label"><span class="lane-name"></span><span class="lane-detail"></span></div>'+
   '<div class="track" role="progressbar" aria-valuemin="0"><div class="track-line">'+
   '<span class="track-fill" aria-hidden="true"></span><span class="runner game-avatar" aria-hidden="true"></span></div></div>'+
   '<span class="lane-progress" aria-hidden="true"></span>';
  return item;
 }

 function updateLane(item,{id,name,avatar,correct,place,left,connected},length){
  item.style.setProperty('--lane',`hsl(${Math.round(id*137.508)%360} 81% 69%)`);
  item.style.setProperty('--steps',String(length));
  item.style.setProperty('--position',(correct*100/length)+'%');
  item.querySelector('.lane-name').textContent=name;
  avatars.paint(item.querySelector('.runner'),avatar);
  item.querySelector('.lane-detail').textContent=place?`${place}.º en la meta`:left?'Ha salido':connected?'':'Sin conexión';
  item.querySelector('.lane-progress').textContent=correct+' / '+length;
  const track=item.querySelector('.track');
  track.setAttribute('aria-label','Aciertos de '+name);
  track.setAttribute('aria-valuemax',length);
  track.setAttribute('aria-valuenow',correct);
 }

 function renderTeacher(){
  const {phase,code,players,level,length,round,winner}=state;
  $('teacher-code').textContent=code;
  const phaseLabel=phase==='lobby'?'Esperando la salida':phase==='running'?'En carrera':'Carrera finalizada';
  const count=players.filter(player=>player.connected).length;
  $('teacher-caption').textContent=`Ronda ${round} · ${levels[level]} · ${length} preguntas · ${phaseLabel} · ${count} ${count===1?'conectado':'conectados'}`;
  $('empty-lanes').hidden=players.length>0;
  $('start').hidden=phase!=='lobby';
  $('finish').hidden=phase!=='running';
  $('again').hidden=phase!=='finished';
  $('winner').hidden=!winner;
  $('winner').textContent=winner?'🏁 '+winner+' ha llegado primero a la meta.':'';
  const currentIds=new Set(players.map(player=>player.id));
  for(const [id,item] of lanes){
   if(!currentIds.has(id)){item.remove();lanes.delete(id);}
  }
  for(const player of players){
   let item=lanes.get(player.id);
   if(!item){
    item=makeLane('li');
    lanes.set(player.id,item);
    $('lanes').append(item);
   }
   updateLane(item,player,length);
  }
 }

 function celebrate(){
  audio?.play('victory');
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const confetti=document.createElement('div');
  confetti.className='race-confetti';
  confetti.setAttribute('aria-hidden','true');
  const palette=['#ffd179','#7bdcff','#9cf0bb','#ff9cab','#c9abff'];
  for(let i=0;i<54;i++){
   const piece=document.createElement('span');
   piece.style.setProperty('--piece-color',palette[i%palette.length]);
   piece.style.setProperty('--start',Math.random()*100+'%');
   piece.style.setProperty('--drift',(Math.random()*280-140)+'px');
   piece.style.setProperty('--delay',Math.random()*.7+'s');
   piece.style.setProperty('--duration',2.3+Math.random()*1.4+'s');
   piece.style.setProperty('--rotation',(Math.random()*960-480)+'deg');
   confetti.append(piece);
  }
  document.body.append(confetti);
  confettiTimer=setTimeout(()=>confetti.remove(),4500);
 }

 function renderPodium(animate){
  const podium=$('race-podium');
  podium.hidden=state?.phase!=='finished';
  if(podium.hidden)return;
  const key=state.code+':'+state.round;
  if(podiumKey===key)return;
  podiumKey=key;
  const ranking=state.podium;
  const list=$('podium-places');
  list.dataset.count=ranking.length;
  list.replaceChildren();
  for(const {place,name,avatar} of ranking){
   const item=document.createElement('li');
   item.dataset.place=place;
   const medal=document.createElement('span');
   medal.className='podium-medal';
   medal.setAttribute('aria-hidden','true');
   medal.textContent=['','🥇','🥈','🥉'][place];
   const player=document.createElement('strong');
   player.textContent=name;
   const rank=document.createElement('span');
   rank.className='podium-place';
   rank.textContent=place+'.º puesto';
   const portrait=document.createElement('span');
   portrait.className='podium-portrait';
   portrait.append(avatars.badge(avatar),medal);
   item.append(portrait,player,rank);
   list.append(item);
  }
  $('podium-empty').hidden=ranking.length>0;
  if(animate&&ranking.length){
   $('podium-title').focus({preventScroll:true});
   podium.scrollIntoView({block:'start'});
   celebrate();
  }
 }

 function renderStudent(){
  const {phase,code,id,name,avatar,correct,length,place,question,round,winner}=state;
  $('student-name').replaceChildren(avatars.badge(avatar),name+' · Sala '+code);
  if(!studentLane){
   studentLane=makeLane('div');
   $('student-track').append(studentLane);
  }
  updateLane(studentLane,{id,name,avatar,correct,place,connected:true},length);
  const showQuestion=phase==='running'&&!!question;
  $('student-task').hidden=!showQuestion;
  if(showQuestion){
   const nextKey=round+':'+correct;
   const numeric=question.kind==='number';
   $('question-number').textContent=`Pregunta ${correct+1} de ${length}`;
   $('question').textContent=question.text;
   $('numeric-form').hidden=!numeric;
   $('choice').hidden=numeric;
   if(nextKey!==questionKey){
    questionKey=nextKey;
    $('answer').value='';
   }
  }
  $('student-stage').textContent=phase==='lobby'
   ?'Ya estás en la sala. Espera a que el profesor dé la salida.'
   :place?(place===1?'¡Has ganado la carrera!':`¡Meta alcanzada! Has llegado en ${place}.ª posición.`)
   :phase==='finished'?(winner?'Carrera finalizada. Ha ganado '+winner+'.':'El profesor ha finalizado la carrera.'):'';
 }

 function render(animate=false){
  $('entry').hidden=!!state;
  $('teacher').hidden=state?.role!=='host';
  $('student').hidden=state?.role!=='player';
  if(state?.role==='host')renderTeacher();
  if(state?.role==='player')renderStudent();
  renderPodium(animate);
  controls();
 }

 $('retry').addEventListener('click',()=>{
  if(!socket){location.reload();return;}
  connection('Conectando al servidor…',false);
  socket.connect();
 });

 $('join-form').addEventListener('submit',event=>{
  event.preventDefault();
  action('join',{code:$('room-code').value.trim(),name:$('nickname').value,avatar:chosenAvatar()},'entry-message',
   ({code,key})=>remember({code,key}));
 });

 function openSettings(){
  const configure=state?.role==='host';
  if(configure){
   settingsForm.elements.level.value=state.level;
   settingsForm.elements.namedItem('length').value=state.length;
   for(const input of settingsForm.querySelectorAll('input[name="topics"]'))input.checked=state.topics.includes(input.value);
  }
  $('settings-title').textContent=configure?'Configurar nueva carrera':'Configurar carrera';
  $('save-settings').textContent=configure?'Preparar carrera':'Crear sala';
  message('settings-message');
  settingsDialog.showModal();
 }
 $('create').addEventListener('click',openSettings);
 $('again').addEventListener('click',openSettings);
 $('cancel-settings').addEventListener('click',()=>settingsDialog.close());
 settingsForm.addEventListener('submit',event=>{
  event.preventDefault();
  const formData=new FormData(settingsForm);
  const topics=formData.getAll('topics');
  if(!topics.length){message('settings-message','Elige al menos una temática.','error');return;}
  const configure=state?.role==='host';
  action(configure?'reset':'create',{topics,level:Number(formData.get('level')),length:Number(formData.get('length'))},
   'settings-message',reply=>{
    if(!configure)remember({code:reply.code,key:reply.key});
    settingsDialog.close();
   });
 });
 $('start').addEventListener('click',()=>action('start',{},'teacher-message'));
 $('finish').addEventListener('click',()=>{
  if(confirm('¿Finalizar la carrera para toda la sala?'))action('finish',{},'teacher-message');
 });
 $('share').addEventListener('click',async()=>{
  const link=new URL(location.pathname,location.origin);
  link.searchParams.set('sala',state.code);
  try{
   await navigator.clipboard.writeText(link.href);
   $('share-fallback').hidden=true;
   message('teacher-message','Enlace copiado.','success');
  }catch{
   $('share-fallback').hidden=false;
   $('share-input').value=link.href;
   $('share-input').select();
   message('teacher-message','Copia el enlace seleccionado.');
  }
 });
 $('project').hidden=!document.fullscreenEnabled;
 $('project').addEventListener('click',async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
  }catch{message('teacher-message','No se ha podido abrir la pantalla completa.','error');}
 });
 document.addEventListener('fullscreenchange',()=>{
  $('project').textContent=document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa';
 });

 function leave(){
  if(state?.role==='host'&&!confirm('¿Cerrar la sala para toda la clase?'))return;
  if(!online){leaveView();return;}
  action('leave',{},state?.role==='host'?'teacher-message':'student-message',()=>leaveView());
 }
 $('leave-host').addEventListener('click',leave);
 $('leave-player').addEventListener('click',leave);

 async function submitAnswer(value){
  if(answerPending||!online||Date.now()<retryUntil||state?.phase!=='running'||!state.question)return;
  const attempt={round:state.round,index:state.correct};
  answerPending=true;
  controls();
  try{
   const result=await call('answer',{...attempt,value});
   if(!state||state.round!==attempt.round)return;
   if(result.correct){
    message('student-message','¡Correcto!','success');
   }
   else{
    message('student-message','No es correcto. Prueba de nuevo.','error');
    retryUntil=Date.now()+result.retryAfter;
    clearTimeout(retryTimer);
    retryTimer=setTimeout(controls,result.retryAfter);
    $('answer').select();
   }
   if(state.question?.kind==='number')$('answer').focus({preventScroll:true});
   else if(result.correct&&state.question)$('question').focus({preventScroll:true});
  }catch(error){message('student-message',error.message,'error');}
  finally{answerPending=false;controls();}
 }

 $('numeric-form').addEventListener('submit',event=>{
  event.preventDefault();
  submitAnswer($('answer').value);
 });
 for(const button of choiceButtons)button.addEventListener('click',()=>submitAnswer(button.dataset.choice));

 if(!socket){
  connection('No se pudo cargar la conexión. Vuelve a intentarlo.',false,true);
  return;
 }
 socket.on('connect',async()=>{
  connection('Servidor conectado',true);
  if(session){
   try{await call('resume',session);}
   catch(error){leaveView(error.message);}
  }
 });
 socket.on('connect_error',()=>connection('El servidor no responde todavía. Reintentando…',false,true));
 socket.on('disconnect',()=>connection('Conexión perdida. Reconectando…',false,true));
 socket.on('state',value=>{
  const same=state?.code===value.code&&state.round===value.round;
  const finished=same&&state.phase!=='finished'&&value.phase==='finished';
  if(same&&value.role==='player'&&value.question&&(!state.question||state.correct!==value.correct))audio?.play('operation');
  if(state&&state.round!==value.round){
   message('student-message');
   message('teacher-message');
   retryUntil=0;
   clearTimeout(retryTimer);
   clearTimeout(confettiTimer);
   document.querySelector('.race-confetti')?.remove();
  }
  state=value;
  render(finished);
 });
 socket.on('closed',text=>leaveView(text));
 render();
})();
