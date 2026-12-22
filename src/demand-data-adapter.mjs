import {evaluateDemand} from './integrated-demand.mjs';
export function normalizeISBN(value){
  const s=String(value??'').replace(/[\s-]/g,'');
  return /^97[89]\d{10}$/.test(s)&&[...s].reduce((a,x,i)=>a+Number(x)*(i%2?3:1),0)%10===0?s:null;
}
export function latestCompletedMonth(date=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).formatToParts(date);
  const y=Number(parts.find(p=>p.type==='year').value),m=Number(parts.find(p=>p.type==='month').value);
  return new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7);
}
// Input is decompressed collector JSON. No network, no storage.
export function nationalLookup(snapshot,month){
  const valid=snapshot?.month===month&&snapshot.source==='국립중앙도서관 도서관 정보나루'&&snapshot.method==='ISBN sum'&&snapshot.counts&&typeof snapshot.counts==='object'&&!Array.isArray(snapshot.counts);
  return value=>{
    const isbn=normalizeISBN(value);
    const n=valid&&isbn&&Object.hasOwn(snapshot.counts,isbn)?snapshot.counts[isbn]:null;
    const available=Number.isSafeInteger(n)&&n>=0;
    const absent=Boolean(valid&&isbn&&!Object.hasOwn(snapshot.counts,isbn));
    return {isbn,month,count:available?n:null,evaluationCount:available?n:absent?0:null,status:available?'available':absent?'notListed':'unknown',source:valid?snapshot.source:null};
  };
}
export function connectDemand(record,{snapshot,month,confirmedEvidence={},localThreeYear,qualifyNational}={}){
  const national=nationalLookup(snapshot,month)(record.isbn);
  const evidence={...confirmedEvidence,localThreeYear};
  // No new cutoff: only an explicitly supplied approved rule may award a point.
  evidence.nationalLoan=[{status:national.status==='notListed'?'notMet':national.status==='available'&&typeof qualifyNational==='function'?(qualifyNational(national)===true?'confirmed':'unknown'):'unknown',source:national.source??'',detail:national.status==='notListed'?'정상 수집 목록 미등재 (평가 0회)':national.count===null?'미확인':national.month+' 전국 수집 대출 '+national.count+'회'}];
  return {national,evidence,demand:evaluateDemand(evidence)};
}
