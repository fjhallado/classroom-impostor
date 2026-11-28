'use strict';

const {randomInt}=require('node:crypto');
const range=(min,max)=>Array.from({length:max-min+1},(_,i)=>min+i);
const signed=n=>n<0?'(−'+Math.abs(n)+')':String(n);
const power=(base,exponent)=>signed(base)+({2:'²',3:'³',4:'⁴',5:'⁵'}[exponent]);
const number=(text,n,d=1)=>({text,kind:'number',n,d});
const yesNo=(text,correct)=>({text,kind:'choice',correct});

function pairs(left,right,make){
 return left.flatMap(a=>right.flatMap(b=>make(a,b)));
}

function prime(n){
 if(n<2)return false;
 for(let d=2;d*d<=n;d++)if(n%d===0)return false;
 return true;
}

const topics={
 naturales(level){
  if(level===1)return pairs(range(3,18),range(2,9),(a,b)=>[
   number(a+' + '+b,a+b),number((a+b)+' − '+b,a),number(a%9+2+' × '+b,(a%9+2)*b)
  ]);
  if(level===2)return pairs(range(4,16),range(3,11),(a,b)=>[
   number((a*10)+' + '+(b*2+1),a*10+b*2+1),number((a*b)+' ÷ '+b,a)
  ]);
  return pairs(range(3,14),range(3,12),(a,b)=>[
   number((a*25)+' + '+(b*9),a*25+b*9),number((a+10)+' × '+b,(a+10)*b),
   number((a*b+100)+' − '+(b+10),a*b+90-b)
  ]);
 },
 enteros(level){
  const limit=[0,9,18,30][level];
  const arithmetic=pairs(range(2,limit),range(2,9),(a,b)=>[
   number(signed(-a)+' + '+b,b-a),number(a+' − '+signed(-b),a+b),
   number(signed(-a)+' − '+signed(-b),b-a)
  ]);
  if(level===1)return arithmetic;
  const products=pairs(range(2,level===2?7:12),range(2,9),(a,b)=>[
   number(signed(-a)+' × '+b,-a*b),number(signed(-a*b)+' ÷ '+signed(-b),a)
  ]);
  return [...arithmetic,...products];
 },
 combinadas(level){
  return pairs(range(3,level===1?11:15),range(2,8),(a,b)=>{
   const c=b%4+2;
   if(level===1)return [
    number(a+' + '+b+' × '+c,a+b*c),number('('+a+' + '+b+') × '+c,(a+b)*c)
   ];
   if(level===2)return [
    number(a+' − '+b+' × '+c,a-b*c),number('('+a+' − '+b+') × '+c,(a-b)*c),
    number((a*b)+' ÷ '+b+' + '+c+' × 2',a+2*c)
   ];
   return [
    number(signed(-a)+' + '+b+' × ('+c+' − 7)',-a+b*(c-7)),
    number('('+a+' − '+signed(-b)+') × '+c+' − '+b,(a+b)*c-b)
   ];
  });
 },
 fracciones(level){
  if(level===1)return pairs(range(4,12),range(1,3),(d,a)=>[
   number(a+'/'+d+' + 1/'+d,a+1,d),number((a+1)+'/'+d+' − 1/'+d,a,d)
  ]);
  if(level===2)return pairs(range(2,6),range(1,4),(d,a)=>[
   number('1/'+d+' + '+a+'/'+(2*d),2+a,2*d),number(a+'/'+d+' − 1/'+(2*d),2*a-1,2*d)
  ]);
  return pairs(range(2,7),range(2,6),(d,a)=>[
   number('1/'+d+' + 1/'+(d+1),2*d+1,d*(d+1)),
   number('('+a+'/'+(a+1)+') × ('+(a+1)+'/'+(d+2)+')',a,d+2),
   number('3/'+d+' − 1/'+(2*d),5,2*d)
  ]);
 },
 potencias(level){
  const examples=[
   ...range(2,[0,12,15,20][level]).map(base=>[base,2]),
   ...range(2,[0,5,8,10][level]).map(base=>[base,3]),
   ...(level===3?[[2,4],[3,4],[4,4],[2,5]]:[])
  ];
  const direct=examples.flatMap(([base,exponent])=>[
   number(power(base,exponent),base**exponent),
   number('Completa: '+base+' elevado a ? = '+base**exponent,exponent)
  ]);
  return level===1?direct:direct.concat(examples.map(([base,exponent])=>number(power(-base,exponent),(-base)**exponent)));
 },
 raices(level){
  const squares=range(2,[0,12,16,25][level]).flatMap(n=>[
   number('√'+n*n,n),yesNo('¿√'+n*n+' = '+(n+1)+'?',false),yesNo('¿√'+n*n+' = '+n+'?',true)
  ]);
  if(level===1)return squares;
  return squares.concat(range(2,level===2?6:10).map(n=>number('∛'+n**3,n)));
 },
 primos(level){
  const bounds=[[0,0],[2,49],[17,109],[37,163]][level];
  return range(...bounds).map(n=>yesNo('¿'+n+' es un número primo?',prime(n)));
 },
 divisibilidad(level){
  const divisors=[[],[2,3,5,10],[3,4,5,9,10],[4,6,8,9,11]][level];
  return pairs(divisors,range(3,level===1?14:25),(d,n)=>[
   yesNo('¿'+d*n+' es divisible entre '+d+'?',true),
   yesNo('¿'+(d*n+1)+' es divisible entre '+d+'?',false)
  ]);
 },
 multiplos(level){
  return pairs(range(2,[0,7,10,12][level]),range(2,[0,8,11,14][level]),(d,n)=>[
   number('Siguiente múltiplo de '+d+' después de '+d*n,d*(n+1))
  ]);
 }
};

function shuffle(values){
 for(let i=values.length-1;i>0;i--){
  const j=randomInt(i+1);
  [values[i],values[j]]=[values[j],values[i]];
 }
 return values;
}

function buildQuestions(selected,level,length){
 if(!selected.length)throw Error('Elige al menos una temática.');
 const banks=new Map(selected.map(topic=>{
  const all=topics[topic](level);
  const unique=[...new Map(all.map(question=>[question.text,question])).values()];
  return [topic,shuffle(unique)];
 }));
 const result=[];
 // Alterna las temáticas seleccionadas y evita repetir enunciados.
 while(result.length<length){
  for(const topic of shuffle([...selected])){
   if(result.length===length)break;
   const question=banks.get(topic).pop();
   if(!question)throw Error('No hay suficientes preguntas para esta carrera.');
   result.push(question);
  }
 }
 return result;
}

function checkAnswer(question,value){
 if(typeof value!=='string'||value.length>32)return null;
 const clean=value.trim().replace(/[−–]/g,'-').replace(/\s*\/\s*/g,'/');
 if(question.kind==='choice'){
  if(clean!=='si'&&clean!=='no')return null;
  return (clean==='si')===question.correct;
 }
 const match=clean.match(/^([+-]?\d{1,6})(?:(?:\/(\d{1,6}))|(?:[.,](\d{1,6})))?$/);
 if(!match)return null;
 const [,whole,divisor,decimals]=match;
 let n=Number(whole),d=1;
 if(divisor){
  d=Number(divisor);
  if(!d)return null;
 }else if(decimals){
  d=10**decimals.length;
  n=n*d+(whole.startsWith('-')?-1:1)*Number(decimals);
 }
 return n*question.d===question.n*d;
}

module.exports={topicNames:Object.keys(topics),buildQuestions,checkAnswer};
