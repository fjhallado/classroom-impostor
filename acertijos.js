'use strict';

const {randomInt,randomBytes,randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {checkAnswer}=require('./public/respuesta-numerica');
const {scoreForAnswer}=require('./public/puntuacion-juegos');
const {normalize:normalizeAvatar}=require('./public/avatares-juegos');
const {settings,buildQuestions,publicQuestion}=require('./acertijos-banco');

const MAX_ROOMS=80;
const MAX_PLAYERS=50;
const TTL=2*60*60*1000;
const collator=new Intl.Collator('es',{sensitivity:'base',numeric:true});

function standings(room){
 return [...room.players.values()].sort((a,b)=>b.points-a.points||a.time-b.time||
  collator.compare(a.name,b.name)||a.id-b.id).map((player,index)=>({
  id:player.id,name:player.name,avatar:player.avatar,points:player.points,correct:player.correct,rank:index+1
 }));
}

module.exports=function registerRiddles(io,app){
 const namespace=io.of('/acertijos');
 const rooms=new Map();
 const token=()=>randomBytes(24).toString('hex');
 const emit=(sid,event,value)=>{if(sid)namespace.to(sid).emit(event,value);};

 app.get('/api/acertijos/practica',(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
   const config=settings(req.query);
   res.json({config,questions:buildQuestions(config)});
  }catch(error){res.status(400).json({error:error.message});}
 });

 function send(room){
  const ranking=standings(room);
  const question=room.questions[room.index];
  const base={code:room.code,phase:room.phase,config:room.config,index:room.index,
   remaining:room.phase==='question'?Math.max(0,room.deadline-performance.now()):0,
   question:question?publicQuestion(question):null,
   solution:room.phase==='reveal'?{n:question.n,d:question.d,explanation:question.explanation}:null,
   answered:room.answers.size};
  emit(room.host,'state',{...base,role:'host',ranking,result:room.result});
  for(const [key,player] of room.players){
   const row=ranking.find(entry=>entry.id===player.id);
   const answer=room.answers.get(key);
   const showResult=room.phase==='reveal';
   emit(player.sid,'state',{...base,role:'player',me:row,ranking:ranking.slice(0,5),
    submitted:room.answers.has(key),answer:showResult?answer:null});
  }
 }

 function reveal(room){
  if(room.phase!=='question')return;
  clearTimeout(room.timer);
  room.phase='reveal';
  send(room);
 }

 function finish(room){
  room.phase='finished';
  room.result={id:randomUUID(),finishedAt:Date.now(),code:room.code,config:room.config,
   played:room.index+1,ranking:standings(room)};
  send(room);
 }

 function next(room){
  if(room.index+1===room.config.length){
   finish(room);
   return;
  }
  room.index++;
  room.phase='question';
  room.answers.clear();
  room.started=performance.now();
  room.deadline=room.started+room.config.limit;
  room.timer=setTimeout(()=>reveal(room),room.config.limit);
  room.timer.unref();
  send(room);
 }

 function closeRoom(room){
  clearTimeout(room.timer);
  rooms.delete(room.code);
  emit(room.host,'closed','El profesor ha cerrado la sala.');
  for(const player of room.players.values())emit(player.sid,'closed','El profesor ha cerrado la sala.');
 }

 namespace.on('connection',socket=>{
  function ensureFree(){
   if(rooms.has(socket.data.riddleCode))throw Error('Sal de tu sala antes de entrar en otra.');
  }

  function bind(room,key,isHost){
   const player=isHost?null:room.players.get(key);
   const previous=isHost?room.host:player.sid;
   if(previous!==socket.id)emit(previous,'closed','Tu sesión se ha abierto en otra ventana.');
   socket.data.riddleCode=room.code;
   socket.data.riddleKey=key;
   if(isHost)room.host=socket.id;
   else player.sid=socket.id;
   room.touched=Date.now();
  }

  function getRoom(code){
   if(typeof code!=='string'||!/^\d{6}$/.test(code)||!rooms.has(code))throw Error('Esa sala no está disponible.');
   return rooms.get(code);
  }

  function member(hostOnly=false){
   const {riddleCode:code,riddleKey:key}=socket.data;
   const room=getRoom(code);
   const isHost=key===room.key&&socket.id===room.host;
   const player=isHost?null:room.players.get(key);
   if(!isHost&&player?.sid!==socket.id)throw Error('Tu sesión ya no está disponible.');
   if(hostOnly&&!isHost)throw Error('Solo el profesor puede hacer esto.');
   room.touched=Date.now();
   return {room,isHost,player,key};
  }

  function on(event,fn){
   socket.on(event,(payload,ack)=>{
    if(typeof ack!=='function')return;
    try{ack({ok:true,...fn(payload&&typeof payload==='object'&&!Array.isArray(payload)?payload:{})});}
    catch(error){ack({ok:false,error:error.message});}
   });
  }

  on('create',data=>{
   ensureFree();
   if(rooms.size>=MAX_ROOMS)throw Error('Hay demasiadas salas abiertas.');
   const config=settings(data);
   let code;
   do{code=String(randomInt(100000,1000000));}while(rooms.has(code));
   const key=token();
   const room={code,key,config,host:null,players:new Map(),answers:new Map(),questions:[],id:0,
    index:-1,phase:'lobby',touched:Date.now(),result:null};
   rooms.set(code,room);
   bind(room,key,true);
   send(room);
   return {code,key};
  });

  on('join',data=>{
   ensureFree();
   const room=getRoom(data.code);
   if(room.phase!=='lobby')throw Error('El concurso ya ha empezado.');
   if(room.players.size>=MAX_PLAYERS)throw Error('La sala está completa.');
   const name=typeof data.name==='string'?data.name.trim().replace(/\s+/g,' '):'';
   if(!name||name.length>24)throw Error('Escribe un nombre o alias de hasta 24 caracteres.');
   if([...room.players.values()].some(player=>collator.compare(player.name,name)===0))throw Error('Ese nombre ya está en la sala.');
   const key=token();
   room.players.set(key,{id:++room.id,name,avatar:normalizeAvatar(data.avatar),sid:null,points:0,correct:0,time:0,left:false});
   bind(room,key,false);
   send(room);
   return {code:room.code,key};
  });

  on('resume',data=>{
   ensureFree();
   const room=getRoom(data.code);
   const isHost=data.key===room.key;
   const player=room.players.get(data.key);
   if(!isHost&&(!player||player.left))throw Error('Tu sesión ya no está disponible.');
   bind(room,data.key,isHost);
   send(room);
  });

  on('next',()=>{
   const {room}=member(true);
   if(room.phase==='lobby'){
    if(![...room.players.values()].some(player=>player.sid))throw Error('Espera a que se conecte un participante.');
    room.questions=buildQuestions(room.config);
   }else if(room.phase!=='reveal')throw Error('La pregunta en curso debe quedar resuelta antes de avanzar.');
   next(room);
  });

  on('answer',data=>{
   const {room,player,key}=member();
   if(!player||room.phase!=='question'||data.index!==room.index||performance.now()>=room.deadline)throw Error('La pregunta ya está cerrada.');
   if(room.answers.has(key))throw Error('Ya has respondido a esta pregunta.');
   const correct=checkAnswer(room.questions[room.index],data.value);
   if(correct===null)throw Error('Escribe un número, un decimal o una fracción válida.');
   const elapsed=performance.now()-room.started;
   const points=correct?scoreForAnswer(elapsed,room.config.limit):0;
   room.answers.set(key,{correct,points});
   if(correct){
    player.points+=points;
    player.correct++;
    player.time+=elapsed;
   }
   if([...room.players].every(([memberKey,entry])=>entry.left||room.answers.has(memberKey)))reveal(room);
   else send(room);
  });

  on('reveal',()=>{
   const {room}=member(true);
   reveal(room);
  });

  on('finish',()=>{
   const {room}=member(true);
   if(room.phase!=='reveal')throw Error('Muestra primero la solución de la pregunta.');
   finish(room);
  });

  on('leave',()=>{
   const {room,isHost,player,key}=member();
   if(isHost){
    if(room.phase==='question'||room.phase==='reveal'){
     clearTimeout(room.timer);
     finish(room);
    }
    closeRoom(room);
   }
   else{
    if(room.phase==='lobby')room.players.delete(key);
    else Object.assign(player,{sid:null,left:true});
    send(room);
   }
   delete socket.data.riddleCode;
   delete socket.data.riddleKey;
  });

  socket.on('disconnect',()=>{
   const room=rooms.get(socket.data.riddleCode);
   if(!room)return;
   if(room.host===socket.id)room.host=null;
   const player=room.players.get(socket.data.riddleKey);
   if(player?.sid===socket.id)player.sid=null;
  });
 });

 setInterval(()=>{
  for(const room of rooms.values())if(Date.now()-room.touched>TTL)closeRoom(room);
 },60000).unref();
};
