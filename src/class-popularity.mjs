import {normalizeISBN} from './demand-data-adapter.mjs';
import {kdcClass} from './kdc-class.mjs';
export function classPopularity(record,lists,month,workISBNs=[]){
 const isbn=normalizeISBN(record.isbn),kdc=kdcClass(record.callNumber),items={nationalLoan:[],andongLoan:[],sales:[]};
 const ids=new Set([isbn,...workISBNs.map(normalizeISBN).filter(Boolean)]);
 if(!isbn||!Array.isArray(lists))return {popular:false,items};
 for(const list of lists){
  if(list.month!==month||list.verified!==true||!Array.isArray(list.rows))continue;
  let key,limit,label;
  if(['national','andong'].includes(list.source)&&kdc!==null&&list.kdc===kdc&&list.classificationVerified===true){
   key=list.source==='national'?'nationalLoan':'andongLoan';limit=100;label='KDC '+kdc+'00';
  }else if(list.source==='sales'&&list.provider==='YES24'){
   if(list.scope==='overall'){key='sales';limit=50;label='YES24 종합';}
   else if(list.scope==='category'&&list.classificationVerified===true&&typeof list.category==='string'&&list.category.trim()){key='sales';limit=10;label='YES24 '+list.category;}
  }
  if(!key)continue;
  const match=list.rows.filter(r=>ids.has(normalizeISBN(r.isbn))&&Number.isSafeInteger(r.rank)&&r.rank>=1&&r.rank<=limit);
  if(match.length)items[key].push({status:'confirmed',source:list.source,detail:month+' '+label+' '+Math.min(...match.map(r=>r.rank))+'위; 근거 ISBN '+[...new Set(match.map(r=>r.isbn))].join(', ')});
 }
 return {popular:Object.values(items).some(x=>x.length),items};
}
