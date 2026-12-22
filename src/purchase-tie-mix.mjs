import {normalizeISBN} from './demand-data-adapter.mjs';
import {validAddCode} from './bookstore-kdc.mjs';
// Publication population is deduplicated before holdings checks.
export function publicationCounts(rows){
 const ids=new Map();
 for(const r of rows){const isbn=normalizeISBN(r.isbn);if(!isbn)continue;const g=!r.conflict&&validAddCode(r.addCode)?r.addCode.slice(-3):null;
 if(ids.has(isbn)&&ids.get(isbn)!==g)ids.set(isbn,null);else if(!ids.has(isbn))ids.set(isbn,g);}
 const counts={};let unknown=0;for(const g of ids.values()){if(g===null)unknown++;else counts[g]=(counts[g]??0)+1;}
 return {counts,unknown,total:ids.size};
}
// Input popularity order must already be verified by caller; no cross-category rank conversion.
export function mixTied(rows,{popularityShare=70,counts={},groupOf,popularityOrder,selectedPrefix=[]}){
 if(!Number.isInteger(popularityShare)||popularityShare<0||popularityShare>100)throw Error('invalid popularity share');
 if(typeof groupOf!=='function'||!Array.isArray(popularityOrder))throw Error('verified popularity order required');
 const rank=new Map(popularityOrder.map((x,i)=>[normalizeISBN(x),i]));
 const pending=[...new Map(rows.map(r=>[normalizeISBN(r.isbn),r])).values()];
 if(pending.some(r=>!rank.has(normalizeISBN(r.isbn))))throw Error('popularity order incomplete');
 pending.sort((a,b)=>rank.get(normalizeISBN(a.isbn))-rank.get(normalizeISBN(b.isbn)));
 const out=[...selectedPrefix],used={};let publication=0;
 const prior=new Set(out.map(r=>normalizeISBN(r.isbn)));for(let i=pending.length-1;i>=0;i--)if(prior.has(normalizeISBN(pending[i].isbn)))pending.splice(i,1);
 for(const r of out)if(r.tieRoute==='publication'){publication++;const g=groupOf(r);used[g]=(used[g]??0)+1;}
 while(pending.length){
 const target=Math.round((out.length+1)*(100-popularityShare)/100);
 let index=-1,route='popularity';
 if(publication<target){
 const groups=[...new Set(pending.map(groupOf))].filter(g=>Number.isSafeInteger(counts[g])&&counts[g]>0);
 const sum=groups.reduce((s,g)=>s+counts[g],0);
 groups.sort((a,b)=>((publication+1)*counts[b]/sum-(used[b]??0))-((publication+1)*counts[a]/sum-(used[a]??0))||String(a).localeCompare(String(b)));
 if(groups.length){index=pending.findIndex(r=>groupOf(r)===groups[0]);route='publication';publication++;used[groups[0]]=(used[groups[0]]??0)+1;}
 }
 if(index<0)index=0;
 out.push({...pending.splice(index,1)[0],tieRoute:route});
 }
 return out;
}
