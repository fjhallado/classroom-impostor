(function () {
 'use strict';
 function scoreForAnswer(elapsed, windowMs=15000) {
  return 1000+Math.round(30*Math.max(0,1-Math.max(0,elapsed)/windowMs));
 }
 const scoring={scoreForAnswer};
 if(typeof module==='object'&&module.exports)module.exports=scoring;
 else window.MADGameScoring=scoring;
})();
