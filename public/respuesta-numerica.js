(function () {
 'use strict';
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
 if(typeof module==='object'&&module.exports)module.exports={checkAnswer};
 else window.MADGameAnswer={checkAnswer};
})();
