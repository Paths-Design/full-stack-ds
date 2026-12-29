import assert from "node:assert/strict";
export async function install(page,input,query){
 const handle=await input.elementHandle();assert.ok(handle,"owned Command input exists");
 try{await page.evaluate(({input,query})=>{
  if(!(input instanceof HTMLInputElement))throw Error("Command probe requires native input");
  if(!Array.isArray(window.__interaction?.actions))throw Error("Command action trace missing");
  if(window.__examplesCommandAtomicHandler)document.removeEventListener("input",window.__examplesCommandAtomicHandler);
  window.__examplesCommandAtomicLog=[];
  window.__examplesCommandAtomicHandler=event=>{
   if(!event.composedPath().includes(input)||input.value!==query)return;
   const attempt={inputValue:input.value,inputConnected:input.isConnected,inputTrusted:event.isTrusted,beforeActions:[...window.__interaction.actions],keys:[]};window.__examplesCommandAtomicLog.push(attempt);
   for(const key of ["ArrowDown","Enter"]){attempt.keys.push(key);input.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true,composed:true,cancelable:true}))}
   attempt.afterActions=[...window.__interaction.actions];attempt.afterInputValue=input.value;
  };
  document.addEventListener("input",window.__examplesCommandAtomicHandler);
 },{input:handle,query})}finally{await handle.dispose()}
}
export async function remove(page){
 return page.evaluate(()=>{if(window.__examplesCommandAtomicHandler)document.removeEventListener("input",window.__examplesCommandAtomicHandler);delete window.__examplesCommandAtomicHandler;const attempts=structuredClone(window.__examplesCommandAtomicLog??[]);return {injections:attempts.length,attempts}});
}
export function assertAttempts(facts){
 assert.ok(Number.isInteger(facts.injections)&&facts.injections>=1,"same-task input injection actually fired");assert.equal(facts.injections,facts.attempts.length,"retain every matching input attempt");
 for(const attempt of facts.attempts){assert.equal(attempt.inputValue,"لا توجد");assert.equal(attempt.inputConnected,true,"keys target the connected native input");assert.deepEqual(attempt.keys,["ArrowDown","Enter"]);assert.deepEqual(attempt.beforeActions,[],"no action before same-task keys");assert.deepEqual(attempt.afterActions,[],"rejected option cannot activate before framework render")}
}
