import {normalizeISBN} from './demand-data-adapter.mjs';
const clean=v=>typeof v==='string'?v.normalize('NFKC').trim():'';
export function valueSupply({recommendations=[],regional=[],publishers={},keywords={}}={}){
 const index=new Map();
 const add=(r,type)=>{const isbn=normalizeISBN(r.isbn);if(!isbn||r.verified!==true||!clean(r.source)||!clean(r.detail))return;
 if(!index.has(isbn))index.set(isbn,{recommendationAward:[],localValue:[]});
 const key=type==='recommendationAward'?type:'localValue';
 index.get(isbn)[key].push({...r,isbn,type});};
 for(const r of recommendations)add(r,'recommendationAward');
 for(const r of regional)if(['content','publisher','author'].includes(r.type)&&(r.type!=='author'||['author','coauthor'].includes(r.role)))add(r,r.type);
 const names=new Set((publishers.entries??[]).filter(x=>x.status!=='제외/삭제/전출').map(x=>clean(x.name)).filter(Boolean));
 return {lookup:isbn=>index.get(normalizeISBN(isbn))??{recommendationAward:[],localValue:[]},candidates:record=>({publisher:names.has(clean(record.publisher)),terms:(keywords.entries??[]).filter(x=>clean(x.term)&&clean(record.title).includes(clean(x.term))).map(x=>x.term),verified:false}),coverage:{publisherNames:names.size,keywords:(keywords.entries??[]).length,publisherActive:publishers.active===true,keywordActive:keywords.active===true}};
}
