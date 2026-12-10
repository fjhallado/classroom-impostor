'use strict';

const {randomInt,randomBytes,randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {normalize:normalizeAvatar}=require('./public/avatares-juegos');
const {topicNames,buildQuestions,checkAnswer}=require('./carrera-preguntas');

const MAX_ROOMS=80;
const MAX_PLAYERS=50;
const ROOM_TTL=2*60*60*1000;
const RETRY_DELAY=750;
const BASE_SCORE=1000;
const MAX_SPEED_BONUS=30;
const SPEED_WINDOW=15000;
const alphabetical=new Intl.Collator('es',{sensitivity:'base',numeric:true});

const byName=(a,b)=>alphabetical.compare(a.name,b.name)||a.id-b.id;

function settings(data){
 const topics=Array.isArray(data.topics)?[...new Set(data.topics.filter(topic=>topicNames.includes(topic)))]:[];
 if(!topics.length)throw Error('Elige al menos una temática.');
 if(![1,2,3].includes(data.level)||![10,20,30].includes(data.length))throw Error('Elige un nivel y una longitud de carrera.');
 return {topics,level:data.level,length:data.length};
}

module.exports=function registerRace(io){
 const namespace=io.of('/carrera');
 const rooms=new Map();
 const token=()=>randomBytes(24).toString('hex');
 const emit=(id,event,value)=>{if(id)namespace.to(id).emit(event,value);};

 function base(room){
  const podium=room.result?.ranking.filter(player=>player.correct>0).slice(0,3)
   .map(({rank,name,id,avatar,score})=>({place:rank,name,id,avatar,score}))??[];
  return {code:room.code,phase:room.phase,round:room.round,...room.config,winner:room.winner,podium};
 }

 function hostState(room){
  const players=[...room.players.values()].sort((a,b)=>b.correct-a.correct||byName(a,b))
   .map(({id,name,avatar,sid,correct,score,place,left})=>({
    id,name,avatar,connected:!!sid,correct,score,place,left
   }));
  emit(room.hostId,'state',{...base(room),role:'host',players,result:room.result});
 }

 function playerState(room,player){
  if(!player.sid)return;
  const question=room.phase==='running'&&!player.left?room.questions[player.correct]:null;
  if(question)player.questionStartedAt??=performance.now();
  emit(player.sid,'state',{
   ...base(room),role:'player',id:player.id,name:player.name,avatar:player.avatar,correct:player.correct,
   place:player.place,score:player.score,rank:room.result?.ranking.find(entry=>entry.id===player.id)?.rank??null,
   question:question?{text:question.text,kind:question.kind}:null
  });
 }

 function send(room){
  hostState(room);
  for(const player of room.players.values())playerState(room,player);
 }

 function finish(room){
  const ranking=[...room.players.values()].sort((a,b)=>
   b.score-a.score||a.responseTime-b.responseTime||byName(a,b)
  ).map(({id,name,avatar,correct,score,responseTime},index)=>({
   id,name,avatar,correct,score,rank:index+1,averageMs:correct?Math.round(responseTime/correct):null
  }));
  room.phase='finished';
  room.touched=Date.now();
  room.result={
   id:randomUUID(),code:room.code,round:room.round,finishedAt:room.touched,
   level:room.config.level,length:room.config.length,ranking
  };
 }

 function finishIfDone(room){
  if(room.phase==='running'&&[...room.players.values()].every(player=>player.left||player.place)){
   finish(room);
   return true;
  }
  return false;
 }

 function validRoom(code){
  if(typeof code!=='string'||!/^\d{6}$/.test(code))throw Error('Introduce un código de seis cifras.');
  const room=rooms.get(code);
  if(!room)throw Error('La sala no está disponible.');
  return room;
 }

 function endRoom(room,message){
  rooms.delete(room.code);
  emit(room.hostId,'closed',message);
  for(const player of room.players.values())emit(player.sid,'closed',message);
 }

 namespace.on('connection',socket=>{
  function ensureFree(){
   if(rooms.has(socket.data.raceCode))throw Error('Sal de tu sala antes de entrar en otra.');
  }

  function bind(room,key,host){
   const player=host?null:room.players.get(key);
   const old=host?room.hostId:player.sid;
   if(old!==socket.id)emit(old,'closed','Tu sesión se ha abierto en otra ventana.');
   socket.data.raceCode=room.code;
   socket.data.raceKey=key;
   if(host)room.hostId=socket.id;
   else player.sid=socket.id;
  }

  function authorized(hostOnly=false){
   const room=rooms.get(socket.data.raceCode);
   if(!room)throw Error('La sala ya no está disponible.');
   const host=socket.data.raceKey===room.key&&room.hostId===socket.id;
   const player=host?null:room.players.get(socket.data.raceKey);
   if(!host&&player?.sid!==socket.id)throw Error('La sesión se ha abierto en otra ventana.');
   if(hostOnly&&!host)throw Error('Solo el profesor puede hacer esto.');
   return {room,host,player};
  }

  function on(event,handler){
   socket.on(event,(data,ack)=>{
    if(typeof ack!=='function')return;
    try{
     const result=handler(data&&typeof data==='object'&&!Array.isArray(data)?data:{});
     ack({ok:true,...result});
    }catch(error){
     ack({ok:false,error:error.message});
    }
   });
  }

  on('create',data=>{
   ensureFree();
   if(rooms.size>=MAX_ROOMS)throw Error('El servidor tiene demasiadas salas abiertas.');
   const config=settings(data);
   let code;
   do{code=String(randomInt(100000,1000000));}while(rooms.has(code));
   const key=token();
   const room={code,key,config,hostId:null,players:new Map(),id:0,round:1,phase:'lobby',
    questions:[],finishers:0,winner:null,result:null,touched:Date.now()};
   rooms.set(code,room);
   bind(room,key,true);
   send(room);
   return {code,key};
  });

  on('join',data=>{
   ensureFree();
   const room=validRoom(data.code);
   if(room.phase!=='lobby')throw Error('La carrera ya ha empezado. Espera a que el profesor abra otra.');
   if(room.players.size>=MAX_PLAYERS)throw Error('La sala está completa.');
   const name=typeof data.name==='string'&&data.name.length<=70?data.name.trim().replace(/\s+/g,' '):'';
   if(!name||name.length>24)throw Error('Escribe un nombre o alias de hasta 24 caracteres.');
   if([...room.players.values()].some(player=>player.name.toLocaleLowerCase('es')===name.toLocaleLowerCase('es'))){
    throw Error('Ese nombre ya está en la sala. Elige otro.');
   }
   const key=token();
   const player={id:++room.id,name,avatar:normalizeAvatar(data.avatar),sid:null,correct:0,score:0,responseTime:0,questionStartedAt:null,place:null,left:false,retryAt:0};
   room.players.set(key,player);
   room.touched=Date.now();
   bind(room,key,false);
   hostState(room);
   playerState(room,player);
   return {code:room.code,key};
  });

  on('resume',data=>{
   const room=validRoom(data.code);
   if(data.key!==room.key&&!room.players.has(data.key))throw Error('La sesión ha caducado.');
   const host=data.key===room.key;
   const player=room.players.get(data.key);
   if(player?.left)throw Error('Ya has salido de la sala.');
   if(rooms.has(socket.data.raceCode)&&socket.data.raceCode!==room.code)throw Error('Ya estás en otra sala.');
   room.touched=Date.now();
   bind(room,data.key,host);
   hostState(room);
   if(!host)playerState(room,player);
   return {code:room.code,key:data.key};
  });

  on('start',()=>{
   const {room}=authorized(true);
   if(room.phase!=='lobby')throw Error('Esta carrera ya ha empezado.');
   if(![...room.players.values()].some(player=>player.sid))throw Error('Espera a que se conecte al menos un participante.');
   const {topics,level,length}=room.config;
   room.questions=buildQuestions(topics,level,length);
   room.phase='running';
   room.touched=Date.now();
   send(room);
  });

  on('answer',data=>{
   const {room,player}=authorized();
   if(!player||room.phase!=='running'||player.place||player.left)throw Error('Ahora mismo no tienes una pregunta pendiente.');
   if(data.round!==room.round||data.index!==player.correct)throw Error('La pregunta ya ha cambiado.');
   if(Date.now()<player.retryAt)throw Error('Espera un momento antes de volver a intentarlo.');
   const correct=checkAnswer(room.questions[player.correct],data.value);
   if(correct===null)throw Error('Escribe un número o una fracción válida.');
   room.touched=Date.now();
   if(!correct){
    player.retryAt=Date.now()+RETRY_DELAY;
    return {correct:false,retryAfter:RETRY_DELAY};
   }
   const elapsed=Math.max(0,performance.now()-player.questionStartedAt);
   const bonus=Math.round(MAX_SPEED_BONUS*Math.max(0,1-elapsed/SPEED_WINDOW));
   player.score+=BASE_SCORE+bonus;
   player.responseTime+=elapsed;
   player.questionStartedAt=null;
   player.correct++;
   if(player.correct===room.config.length){
    player.place=++room.finishers;
    if(player.place===1)room.winner=player.name;
   }
   if(finishIfDone(room))send(room);
   else{
    hostState(room);
    playerState(room,player);
   }
   return {correct:true,place:player.place};
  });

  on('finish',()=>{
   const {room}=authorized(true);
   if(room.phase!=='running')throw Error('No hay una carrera en curso.');
   finish(room);
   send(room);
  });

  on('reset',data=>{
   const {room}=authorized(true);
   if(room.phase==='running')throw Error('Termina la carrera antes de abrir otra.');
   const config=settings(data);
   for(const [key,player] of room.players){
    if(player.left||!player.sid)room.players.delete(key);
    else Object.assign(player,{correct:0,score:0,responseTime:0,questionStartedAt:null,place:null,retryAt:0});
   }
   Object.assign(room,{config,phase:'lobby',questions:[],finishers:0,winner:null,result:null,touched:Date.now()});
   room.round++;
   send(room);
  });

  on('leave',()=>{
   const {room,host,player}=authorized();
   if(host){
    if(room.phase==='running'){
     finish(room);
     hostState(room);
    }
    endRoom(room,'El profesor ha cerrado la sala.');
   }
   else{
    if(room.phase==='lobby')room.players.delete(socket.data.raceKey);
    else Object.assign(player,{sid:null,left:true});
    room.touched=Date.now();
    if(finishIfDone(room))send(room);
    else hostState(room);
   }
   delete socket.data.raceCode;
   delete socket.data.raceKey;
  });

  socket.on('disconnect',()=>{
   const room=rooms.get(socket.data.raceCode);
   if(!room)return;
   if(room.hostId===socket.id)room.hostId=null;
   const player=room.players.get(socket.data.raceKey);
   if(player?.sid===socket.id)player.sid=null;
   hostState(room);
  });
 });

 setInterval(()=>{
  for(const room of rooms.values()){
   if(Date.now()-room.touched>ROOM_TTL)endRoom(room,'La sala se ha cerrado por inactividad.');
  }
 },60000).unref();
};
