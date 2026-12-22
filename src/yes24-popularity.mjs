import {normalizeISBN} from './demand-data-adapter.mjs';
export const popularitySource='https://developers.yes24.com/api-doc/category-newproduct';
export async function collectPopularity({categoryId,request,pageBudget=1}){
 if(!/^\d+$/.test(categoryId)||!Number.isInteger(pageBudget)||pageBudget<1||pageBudget>600||typeof request!=='function')throw Error('invalid scope or budget');
 const isbns=[],seen=new Set();let total=null,complete=false;
 for(let page=1;page<=pageBudget;page++){
 const r=await request('newproduct',{categoryId,sort:'Sales',page,pageSize:100,detail:'N'});
 const d=r?.data;
 if(r?.success!==true||!Array.isArray(d?.items)||d.currentPage!==page||d.pageSize!==100||!Number.isSafeInteger(d.totalCount)||d.totalCount<0)throw Error('unverified page');
 if(total!==null&&total!==d.totalCount)throw Error('population changed');total=d.totalCount;
 if(d.items.length!==Math.min(100,Math.max(0,total-(page-1)*100)))throw Error('incomplete page');
 for(let i=0;i<d.items.length;i++){const x=d.items[i],isbn=normalizeISBN(x.isbn13);
 if(x.sortOrder!==i+1+(page-1)*100)throw Error('rank continuity unverified');
 if(!isbn)continue;if(seen.has(isbn))throw Error('duplicate ISBN across ranking');seen.add(isbn);isbns.push(isbn);}
 if(page*100>=total){complete=true;break;}
 }
 return {categoryId,source:popularitySource,sort:'Sales',isbns,complete,verified:true,coverage:{kind:'newproduct',websiteRegistrationMonths:2,apiWindowVerified:false,publicationWindowVerified:false}};
}
// Only a single comparable native scope can supply a class order; never merge incomparable ranks.
export function classPopularityInput(lists,scopeByClass){
 const out={};for(const [k,scope] of Object.entries(scopeByClass??{})){
 const l=lists.find(x=>x.categoryId===scope);
 if(l?.verified===true&&l.sort==='Sales')out[k]={...l};
 }return out;
}
