import {CentralBudget} from './central-budget.mjs';
// Bind to one institution-wide Durable Object. No public route or automatic baseline.
export class BudgetLedger {
 constructor(state){this.budget=new CentralBudget(state.storage);}
 initialize(snapshot){return this.budget.initialize(snapshot);}
 reserve(kind,amount){return this.budget.reserve(kind,amount);}
}
