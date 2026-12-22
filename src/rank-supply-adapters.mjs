import {normalizeISBN} from './demand-data-adapter.mjs';
// Only complete, verified monthly counts for all required libraries qualify.
// Input rows are already ISBN-aggregated, with verified KDC main class.
export function andongClassRanks(snapshots,month,libraryIds){
 if(!Array.isArray(libraryIds)||!libraryIds.length||new Set(libraryIds).size!==libraryIds.length)return [];
 const totals=new Map();
 for(const id of libraryIds){
  const matches=snapshots.filter(s=>s.libraryId===id&&s.month===month&&s.complete===true&&s.classificationVerified===true&&s.kind==='monthly');
  if(matches.length!==1||!Array.isArray(matches[0].rows))return [];
  const seen=new Set();
  for(const r of matches[0].rows){
   const isbn=normalizeISBN(r.isbn);
   if(!isbn||!/^\d$/.test(r.kdc)||!Number.isSafeInteger(r.count)||r.count<0||seen.has(isbn))return [];
   seen.add(isbn);
   const old=totals.get(isbn);
   if(old&&old.kdc!==r.kdc)return [];
   const count=(old?.count??0)+r.count;
   if(!Number.isSafeInteger(count))return [];
   totals.set(isbn,{isbn,kdc:r.kdc,count});
  }
 }
 return Array.from({length:10},(_,i)=>{
  const kdc=String(i),rows=[...totals.values()].filter(r=>r.kdc===kdc&&r.count>0).sort((a,b)=>b.count-a.count||a.isbn.localeCompare(b.isbn));
  let rank=0,previous=null;
  return {source:'andong',month,kdc,verified:true,classificationVerified:true,rows:rows.map((r,i)=>{if(r.count!==previous)rank=i+1;previous=r.count;return {isbn:r.isbn,rank};}).filter(r=>r.rank<=100)};
 });
}
// Explicitly verified YES24 native scope and rank semantics; no KDC mapping.
export function yes24RankList(response,meta){
 if(meta?.verified!==true||meta.rankVerified!==true||!['overall','category'].includes(meta.scope)||response?.success!==true||!Array.isArray(response.data?.items))return null;
 if(meta.scope==='category'&&(meta.classificationVerified!==true||typeof meta.category!=='string'||!meta.category.trim()))return null;
 const limit=meta.scope==='overall'?50:10;
 if(Number(response.data.currentPage)!==1||Number(response.data.pageSize)!==limit)return null;
 if(response.data.items.length>limit||response.data.items.some((r,i)=>Number(r.sortOrder)!==i+1))return null;
 const rows=response.data.items.flatMap(r=>{
  const isbn=normalizeISBN(r.isbn13),rank=Number(r.sortOrder);
  return isbn&&Number.isSafeInteger(rank)&&rank>=1&&rank<=limit?[{isbn,rank}]:[];
 });
 return {source:'sales',provider:'YES24',month:meta.month,scope:meta.scope,category:meta.category,verified:true,classificationVerified:meta.classificationVerified===true,rows};
}

// Official category-list response: native domestic root and immediate children only.
export function yes24Scopes(response){
 const rows=response?.data?.data;
 if(!Array.isArray(rows)||!rows.some(r=>r.categoryId==='001'&&r.categoryFullPath==='국내도서'))return [];
 const out=[{categoryId:'001',scope:'overall',pageSize:50}],seen=new Set(['001']);
 for(const r of rows){const parts=String(r.categoryFullPath??'').split('>').map(s=>s.trim());
 if(parts.length!==2||parts[0]!=='국내도서'||!parts[1]||typeof r.categoryId!=='string'||!/^001\d+$/.test(r.categoryId)||seen.has(r.categoryId))continue;
 seen.add(r.categoryId);out.push({categoryId:r.categoryId,scope:'category',category:parts[1],pageSize:10});}
 return out;
}
