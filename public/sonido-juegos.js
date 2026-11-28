(() => {
 'use strict';
 const Audio=window.AudioContext||window.webkitAudioContext;
 const operation=[[67,0,.11],[74,.09,.14]];
 const victory=[[67,0,.14],[72,.13,.14],[76,.26,.14],[79,.39,.36],[72,.39,.33],[84,.56,.32]];
 const voices={linea:'/audio/bingo-linea.mp3',bingo:'/audio/bingo-victoria.mp3'};

 function mount(button,announcements=false){
  if(!button||!Audio)return {play(){}};
  const clips={};
  let context,bus,enabled=false,toggling=false,revision=0,nextAnnouncement=0;

  function notes(sequence,start){
   for(const [pitch,offset,duration] of sequence){
    const oscillator=context.createOscillator();
    const envelope=context.createGain();
    const time=start+offset;
    oscillator.type='triangle';
    oscillator.frequency.value=440*2**((pitch-69)/12);
    envelope.gain.setValueAtTime(.001,time);
    envelope.gain.linearRampToValueAtTime(.15,time+.008);
    envelope.gain.exponentialRampToValueAtTime(.001,time+duration);
    oscillator.connect(envelope).connect(bus);
    oscillator.start(time);
    oscillator.stop(time+duration+.012);
   }
  }

  function download(url){
   return fetch(url).then(response=>{
    if(!response.ok)throw Error('Aviso de voz no disponible');
    return response.arrayBuffer();
   }).then(data=>context.decodeAudioData(data)).catch(()=>null);
  }

  function refresh(){
   revision++;
   if(context)bus.gain.setValueAtTime(enabled&&!document.hidden?1:0,context.currentTime);
  }

  function label(){
   button.setAttribute('aria-pressed',String(enabled));
   button.textContent=enabled?'🔊 Silenciar sonido':'🔇 Activar sonido';
  }

  button.hidden=false;
  label();
  button.addEventListener('click',async()=>{
   if(toggling)return;
   toggling=true;
   try{
    if(!enabled){
     if(!context){
      context=new Audio();
      bus=context.createGain();
      bus.gain.value=0;
      bus.connect(context.destination);
     }
     await context.resume();
     enabled=context.state==='running';
     if(enabled&&announcements){
      for(const [name,url] of Object.entries(voices))clips[name]??=download(url);
     }
    }else enabled=false;
   }catch{enabled=false;}
   finally{
    toggling=false;
    label();
    refresh();
   }
  });
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pagehide',()=>{
   enabled=false;
   label();
   refresh();
  });

  const active=()=>enabled&&!document.hidden&&context.state==='running';
  return {
   async play(name){
    if(!active())return;
    if(name==='operation')notes(operation,context.currentTime+.014);
    if(name==='victory')notes(victory,context.currentTime+.014);
    if(!Object.hasOwn(clips,name))return;
    const before=revision;
    const clip=await clips[name];
    if(before!==revision||!active())return;
    let time=Math.max(context.currentTime+.014,nextAnnouncement);
    if(clip){
     const sound=context.createBufferSource();
     sound.buffer=clip;
     sound.connect(bus);
     sound.start(time);
     time+=clip.duration+.1;
    }
    if(name==='bingo'){
     notes(victory,time);
     time+=.9;
    }
    nextAnnouncement=time;
   }
  };
 }
 window.MADGameAudio={mount};
})();
