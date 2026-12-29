import assert from "node:assert/strict";
export const markup='<ul id="tree-example"><li id="tree-branch"><fsds-nav-tree id="tree-root"><ul id="tree-subitems"><li id="tree-leaf"><fsds-nav-tree-item id="tree-item"><a href="#tree-buttons" aria-current="page">Buttons</a></fsds-nav-tree-item></li></ul></fsds-nav-tree></li></ul>';
export function readNesting(list){
 const branch=list.querySelector("#tree-root"),inner=list.querySelector("#tree-subitems"),item=list.querySelector("#tree-item"),link=item?.querySelector("a");
 return {outerItems:[...list.children].map(el=>el.tagName),branchParent:branch?.parentElement?.tagName??null,innerParent:inner?.parentElement?.tagName??null,innerTag:inner?.tagName??null,innerItems:inner?[...inner.children].map(el=>el.tagName):[],itemParent:item?.parentElement?.tagName??null,linkParent:link?.parentElement?.tagName??null};
}
// Run before the client bundle can register its custom elements.
export async function prepare(page){
 const registered=await page.evaluate(html=>{if(document.getElementById("tree-example"))throw Error("duplicate literal tree fixture");window.__navTreeBeforeRegistered={branch:!!customElements.get("fsds-nav-tree"),item:!!customElements.get("fsds-nav-tree-item")};document.body.insertAdjacentHTML("beforeend",html);window.__navTreeLiteralHTML=html;return window.__navTreeBeforeRegistered},markup);
 assert.deepEqual(registered,{branch:false,item:false},"literal fixture precedes custom-element definitions");
 const before=await page.locator("#tree-example").evaluate(readNesting);await page.evaluate(value=>{window.__navTreeBefore=value},before);
}
export function clientPrefix(){
 return 'const treeHTML='+JSON.stringify(markup)+';let list=document.getElementById("tree-example");const readTreeNesting='+readNesting.toString()+';if(!list){extra.insertAdjacentHTML("beforeend",treeHTML);list=extra.querySelector("#tree-example");window.__navTreeLiteralHTML=treeHTML;window.__navTreeBeforeRegistered={branch:!!customElements.get("fsds-nav-tree"),item:!!customElements.get("fsds-nav-tree-item")};window.__navTreeBefore=readTreeNesting(list)}else{extra.append(list)}window.__readNavTreeNesting=()=>readTreeNesting(list);';
}
