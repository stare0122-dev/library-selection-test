function normalizeISBN(value){const s=String(value??'').replace(/[\s-]/g,'');return /^97[89]\d{10}$/.test(s)&&[...s].reduce((a,x,i)=>a+Number(x)*(i%2?3:1),0)%10===0?s:null;}

export function salePointEvidence(response,isbn){
 const id=normalizeISBN(isbn);
 if(!id||response?.success!==true||!Array.isArray(response.data?.items))return {isbn:id,status:'unknown'};
 const matches=response.data.items.filter(x=>normalizeISBN(x.isbn13)===id);
 if(matches.length!==1)return {isbn:id,status:'unknown'};
 const value=matches[0].salePoint;
 return Number.isSafeInteger(value)&&value>=0?{isbn:id,status:'observed',value}:{isbn:id,status:'unknown'};
}
export async function lookupSalePoint(isbn,request){
 const id=normalizeISBN(isbn);if(!id)throw Error('invalid ISBN');
 return salePointEvidence(await request('goods/itemDetail',{searchType:'ISBN13',query:id,detail:'Y'}),id);
}
export function compareSalesOrder(items){
 const points=items.map(x=>x.salePoint);
 if(points.length<2||points.some(x=>!Number.isSafeInteger(x)||x<0))return {verified:false,reason:'missing sample'};
 return {verified:points.every((x,i)=>i===0||points[i-1]>=x),count:points.length};
}


import assert from 'node:assert/strict';
const isbn='9780000000002';
assert.equal(normalizeISBN(isbn),isbn);
assert.equal(salePointEvidence({success:true,data:{items:[{isbn13:isbn,salePoint:0}]}},isbn).value,0);
assert.equal(salePointEvidence({success:true,data:{items:[{isbn13:isbn,salePoint:null}]}},isbn).status,'unknown');
assert.equal(compareSalesOrder([{salePoint:9},{salePoint:2}]).verified,true);
assert.equal(compareSalesOrder([{salePoint:2},{salePoint:9}]).verified,false);
console.log('SYNTHETIC_SALE_POINT_PASS');
