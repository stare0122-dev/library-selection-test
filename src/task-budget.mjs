// Per-task cumulative cap in addition to the institution-wide atomic ledger.
// A task must reuse this instance for its entire lifetime.
export function taskBudget(ledger){
 const used={api:0,html:0},caps={api:600,html:25};let tail=Promise.resolve();
 return {reserve(kind,amount){
 const run=tail.then(async()=>{
 if(!Object.hasOwn(caps,kind)||!Number.isInteger(amount)||amount<1||used[kind]+amount>caps[kind])throw Error('task budget exceeded');
 const result=await ledger.reserve(kind,amount);used[kind]+=amount;return result;
 });tail=run.catch(()=>{});return run;
 },usage:()=>({...used})};
}
