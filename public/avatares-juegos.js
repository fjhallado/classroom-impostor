(() => {
 'use strict';
 // Stable IDs are shared with the server and with clients that rejoin a room.
 const groups=[
  {name:'Caras',color:'#ffcf70',choices:[
   ['sonrisa','Sonrisa','😀'],['risa','Cara riendo','😄'],['carcajada','Carcajada','😂'],
   ['risotada','Rodando de risa','🤣'],['guino','Guiño','😉'],['feliz','Cara feliz','😊'],
   ['angel','Ángel','😇'],['corazones','Cara con corazones','🥰'],['enamorado','Ojos de corazón','😍'],
   ['estrellas','Ojos de estrella','🤩'],['beso','Beso','😘'],['lengua','Cara sacando la lengua','😛'],
   ['lengua-guino','Guiño con lengua','😜'],['locura','Cara alocada','🤪'],['pensando','Cara pensativa','🤔'],
   ['chiton','Cara pidiendo silencio','🤫'],['sorpresa','Cara sorprendida','😮'],['ojos-grandes','Ojos brillantes','🥺'],
   ['gafas-sol','Gafas de sol','😎'],['gafas','Cara con gafas','🤓'],['fiesta','Cara de fiesta','🥳'],
   ['sueno','Cara dormida','😴'],['congelado','Cara congelada','🥶'],['diablillo','Diablillo','😈']
  ]},
  {name:'Personajes',color:'#c3abff',choices:[
   ['cerebro','Cerebro','🧠','#ff93c3'],['robot','Robot','🤖','#8bdcff'],['alien','Alien','👽','#cbe987'],
   ['astronauta','Astronauta','🧑‍🚀','#d1b1ff'],['fantasma','Fantasma','👻','#afbfff'],['monstruo','Monstruo espacial','👾'],
   ['ninja','Ninja','🥷'],['superheroina','Superheroína','🦸‍♀️'],['superheroe','Superhéroe','🦸‍♂️'],
   ['mago','Mago','🧙‍♂️'],['maga','Maga','🧙‍♀️'],['hada','Hada','🧚'],
   ['elfo','Elfo','🧝'],['sirena','Sirena','🧜‍♀️'],['genio','Genio','🧞'],
   ['detective','Detective','🕵️'],['cientifica','Científica','👩‍🔬'],['cientifico','Científico','👨‍🔬'],
   ['artista','Artista','🧑‍🎨'],['cantante','Cantante','🧑‍🎤'],['piloto','Piloto','🧑‍✈️'],
   ['vaquero','Cara con sombrero vaquero','🤠'],['payaso','Payaso','🤡'],['princesa','Princesa','👸']
  ]},
  {name:'Animales',color:'#9be2ab',choices:[
   ['zorro','Zorro','🦊','#ffa973'],['panda','Panda','🐼','#bdeee4'],['gato','Gato','🐱','#ffd477'],
   ['perro','Perro','🐶'],['conejo','Conejo','🐰'],['oso','Oso','🐻'],
   ['koala','Koala','🐨'],['leon','León','🦁'],['tigre','Tigre','🐯'],
   ['mono','Mono','🐵'],['lobo','Lobo','🐺'],['pinguino','Pingüino','🐧','#9cdef4'],
   ['buho','Búho','🦉'],['aguila','Águila','🦅'],['pato','Pato','🦆'],
   ['rana','Rana','🐸'],['mariposa','Mariposa','🦋'],['abeja','Abeja','🐝'],
   ['mariquita','Mariquita','🐞'],['tortuga','Tortuga','🐢'],['pulpo','Pulpo','🐙','#f29be2'],
   ['delfin','Delfín','🐬'],['ballena','Ballena','🐳'],['tiburon','Tiburón','🦈'],
   ['medusa','Medusa','🪼'],['caracol','Caracol','🐌'],['loro','Loro','🦜'],
   ['erizo','Erizo','🦔'],['dinosaurio','Dinosaurio','🦖'],['dragon','Dragón','🐲','#97e5ab'],
   ['unicornio','Unicornio','🦄','#ffb5df']
  ]},
  {name:'Naturaleza y espacio',color:'#8bdcff',choices:[
   ['sol','Sol','☀️'],['luna','Luna creciente','🌙'],['luna-llena','Luna llena','🌕'],
   ['planeta','Planeta con anillos','🪐'],['tierra','Tierra','🌍'],['via-lactea','Vía Láctea','🌌'],
   ['cometa','Cometa','☄️'],['arcoiris','Arcoíris','🌈'],['rayo','Rayo','⚡'],
   ['nube','Nube','☁️'],['tornado','Tornado','🌪️'],['nieve','Copo de nieve','❄️'],
   ['ola','Ola','🌊'],['fuego','Fuego','🔥'],['volcan','Volcán','🌋'],
   ['montana','Montaña','🏔️'],['palmera','Palmera','🌴'],['cactus','Cactus','🌵'],
   ['trebol','Trébol de cuatro hojas','🍀'],['sakura','Flor de cerezo','🌸'],['girasol','Girasol','🌻']
  ]},
  {name:'Comida',color:'#ff9b94',choices:[
   ['sandia','Sandía','🍉'],['fresa','Fresa','🍓'],['cerezas','Cerezas','🍒'],
   ['uva','Uvas','🍇'],['manzana','Manzana','🍎'],['platano','Plátano','🍌'],
   ['pina','Piña','🍍'],['melocoton','Melocotón','🍑'],['kiwi','Kiwi','🥝'],
   ['aguacate','Aguacate','🥑'],['pizza','Pizza','🍕'],['hamburguesa','Hamburguesa','🍔'],
   ['patatas','Patatas fritas','🍟'],['sushi','Sushi','🍣'],['taco','Taco','🌮'],
   ['palomitas','Palomitas','🍿'],['helado','Helado','🍦'],['dona','Dónut','🍩'],
   ['galleta','Galleta','🍪'],['tarta','Tarta de cumpleaños','🎂'],['chocolate','Chocolate','🍫']
  ]},
  {name:'Deportes y juegos',color:'#a9eeaf',choices:[
   ['futbol','Balón de fútbol','⚽'],['baloncesto','Balón de baloncesto','🏀'],['voleibol','Voleibol','🏐'],
   ['tenis','Tenis','🎾'],['beisbol','Béisbol','⚾'],['ping-pong','Ping-pong','🏓'],
   ['badminton','Bádminton','🏸'],['boxeo','Guante de boxeo','🥊'],['patin','Patín','🛼'],
   ['skate','Monopatín','🛹'],['esqui','Esquí','🎿'],['bici','Bicicleta','🚲'],
   ['diana','Diana','🎯'],['bolos','Bolos','🎳'],['billar','Bola de billar','🎱'],
   ['trofeo','Trofeo','🏆'],['medalla','Medalla de oro','🥇'],['mando','Mando de videojuegos','🎮'],
   ['dado','Dado','🎲'],['puzzle','Pieza de puzle','🧩'],['ajedrez','Ajedrez','♟️']
  ]},
  {name:'Objetos y símbolos',color:'#f2a9df',choices:[
   ['cohete','Cohete','🚀'],['ovni','Ovni','🛸'],['coche','Coche de carreras','🏎️'],
   ['avion','Avión','✈️'],['brujula','Brújula','🧭'],['reloj','Reloj de arena','⏳'],
   ['guitarra','Guitarra','🎸'],['piano','Teclado musical','🎹'],['bateria','Tambor','🥁'],
   ['microfono','Micrófono','🎤'],['auriculares','Auriculares','🎧'],['camara','Cámara','📸'],
   ['bombilla','Bombilla','💡'],['lupa','Lupa','🔍'],['microscopio','Microscopio','🔬'],
   ['telescopio','Telescopio','🔭'],['matraz','Matraz','⚗️'],['libros','Libros','📚'],
   ['lapiz','Lápiz','✏️'],['iman','Imán','🧲'],['diamante','Diamante','💎'],
   ['regalo','Regalo','🎁'],['globo','Globo','🎈'],['confeti','Confeti','🎉'],
   ['corazon','Corazón','❤️'],['destellos','Destellos','✨'],['estrella','Estrella','⭐'],
   ['corona','Corona','👑'],['paz','Símbolo de la paz','☮️'],['infinito','Infinito','♾️']
  ]}
 ];
 const catalog=Object.fromEntries(groups.flatMap(({color,choices})=>
  choices.map(([id,name,icon,accent])=>[id,[name,icon,accent||color]])
 ));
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

 function searchKey(text){
  return text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('es').trim();
 }

 function picker(container){
  container.innerHTML=`
   <div class="avatar-tools">
    <select aria-label="Categoría de emojis"></select>
    <input type="search" aria-label="Buscar entre todos los emojis" placeholder="Buscar emoji" autocomplete="off">
   </div>
   <div class="avatar-grid"></div>
   <p class="avatar-empty" role="status" hidden></p>
   <div class="avatar-selection avatar-identity" aria-live="polite"></div>`;
  const category=container.querySelector('select');
  const search=container.querySelector('input');
  const grid=container.querySelector('.avatar-grid');
  const empty=container.querySelector('.avatar-empty');
  const selection=container.querySelector('.avatar-selection');
  let selected=fallback;

  groups.forEach(({name,choices},index)=>{
   const active=choices.some(([id])=>id===selected);
   category.add(new Option(name,index,active,active));
  });

  function refreshChoices(){
   const query=searchKey(search.value);
   const choices=query?Object.entries(catalog).filter(([, [name,icon]])=>
    searchKey(name).includes(query)||icon.includes(query)
   ):groups[category.value].choices;
   const labels=document.createDocumentFragment();
   for(const [value] of choices){
    const [name]=catalog[value];
    const label=document.createElement('label');
    const input=document.createElement('input');
    input.type='radio';
    input.name='avatar';
    input.value=value;
    input.checked=value===selected;
    input.setAttribute('aria-label',name);
    label.title=name;
    label.append(input,badge(value));
    labels.append(label);
   }
   grid.replaceChildren(labels);
   grid.scrollTop=0;
   empty.hidden=choices.length>0;
   empty.textContent=choices.length?'':'No hay emojis con ese nombre.';
  }

  function showSelection(){
   selection.replaceChildren(badge(selected),catalog[selected][0]);
  }

  category.addEventListener('change',()=>{
   search.value='';
   refreshChoices();
  });
  search.addEventListener('input',refreshChoices);
  search.addEventListener('keydown',event=>{
   if(event.key==='Enter')event.preventDefault();
  });
  grid.addEventListener('change',event=>{
   selected=normalize(event.target.value);
   showSelection();
  });
  refreshChoices();
  showSelection();
  return ()=>selected;
 }

 window.MADGameAvatars={badge,paint,picker};
})();
