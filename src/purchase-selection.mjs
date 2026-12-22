import {purchaseBudget} from './purchase-budget.mjs';
import {normalizeISBN} from './demand-data-adapter.mjs';
// Caller supplies reviewed, ordered candidates; no ranking or inferred eligibility.
export function selectPurchase({total,shares,priorityShare,priority=[],general=[],ownedISBNs=[],approvedDuplicateISBNs=[],supplement=[],supplementTargets={}}){
 const zero=Array(10).fill(0),initial=purchaseBudget({total,shares,priorityShare,prioritySpent:zero});
 const owned=new Set(ownedISBNs.map(normalizeISBN).filter(Boolean)),exceptions=new Set(approvedDuplicateISBNs.map(normalizeISBN).filter(Boolean)),seen=new Set(),selected=[],review=[],spent=zero.slice();
 const supplementCounts={};
 let priorityRemaining=initial.priorityCap;
 function scan(rows,phase,remaining){
  for(const row of rows){
   const isbn=normalizeISBN(row.isbn),k=row.kdcClass,price=row.price;
   let reason=null;
   if(!isbn)reason='ISBN 미확인';
   else if(row.eligible!==true||row.eligibilityVerified!==true)reason='적격 확인 필요';
   else if(!Number.isInteger(k)||k<0||k>9)reason='주류 미확인';
   else if(!Number.isSafeInteger(price)||price<=0||row.priceVerified!==true||typeof row.priceSource!=='string'||!row.priceSource.trim())reason='가격 미확인';
   else if(seen.has(isbn))reason='회차 중복';
   else if(owned.has(isbn)&&!exceptions.has(isbn))reason='소장 중복 검토';
   else if(phase==='supplement'&&(!Object.hasOwn(supplementTargets,row.kdcGroup)||(supplementCounts[row.kdcGroup]??0)>=supplementTargets[row.kdcGroup]))reason='강목 보완 목표 도달';
   else if(price>(phase==='priority'?priorityRemaining:remaining[k]))reason='잔액 초과';
   if(reason){review.push({isbn,phase,reason,row});continue;}
   seen.add(isbn);selected.push({...row,isbn,phase});
   if(phase==='priority'){priorityRemaining-=price;spent[k]+=price;}else {remaining[k]-=price;if(phase==='supplement')supplementCounts[row.kdcGroup]=(supplementCounts[row.kdcGroup]??0)+1;}
  }
 }
 scan(priority,'priority');
 const allocation=purchaseBudget({total,shares,priorityShare,prioritySpent:spent}),remaining=allocation.general.slice();
 scan(general,'general',remaining);
 scan(supplement,'supplement',remaining);
 return {selected,review,supplementCounts,allocation,remaining,unspent:remaining.reduce((a,b)=>a+b,0),finalDecision:false};
}
