import {BudgetLedger} from '../src/budget-ledger.mjs';
export class InstitutionBudget {
 constructor(state){this.ledger=new BudgetLedger(state);}
 async fetch(request){
  if(request.method!=='POST')return new Response(null,{status:405});
  try{const body=await request.json();const path=new URL(request.url).pathname;
   if(path==='/initialize'){await this.ledger.initialize(body);return Response.json({ok:true});}
   if(path==='/reserve')return Response.json(await this.ledger.reserve(body.kind,body.amount));
   return new Response(null,{status:404});
  }catch{return Response.json({error:'budget rejected'},{status:409});}
 }
}
export default {fetch(){return new Response(null,{status:404});}};
