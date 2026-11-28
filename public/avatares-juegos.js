(() => {
 'use strict';
 const catalog={
  cerebro:['Cerebro','🧠','#ff93c3'],
  robot:['Robot','🤖','#8bdcff'],
  zorro:['Zorro','🦊','#ffa973'],
  panda:['Panda','🐼','#bdeee4'],
  pulpo:['Pulpo','🐙','#f29be2'],
  dragon:['Dragón','🐲','#97e5ab'],
  alien:['Alien','👽','#cbe987'],
  astronauta:['Astronauta','🧑‍🚀','#d1b1ff'],
  gato:['Gato','🐱','#ffd477'],
  fantasma:['Fantasma','👻','#afbfff'],
  pinguino:['Pingüino','🐧','#9cdef4'],
  unicornio:['Unicornio','🦄','#ffb5df']
 };
 const fallback='cerebro';
 const normalize=value=>typeof value==='string'&&Object.hasOwn(catalog,value)?value:fallback;

 if(typeof module==='object'&&module.exports){
  module.exports={normalize};
  return;
 }

 function paint(node,value){
  const [,icon,color]=catalog[normalize(value)];
  node.dataset.icon=icon;
  node.style.setProperty('--avatar-color',color);
 }

 function badge(value){
  const node=document.createElement('span');
  node.className='game-avatar';
  node.setAttribute('aria-hidden','true');
  paint(node,value);
  return node;
 }

 function picker(grid){
  for(const [value,[name]] of Object.entries(catalog)){
   const label=document.createElement('label');
   const input=document.createElement('input');
   input.type='radio';
   input.name='avatar';
   input.value=value;
   input.checked=value===fallback;
   input.setAttribute('aria-label',name);
   label.title=name;
   label.append(input,badge(value));
   grid.append(label);
  }
  return ()=>normalize(grid.querySelector(':checked')?.value);
 }

 window.MADGameAvatars={badge,paint,picker};
})();
