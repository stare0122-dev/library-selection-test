// One durable institution gate; hold through response consumption.
export class RequestGate {
 constructor(storage,clock=Date.now){this.storage=storage;this.clock=clock;}
 async acquire(token){
 if(typeof token!=='string'||!token)throw Error('token required');
 return this.storage.transaction(async tx=>{
 const now=this.clock(),s=await tx.get('request-gate');
 if(s?.token||now<(s?.next??0))throw Error('institution busy');
 await tx.put('request-gate',{token,next:0});return {ok:true};
 });
 }
 async release(token){
 return this.storage.transaction(async tx=>{
 const s=await tx.get('request-gate');if(!s?.token||s.token!==token)throw Error('invalid lease');
 await tx.put('request-gate',{token:null,next:this.clock()+2000});return {ok:true};
 });
 }
}
