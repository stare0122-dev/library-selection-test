import {selectPurchase} from './purchase-selection.mjs';
import {mixTied} from './purchase-tie-mix.mjs';
import {normalizeISBN} from './demand-data-adapter.mjs';
const verified=e=>e?.status==='confirmed'&&typeof e.source==='string'&&e.source.trim()&&typeof e.detail==='string'&&e.detail.trim();
const list=x=>Array.isArray(x)?x:x?[x]:[];
export function scorePurchase(rows,{expertise=false}={}){
 return rows.map(row=>{
 const e=row.evidence??{},g=row.generalEvidence??{};
 const scores=Object.fromEntries(['nationalLoan','sales','popularAuthor','recommendationAward'].map(k=>[k,Number(list(e[k]).some(verified))]));
 for(const k of ['shortage','update'])scores[k]=Number(list(g[k]).some(x=>x.verified===true&&verified(x)));
 scores.expertise=Number(expertise&&list(g.expertise).some(x=>x.verified===true&&verified(x)&&x.property==='http://lod.nl.go.kr/ontology/fieldOfActivity'));
 return {...row,scores,score:Object.values(scores).reduce((a,b)=>a+b,0),maxScore:expertise?7:6};
 });
}
export function selectScoredPurchase(rows,{total,shares,ownedISBNs=[],approvedDuplicateISBNs=[],expertise=false,popularityShare=70,publication,popularityByClass}){
 const scored=scorePurchase(rows,{expertise});
 const initial=selectPurchase({total,shares,priorityShare:0});
 const remaining=initial.remaining.slice(),selected=[],review=[],seen=new Set();
 const owned=new Set(ownedISBNs.map(normalizeISBN)),exceptions=new Set(approvedDuplicateISBNs.map(normalizeISBN));
 const groups=new Map();
 for(const row of scored){
 const isbn=normalizeISBN(row.isbn),k=row.kdcClass;
 if(!isbn||!Number.isInteger(k)||k<0||k>9||row.eligible!==true||row.eligibilityVerified!==true||!Number.isSafeInteger(row.price)||row.price<=0||row.priceVerified!==true||!row.priceSource?.trim()||(owned.has(isbn)&&!exceptions.has(isbn))){review.push({isbn,row,reason:'적격·가격·분류·소장 확인 필요'});continue;}
 if(seen.has(isbn)){review.push({isbn,row,reason:'회차 중복'});continue;}seen.add(isbn);
 const key=k*10+row.score;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
 }
 for(const key of [...groups.keys()].sort((a,b)=>Math.floor(a/10)-Math.floor(b/10)||b%10-a%10)){
 const k=Math.floor(key/10);let pending=groups.get(key),chosen=[];
 while(pending.length){
 const affordable=pending.filter(r=>r.price<=remaining[k]);
 for(const row of pending.filter(r=>r.price>remaining[k]))review.push({isbn:row.isbn,row,reason:'잔액 초과'});
 if(!affordable.length)break;
 let next;
 if(pending.length===1&&chosen.length===0)next=affordable[0];
 else {
 const rank=popularityByClass?.[k];
 if(rank?.verified!==true||!rank.source?.trim()||publication?.complete!==true)throw Error('동점 선정용 검증된 인기도 및 출판 모집단 필요');
 const order=mixTied([...chosen,...affordable],{popularityShare,counts:publication.counts,groupOf:r=>r.publicationGroup,popularityOrder:rank.isbns,selectedPrefix:chosen});
 next=order[chosen.length];
 }
 remaining[k]-=next.price;chosen.push(next);selected.push({...next,phase:'scored'});
 pending=affordable.filter(r=>r.isbn!==next.isbn);
 }
 }
 return {...initial,selected,review,remaining,unspent:remaining.reduce((a,b)=>a+b,0),rankingStatus:'unified-score',maxScore:expertise?7:6};
}
