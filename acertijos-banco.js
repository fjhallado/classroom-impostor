'use strict';

const {randomInt}=require('node:crypto');

const families={
 calculo:'Cálculo con estrategia',
 jeroglificos:'Jeroglíficos',
 tableros:'Tableros numéricos',
 logica:'Patrones y lógica'
};
const duration={1:40000,2:60000};

function puzzle(title,text,n,tip,explanation,visual,d=1){
 return {title,text,kind:'number',n,d,tip,explanation,visual};
}

function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=randomInt(i+1);
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}

const kinds={
 calculo(level){
  const round=randomInt(3,level===1?10:21)*(level===1?10:50);
  const a=randomInt(2,10),b=randomInt(2,10),base=randomInt(8,30)*4;
  const product=randomInt(3,18)*4;
  const price=randomInt(6,19)*10;
  const percent=level===1?50:20;
  const discount=price*percent/100;
  const gap=randomInt(3,level===1?10:30);
  const target=round-gap;
  const prime=level===1?[5,7][randomInt(2)]:[7,11,13][randomInt(3)];
  return [
   puzzle('Completa la cantidad',`¿Cuánto hay que sumar a ${target} para llegar a ${round}?`,gap,
    'Imagina un salto desde el número de partida hasta el redondo.',`${round} − ${target} = ${gap}.`),
   puzzle('Enlaza los sumandos','¿Cuánto suman los cuatro números?',round+a+b,
    'Agrupa primero los dos números que completan una cantidad redonda.',
    `${target} + ${gap} = ${round}. Añade los dos números que quedan: ${round} + ${a} + ${b} = ${round+a+b}.`,
    {kind:'equations',rows:[`${target} + ${a} + ${gap} + ${b} = ?`]}),
   puzzle('Partes de uno',`¿Cuánto vale ${base} ÷ ${level===1?'0,5':'0,25'}?`,base*(level===1?2:4),
    'Piensa cuántas mitades o cuántos cuartos caben en una unidad.',
    level===1?`Cada unidad contiene dos mitades. Multiplica ${base} por 2.`:`Cada unidad contiene cuatro cuartos. Multiplica ${base} por 4.`),
   puzzle('Descompón para dividir',`¿Cuánto vale ${product*7+a*7} ÷ 7?`,product+a,
    `Separa el dividendo en ${product*7} y ${a*7}.`,`${product*7} ÷ 7 = ${product} y ${a*7} ÷ 7 = ${a}. Suma ambos cocientes.`),
   puzzle('Precio con descuento',`Una mochila cuesta ${price} €. Tiene un ${percent} % de descuento. ¿Cuánto pagas en euros?`,price-discount,
    'Calcula el descuento y réstalo al precio inicial.',`El descuento es ${discount} €. El precio final es ${price} − ${discount} = ${price-discount} €.`),
   puzzle('El factor perdido',`¿Qué factor primo falta en 2 × 3 × ? = ${6*prime}?`,prime,
    'Multiplica los factores que ya conoces y divide el total por ese producto.',
    `2 × 3 = 6, así que el factor que falta es ${6*prime} ÷ 6 = ${prime}.`),
   puzzle('Modelo de barras','¿Cuánto vale la parte que falta?',gap,'La barra completa es igual a la suma de las dos partes.',
    `La parte oculta vale ${round} − ${target} = ${gap}.`,{kind:'bars',total:round,known:target})
  ];
 },
 jeroglificos(level){
  const a=randomInt(3,9),b=randomInt(2,6),c=level===1?randomInt(1,5):randomInt(4,9);
  return [
   puzzle('La caja de símbolos','Cada icono vale lo mismo en todas las filas. ¿Cuál es el resultado de la última?',a+b*c,
    'Calcula los valores uno a uno. En la última fila, aplica primero la multiplicación.',
    `🧩 vale ${a}, 🪁 vale ${b} y ⭐ vale ${c}. El producto es ${b} × ${c} = ${b*c}. Al sumar ${a} obtienes ${a+b*c}.`,
    {kind:'equations',rows:[`🧩 + 🧩 + 🧩 = ${3*a}`,`🧩 + 🪁 + 🪁 = ${a+2*b}`,`🪁 + ⭐ = ${b+c}`,'🧩 + 🪁 × ⭐ = ?']}),
   puzzle('Ficha por ficha','Cuenta cada ficha por separado. ¿Qué número va en la última fila?',a*b+2*c,
    'En la tercera fila aparecen dos fichas, no una. Divide su total entre dos.',
    `🌙 vale ${a} y 🔷 vale ${b}. Tras quitar la luna quedan ${2*c} para dos fichas 🟡. Cada una vale ${c}, así que ${a} × ${b} + ${2*c} = ${a*b+2*c}.`,
    {kind:'equations',rows:[`🌙 + 🌙 = ${2*a}`,`🌙 + 🔷 = ${a+b}`,`🌙 + 🟡 + 🟡 = ${a+2*c}`,'🌙 × 🔷 + 🟡 + 🟡 = ?']}),
   puzzle('Símbolos que se cancelan','Compara el total de las dos filas. ¿Cuánto vale la estrella?',a,
    'Resta las dos igualdades para que desaparezca el otro símbolo.',
    `En la primera fila hay una estrella más. Por eso ⭐ vale ${2*a+b} − ${a+b} = ${a}.`,
    {kind:'equations',rows:[`⭐ + ⭐ + 🪁 = ${2*a+b}`,`⭐ + 🪁 = ${a+b}`,'⭐ = ?']})
  ];
 },
 tableros(level){
  const a=randomInt(2,8),b=randomInt(4,12),c=randomInt(2,8),f=shuffle([2,3,4]);
  const offset=randomInt(0,level===1?4:11);
  const pattern=[[4,9,2],[3,5,7],[8,1,6]];
  const rows=pattern.map(row=>row.map(n=>n+offset));
  const mask=rows.map((row,index)=>row.map((n,column)=>index===1&&column===1?'?':n));
  const fractions=f.map(n=>'1/'+n);
  return [
   puzzle('Triángulo de sumas','Cada pista es la suma de dos vértices. ¿Qué valor tiene A?',a,
    'Suma las pistas que incluyen A y réstales la que incluye solo B y C.',
    `(${a+b} + ${a+c}) − ${b+c} = ${2*a}. El resultado cuenta A dos veces. A = ${a}.`,
    {kind:'triangle',sides:[a+b,b+c,c+a]}),
   puzzle('El centro del cuadrado',`Cada fila y cada columna suman ${15+3*offset}. ¿Qué número ocupa el centro?`,5+offset,
    'Usa la fila del medio. Su total y dos de sus casillas ya están dados.',
    `${15+3*offset} − ${rows[1][0]} − ${rows[1][2]} = ${5+offset}.`,{kind:'grid',rows:mask}),
   puzzle('Fracción en su sitio',`Cada fila y columna contiene una vez cada fracción: ${fractions.join(', ')}. ¿Qué fracción falta?`,1,
    'En la primera fila ya aparecen dos fracciones. Busca la que todavía no está.',
    `En la primera fila aparecen ${fractions[0]} y ${fractions[2]}. Falta ${fractions[1]}. La segunda columna lo verifica.`,
    {kind:'grid',rows:[[fractions[0],'?',fractions[2]],[fractions[1],fractions[2],fractions[0]],[fractions[2],fractions[0],fractions[1]]]},f[1])
  ];
 },
 logica(level){
  const a=randomInt(2,8),step=randomInt(2,level===1?6:10),second=randomInt(22,40),groups=randomInt(3,8),r=randomInt(1,3);
  const sequence=[a,a+step,a+step*2+1,a+step*3+3,a+step*4+6];
  const next=sequence[4]+step+4;
  const total=a+3*groups;
  return [
   puzzle('Saltos crecientes','Los saltos aumentan de uno en uno. ¿Qué número sigue?',next,
    'Calcula la diferencia entre los dos últimos números y añade 1 a ese salto.',
    `El último salto es ${step+3}, así que el siguiente es ${step+4}. ${sequence[4]} + ${step+4} = ${next}.`,
    {kind:'sequence',values:[...sequence,'?']}),
   puzzle('Dos reglas entrelazadas','Las posiciones impares y pares siguen reglas distintas. ¿Qué número va en el hueco?',second-3*r,
    'Lee por separado las posiciones 1, 3, 5 y 7, y después las posiciones 2, 4 y 6.',
    `En las posiciones pares, el número baja de ${r} en ${r}. Después de ${second-2*r} toca ${second-3*r}.`,
    {kind:'sequence',values:[a,second,a+step,second-r,a+2*step,second-2*r,a+3*step,'?']}),
   puzzle('Reparto entre cajas',`Hay ${total} fichas en tres cajas. Dos cajas tienen la misma cantidad. La tercera tiene ${a} fichas más que una de ellas. ¿Cuántas hay en una de las cajas iguales?`,groups,
    'Retira primero las fichas extra. Entonces las tres cajas quedan iguales.',
    `Al quitar las ${a} fichas de más, quedan ${total-a} fichas para tres cajas iguales. ${total-a} ÷ 3 = ${groups}.`)
  ];
 }
};

function settings(data){
 const family=data.family;
 const level=Number(data.level);
 const length=Number(data.length);
 if((family!=='mixto'&&!Object.hasOwn(families,family))||![1,2].includes(level)||![6,12].includes(length)){
  throw Error('Elige una temática, un nivel y una longitud válidos.');
 }
 return {family,level,length,limit:duration[level]};
}

function buildQuestions({family,level,length}){
 const selected=family==='mixto'?shuffle(Object.keys(families)):[family];
 const banks=new Map(selected.map(key=>{
  const pool=Array.from({length:12},()=>kinds[key](level)).flat();
  const unique=[...new Map(pool.map(question=>[JSON.stringify([question.title,question.text,question.visual]),question])).values()];
  return [key,shuffle(unique)];
 }));
 const questions=[];
 while(questions.length<length){
  for(const key of selected){
   if(questions.length===length)break;
   const question=banks.get(key).pop();
   if(!question)throw Error('No hay suficientes acertijos para esa configuración. Vuelve a intentarlo.');
   questions.push({...question,family:key});
  }
 }
 return questions;
}

function publicQuestion({title,text,family,visual}){
 return {title,text,family,visual};
}

module.exports={settings,buildQuestions,publicQuestion};
