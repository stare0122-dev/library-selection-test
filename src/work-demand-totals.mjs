import {estimateLocalThreeYear,regionalLookup} from './local-demand-adapter.mjs';
import {nationalLookup} from './demand-data-adapter.mjs';
export function workDemandTotals(ids,context,month){
 const unique=[...new Set(ids.filter(Boolean))];
 const summarize=(fn,field)=>{const parts=unique.map(isbn=>({isbn,...fn(isbn)}));const known=parts.filter(x=>Number.isSafeInteger(x[field]));return {knownTotal:known.length?known.reduce((s,x)=>s+Math.max(0,x[field]),0):null,partial:known.length!==parts.length,parts};};
 const local=summarize(i=>estimateLocalThreeYear(i,context.local??[],month,context.recentHoldingByISBN?.get(i)===true),'raw');
 // Do not use mixed periods, missing baselines or negative differences as a complete work total.
 const periods=new Set(local.parts.map(p=>JSON.stringify([p.currentMonth,p.baselineMonth])));
 local.partial=local.partial||periods.size!==1||local.parts.some(p=>p.stale||p.raw<0||!['difference','nearestBaseline','recentHoldingTotal'].includes(p.status));
 return {local,national:summarize(nationalLookup(context.national,month),'count'),regional:summarize(i=>regionalLookup(i,context.regional??[],month,context.libraryIds??[]),'count')};
}
