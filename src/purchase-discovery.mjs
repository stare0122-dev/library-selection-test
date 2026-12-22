import {normalizeISBN} from './demand-data-adapter.mjs';
import {actualKdcGroup,validAddCode} from './bookstore-kdc.mjs';
import {workflowDemand} from './workflow-demand.mjs';
const clean=x=>String(x??'').trim();
const date=x=>/^\d{8}$/.test(x)&&new Date(x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6)).toString()!=='Invalid Date'&&new Date(x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6)).toISOString().slice(0,10).replaceAll('-','')===x;
// Reuse the ISBN KDC supply workflow's actual response fields. No fetch or price inference.
export function isbnCandidates(pages,{start,end,asOf}){
 if(![start,end,asOf].every(date)||start>end||end>asOf)throw Error('invalid period');
 const index=new Map(),review=[];let raw=0,total=null,complete=true;
 for(const page of pages){
  if(!Array.isArray(page.docs))throw Error('invalid ISBN response');
  const n=Number(clean(page.TOTAL_COUNT).replaceAll(',',''));if(!Number.isSafeInteger(n)||n<0)throw Error('invalid total');
  if(total!==null&&n!==total)complete=false;total=n;
  for(const row of page.docs){
   raw++;const isbn=normalizeISBN(row.EA_ISBN),planned=clean(row.PUBLISH_PREDATE);
   if(!isbn||clean(row.EBOOK_YN)!=='N'||clean(row.FORM)!=='종이책'||!date(planned)||planned<start||planned>end){review.push({isbn,reason:'ISBN·형태·예정일 확인 필요'});continue;}
   const k=clean(row.KDC),a=clean(row.EA_ADD_CODE),actual=actualKdcGroup(k),group=actual??(validAddCode(a)?a.slice(-3):null);
   const record={isbn,planned,group,actualKdc:actual?k:null,addCode:validAddCode(a)?a:null,classificationBasis:actual?'KDC':group?'ISBN 부가기호 대체지표':null,source:'국립중앙도서관 ISBN API',eligible:false,eligibilityVerified:false};
   if(index.has(isbn)){const old=index.get(isbn);if(old.group!==group||old.planned!==planned||old.actualKdc!==record.actualKdc||old.addCode!==record.addCode){old.conflict=true;review.push({isbn,reason:'ISBN 자료 충돌'});}}else index.set(isbn,record);
  }
 }
 return {candidates:[...index.values()],review,raw,total,complete:complete&&total!==null&&raw===total};
}
// Explicit candidate IDs from independent sources, including titles outside the new-book list.
export function discoverPurchase({newBooks=[],routeISBNs=[],bibliography=[],context={}}={}){
 const index=new Map(),review=[];
 const add=(value,origin)=>{const isbn=normalizeISBN(value);if(!isbn)return;if(!index.has(isbn))index.set(isbn,new Set());index.get(isbn).add(origin);};
 for(const b of newBooks)if(!b.conflict)add(b.isbn,'신간 공급');
 for(const b of routeISBNs)if(b.verified===true&&clean(b.source)&&clean(b.detail)&&['nationalLoan','sales','popularAuthor','recommendationAward'].includes(b.route))add(b.isbn,b.route);
 const bib=new Map(),conflicts=new Set();for(const b of bibliography){const isbn=normalizeISBN(b.isbn);if(!isbn||b.independentVerified!==true||!clean(b.source)||!clean(b.title))continue;if(bib.has(isbn))conflicts.add(isbn);else bib.set(isbn,b);}
 const candidates=[];
 for(const [isbn,origins] of index){const b=bib.get(isbn);if(!b||conflicts.has(isbn)){review.push({isbn,origins:[...origins],reason:'독립 서지 확인 필요'});continue;}
 const d=workflowDemand({...b,isbn},context,'purchase');
 candidates.push({isbn,origins:[...origins],routes:d.routes,evidence:d.evidence,eligible:false,eligibilityVerified:false});
 }
 return {candidates,review,finalDecision:false};
}
