export function institutionBudget(env){
 if(!env?.INSTITUTION_BUDGET)throw Error('budget binding missing');
 const stub=env.INSTITUTION_BUDGET.get(env.INSTITUTION_BUDGET.idFromName('institution'));
 async function post(path,body){
 const r=await stub.fetch('https://budget.internal/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok)throw Error('central budget rejected');
 return r.json();
 }
 return {reserve:(kind,amount)=>post('reserve',{kind,amount}),initialize:snapshot=>post('initialize',snapshot)};
}
