import {normalizeISBN} from './demand-data-adapter.mjs';
import {actualKdcGroup} from './bookstore-kdc.mjs';
import {compareWork} from './work-identity.mjs';
// Local holdings are a sample of publishing activity, not a national bibliography.
export function generalObservations(candidate,holdings,{source,verified}={}){
 if(verified!==true||typeof source!=='string'||!source.trim()||!Array.isArray(holdings))return {status:'unknown'};
 const group=actualKdcGroup(candidate.actualKdcVerified===true?candidate.actualKdc:null);
 if(!group)return {status:'unknown'};
 const norm=x=>typeof x==='string'?x.normalize('NFKC').trim().replace(/\s+/g,' '):'';
 const by=new Map(),conflicts=new Set();let unknown=0;
 for(const h of holdings){const id=normalizeISBN(h.isbn),g=actualKdcGroup(h.actualKdc);
 if(!id||!g){unknown++;continue;}
 const v={...h,isbn:id,group:g};if(by.has(id)){const old=by.get(id);if(['group','title','author','publisher','publicationYear'].some(k=>old[k]!==v[k]))conflicts.add(id);}else by.set(id,v);}
 const rows=[...by.values()].filter(h=>!conflicts.has(h.isbn)),same=rows.filter(h=>h.group===group);
 const year=candidate.publicationYear;
 const updates=Number.isSafeInteger(year)?same.filter(h=>Number.isSafeInteger(h.publicationYear)&&h.publicationYear<year&&h.isbn!==normalizeISBN(candidate.isbn)).flatMap(h=>{const m=compareWork(candidate,h);return ['candidate','review'].includes(m.status)?[{isbn:h.isbn,year:h.publicationYear,reason:m.reason}]:[]}):[];
 return {status:'reference',source,group,holdingISBNCount:same.length,unknownRows:unknown,conflictingISBNs:conflicts.size,updateCandidates:updates,limitations:['소장 ISBN 종수 대체지표','장서 부족 및 정보 갱신 확정 아님']};
}
