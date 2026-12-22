import {reserveDailyBudget} from './daily-request-budget.mjs';
// Storage must provide atomic transactions; one institution uses one object.
export class CentralBudget {
 constructor(storage,clock=()=>new Date()){this.storage=storage;this.clock=clock;}
 day(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(this.clock());}
 async initialize(snapshot){
  return this.storage.transaction(async tx=>{
   const day=this.day();if(snapshot.day!==day||snapshot.confirmed!==true)throw Error('unconfirmed baseline');
   if(await tx.get(day))throw Error('already initialized');
   if(!Number.isInteger(snapshot.apiUsed)||snapshot.apiUsed<0||snapshot.apiUsed>1200||!Number.isInteger(snapshot.htmlUsed)||snapshot.htmlUsed<0||snapshot.htmlUsed>50)throw Error('invalid baseline');
   await tx.put(day,{day,confirmed:true,apiUsed:snapshot.apiUsed,htmlUsed:snapshot.htmlUsed});
  });
 }
 async reserve(kind,amount){
  return this.storage.transaction(async tx=>{
   const day=this.day(),current=await tx.get(day);
   if(!current)throw Error('daily baseline missing');
   const next=reserveDailyBudget(current,kind,amount,day);
   await tx.put(day,next);return {day,kind,amount};
  });
 }
}
