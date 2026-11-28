(() => {
 'use strict';
 const Audio=window.AudioContext||window.webkitAudioContext;
 const styles={
  bingo:{tempo:116,roots:[48,53,56,55],
   melody:[72,null,75,79,null,77,null,75,67,null,72,null,75,77,74,null]},
  carrera:{tempo:130,roots:[45,50,53,55],
   melody:[69,null,72,76,74,null,72,76,null,79,77,null,76,72,74,null]}
 };
 const effects={
  draw:[[67,0,.11],[74,.09,.14]],
  right:[[72,0,.11],[76,.08,.13]],
  error:[[57,0,.13],[53,.09,.15]],
  line:[[67,0,.13],[72,.12,.14],[76,.24,.22]],
  victory:[[67,0,.14],[72,.13,.14],[76,.26,.14],[79,.39,.36],[72,.39,.33],[84,.56,.32]],
  start:[[64,0,.12],[67,.14,.12],[72,.28,.22]]
 };

 function mount(button,theme){
  if(!button||!Audio)return {mode(){},play(){}};
  const style=styles[theme];
  let context,music,signals,timer=null,enabled=false,toggling=false;
  let phase='lobby',next=0,index=0;

  function sound(midi,start,duration,voice,volume,bus){
   const oscillator=context.createOscillator();
   const envelope=context.createGain();
   const end=start+duration;
   oscillator.type=voice;
   oscillator.frequency.value=440*2**((midi-69)/12);
   envelope.gain.setValueAtTime(.001,start);
   envelope.gain.linearRampToValueAtTime(volume,start+.008);
   envelope.gain.exponentialRampToValueAtTime(.001,end);
   oscillator.connect(envelope).connect(bus);
   oscillator.start(start);
   oscillator.stop(end+.012);
  }

  function schedule(){
   if(context.state!=='running')return;
   const step=15/(phase==='running'?style.tempo:style.tempo-22);
   const now=context.currentTime;
   if(next<now)next=now;
   while(next<now+.15){
    const beat=index%16;
    const root=style.roots[Math.floor(index/16)%style.roots.length];
    const top=style.melody[beat];
    if(beat%4===0)sound(root+(beat===8?7:0),next,step*2.3,'triangle',.17,music);
    if(beat%8===4)sound(root+24,next,.055,'sine',.10,music);
    if(top!==null)sound(top+(Math.floor(index/16)%2===1?2:0),next,step*1.12,'triangle',.085,music);
    index++;
    next+=step;
   }
  }

  function refresh(){
   if(!context)return;
   clearInterval(timer);
   timer=null;
   const active=enabled&&!document.hidden;
   const melodic=active&&phase!=='finished';
   music.gain.setTargetAtTime(melodic?.38:0,context.currentTime,.04);
   signals.gain.setTargetAtTime(active?.38:0,context.currentTime,.025);
   if(melodic){
    index=0;
    next=context.currentTime+.07;
    schedule();
    timer=setInterval(schedule,45);
   }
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
      const mix=context.createGain();
      mix.gain.value=.64;
      mix.connect(context.destination);
      music=context.createGain();
      signals=context.createGain();
      music.gain.value=signals.gain.value=0;
      music.connect(mix);
      signals.connect(mix);
     }
     await context.resume();
     enabled=true;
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

  return {
   mode(value){
    if(value===phase)return;
    phase=value;
    refresh();
   },
   play(name){
    if(!enabled||document.hidden||context.state!=='running'||!effects[name])return;
    const start=context.currentTime+.014;
    for(const [pitch,offset,duration] of effects[name]){
     sound(pitch,start+offset,duration,'triangle',.24,signals);
    }
   }
  };
 }
 window.MADGameAudio={mount};
})();
