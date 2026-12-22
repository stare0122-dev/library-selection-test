// Browser-compatible pure evaluation. Inputs are already verified evidence, not raw API rows.
export const ITEMS = Object.freeze(['nationalLoan','andongLoan','sales','popularAuthor','persistentTopic','recommendationAward','localValue']);
export function evaluateDemand(input={}) {
  const items=ITEMS.map(key=>{
    const rows=Array.isArray(input[key])?input[key]:[];
    const confirmed=rows.filter(e=>e?.status==='confirmed' && typeof e.source==='string' && e.source.trim() && typeof e.detail==='string' && e.detail.trim());
    return {key,point:Number(confirmed.length>0),status:confirmed.length?'confirmed':rows.length&&rows.every(e=>e?.status==='notMet')?'notMet':'unknown',evidence:rows};
  });
  const raw=input.localThreeYear;
  const known=typeof raw==='number'&&Number.isFinite(raw);
  return {score:items.reduce((s,x)=>s+x.point,0),items,localThreeYear:{raw:known?raw:null,evaluation:known?Math.max(0,raw):0,status:known?'available':'unknown'}};
}
// Upstream must determine protection and approved five-stage classification.
export function rankMoveCandidates(records) {
  const eligible=[], withheld=[];
  for(const row of records){
    if(row.protected!==false || !Number.isInteger(row.stage)||row.stage<1||row.stage>5){
      withheld.push(row); continue;
    }
    eligible.push({...row,demand:evaluateDemand(row.evidence)});
  }
  const cumulative=x=>Number.isSafeInteger(x)&&x>=0?x:0;
  const year=x=>Number.isInteger(x)&&x>0?x:Infinity;
  const holding=x=>Number.isFinite(x)&&x>=0?x:-Infinity;
  const cmp=(a,b)=>a===b?0:a<b?-1:1;
  const collator=new Intl.Collator('ko',{numeric:true});
  const call=x=>typeof x.callNumber==='string'?x.callNumber.trim().normalize('NFC'):'';
  const callCmp=(a,b)=>!a&&!b?0:!a?1:!b?-1:collator.compare(a,b);
  eligible.sort((a,b)=>cmp(a.stage,b.stage)||cmp(cumulative(a.latestLoanCount),cumulative(b.latestLoanCount))||cmp(a.demand.score,b.demand.score)||cmp(a.demand.localThreeYear.evaluation,b.demand.localThreeYear.evaluation)||cmp(year(a.publicationYear),year(b.publicationYear))||cmp(holding(b.holdingDays),holding(a.holdingDays))||callCmp(call(a),call(b))||collator.compare(String(a.id??''),String(b.id??''))||cmp(String(a.id??''),String(b.id??'')));
  return {eligible,withheld};
}
