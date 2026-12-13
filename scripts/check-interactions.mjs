// 驗證正式產物的事件處理，不需要圖形環境或瀏覽器。
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { dist, release } from './check-pages.mjs';

class El {
 constructor(){this.classList={toggle:(k,v)=>this[k]=v};this.children=[];this.dataset={};this.style={}}
 setAttribute(k,v){this[k]=v}
 append(child){this.children.push(child)}
 replaceChildren(...kids){this.children=kids}
 focus(){}
 getContext(){return null}
 get relList(){return {supports:()=>true}}
 contains(e){return this===e}
}
const tabs=[new El(),new El(),new El()];
const elements=Object.fromEntries(['.stats','.hand','#hint','.slots','#cast','#auto','#reset'].map(x=>[x,new El()]));
const get=k=>elements[k];
let point, longPress;
globalThis.document = {
  querySelector: get, querySelectorAll: () => tabs, createElement: () => new El(),
  elementFromPoint: () => point,
};
globalThis.matchMedia = () => ({ matches: true, addEventListener(){}, removeEventListener(){} });
globalThis.setTimeout = f => {longPress = f;};
globalThis.clearTimeout = () => {longPress = null;};
const entry = release.find(path => path.startsWith('assets/index-'));
await import(pathToFileURL(resolve(dist, entry)));
const handle=(i,type='tap')=>{
 const button=get('.hand').children[i];assert.ok(!button.disabled);
 button.onpointerdown({isPrimary:true,button:0});
 point=type==='drag'?get('#hint'):button;
 if(type==='long')longPress();
 if(type==='cancel')button.onpointercancel();
 button.onpointerup({clientX:20,clientY:60});
 button.onpointerleave({buttons:0});
 button.onclick({detail:1});
}
const metrics=()=>[...get('.stats').innerHTML.matchAll(/aria-label="([^"]+)"/g)].map(m=>m[1]).join('/');
const cast=get('#cast'),reset=get('#reset');
assert.equal(cast.textContent,'破浪斬');assert.equal(metrics(),'攻擊 5/耗時 5');
for(const gesture of ['long','cancel','drag']){
 handle(0,gesture);assert.equal(metrics(),'攻擊 5/耗時 5')
}
handle(0);handle(1);
assert.equal(metrics(),'攻擊 7/護甲 1/耗時 6'); assert.equal(cast.disabled,true);
handle(2);
assert.equal(metrics(),'攻擊 9/護甲 1/耗時 7'); assert.equal(cast.disabled,false);
get('.slots').children[1].onclick();
assert.equal(cast.disabled,true);assert.equal(get('.hand').children[1].selected,false);
assert.equal(get('.hand').children[2].selected,true);
handle(4);assert.equal(metrics(),'攻擊 9/護甲 1/耗時 6/自抽 1');
cast.onclick();assert.equal(cast.disabled,true);
assert.match(get('#hint').textContent,/已出招/);
reset.onclick();
get('#auto').checked=true;
for(let i=0;i<3;i++){
 tabs[i].onclick();
 for(let j=0;j<=i;j++)handle(j);
 assert.match(get('#hint').textContent,/已出招/);assert.ok(cast.disabled);
}
console.log('PASS 建置檔模擬操作，無 WebGL 2 時長按、滑出、取消、退牌與手動、自動出招');
