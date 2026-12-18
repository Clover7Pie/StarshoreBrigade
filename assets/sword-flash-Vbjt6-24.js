var e=[`火`,`冰`,`雷`,`暗`],[t,n,r,i]=[0,1,2,3];function a(e,t,n){let r=r=>({id:e+(r+1),title:n[r],short:t[r],line:n[r]});return{forms:t,moves:[r(0),r(1),r(2),r(3)]}}var o={crab:{name:`潮甲巨蟹`,short:`巨蟹`,place:`赤礁淺灘`,weak:r,resist:t,fifth:`潮`,blade:`赤潮劍`,art:`並斬`,passive:`堅硬甲殼`,ore:`潮甲`,core:`赤潮核心`,hint:`單招達到 4 連就能震碎牌陣，削弱巨蟹的下一波攻勢。`,forms:[`淺灘`,`漲潮`,`巨浪`,`怒海`],moves:[{id:`pincer`,short:`雙鉗`,title:`雙鉗交擊`,line:`雙鉗從左右夾入`},{id:`surf`,short:`潮湧`,title:`漲潮浪湧`,line:`潮浪由下向上湧起`},{id:`eddy`,short:`漩渦`,title:`深海漩渦`,line:`漩渦捲起中央的牌`},{id:`breaker`,short:`怒潮`,title:`怒潮崩岸`,line:`兩道巨浪相撞`}]},dragon:{name:`月冠白龍`,short:`白龍`,place:`月冠海崖`,weak:t,resist:r,fifth:`星`,blade:`月華劍`,art:`穿月`,passive:`月光追擊`,ore:`月鱗`,core:`月華核心`,hint:`咆哮時，兩人各打出 4 連或追擊，就能合力破月。`,forms:[`初月`,`霜月`,`滿月`,`月蝕`],moves:[{id:`wind`,short:`翼掃`,title:`翼掃`,line:`上、下兩道風刃`},{id:`ice`,short:`吐息`,title:`星霜吐息`,line:`寒霜沿錐形擴散`},{id:`moon`,short:`咆哮`,title:`滿月咆哮`,line:`月輪即將墜落`},{id:`moon`,short:`月蝕`,title:`月蝕咆哮`,line:`蝕月即將墜落`}]},lava:{name:`熔獄炎蜥`,short:`炎蜥`,place:`熔岩火山`,weak:n,resist:t,fifth:`熔`,blade:`煉獄劍`,art:`獄炎`,passive:`熔岩之心`,ore:`熔晶`,core:`煉獄核心`,hint:`先消掉炸彈。收招時每顆扣 1 血，每波最多扣 2 血。`,...a(`lava`,[`火星`,`熔岩`,`噴發`,`煉獄`],[`火星飛濺`,`熔岩吐息`,`火山噴發`,`煉獄大爆發`])},frost:{name:`霜鏡九尾狐`,short:`九尾狐`,place:`永凍雪原`,weak:t,resist:n,fifth:`鏡`,blade:`霜鏡劍`,art:`鏡花`,passive:`寒霜結界`,ore:`冰尾`,core:`霜鏡核心`,hint:`冰封牌不能直接配對。用連消或援護斬破冰。`,forms:[`霜牙`,`冰鏡`,`吹雪`,`零度`],moves:[{id:`frost1`,short:`霜牙`,title:`霜牙`,line:`撕開寒霧，每排凍結 1 張牌`},{id:`frost2`,short:`冰鏡`,title:`冰鏡幻術`,line:`冰鏡交錯，每排凍結 2 張牌`},{id:`frost3`,short:`吹雪`,title:`九尾吹雪`,line:`九尾掀起雪浪，每排凍結 3 張牌`},{id:`frost4`,short:`零度`,title:`絕對零度`,line:`極光折入冰鏡，每排凍結 4 張牌並加入鏡牌`}]},forest:{name:`森冠巨鹿`,short:`巨鹿`,place:`遠古森林`,weak:i,resist:r,fifth:`芽`,blade:`翠森劍`,art:`森羅`,passive:`生命祝福`,ore:`森角`,core:`翠森核心`,hint:`每消掉一顆種子，巨鹿回復 2 血。留到收招就會枯萎。`,...a(`forest`,[`萌芽`,`蔓生`,`甦醒`,`復甦`],[`萌芽`,`蔓生`,`古樹甦醒`,`萬物復甦`])},thunder:{name:`雷鳴天鵬`,short:`天鵬`,place:`暴風山巔`,weak:n,resist:r,fifth:`羽`,blade:`天雷劍`,art:`雷火`,passive:`雷霆充能`,ore:`雷羽`,core:`天雷核心`,hint:`全隊合力消齊指定顏色，讓天鵬墜落，收招時追加合擊。`,forms:[`雷羽`,`雷雲`,`萬雷`,`天罰`],moves:[{id:`thunder1`,short:`雷羽`,title:`雷羽`,line:`金翅捲風，指定 2 色各 1 張`},{id:`thunder2`,short:`雷雲`,title:`雷雲風暴`,line:`雙翼引來雷雲，指定 3 色各 1 張`},{id:`thunder3`,short:`萬雷`,title:`萬雷轟頂`,line:`雷光交錯落地，指定 3 色各 2 張`},{id:`thunder4`,short:`天罰`,title:`天罰神雷`,line:`雷環覆蓋山巔，指定 4 色各 2 張並加入羽牌`}]},sand:{name:`金沙帝蠍`,short:`帝蠍`,place:`流沙遺跡`,weak:i,resist:t,fifth:`砂`,blade:`金沙劍`,art:`破砂`,passive:`沙漠獵手`,ore:`金螯`,core:`金沙核心`,hint:`第一對連消結束，流沙範圍內的牌會循箭頭移動一格。`,forms:[`沙塵`,`流沙`,`沙暴`,`沙海`],moves:[{id:`sand1`,short:`沙塵`,title:`沙塵`,line:`尾刺挑動沙層，每排標記 4 張`},{id:`sand2`,short:`流沙`,title:`流沙漩渦`,line:`流沙沒過石磚，每排標記 6 張`},{id:`sand3`,short:`沙暴`,title:`黃金沙暴`,line:`三尾揚起金砂，每排標記 8 張`},{id:`sand4`,short:`沙海`,title:`沙海大葬`,line:`沙海吞沒遺跡，每排標記 10 張並加入砂牌`}]},silk:{name:`幽絲蛛后`,short:`蛛后`,place:`地底洞窟`,weak:t,resist:i,fifth:`絲`,blade:`幽蛛劍`,art:`影縛`,passive:`命運共鳴`,ore:`幽絲`,core:`幽蛛核心`,hint:`消掉蛛絲一端，隊友的同號牌也會消除，幫對方接出連消。`,forms:[`牽絲`,`蛛網`,`纏繞`,`千絲`],moves:[{id:`silk1`,short:`牽絲`,title:`牽絲`,line:`一條蛛絲拉住兩排手牌`},{id:`silk2`,short:`蛛網`,title:`捕獵蛛網`,line:`蛛后布下兩條跨排蛛絲`},{id:`silk3`,short:`纏繞`,title:`命運纏繞`,line:`魔眼鎖定獵物，牽起三條跨排蛛絲`},{id:`silk4`,short:`千絲`,title:`千絲萬劫`,line:`洞窟結滿蛛網，四條蛛絲與絲牌一同落下`}]},stone:{name:`蒼岩玄龜`,short:`玄龜`,place:`浮空岩島`,weak:r,resist:n,fifth:`岩`,blade:`玄武劍`,art:`震嶽`,passive:`不動如山`,ore:`岩甲`,core:`玄武核心`,hint:`第一對破甲時傷害較低。把強攻留給第二對或追擊。`,forms:[`岩甲`,`山盾`,`大地`,`神山`],moves:[{id:`stone1`,short:`岩甲`,title:`岩甲`,line:`岩甲合攏，第一對減傷 10%`},{id:`stone2`,short:`山盾`,title:`山岳之盾`,line:`山脈護住軀體，第一對減傷 20%`},{id:`stone3`,short:`大地`,title:`大地守護`,line:`岩層隆起，第一對減傷 30%`},{id:`stone4`,short:`神山`,title:`不動神山`,line:`島嶼聚作神山，第一對減傷 40% 並加入岩牌`}]},eclipse:{name:`蝕日魔狼`,short:`魔狼`,place:`黯月荒原`,weak:r,resist:i,fifth:`蝕`,blade:`蝕日劍`,art:`日月`,passive:`孤狼之魂`,ore:`黑鬃`,core:`蝕日核心`,hint:`天象每波交替。日蝕強化火、雷，月蝕強化冰、暗。`,forms:[`暮色`,`血月`,`黑日`,`日蝕`],moves:[{id:`eclipse1`,short:`暮色`,title:`暮色降臨`,line:`灰燼沿地面升起，天象屬性增傷 10%`},{id:`eclipse2`,short:`血月`,title:`血月狼嚎`,line:`狼嚎喚醒蝕輪，天象屬性增傷 15%`},{id:`eclipse3`,short:`黑日`,title:`黑日降臨`,line:`黑焰壓過餘光，天象屬性增傷 20%`},{id:`eclipse4`,short:`日蝕`,title:`永恆日蝕`,line:`日月兩輪交疊，天象屬性增傷 25% 並加入蝕牌`}]}},s=Object.keys(o),c=4,l=e=>(t,n,r)=>Math.abs(n-r)===e;function u(e,t,n,r){let{blade:i,art:a}=o[e];return{name:i,art:a,color:t,rule:`第一對也能配`+n,pair:r}}var d=0,f=1,p=3;function m(t,n,r,i){return u(t,n,e[r]+`＋`+e[i],(e,t,n)=>e[t]===r&&e[n]===i||e[n]===r&&e[t]===i)}var h={basic:{name:`星岸旅劍`,art:`同色配對`,rule:`第一對選任意兩張同色牌`,color:`#8ef5e6`,pair:()=>!1},crab:u(`crab`,`#ffb575`,`相鄰的兩張異色牌`,l(1)),dragon:u(`dragon`,`#d1b8ff`,`隔一張的兩張異色牌`,l(2)),lava:m(`lava`,`#ff9475`,d,p),frost:u(`frost`,`#97deff`,`從兩端數起位置相同的異色牌`,(e,t,n)=>t+n===e.length-1),forest:m(`forest`,`#a1f0a8`,f,p),thunder:m(`thunder`,`#ffe467`,d,2),sand:u(`sand`,`#ffdb88`,`隔兩張的兩張異色牌`,l(3)),silk:m(`silk`,`#e8a4ff`,2,p),stone:m(`stone`,`#8edcd9`,f,2),eclipse:m(`eclipse`,`#ff9aba`,d,f)};function ee(e){return Array.from(crypto.getRandomValues(new Uint8Array(e)),e=>e%c)}function te(e,t,n,r=!1,i=`basic`){return!Number.isInteger(t)||!Number.isInteger(n)||t===n||t<0||n<0||t>=e.length||n>=e.length?!1:e[t]===e[n]?!0:r?e[t]===2||e[n]===2:h[i].pair(e,t,n)}function g(e,t,n){let r=e.map((e,t)=>({color:e,id:t})),i=new Set(n===void 0?[t]:[t,n]),a=[];for(;i.size;){a.push(r.filter(e=>i.has(e.id)).map(e=>e.id));let e=new Set,t=[];for(let n of r)i.has(n.id)?e.add(t.length):t.push(n);r=t,i=new Set;for(let t of e){if(t===0||t===r.length||r[t-1].color!==r[t].color)continue;let e=r[t].color;for(let n=t-1;n>=0&&r[n].color===e;n--)i.add(r[n].id);for(let n=t;n<r.length&&r[n].color===e;n++)i.add(r[n].id)}}return a}function _(e,t){let n=[,,,,,].fill(0);for(let r of e)n[r]+=t;return n}var ne=e=>e>=5?`破浪斬`:e>=3?`迴旋斬`:`迅斬`;function re(e,t,n=!1,r=0){let i=t.map((t,i)=>{let a=n&&i===0,o=n?r+i:i+1,s=t.map(t=>e[t]),c=_(s,a?1:o);return{cut:a,depth:o,removed:s,count:t.length,damage:c,points:c.reduce((e,t)=>e+t,0)}});return{hits:i,count:i.reduce((e,t)=>e+t.count,0),power:i.reduce((e,t)=>e+t.points,0),extra:0,skill:n,name:n?`迅雷斬`:ne(i.length)}}var v={thunder:{name:`迅雷斬`,element:2,span:0,unlock:0,rule:`任選一張牌`},flame:{name:`烈焰斬`,element:0,span:1,unlock:4,rule:`選相鄰兩張，不限顏色`},frost:{name:`霜月斬`,element:1,span:2,unlock:8,rule:`選隔一張的兩張牌，不限顏色`}},ie=Object.keys(v),y={ore:3,core:1};function ae(e){return s.reduce((t,n)=>{let r=e[n];return r?t+r.ore+r.core+(r.owned?y.ore+y.core:0):t},0)}function oe(e,t){return ie.find(n=>n===e&&v[n].unlock<=t)??`thunder`}function se(e,t,n,r){if(!Number.isInteger(n)||n<0||n>=e)return!1;let i=v[t].span;return i===0?r===void 0:r!==void 0&&Number.isInteger(r)&&r>=0&&r<e&&Math.abs(n-r)===i}function ce(e,t,n=-1){let r=v[t].span,i=[];for(let t=0;t+r<e.length;t++)n>=0&&t!==n&&t+r!==n||i.push(g(e,t,r?t+r:void 0));return i}var le=25;function ue(t){return e[t.weak]+` ＋25%、`+e[t.resist]+` −25%`}function de(e){let t=[100,100,100,100,100];return t[e.weak]+=le,t[e.resist]-=le,{rates:t,carry:[0,0,0,0,0]}}function b(e,t,n={}){let r=t.damage.map((t,r)=>{let i=e.rates[r]+(n.percent??0)+(n.elements?.[r]??0),a=t*Math.max(0,i)+e.carry[r];return e.carry[r]=a%100,Math.floor(a/100)}),i=n.fixed??0;return{...t,damage:r,raw:t.damage,fixed:i,points:r.reduce((e,t)=>e+t,i)}}function fe(e,t,n={}){let r=t.hits.map(t=>b(e,t,n));return{...t,hits:r,power:r.reduce((e,t)=>e+t.points,0)}}function pe(e,t,n,r=0){let i=[0,0,0,0,0];return i[t]=n,b({...e,carry:e.carry.slice()},{damage:i},{percent:r}).points}var me=new Map(Object.values(Object.assign({"./passives/crab.ts":{id:`crab`,effect:`每場首次承受框外傷害時，少扣 2 血，最低為 0。無法抵擋咆哮或爆炸。`,firstOutside:2},"./passives/dragon.ts":{id:`dragon`,effect:`每次追擊追加 3 點固定傷害，無視弱點和抗性。改配第二對時不會觸發。`,followUp:3},"./passives/eclipse.ts":{id:`eclipse`,effect:`目前生命為 4 或以下時，傷害增加 25%。`,lowHealth:{atMost:4,percent:25}},"./passives/forest.ts":{id:`forest`,effect:`每連續兩波無傷，回復 1 血。`},"./passives/frost.ts":{id:`frost`,effect:`每波累計消除 3 張冰牌，本波防禦增加 1 格。`},"./passives/lava.ts":{id:`lava`,effect:`每波首次累計消除 3 張手上的火牌，追加 4 點固定傷害。`,fireThreshold:{cards:3,fixed:4}},"./passives/sand.ts":{id:`sand`,effect:`每波第二對追加 3 點固定傷害。`,secondPair:3},"./passives/silk.ts":{id:`silk`,effect:`每波首次有其他隊友施放主動技時，獲得 2 點充能。`,allyCharge:2},"./passives/stone.ts":{id:`stone`,effect:`開場生命與生命上限提高到 14 血，吸血也能回到 14 血。`},"./passives/thunder.ts":{id:`thunder`,effect:`開場充能提高到 16 點。`}})).map(e=>[e.id,e])),he=s.filter(e=>me.has(e)),x=e=>e?me.get(e):void 0,ge=e=>{let t=x(e);return t?o[t.id].passive:`未裝備`},_e=e=>e===`stone`?14:12,ve=e=>e===`thunder`?16:12;function ye(e,t){let n=Math.min(3,e+t);return{total:n,shield:Number(e<3&&n===3)}}function be(e,t,n){return n||e<=0?{streak:0,heal:0}:t===0?{streak:1,heal:0}:{streak:0,heal:Number(e<12)}}var xe=e.indexOf(`火`);function S({passive:e,health:t}){let n=x(e)?.lowHealth;return n&&t<=n.atMost?n.percent:0}function C(e,t,n,r){let i=x(e),a=t+n.filter(e=>e===xe).length,o=i?.fireThreshold;return{fireRemoved:a,fixed:(o&&t<o.cards&&a>=o.cards?o.fixed:0)+(r?i?.secondPair??0:0)}}function Se(e,t){let n=x(e.passive)?.allyCharge;return!n||e.id===t||e.resonanceGain!==null?null:Math.min(20-e.charge,n)}var w={homura:{name:`焰華`,job:`狂戰士`,element:0,active:`爆炎斬`,activeEffect:`優先燒首領下招的火牌，最多 8 張。每張基礎火傷 2 點，首領抽 1 張`,passive:`燃燒`,passiveEffect:`手上每消 1 張火牌多打 1 點`},yukino:{name:`雪乃`,job:`守護騎士`,element:1,active:`冰晶護盾`,activeEffect:`每張冰牌本波防禦＋1，保留冰牌`,passive:`冰晶反擊`,passiveEffect:`扣血前每個防禦空格造成 1 點基礎冰傷`},chidori:{name:`千鳥`,job:`疾風劍士`,element:2,active:`迅雷斬`,activeEffect:`隨機斬 1 張雷牌，優先接連消`,passive:`引雷`,passiveEffect:`每波第二對可用雷牌配任意牌`},yozuki:{name:`夜月`,job:`血月魔劍士`,element:3,active:`狂暴`,activeEffect:`花 2 血，本波後續暗傷加倍`,passive:`吸血`,passiveEffect:`每失 1 血可計一段暗傷，每 15 點回 1 血`}},Ce=Object.keys(w),we=[`chidori`,`homura`,`yukino`,`yozuki`];function Te(e){return Array.isArray(e)?we.map((t,n)=>Ce.find(t=>t===e[n])??t):we.slice()}function Ee(e,t,n){let r=t.filter(e=>e===w[n].element).length;return Math.min(20,e+r)}var De=(e,t)=>e===`chidori`&&t===1;function Oe(e,t){let n=e.flatMap((e,n)=>e===2&&(!t||t(n))?[n]:[]),r=n.filter(t=>g(e,t).length>1);return r.length?{indices:r,canChain:!0}:{indices:n,canChain:!1}}function ke(e,t=Math.random,n){let{indices:r}=Oe(e,n);return r.length?r[Math.floor(t()*r.length)]:-1}var T=w.yozuki.element;function Ae({hero:e,row:t,charge:n,health:r},i=[],a){return n===20?e===`yozuki`?r>2:e===`chidori`?t.some((e,t)=>e===2&&(!a||a(t))):(e===`homura`?i:t).includes(w[e].element):!1}function je({health:e,row:t}){return e>=5&&t.includes(T)}function Me({hero:e,health:t,chances:n},r){let i=Math.min(t,r);return{health:t-i,chances:e===`yozuki`?n+i:n}}function Ne({health:e,chances:t,progress:n,passive:r},i){let a=t>0&&i>0?i:0,o=n+a,s=Math.min(_e(r)-e,Math.floor(o/15));return{health:e+s,chances:a?t-1:t,progress:o%15,effective:a,healed:s}}function Pe(e){e.points+=e.damage[T],e.damage[T]*=2}function Fe(e,t,n){let r={removed:t,points:t.length,depth:7,damage:_(t,1)};return e===`yozuki`&&n&&Pe(r),r}var E=w.homura.element,D=8;function Ie(e,t,n,r=0,i=!1){let a=Math.min(D,e.filter(e=>e===E).length);if(!i&&a===D)return!0;let o=n?pe(n,E,a*2,r):a*2;return a>0&&o>=t}function Le(e,t,n=Math.random){let r=[],i=[];e.forEach((e,n)=>{e===E&&(t.has(n)?r:i).push(n)});let a=new Set;for(let e of[r,i])for(;e.length&&a.size<D;){let[t]=e.splice(Math.floor(n()*e.length),1);a.add(t)}return{indices:a,points:a.size*2,draws:a.size}}function Re(e,t,n,r=!1,i=0,a=!1){let o=re(t,n,r,i),s=0;if(e===`homura`){for(let e of o.hits){let t=e.removed.filter(e=>e===E).length;e.damage[E]+=t,e.points+=t,s+=t}o.power+=s}else if(e===`yozuki`&&a){for(let e of o.hits)Pe(e);o.power=o.hits.reduce((e,t)=>e+t.points,0)}return{...o,burn:s}}function ze(e,t,n){let r=Re(e.hero,t,n,!1,0,e.enraged),i={...e.damageWave,carry:e.damageWave.carry.slice()},{passive:a}=e,o={health:e.health,chances:e.chances,progress:e.progress},s=r.hits.map(t=>{let n=b(i,t,{percent:S({passive:a,health:o.health})});return e.hero===`yozuki`&&n.damage[T]&&(o=Ne({...o,passive:a},n.damage[T])),n}),c=s.reduce((e,t)=>e+t.points,0),l=c<e.bossLife?C(e.passive,e.fireRemoved,s.flatMap(e=>e.removed),!1).fixed:0;return{...r,hits:s,fixed:l,power:c+l}}var Be=e=>e.filter(e=>e===w.yukino.element).length,Ve=e=>Math.max(0,e.row.length-e.defense);function He(e){let t=e.shellUsed?0:x(e.passive)?.firstOutside??0;return Math.max(0,Ve(e)-t)}function Ue(e){if(e.hero!==`yukino`)return 0;let t=Math.max(0,e.defense-e.row.length),n=S(e);return e.damageWave?pe(e.damageWave,w.yukino.element,t,n):Math.floor(t*(100+n)/100)}function We(e,t,n){let r=e.map(e=>t>0?Ue(e):0),i=t<=r.reduce((e,t)=>e+t,0),a=i?0:n;return{counters:r,losses:e.map(e=>i?0:Math.min(He(e)+a,e.health)),roar:a}}var Ge={balanced:`均衡`,assault:`強攻`,guard:`防守`,support:`支援`};function O(e){return typeof e==`string`&&Object.hasOwn(Ge,e)?e:`balanced`}function Ke(e){let t=Array.isArray(e)?e:[];return[`balanced`,O(t[1]),O(t[2]),O(t[3])]}var k=`starshore.hunt.port.25`,qe=`starshore.hunt.autoFollow`,Je=`starshore.hunt.effects`,Ye=[`simple`,`fast`,`full`],A=e=>Ye.some(t=>t===e),j=e=>typeof e==`object`&&!!e&&!Array.isArray(e);function M(e){if(e!==null)try{let t=JSON.parse(e);if(j(t))return t}catch{}}var Xe={autoFollow:!0,effects:null};function N(e,t=Xe){let n=j(e)?e:{};return{autoFollow:typeof n.autoFollow==`boolean`?n.autoFollow:t.autoFollow,effects:n.effects===null||A(n.effects)?n.effects:t.effects}}function Ze(e){try{let t=e??M(localStorage.getItem(`starshore.hunt.port.25`))?.preferences,n=localStorage.getItem(Je);return N(t,{autoFollow:localStorage.getItem(qe)!==`false`,effects:A(n)?n:null})}catch{return N(e)}}function Qe(e){try{let t=M(localStorage.getItem(k));if(t){let n=j(t.preferences)?t.preferences:{};t.preferences={...n,...Ze(n),...e},localStorage.setItem(k,JSON.stringify(t))}else e.autoFollow===void 0?e.effects&&localStorage.setItem(Je,e.effects):localStorage.setItem(qe,String(e.autoFollow));return!0}catch{return!1}}function $e(e,t,n){let r=Math.max(n,e.size*t),i=Math.floor(r/10),a=new Set,o=Array.from({length:t},()=>[]),s=[];function c(e,t,n,i,s=0,c=r){let l=-1,u=1/0;for(let e=s;e<c;e++){if(a.has(e))continue;let r=(Math.floor(e/10)-t)**2+(e%10-n)**2;r<u&&(l=e,u=r)}if(l<0)throw Error(`首領牌陣不足`);a.add(l),i.push(l),o[e].push(l)}if([`pincer`,`breaker`,`surf`,`eddy`].includes(e.id)){let n=e.id===`pincer`,i=n||e.id===`breaker`,c=e.baseSize/(i?2:1),l=Math.ceil(r/10)-1;for(let u=0;u<(i?2:1);u++){let i=[],d=t=>{let i=t%10,a=Math.floor(t/10);return n?(u?9-i:i)*r+a:e.id===`breaker`?u?r-t:t:e.id===`surf`?-a*10+i:(i-4.5)**2+((a-l/2)*10/(l+1))**2},f=Array.from({length:r},(e,t)=>t).filter(e=>!a.has(e)).sort((e,t)=>d(e)-d(t));for(let e=0;e<c*t;e++){let t=f[e];a.add(t),i.push(t),o[Math.floor(e/c)].push(t)}s.push(i)}}else if(e.id===`wind`){let e=Math.floor(r/2);for(let n=0;n<2;n++){let a=[],o=Math.floor(i*(n?.75:.25)-t/2+.5);for(let i=0;i<t;i++)for(let t=0;t<9;t++)c(i,o+i,t+n,a,n?e:0,n?r:e);s.push(a)}}else if(e.id===`ice`){let e=[],n=Math.max(0,Math.floor((i-t*3)/2));for(let r=0;r<t;r++){let i=t===3&&r===2,a=i?[3,7,10]:[1,2,3,4,5,5],o=n+Math.floor(r/2)*6;a.forEach((t,n)=>{let a=i?Math.floor((10-t)/2):r%2*5+Math.floor((5-t)/2);for(let i=0;i<t;i++)c(r,o+n,a+i,e)})}s.push(e)}else if(e.id===`moon`){let n=[],r=e.baseSize===24?{2:[4,6,9,10,9,6,4],3:[4,6,8,8,10,10,8,8,6,4],4:[4,6,8,10,10,10,10,10,10,8,6,4]}[t]:{2:[4,8,10,10,8,4],3:[4,6,8,10,10,10,8,6,4],4:[4,6,8,8,8,10,10,8,8,8,6,4]}[t],a=Math.floor((i-r.length)/2);r.forEach((t,r)=>{for(let i=0;i<t;i++)c(Math.floor(n.length/e.baseSize),a+r,(10-t)/2+i,n)}),s.push(n)}else{let n=e.baseSize*t,i=Math.floor((r-n)/2),c=Array.from({length:n},(e,t)=>i+t);c.forEach((t,n)=>{a.add(t),o[Math.floor(n/e.baseSize)].push(t)}),s.push(c)}let l=[6,14,2,11].slice(0,e.bonus).sort((e,t)=>e-t);if(e.bonus){let n=[];for(let i=0;i<t;i++){for(let t=0;t<e.bonus;t++)c(i,Math.floor(r/10*(t+1)/(e.bonus+1)),i*2+1,n);let t=o[i],a=t.splice(e.baseSize);l.forEach((e,n)=>t.splice(e,0,a[n]))}s.push(n)}return{used:a,dest:o,batches:s}}var et=[`①`,`②`,`③`,`④`];function tt(e,t,n,r){let i=e.rows[n[0]]?.[n[1]],a=e.rows[r[0]]?.[r[1]],o=et[t-1];if(!o||!i||!a||n[0]===r[0]||i.mark||a.mark||e.rows.some(e=>e.some(e=>e.mark?.link===t)))throw Error(`蛛絲端點、排別或編號無效`);let s=`蛛絲 `+t;i.mark={icon:o,label:s,link:t},a.mark={icon:o,label:s,link:t}}function nt(e,t){for(let{mark:n}of t){if(n?.link==null)continue;let t=e.rows.flat().find(e=>e.mark?.link===n.link);t&&!e.pending.includes(t.id)&&e.pending.push(t.id)}}var rt=[204,162,114,60,0],it={crab:[7,6,0],dragon:[-11,0,0],lava:[-12,-16,-17],frost:[-20,-15,-18],forest:[0,-16,-13],thunder:[5,6,8],sand:[10,3,0],silk:[20,12,0],stone:[-4,-14,-16],eclipse:[0,5,3]};function P(e,t,n){if(e===4)return 0;let r=n?it[n]?.[t-2]??0:0;return(rt[e]+r)*t}function at(e,t,n){return e<=P(3,t,n)?3:e<=P(2,t,n)?2:+(e<=P(1,t,n))}var F=(e,t)=>e>=70*t?4:e>=40*t?2:0;function ot(e,t,n,r){let i=18+2*t,a=F(r,n);return{...o[e].moves[t],form:t,baseSize:i,bonus:a,size:i+a}}function st(e,t,n,r,i=Math.random,a=ee){let o=ot(e,t,n,r.length),{used:s,dest:c,batches:l}=$e(o,n,r.length),u=Math.max(0,o.size*n-r.length),d=u?r.concat(a(u)):r.slice();if(t===3&&i)for(let e of s)i()<.2&&(d[e]=4);let f=d.filter((e,t)=>!s.has(t));return{source:d,spell:o,dest:c,hands:c.map(e=>e.map(e=>d[e])),left:f,batches:l,topUp:u}}function I(e,t,n){let r=e.rows[t][n];return!!r&&!r.mark?.locked}function ct(e){if(!e.some(e=>e.mark?.locked))return;let t=e.filter(e=>!e.mark?.locked);if(new Set(t.map(e=>e.color)).size<t.length)return;let n=e.find(t=>e.some(e=>t!==e&&t.color===e.color));if(!n||t.length<2)throw Error(`冰封後無法保留同色起手`);let r=t.filter(e=>e.color!==n.color),i=e.filter(e=>e.color===n.color);i.sort((e,t)=>Number(!!e.mark?.locked)-Number(!!t.mark?.locked));for(let e of i.slice(0,2)){if(!e.mark?.locked)continue;let t=r.pop();[e.mark,t.mark]=[t.mark,e.mark]}}function lt(e,t,n,r,i=Math.random){let a=0,o=r.map(e=>e.map(e=>({id:a++,color:e}))),s={form:t,wave:n,rows:o,pairs:o.map(()=>0),counts:[0,0,0,0,0],pending:[],flags:{}};return e.setup?.(s,i),o.forEach(ct),s}var L=(e,t)=>e.rows[t].map(e=>e.color);function ut(e,t,n,r){let{seat:i,ids:a,kind:o}=n,s=t.rows[i],c=o===`follow`,l=c?[]:s.filter(e=>a.includes(e.id));if(l.length){t.rows[i]=s.filter(e=>!a.includes(e.id));for(let e of l)t.counts[e.color]++}r<=0?t.pending.length=0:nt(t,l);let u=r>0&&(l.length||c)?e.hit?.(t,{...n,cards:l,follow:c}):void 0;return{heal:u?.heal??0,scatter:u?.scatter??0,crack:!!u?.crack}}function dt(e,t,n,r=P(0,e.rows.length)){return t>0?Math.min(n,Math.max(0,r-t)):0}function ft(e,t,n){t.pairs[n]++,e.afterPair?.(t,n)}function pt(e,t,n,r){return r.hero!==`yukino`||!r.damageWave||!e.bonus?r:{...r,damageWave:ht(e,t,n,`skill`,r.damageWave)}}function mt(e,t,n,r){if(r>0&&t.pending.length)throw Error(`跨排連動尚未結束`);let i=r>0?e.finish?.(t):void 0,a=We(n.map((n,r)=>pt(e,t,r,n)),r,i?.roar??0),o=r-a.counters.reduce((e,t)=>e+t,0),s=o>0?i?.teamHit??0:0,c=o<=s,l=n.map((e,t)=>c?0:Math.min(e.health-a.losses[t],i?.losses?.[t]??0)),u=a.losses.map((e,t)=>c?0:e+l[t]),d=n.some((e,t)=>e.health<=u[t]);return{counters:a.counters,teamHit:s,roar:c?0:a.roar,extra:l,losses:u,won:c,dead:d}}function ht(e,t,n,r,i){let a=e.bonus?.(t,n,r);return a?{carry:i.carry,rates:i.rates.map((e,t)=>e+(a.percent??0)+(a.elements?.[t]??0))}:i}function gt(e,t,n,r,i=!1,a=`basic`,o=L(e,t)){return I(e,t,n)&&I(e,t,r)&&te(o,n,r,i,a)}function _t(e,t,n=!1,r=`basic`){let i=L(e,t),a=[];for(let o=0;o<i.length;o++)for(let s=o+1;s<i.length;s++)gt(e,t,o,s,n,r,i)&&a.push(g(i,o,s));return a}function vt(e,t,n,r=!1,i=`basic`){let a=_t(t,n,r,i).map(r=>({steps:r,score:e.score?.(t,n,r)??0,count:r.reduce((e,t)=>e+t.length,0)}));return a.sort((e,t)=>t.score-e.score||t.steps.length-e.steps.length||t.count-e.count),a.map(e=>e.steps)}function yt(e,t=()=>!1){for(let n=0;n<e.pending.length;){let r=e.pending[n],i=e.rows.findIndex(e=>e.some(e=>e.id===r));if(i>=0&&t(i))n++;else if(e.pending.splice(n,1),i>=0)return{seat:i,index:e.rows[i].findIndex(e=>e.id===r)}}}var bt={score({rows:e},t,n,r){let i=Math.max(0,n.length-3);if(!r)return i;let a=Math.min(r.rivalCount,i*10),o=F(r.rivalCount,e.length)-F(r.rivalCount-a,e.length);return a/10+o},hit(e,{depth:t,cut:n,follow:r}){if(!n&&!r&&t>=4)return{scatter:10}}},xt=`
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="#0b1e42"/><stop offset=".49" stop-color="#235481"/>
      <stop offset=".83" stop-color="#649cb2"/><stop offset="1" stop-color="#efcda4"/>
    </linearGradient>
    <linearGradient id="sea" x2="0" y2="1">
      <stop stop-color="#418fac"/><stop offset=".45" stop-color="#145675"/><stop offset="1" stop-color="#0c2039"/>
    </linearGradient>
    <radialGradient id="halo"><stop stop-color="#b3faff"/><stop offset="1" stop-color="#48ddff" stop-opacity="0"/></radialGradient>
    <pattern id="stars" width="168" height="91" patternUnits="userSpaceOnUse" fill="#eafcfe">
      <circle cx="14" cy="65" r=".9"/><circle cx="109" cy="25" r="1.2"/><circle cx="136" cy="62" r=".7"/>
      <path d="m57 32 1 5 4 1-4 1-1 5-1-5-4-1 4-1Z"/>
    </pattern>
  </defs>
  <path fill="url(#sky)" d="M0 0H1000V235H0Z"/>
  <path fill="url(#stars)" opacity=".72" d="M0 0H1000V214H0Z"/>
  <g class="moon">
  <circle fill="url(#halo)" opacity=".56" cx="463" cy="130" r="143"/>
  <circle fill="#fff5cb" cx="463" cy="130" r="45"/>
  <circle stroke="#fdf1c4" opacity=".48" fill="none" cx="463" cy="130" r="52"/>
  </g>
  <path fill="#e1eeff" opacity=".38" d="M72 158 265 130 354 142 411 141 351 151ZM343 167 458 151 500 151 611 121 523 162ZM442 177 621 164 552 180Z"/>
  <path fill="#4e7f9a" d="M0 143 162 175 247 162 313 206 389 189 450 226 489 217 532 220 628 169 728 191 856 115 1000 117V238H0Z"/>
  <path fill="#224969" d="M0 105 60 148 123 137 241 192 324 216 367 210 424 232H0ZM512 232 561 212 602 218 673 175 714 183 914 143 1000 64V233Z"/>
  <path fill="url(#sea)" d="M0 232H1000V350H0Z"/>
  <path fill="#ffedc9" opacity=".75" d="M406 233H523L444 239 509 243 424 245 490 250 453 253 517 257H393L471 251 412 248 463 242 418 238 471 236ZM426 264H497L468 268H410ZM449 276H531L438 279ZM378 289H488L447 294ZM428 310H514L474 313Z"/>
  <path stroke="#9edeeb" opacity=".68" d="M208 248h166m21-5h32m70-5h166m-98 13h55m-288 25h57m96-7h109m-315 22h69m200 0h57m-243 13h57m98 9h60m70-34h75"/>
  <path fill="#112c49" d="M0 186 108 202 176 259 231 277 0 296ZM1000 132 887 171 829 212 750 258 1000 296Z"/>
  <path fill="#09192c" d="M0 255 125 278 204 299 308 298 377 313 388 331 459 350H0ZM1000 234 847 251 757 282 603 299 583 321 505 350H1000Z"/>
  <path fill="#245473" d="M0 255 126 276 213 298 302 295 377 313 306 310 252 320 190 308 105 297ZM585 318 605 298 798 272 850 251 1000 234 864 265 839 291 673 306 603 303Z"/>
  <rect id="nightfall" width="1000" height="350" fill="#31093c"/>`;function St(e){return`
  <g id="crabSet">
    <defs>
     <linearGradient id="scarlet" x2=".25" y2="1"><stop stop-color="#ffcf74"/><stop offset=".36" stop-color="#fe7747"/><stop offset="1" stop-color="#bf3043"/></linearGradient>
     <linearGradient id="reef" x2=".08" y2="1"><stop stop-color="#7ce7dd"/><stop offset=".4" stop-color="#218aa9"/><stop offset="1" stop-color="#16385f"/></linearGradient>
     <g id="crabLeg" stroke="#1e2447" stroke-width="3" stroke-linejoin="round">
      <path d="M0 0 56 -18 95 1 115 61 89 50 73 20 39 28 9 22Z" fill="url(#scarlet)"/>
      <path d="M73 20 95 1 115 61 89 50Z" fill="#c34948"/>
      <path d="M89 50 107 39 115 61Z" fill="#fff4bc"/>
      <path d="M19 2 55 -10 84 0 69 4 56 0Z" fill="#ffda91" stroke="none"/>
     </g>
     <g id="pincer" stroke="#261d40" stroke-width="3.5" stroke-linejoin="round">
      <path d="M35 65Q-8 41 -27 -13L-61 -48 -32 -45Q30 -28 49 6L32 7 50 25 41 35 22 22 24 35 -1 19Q4 41 35 65Z" fill="url(#scarlet)"/>
      <path d="M-54 -45 -15 -40 4 -26 -24 -29 -31 -18Z" fill="#fff1ae" stroke="none"/>
      <path d="M50 68 Q92 64 85 13L72 -3 77 11 68 16 65 5 54 14 55 26 40 25 45 40 15 42 -18 20 -49 3 -37 30Q-11 87 50 68Z" fill="url(#scarlet)"/>
      <path d="M-43 11 -14 25 6 39 -19 36 -23 43Z" fill="#ffecae" stroke="none"/>
      <path d="M-8 49 Q38 71 71 32L68 53Q44 75 -8 49Z" fill="#a92f4d" stroke="none"/>
      <path d="M18 49 26 39 33 50 25 57Z" fill="#9bfffb"/>
     </g>
    </defs>
    <ellipse cx="769" cy="304" rx="204" ry="17" fill="#031935" opacity=".7"/>
    <g id="tideBeast">
     <use href="#crabLeg" transform="translate(831 211) scale(1.23 .94)"/>
     <use href="#crabLeg" transform="translate(813 232) scale(1.18 .98)"/>
     <use href="#crabLeg" transform="translate(787 253) scale(1.05 .92)"/>
     <use href="#crabLeg" transform="translate(696 214) scale(-1.25 .93)"/>
     <use href="#crabLeg" transform="translate(710 233) scale(-1.22 1)"/>
     <use href="#crabLeg" transform="translate(745 253) scale(-1.13 .94)"/>
     <g id="crabRight">
      <path d="M809 221Q872 253 895 208L917 160 887 137 851 193 811 170Z" fill="url(#scarlet)" stroke="#221e40" stroke-width="4"/>
      <use href="#pincer" transform="translate(920 136) scale(-.89 .92) rotate(6)"/>
     </g>
     <g stroke="#202040" stroke-width="3.7" stroke-linejoin="round">
      <path d="M658 182 633 121 683 142 692 91 729 123 760 79 800 119 844 89 838 140 897 118 858 192Z" fill="url(#reef)"/>
      ${e>=1?`
      <path class="reefCrest" d="M677 144 687 96 720 131 757 68 797 128 842 88 832 139 874 122 853 171Z" fill="#6cf7e1"/>
      <path class="reefCrest" d="M736 112 757 68 771 98 757 91Z" fill="#fffad9" stroke="none"/>`:``}
      <path d="M632 188 658 169Q752 79 860 158L874 145 864 178 885 185 849 246 786 276 687 269 655 244Z" fill="url(#scarlet)"/>
      <path d="M656 177 690 151 724 142 696 170Z M800 154 855 167 825 174Z" fill="#ffe4a3" stroke="none"/>
      <path d="M666 227 738 210 849 222 831 251 789 278 703 271Z" fill="#ffd88c"/>
      <path d="M689 235 762 242 827 232 777 258 711 254Z" fill="#e39462" stroke="none"/>
      <path d="M645 186 688 170 732 187 793 167 857 183 807 217 765 215 737 228 677 213Z" fill="#2c2447"/>
      <path d="M659 184 712 199 690 208 673 202Z M751 199 809 180 790 202 772 210Z" fill="#94fff3" stroke="#0c314b"/>
      <path d="M677 184 690 202 696 190 M771 193 775 207 786 184" fill="#12213d" stroke="none"/>
      <path d="M716 208 739 181 764 204 741 224Z" fill="url(#reef)"/>
      <path d="M681 219 706 222 719 242 733 231 733 260 702 248Z M808 219 776 224 760 242 747 233 744 261 782 249Z" fill="#ffedb5"/>
      <path d="M713 151 739 123 773 149 739 184Z" fill="#ffdc86"/>
      <path d="M725 149 739 133 757 149 739 171Z" fill="#3dbab7"/>
      <path d="M729 147 740 137 743 144 732 154Z" fill="#dcffff" stroke="none"/>
      ${e>=2?`
      <path fill="#315a83" d="M660 157 639 92 690 142 684 165Z M823 146 877 91 858 159 846 173Z"/>
      <path fill="#8afafa" stroke="none" d="M650 111 667 150 677 144Z M862 116 844 145 852 152Z"/>`:``}
      ${e===3?`
      <g class="reefLava" stroke="#ffe785" stroke-width="4" fill="none">
       <path d="M793 132 813 156 838 150 824 172M831 228 811 249 823 251 801 265M662 157 676 158 691 138"/>
      </g>
      <path fill="#fff19a" d="M711 134 689 71 727 101 754 36 783 100 823 66 793 137 775 115 741 132Z"/>
      <path fill="#dc4442" d="M741 102 755 65 768 102 751 116Z"/>`:``}
     </g>
     <g id="crabLeft">
      <path d="M683 193 671 237 628 228 595 185 636 158 647 196Z" stroke="#2a2041" stroke-width="4" fill="#d44b3f"/>
      <use href="#pincer" transform="translate(579 139) scale(.99 1.1) rotate(-12)"/>
     </g>
    </g>
    <g fill="#94eefd" opacity=".8"><path d="M532 292 574 303 566 288 601 301 649 304 570 307ZM888 312 952 302 989 277 962 305 985 305Z"/><circle cx="569" cy="278" r="4"/><circle cx="963" cy="277" r="5"/></g>
  </g>`}function Ct(e){let t=Array.from({length:22+e*12},(t,n)=>`<circle cx="${8+n*113%992}" cy="${303-n*59%(45+e*22)}" r="${2+n%5}" opacity=".${4+n%6}"/>`).join(``);return`${xt}
    <path fill="#71333e" d="M0 258 41 188 74 216 84 201 175 282ZM835 284 918 206 926 230 987 176 1000 182V283Z"/>
    <path fill="#ef8359" d="M7 251 41 189 70 215 46 204 37 225ZM912 246 985 176 1000 181 965 212 974 201Z"/>
    <g transform="translate(0 ${-e*13})">
      <g class="breakers">
        <path fill="#1d87a9" stroke="#c2fffc" stroke-width="6" d="M-50 273Q19 243 85 268T227 274T342 263Q430 290 495 271Q584 225 625 274Q596 268 588 289Q673 310 793 263T1060 256V420H-50Z"/>
        <path fill="#43c6d6" d="M-23 284Q50 252 123 288L78 278 103 288ZM424 293Q562 232 613 268L578 270 586 285 543 270ZM784 279Q901 209 1027 268Q896 244 784 279Z"/>
        <path fill="#edfffe" d="M449 300Q514 254 535 245Q522 253 503 279L549 263 517 290ZM869 301L919 261 904 288 970 271 928 302ZM80 299L36 247 47 276 18 266Z"/>
      </g>
    </g>
    <g class="seaSpray" stroke="#aafafa" stroke-width="2" fill="#e7fff9" fill-opacity=".5">${t}</g>`}var wt={id:`crab`,story:`赤礁淺灘退潮時，漁人把牠露出海面的甲殼認成礁石。漲潮後，巨蟹踏著湧浪離開礁穴，雙鉗能改變水流，將小船困在淺灘。牠的甲殼吸足海水後泛起赤光，撞出的兩道巨浪會在礁群中央合攏。`,stage:{color:`#ffce80`,viewBox:`499 20 505 310`,body:St,background:Ct},battle:bt};function Tt({form:e,flags:t},n){return e<2||t.broken||t.cracks&1<<n?0:t.cracks?4:2}var Et={score(e,t,n){return n.length>=4?Tt(e,t):0},followScore:Tt,hit({form:e,flags:t},{seat:n,depth:r,follow:i,cut:a}){if(e<2||!i&&(a||r<4))return;let o=1<<n;if(t.cracks&o||t.broken)return;let s=!!t.cracks;return t.cracks|=o,s&&(t.broken=1),{crack:!0}},finish({form:e,flags:t}){return{roar:e>=2&&!t.broken?3:0}}};function Dt(e){let t=[`#96f1ec`,`#77eaff`,`#e6a1ff`,`#ffbf70`][e],n=e===3?`#ab525a`:e===2?`#8961bb`:`url(#wing)`;return`
  <defs>
    <linearGradient id="wing" x2=".4" y2="1"><stop stop-color="#bce5fa"/><stop offset=".43" stop-color="#61a4d6"/><stop offset="1" stop-color="#284871"/></linearGradient>
  </defs>
  <g style="--form:${t};color:${t}">
  ${e>=1?`
   <g id="dragonHalo" fill="none">
    <circle cx="747" cy="198" r="121" stroke="currentColor" stroke-width="2" stroke-dasharray="44 13 5 13"/>
    <circle cx="747" cy="198" r="134" stroke="currentColor" stroke-width="2" stroke-dasharray="2 7"/>
    ${e>=2?`
    <g class="highForm" stroke="currentColor" stroke-width="3">
      <path d="M589 198 L737 188 747 43 757 188 905 198 757 208 747 353 737 208Z"/>
      <circle cx="747" cy="198" r="110" stroke-width="6" opacity=".45"/>
    </g>`:``}
    ${e===3?`
    <g class="lastForm">
     <circle cx="747" cy="198" r="100" fill="#31122e" stroke="#fff3c1" stroke-width="4"/>
     <path d="M748 62L772 110 864 92 842 157 899 193 840 222 853 297 783 280 748 339 710 282 635 298 651 234 594 198 649 163 629 99 715 115Z" stroke="#ff995f" stroke-width="2"/>
    </g>`:``}
   </g>`:``}
  <g class="dragon" stroke="#163259" stroke-linejoin="round" stroke-width="2">
    <path fill="#163259" d="M805 292 590 301 536 335 679 344Z"/>
    <g id="wingL">${e>=2?`<path fill="var(--form)" d="M698 165 575 94 620 138 589 129 665 194Z"/>`:``}
      <path fill="${n}" d="M780 211 700 79 572 24 631 87 618 85 663 130 640 121 694 182 730 233Z"/>
      <path fill="${e===3?`#ffe3ac`:`#e5f9ff`}" d="M746 196 695 88 577 27 695 66 744 124 731 120 767 168Z"/>
    </g>
    <g id="wingR">
      <path fill="${n}" d="M736 229 802 112 975 66 905 119 946 113 882 154 917 147 855 187 865 198 798 248Z"/>
      <path fill="${e===3?`#ffe3ac`:`#e5f9ff`}" d="M763 197 798 103 977 64 813 118 801 145 887 106 811 158 794 201Z"/>
    </g>
    ${e>=1?`<g stroke-width="2" stroke="#f2ffff" fill="var(--form)"><path d="M845 184 909 141 894 168 962 154 897 187 916 183 844 211Z"/>${e>=2?`<path d="M866 198 932 192 910 209 965 211 883 230Z"/>`:``}</g>`:``}
    <path fill="#89badb" d="M705 255Q800 146 872 219T983 189Q975 289 852 250L810 267 853 291 770 293 749 263Z"/>
    <path fill="#e2f8ff" d="M716 246Q774 113 877 208T986 178Q990 299 866 233L828 222 845 254 811 246 771 267 754 297 697 300 721 278Z"/>
    <path fill="#709bc7" stroke="none" d="M715 244 766 199 843 213 793 219 819 244 767 246 741 291 702 298 721 278Z"/>
    <path fill="#c0e5f6" d="M619 169Q740 83 785 197L817 221 777 218 802 240 764 235 747 267 726 264 692 302 629 304 651 283 670 281 686 243 710 222 677 172Z"/>
    <path fill="#6997c8" stroke="none" d="M645 163 706 147 761 193 730 177 753 210 717 205 748 224 691 259 677 289 640 303 651 283 670 281 686 243 710 222 677 172Z"/>
    <g id="head">
    <path fill="#f7ffff" d="M656 159 724 125 710 145 760 139 713 169 739 172 682 198 711 197 670 218 629 191Z"/>
    <path fill="#f5cb76" d="M604 156 608 113 620 145 642 86 640 142 695 88 669 141 623 172Z"/>
     ${e>=1?`<g fill="var(--form)"><path d="M617 143 615 101 626 119 651 63 645 119 704 74 671 134Z"/>${e>=2?`<path fill="#fff2ac" d="M642 92 648 76 654 92 648 107Z"/>`:``}${e>=3?`<path fill="#ff683b" d="M650 46 660 66 649 83 640 66Z"/>`:``}</g>`:``}
     <g id="jaw">
      <path fill="#8bb9df" d="M557 207 598 204 632 189 619 205 604 223 569 220Z"/>
      <path fill="#152648" d="M559 206 598 204 629 192 606 210 569 212Z"/>
      <path fill="#e6ffff" stroke="none" d="M571 212 575 203 580 212 597 210 601 204 603 210Z"/>
     </g>
     <path fill="#fbffff" d="M556 208 558 192 582 182 604 148 681 134 654 165 689 155 648 193 621 196 602 203Z"/>
     <path fill="#89bddf" stroke="none" d="M559 206 609 198 672 164 648 192 621 196 602 203ZM579 190 610 151 649 146 612 165Z"/>
     <path stroke-width="1.5" fill="#f9feff" d="M565 207 576 205 571 216ZM590 203 597 202 593 211Z"/>
     <path fill="#092d51" d="M596 176l36-13-20 18Z"/>
     <path id="eye" stroke="#41faff" stroke-width="4" d="m605 176 11-4"/>
     <path fill="#fff5bf" d="m606 153 6 14 9-19 0-16Z"/>
    </g>
    <path fill="#fff5bf" d="M635 302l14-13-4 13ZM656 301l12-12-2 12ZM699 300l17-14-4 13Z"/>
  </g>
  </g>`}function Ot(e){return`${xt}
    <path fill="#ceeffd" d="M0 255 126 276 213 298 125 285 143 292ZM584 319 605 299 850 251 723 286 750 276ZM911 243 1000 234 966 246Z"/>
    <g class="starlight">
      <use href="#gemStar" transform="translate(131 92)"/>
      <use href="#gemStar" transform="translate(523 78) scale(.64)"/>
      <use href="#gemStar" transform="translate(964 142) scale(.8)"/>
      <path stroke="#a9eff5" d="M81 107 131 92 158 165 201 158" fill="none" opacity=".5"/>
    </g>
    <g class="icefall" opacity=".8">${Array.from({length:13+e*9},(e,t)=>`<use href="#iceShard" transform="translate(${5+t*89%997} ${(t*77+33)%320}) rotate(${17+t*7%37}) scale(${.26+t%4*.1})"/>`).join(``)}</g>`}var kt={id:`dragon`,story:`月冠白龍棲息在月冠海崖的洞穴。牠沿崖壁巡飛，翅尖捲起的氣流年復一年刻出岩上的霜痕。滿月時，額上的月冠能凝成一輪懸在海上的寒光。待月蝕降臨，光輪墜向崖下，海霧也會結成冰晶。`,stage:{color:`#aceaff`,viewBox:`525 9 477 346`,body:Dt,background:Ot},battle:Et},At=e.indexOf(`火`),jt=e.indexOf(`冰`),Mt=e.indexOf(`雷`),Nt=e.indexOf(`暗`),R=e=>e%2==1?`sun`:`moon`,z={sun:{label:`日蝕`,colors:[At,Mt]},moon:{label:`月蝕`,colors:[jt,Nt]}},Pt=[10,15,20,25];function Ft(t,n){let{label:r,colors:i}=z[R(t)];return`${r} ${i.map(t=>e[t]).join(`、`)} ＋${Pt[n]}%`}var It={bonus({wave:t,form:n}){let r=z[R(t)].colors;return{elements:[...e,`蝕`].map((e,t)=>r.includes(t)?Pt[n]:0)}},stageState:({wave:e})=>R(e),forecast:({wave:e,form:t},n)=>`本波 ${Ft(e,t)}　下波 ${Ft(e+1,n)}`,holdSkill({wave:e},t){return z[R(e+1)].colors.includes(t)}},Lt=`#dcae99`,Rt=[`#6b4b71`,`#aa4778`,`#ec895e`,`#ecc28a`];function zt(e){let t=Rt[e],n=Array.from({length:5+e},(e,t)=>{let n=652+t*25,r=134+Math.abs(t-3)*7;return`<path d="M${n-44} ${r+45}q39-42 27-64q23 15 32-30q12 29 10 55q14-8 24-16q-4 29-38 54Z" fill="url(#wolfFlame)"/>`}).join(``),r=Array.from({length:e+2},(e,n)=>`<path d="M${694+31*n} ${176+n%2*6}l29-7-14 17-24 8Z" fill="${t}" opacity=".68"/>`).join(``),i=e===3?77:42+e*9;return`<g data-eclipse-form="${e}" stroke="#17121e" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="wolfCoat" x2=".25" y2="1"><stop stop-color="#715171"/><stop offset=".45" stop-color="#452b51"/><stop offset="1" stop-color="#21172e"/></linearGradient>
      <linearGradient id="wolfFlame" x2=".16" y2="1"><stop stop-color="${t}"/><stop offset=".32" stop-color="#41233e"/><stop offset="1" stop-color="#1b1024"/></linearGradient>
      <radialGradient id="wolfGlow"><stop stop-color="${t}" stop-opacity=".6"/><stop offset="1" stop-color="${t}" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="752" cy="297" rx="217" ry="24" fill="#1c1126" opacity=".67" stroke="none"/>
    <g class="eclipseRing" transform="translate(804 116)" stroke="none">
      <circle r="${i+39}" fill="url(#wolfGlow)"/>
      <g class="eclipseSun"><circle r="${i}" fill="#281524" stroke="#ffad77" stroke-width="7"/><circle r="${i+11}" fill="none" stroke="#ef8763" stroke-width="2" stroke-dasharray="15 9 2 9"/>
      <path d="M0-${i+18}l8 12-8 9-8-9ZM${i+18} 0l-12 8-9-8 9-8Z" fill="#ffc39b"/></g>
      <g class="eclipseMoon"><circle r="${i}" fill="#271a3f" stroke="#c2b0ff" stroke-width="2"/><path d="M-${i} 0A${i} ${i} 0 1 0 0-${i}A${i-4} ${i-4} 0 1 1 -${i} 0Z" fill="#c2b0ff"/><circle r="${i+12}" fill="none" stroke="#916ddd" stroke-dasharray="6 10"/></g>
      ${e===3?`<circle cx="-31" cy="12" r="${i-11}" fill="none" stroke="#f1d1b1" stroke-width="2" opacity=".77"/>`:``}
    </g>
    <path class="limb" d="M858 184q59-19 81-63q18-43 12-55q21 10 23 38l14-24q0 69-45 110q-28 23-78 39Z" fill="url(#wolfFlame)"/>
    <path d="M895 209q40-26 56-60q-4 31-22 52l18-3q-21 21-43 31Z" fill="${t}" stroke="none" opacity=".58"/>
    <path d="M710 195l36 10-27 49-8 31 16 14-45 1-6-10 6-50ZM845 212l41-1 20 28-24 29-1 20 19 10-52 1-4-13 14-35-24-16Z" fill="#241a33"/>
    <path d="M608 185q28-33 71-36q31-10 75 15q57 32 102 15q49-20 59 6q13 32-34 55l-83 1-70-27q-48 25-93 15Z" fill="url(#wolfCoat)"/>
    <g class="eclipseMane">${n}</g>
    <path d="M674 184q7 28 34 43q-32-4-47-15l-11 23q-32-18-33-40Z" fill="#493350"/>
    ${r}
    <path d="M748 169q49 30 108 12q30-9 45-4m-192 15q26 18 52 26" fill="none" stroke="${t}" stroke-width="2" opacity=".73"/>
    <path class="limb" d="M661 216q13-8 29 6l-15 31-19 18-3 24 16 7-50 2-5-7 10-36 16-31Z" fill="url(#wolfCoat)"/>
    <path class="limb" d="M869 195q27 1 33 31l-13 34 10 25 22 16-53 1-5-11-5-27 11-27-28-13Z" fill="url(#wolfCoat)"/>
    <path d="M623 154l-17-34-8-39 31 24 18 27 10 30-42 91-17-16 6-26-20 8-37-9-23-15 8-17 32-6 22-22-1-34 25 12Z" fill="url(#wolfCoat)"/>
    <path d="M590 152l-2-19 23 16-7 5ZM611 126l-8-31 22 19 8 18Z" fill="${t}" stroke="none" opacity=".61"/>
    <path d="M528 189l21-6-3 12-11 6-10-6Z" fill="#160f23"/>
    <path d="M549 200l22 1 21-11-9 14-23 4Z" fill="#211225" stroke="none"/>
    <path d="M570 202l8-3-4 9Z" fill="#f1d9c1" stroke="none"/>
    <path d="M566 173l28-8-12 12-12 1Z" fill="${e>0?`#ffddac`:`#efb2a1`}" stroke="${t}"/>
    <path d="M594 180q20-17 40-31q-8 24-29 42l18-8q-8 16-24 24l-7 26-5-22Z" fill="url(#wolfFlame)"/>
    <path d="M615 164l14-10-4 15-14 10ZM659 235l13-5-10 16-14 10ZM875 252l13-8-7 18-4 11Z" fill="${t}" stroke="none" opacity=".65"/>
    ${e>=2?`<path d="M628 114q36-20 48-54q4 30-19 66l-25 21Z" fill="url(#wolfFlame)" stroke="${t}"/>`:``}
    ${e===3?`<path d="M599 118q-9-10-13-31q21 8 33 24l-8 17Z" fill="${t}" opacity=".91"/><path d="M644 171q21-25 56-28l-41 26-8 35-7-13Z" fill="${t}" stroke="none"/>`:``}
  </g>`}function Bt(e,t){return`<g>
    <defs>
      <linearGradient id="eclipseSunSky" x2="0" y2="1"><stop stop-color="#261933"/><stop offset=".7" stop-color="#784253"/><stop offset="1" stop-color="#b36b59"/></linearGradient>
      <linearGradient id="eclipseMoonSky" x2="0" y2="1"><stop stop-color="#151a3b"/><stop offset=".7" stop-color="#423469"/><stop offset="1" stop-color="#82658f"/></linearGradient>
    </defs>
    <path class="eclipseSun" d="M0 0H1000V350H0Z" fill="url(#eclipseSunSky)"/>
    <path class="eclipseMoon" d="M0 0H1000V350H0Z" fill="url(#eclipseMoonSky)"/>
    <path d="M0 164L107 120l94 18 107 50 86-68 69 24 109-33 57 31 88-39 151 30 132-49v266H0Z" fill="#30233d" opacity=".81"/>
    <path d="M0 217Q173 148 326 229q81 20 125-15 98-36 240-12 109 30 161 1l148-14v161H0Z" fill="#3e293f"/>
    <path d="M0 279q108-23 171-10l129-18 130 21 122-17 141 20 148-23 159 17v81H0Z" fill="#553940"/>
    <path d="M0 314l220-32 114 12 163-7 152 22 161-19 190 35v25H0Z" fill="#423039"/>
    <path d="M0 342l166-28 91 9 67-14 146 4 65-12 157 26 135-12 173 27v8H0Z" fill="#35283a"/>
    <g fill="#261d30" stroke="#674754" stroke-width="2"><path d="M143 242l6-83 14-22 10 18 4 87ZM272 273l16-62 22-15 5 74ZM935 277l-7-84 10-17 12 27 8 73Z"/></g>
    <g stroke="${Lt}" opacity=".39" stroke-width="1.6"><path d="M156 173l8 12-10 9m143 34 7 8-9 11m641-34 10 12-7 16" fill="none"/></g>
    <g class="eclipseAsh" fill="${Lt}">${Array.from({length:25+6*e},(e,n)=>`<path d="M${(37+n*167+t*23)%997} ${34+n*119%286}l${3+n%4} -2 1 2-4 2Z" opacity="${.21+n%5*.12}"/>`).join(``)}</g>
  </g>`}var Vt={id:`eclipse`,story:`黯月荒原上的石碑刻著兩種影子。一個在烈日下逆著光奔跑，一個在月落前貼著地面低伏。守碑人用這些刻痕記錄蝕日魔狼的足跡。牠的黑焰燒過草原，灰燼卻聚在半空，隨牠轉身變成日輪或月輪。當雙輪相會，荒原會在一聲狼嚎後陷入全黑。`,stage:{body:zt,background:Bt,color:`#e4a086`},battle:It},Ht={icon:`🌱`,label:`寄生種子，消除後讓巨鹿回復 2 血`},B=e=>e.mark?.icon===Ht.icon,Ut=e=>e.filter(B).length,Wt=e=>`wilted`+e,Gt={setup({form:e,rows:t},n){for(let r of t){let t=r.slice(),i=Math.min(e+1,t.length);for(let e=0;e<i;e++){let[e]=t.splice(Math.floor(n()*t.length),1);e.mark={...Ht}}}},hit(e,{cards:t}){return{heal:2*Ut(t)}},score({rows:e},t,n){return-3*n.flat().filter(n=>B(e[t][n])).length},lane({rows:e,flags:t},n){let r=Ut(e[n]);if(r)return`寄生種子 `+r+` 顆・消除每顆回復 2 血`;let i=t[Wt(n)];return i?i+` 顆種子自然枯萎`:`牌列無種子`},hint:()=>`寄生種子留至收招會自然枯萎。消除每顆讓巨鹿回復 2 血，擊倒後不回復。`,finish({rows:e,flags:t}){return e.forEach((e,n)=>{let r=e.filter(B);r.length&&(t[Wt(n)]=r.length);for(let e of r)delete e.mark}),{}}};function Kt(e){let t=`M611 150Q602 118 612 83L602 55Q590 42 578 37 M610 89Q632 63 630 41 M608 72Q581 72 565 54 M604 114Q573 101 558 78 M632 145Q646 115 666 94L692 66Q713 52 720 30 M672 87Q676 69 669 54L672 42 M690 68Q719 75 740 55 M643 120Q673 121 695 106`,n=[`M588 57Q580 45 588 28 M619 70Q640 62 651 44 M575 96Q559 98 549 88 M657 111Q665 97 660 87 M704 58Q706 39 698 28 M714 70L737 72 752 62`,`M583 39Q561 33 552 46 M630 55Q650 53 660 29 M558 82Q540 68 525 78 M670 63Q657 52 648 34 M718 43Q735 35 748 41 M695 105Q718 109 736 94`,`M552 47Q531 39 522 55 M649 44Q672 27 684 28 M706 39Q705 24 714 15 M737 62Q754 52 769 59 M565 103Q553 121 538 119 M694 109Q711 129 736 124`].slice(0,e).join(` `);return`<g>
    <path d="${t}" stroke="#222c28" stroke-width="12" fill="none" stroke-linecap="round"/>
    <path d="${t}" stroke="url(#forestBark)" stroke-width="7.5" fill="none" stroke-linecap="round"/>
    ${e?`<path d="${n}" stroke="#314b38" stroke-width="4.4" fill="none" stroke-linecap="round"/>`:``}
    ${e>=2?`<path d="M593 68Q579 84 586 96L598 103Q589 119 598 139 M713 58Q704 75 712 90T697 115 M677 90Q662 92 650 115L647 137" stroke="#bcff87" stroke-width="2.5" fill="none" opacity=".9"/>`:``}
    <g stroke="none">
      ${[[577,36],[630,41],[566,55],[552,81],[714,35],[743,54],[676,48],[697,103],[586,28],[650,43],[549,89],[660,86],[697,29],[752,63],[551,45],[660,29],[526,77],[648,33],[749,40],[735,95],[521,55],[682,29],[715,19],[769,59],[536,119],[735,124]].slice(0,8+6*e).map(([t,n],r)=>{let i=7+r%5+e*2;return`<path transform="translate(${t} ${n}) rotate(${r*67%190-90})" fill="${[`#78a952`,`#9fca60`,`#d1e683`,`#448557`][r%4]}" d="M0 0Q${i*.3} ${-i} ${i} ${-i*.8}Q${i+1} ${-i*.2} 0 0Z"/>`}).join(``)}
    </g>
  </g>`}function qt(e){let t=[`#987858`,`#997b5d`,`#a58567`,`#b7a67c`][e],n=[`#476c4c`,`#567f51`,`#61945b`,`#77ac62`][e];return`<g data-forest-form="${e}" stroke="#242c2c" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="forestFur" x2=".13" y2="1"><stop stop-color="#d5b68e"/><stop offset=".43" stop-color="${t}"/><stop offset="1" stop-color="#4f4440"/></linearGradient>
      <linearGradient id="forestBark" x2="1" y2=".92"><stop stop-color="#9a835f"/><stop offset=".4" stop-color="#7d7954"/><stop offset="1" stop-color="#b7bf75"/></linearGradient>
      <linearGradient id="forestCoat" x2=".08" y2="1"><stop stop-color="#95b869"/><stop offset=".45" stop-color="${n}"/><stop offset="1" stop-color="#364f42"/></linearGradient>
      <radialGradient id="forestHalo"><stop stop-color="#d4f6a2" stop-opacity=".49"/><stop offset="1" stop-color="#b6e388" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="747" cy="314" rx="163" ry="15" fill="#101d23" stroke="none" opacity=".64"/>
    ${e===3?`<ellipse cx="645" cy="93" rx="156" ry="110" fill="url(#forestHalo)" stroke="none"/><path d="M529 87Q516 78 539 63 553 39 574 51 580 23 611 35 629 14 661 29 682 5 710 30 731 24 745 46 774 42 789 65 814 73 805 91 797 113 768 107 746 123 716 110 684 129 662 113 637 125 615 111 587 117 575 102 551 112 529 87Z" fill="#436b48" opacity=".57" stroke="none"/>`:``}
    <g class="limb">
      <path d="M779 229 827 228 821 259 806 276 807 299 819 306 822 315 794 318 786 303 786 286 782 266Z" fill="#695445"/>
      <path d="M790 302 807 298 817 307 821 315 795 318Z" fill="#303836"/>
    </g>
    <g class="limb">
      <path d="M697 218 729 227 718 257 707 270 698 304 711 307 712 317 684 317 678 306 683 277 681 258Z" fill="#755e4b"/>
      <path d="M684 304 698 303 710 307 712 317 683 317Z" fill="#343e39"/>
    </g>
    <path d="M850 201Q875 201 888 178L913 188Q906 207 893 219 874 225 850 217Z" fill="url(#forestFur)"/>
    <path d="M623 168Q653 204 677 193 707 173 758 175 814 168 856 192 871 205 863 232 845 260 803 260 758 268 721 247 687 259 660 243 640 215 621 201Z" fill="url(#forestFur)"/>
    <path d="M624 187Q648 213 671 216 704 214 721 227 752 249 801 240L851 238 830 254 801 259Q760 262 720 247 689 256 661 239 639 210Z" fill="#e5c596" opacity=".68" stroke="none"/>
    <path d="M647 190 666 193 678 186 685 192 700 181 710 187 729 176 741 182 755 174 766 178 796 174 813 183 826 180 840 191 855 193 861 207 842 212 827 204 816 214 792 205 777 218 752 205 739 211 721 199 705 207 690 201 678 210 666 208Z" fill="url(#forestCoat)"/>
    <path d="M679 234Q670 218 680 202L708 193Q725 204 718 228 713 240 702 254L693 270 682 307 690 313 688 322 658 321 656 313 663 303 665 267 656 248Z" fill="url(#forestFur)" class="limb"/>
    <path d="M663 304 680 303 688 312 689 322 658 321 656 313Z" fill="#343a36"/>
    <path d="M816 201Q846 193 858 207 878 225 855 252L828 272 831 302 845 307 845 317 814 321 809 308 811 287 803 271 798 254Q776 236 798 214Z" fill="url(#forestFur)" class="limb"/>
    <path d="M815 303 831 301 845 307 845 317 815 321 809 309Z" fill="#383f37"/>
    ${Kt(e)}
    <path d="M621 150Q597 119 575 131L568 142 581 157 612 171 630 167Z" fill="url(#forestFur)"/>
    <path d="M581 135 576 142 592 153 609 159 599 145Z" fill="#b28b76" stroke="none"/>
    <path d="M632 149Q652 121 682 126L698 138 689 149 653 167Z" fill="url(#forestFur)"/>
    <path d="M659 139Q677 129 689 137L675 147 648 157Z" fill="#bb8f7c" stroke="none"/>
    <path class="limb" d="M602 151 619 137 642 143 658 161 652 180 643 198 625 207 599 211 582 200 576 187 592 171Z" fill="url(#forestFur)"/>
    <path d="M618 146Q633 152 636 165L630 183 610 202 587 198 582 190 596 173Z" fill="#e0c295" stroke="none"/>
    <path d="M577 187Q587 187 595 195L592 204 583 202 576 195Z" fill="#353a36"/>
    <path d="M606 171 615 163 627 165 620 174 610 175Z" fill="#9eea91"/>
    <path d="M614 166 619 165 618 173 614 174Z" fill="#293c32" stroke="none"/>
    <path d="M593 154 609 140 624 144 619 154 609 152 599 163Z" fill="${n}" stroke="none"/>
    <path d="M649 174 657 182 660 199 673 210 662 216 650 204 645 186Z" fill="#64754b" stroke="none"/>
    ${e>=1?`<path d="M714 181Q717 193 701 202 692 208 698 217 706 222 693 229M764 181Q787 191 770 204T774 223 M831 194Q817 208 838 216T830 243" stroke="#98d482" stroke-width="2.7" fill="none"/><g fill="#c3ee92" stroke="none"><path d="M698 210Q679 204 686 197 694 197 698 210ZM772 207Q785 188 796 197 789 206 772 207ZM834 220Q846 210 854 218 850 225 834 220Z"/></g>`:``}
    ${e>=2?`<path d="M630 192Q648 200 645 213T665 232L672 251Q686 254 669 272 M742 205Q721 224 734 239T765 245 M806 224Q821 242 808 254T821 271" stroke="#c8ffac" stroke-width="3" fill="none" opacity=".8"/><g fill="#e7ffc3" stroke="none"><circle cx="647" cy="216" r="3"/><circle cx="674" cy="247" r="2.8"/><circle cx="736" cy="229" r="3.8"/><circle cx="815" cy="240" r="3"/><circle cx="805" cy="257" r="3.5"/></g>`:``}
    ${e===3?`<path d="M681 202 694 199 702 208 694 222 683 220Z M738 189 749 182 757 191 753 202 741 205Z M826 199 838 206 834 220 824 216Z" fill="#d4f5a2" stroke="#4e8050"/><path d="M664 285Q658 278 654 280 650 287 663 291 M822 283Q832 274 837 280 836 287 824 292" fill="#adf18e"/>`:``}
  </g>`}function Jt(e,t){let n=Array.from({length:16+4*e},(e,n)=>{let r=10+(141*n+t*23)%980,i=14+43*n%272;return`<path fill="${[`#e4d580`,`#98b86a`,`#5c9a68`][n%3]}" transform="translate(${r} ${i}) rotate(${67*n%160})" d="M0 0Q2 -7 10 -8 9 0 0 0Z" opacity="${.34+n%3*.12}"/>`}).join(``),r=Array.from({length:22+e*7},(e,n)=>`<circle cx="${31+(77*n+t*31)%948}" cy="${68+53*n%235}" r="${1+n%5*.5}"/>`).join(``);return`<g>
    <defs>
      <linearGradient id="forestMist" x2="0" y2="1"><stop stop-color="#163b3e"/><stop offset=".67" stop-color="#658674"/><stop offset="1" stop-color="#bdc38d"/></linearGradient>
      <linearGradient id="forestGround" x2="0" y2="1"><stop stop-color="#53745a"/><stop offset="1" stop-color="#203d38"/></linearGradient>
      <linearGradient id="forestLight" x2=".2" y2="1"><stop stop-color="#fff4b1" stop-opacity=".75"/><stop offset="1" stop-color="#eff3aa" stop-opacity="0"/></linearGradient>
      <path id="forestTrunk" d="M0 310 15 244 23 146 17 86 3 49 13 34 30 92 36 23 48 20 44 108 69 80 78 82 49 126 45 216 56 286 78 313Z"/>
    </defs>
    <path fill="url(#forestMist)" d="M0 0H1000V350H0Z"/>
    <path d="M0 219Q112 168 208 205 328 143 421 181 527 142 651 181 763 136 868 162 944 128 1000 165V350H0Z" fill="#657e64" opacity=".68"/>
    <g fill="#526c5d" opacity=".59">
      <use href="#forestTrunk" transform="translate(123 -37) scale(.65 1)"/><use href="#forestTrunk" transform="translate(235 -42) scale(.88 1)"/><use href="#forestTrunk" transform="translate(369 -59) scale(.81 1)"/><use href="#forestTrunk" transform="translate(535 -74) scale(.9 1.15)"/><use href="#forestTrunk" transform="translate(743 -53) scale(.94 1.03)"/><use href="#forestTrunk" transform="translate(895 -44) scale(1.2 1.03)"/>
    </g>
    <path d="M0 46Q72 -9 158 35 183 -2 271 13 306 -9 360 21 419 -12 457 20 541 -9 589 20 698 -17 744 17 798 6 818 31 898 4 943 36 975 8 1000 13V0H0Z" fill="#273e3b"/>
    <path d="M0 53Q58 31 118 51 155 39 218 46 270 53 311 35 338 20 396 34 450 9 491 33 551 36 585 18 639 43 685 27 734 19 792 43 849 44 879 39 958 38 1000 25V0H0Z" fill="#173837" opacity=".87"/>
    <g fill="url(#forestLight)" opacity="${.45+.15*e}"><path d="M246 16 279 20 516 320 367 332Z"/><path d="M508 40 545 30 775 299 678 322Z"/><path d="M601 3 673 2 950 298 812 314Z"/></g>
    <path d="M0 257 94 242 170 253 201 229 315 245 402 218 479 243 571 231 643 247 755 237 833 247 915 221 1000 228V350H0Z" fill="url(#forestGround)"/>
    <path d="M0 265 147 256 198 269 246 259 347 273 416 251 497 265 555 255 646 268 729 258 830 269 1000 245" fill="none" stroke="#8eaa71" opacity=".58" stroke-width="3"/>
    <path d="M0 237 48 207 65 136 51 73 13 40 19 17 27 0 58 23 78 91 101 62 107 74 91 122 86 195 116 250 162 271 106 261 85 257 48 272 0 280Z" fill="#2c4038"/>
    <path d="M1000 0 975 17 957 96 921 60 906 50 905 64 936 111 944 177 934 244 884 264 957 257 1000 271Z" fill="#30433a"/>
    <path d="M68 33 81 109 72 189 89 236 80 245 58 232 55 187 69 147Z M966 96 957 171 970 223 955 243 986 232 980 156Z" fill="#4e5e48" opacity=".78"/>
    <path d="M0 298 103 286 181 300 235 289 343 309 420 294 500 305 574 296 616 311 741 297 835 313 904 298 1000 307V350H0Z" fill="#223b35"/>
    <path d="M28 339 32 311 45 337 56 306 63 339 M297 324 305 301 314 323 332 305 327 326 M910 331 917 302 928 324 948 307 939 333" fill="#5b8052"/>
    <g class="icefall">${n}</g><g class="starlight" fill="#effc9d" opacity=".67">${r}</g>
  </g>`}var Yt={id:`forest`,story:`遠古森林的樵夫以巨鹿角上的枝葉辨認季節。牠踏過倒木時，苔蘚會重新長回樹皮，角間積存的露水則沿著藤蔓滴下。遇到危險，巨鹿會把種子撒在四周，只要有人踩碎種皮，藤根便將養分送回牠身上。到了枝葉最茂密的時候，牠的鹿角足以擋住整片林間的光。`,stage:{body:qt,background:Jt,color:`#b8e38a`,viewBox:`507 6 425 324`},battle:Gt};function Xt(e){return e.filter(e=>e.mark?.locked).length}var Zt={setup({form:e,rows:t},n){for(let r of t){let t=r.slice();for(let r=Math.min(e+1,t.length);r>0;r--){let[e]=t.splice(Math.floor(n()*t.length),1);e.mark={icon:`🔒`,label:`冰封`,locked:!0}}}},score({rows:e},t,n){return Xt(n.slice(1).flat().map(n=>e[t][n]))*4},lane({rows:e},t){let n=Xt(e[t]);return n?`冰封 `+n+` 張`:``}},Qt=[`#c7f5ff`,`#94e1ff`,`#c9bbff`,`#f5faff`],$t=[`#6384ad`,`#538db7`,`#7777b5`,`#a3bdf5`],en=[{tip:[83,54],edge:`M252 224C214 186 183 105 83 54Q115 111 159 168T252 224Z`,vein:`M97 67Q174 120 221 192`},{tip:[150,21],edge:`M253 219C214 166 207 77 150 21C154 91 163 158 253 219Z`,vein:`M156 40Q173 111 224 185`},{tip:[219,17],edge:`M258 219C222 164 244 82 219 17C197 82 185 157 258 219Z`,vein:`M217 38Q206 128 242 184`},{tip:[285,21],edge:`M270 222C255 176 292 84 285 21C252 61 215 153 270 222Z`,vein:`M281 45Q252 110 257 180`},{tip:[347,36],edge:`M276 224C270 157 329 94 347 36C300 64 250 129 276 224Z`,vein:`M336 57Q283 123 280 182`},{tip:[405,66],edge:`M281 222C310 188 380 128 405 66C342 100 281 138 281 222Z`,vein:`M388 85Q342 127 301 182`},{tip:[454,112],edge:`M282 232C352 217 412 171 454 112C376 133 317 158 282 232Z`,vein:`M434 129Q370 166 315 208`},{tip:[468,181],edge:`M282 237C365 269 442 244 468 181C400 220 341 207 282 237Z`,vein:`M448 199Q391 243 330 232`},{tip:[431,270],edge:`M271 238C329 292 390 304 431 270C369 271 338 230 271 238Z`,vein:`M412 274Q357 275 310 249`}];function tn(e){let t=Qt[e],n=en.map(({tip:[t,n],edge:r,vein:i},a)=>`
    <g class="limb frostTail" style="--tail-delay:${a*-.23}s">
      <path d="${r}" fill="url(#frostTail)" opacity="${.68+a%3*.11}"/>
      <path d="${i}" fill="none" stroke="#effcff" stroke-width="1.55" opacity=".78"/>
      ${e>=2?`<path d="M${t} ${n}l-5 16 9-5Z" fill="#f7ffff" stroke-width=".7"/>`:``}
    </g>`).join(``),r=[[115,77,.62],[370,68,.72],[325,40,.84],[416,166,1.06]].slice(0,e+1).map(([e,t,n],r)=>`
    <g transform="translate(${e} ${t}) scale(${n})">
      <g class="frostMirror" style="--mirror-delay:${r*-.53}s">
        <path d="M0-32 21-14 19 14 0 31-19 14-21-14Z" fill="url(#frostMirror)" stroke="#defcff" stroke-width="2"/>
        <path d="M0-26 15-12 14 12 0 25-15 12-15-12Z" fill="none" stroke="#baf2ff" opacity=".7"/>
        <path d="M-13 13 12-17M-6 19 15-8" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>
        <path d="M-25 0h-5M25 0h5M0-38v-7M0 38v7" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>
      </g>
    </g>`).join(``);return`
  <defs>
    <linearGradient id="frostTail" x2=".78" y2="1"><stop stop-color="#e3faff"/><stop offset=".58" stop-color="${t}" stop-opacity=".7"/><stop offset="1" stop-color="#3772a5" stop-opacity=".28"/></linearGradient>
    <linearGradient id="frostFur" x1="0" x2=".34" y1="0" y2="1"><stop stop-color="#faffff"/><stop offset=".55" stop-color="#d3edf5"/><stop offset="1" stop-color="${$t[e]}"/></linearGradient>
    <linearGradient id="frostMirror" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f2ffff" stop-opacity=".88"/><stop offset=".55" stop-color="#5ab4dd" stop-opacity=".24"/><stop offset="1" stop-color="#254875" stop-opacity=".72"/></linearGradient>
  </defs>
  <g transform="translate(514 0)" color="${t}" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="208" cy="313" rx="172" ry="22" fill="#132a52" opacity=".53"/>
    ${e>=1?`<g fill="none" stroke="currentColor" transform="translate(243 163)">
      <circle r="${100+16*e}" opacity=".55" stroke-width="2" stroke-dasharray="34 22"/>
      ${e>=2?`<circle r="112" opacity=".65" stroke-dasharray="3 10" stroke-width="2"/>`:``}
      ${e===3?`<path d="M0-122 19-42 104-61 41 0 104 61 19 42 0 122-19 42-104 61-41 0-104-61-19-42Z" stroke-width="2" opacity=".48"/>`:``}
    </g>`:``}
    <g fill="none" stroke="#88cff3" stroke-width="1.6">${n}</g>
    <g stroke="#325482" stroke-width="2.7">
      <path d="M241 246c20 7 41 32 55 37l21 4 4 12-50 2-32-20-22-25Z" fill="#819fc1"/>
      <path d="M133 238 128 271 101 297 96 307 136 305 157 277 169 245Z" fill="#819fc1"/>
      <path d="M103 202c40-28 84-1 123-9 25-8 43-9 59 3 20 15 26 39 9 51-26 16-58 17-96 4l-31 5-24 34-6 21-36 2 8-15 16-15 9-34-25-12Z" fill="url(#frostFur)"/>
      <path d="M233 230c10-22 48-27 61-12 9 11 7 23-6 34l-19 14 28 21 30 4 6 13-49 2-53-37Z" fill="url(#frostFur)"/>
      <path d="M114 309l12-3m-8 6 12-3m174-9 14-2m-7 6 14-2" fill="none" stroke="#58729e" stroke-width="1.5"/>
      <path d="M144 190c34-5 66 5 91 0 22-4 42-3 54 10l-29 1-6 11-36-5-32 13-29-8Z" fill="${t}" stroke="none" opacity=".8"/>
      <g>
        <path d="M149 199 154 111Q132 122 112 157 100 126 79 117L78 178 59 192 37 201 48 218 74 226 98 216 103 239 122 228 132 250 143 229 166 235 155 217 169 205Z" fill="url(#frostFur)"/>
        <path d="M112 163q8-26 34-45l-7 49Zm-20 9-11-48 22 33Z" fill="#b4b5df" stroke="#5b6a9e" stroke-width="1"/>
        <path d="M37 201 53 199l-2 11-11 2Z" fill="#283a5b"/>
        <path d="M57 217q20 4 30-5" fill="none" stroke-width="1.6"/>
        <path d="m70 182 18-6 23 2-23 11Z" fill="#29486b" stroke="none"/>
        <path d="m83 182 13-2-8 5Z" fill="${e>=2?`#c6ecff`:`#4fdfea`}" stroke="none"/>
        <path d="m86 170 12-11 10 15-8-3-6 3Z" fill="${t}" stroke="none"/>
        <path d="M117 200 129 186 120 216 112 208 104 214Z" fill="#6fa8c5" stroke="none"/>
        ${e>=1?`<path d="m106 162 10-13 5 15-8 11Z" fill="#ddf8ff" stroke="#669aca" stroke-width="1.5"/>`:``}
        ${e>=2?`<path d="m122 160 21-27-14 39m-36-13-13-23 4 24" fill="none" stroke="#f0faff" stroke-width="3"/>`:``}
        ${e===3?`<path d="m105 158 10-24 10 27-11 20Z" fill="#fbffff" stroke="#90c3f0" stroke-width="1.5"/><path d="m110 161 5-12 5 12-5 8Z" fill="#7f9ee1" stroke="none"/>`:``}
      </g>
      <path d="m196 213 10 13 20-13-8 19-23 3-19-8Z" fill="#8ebfda" stroke="none"/>
      ${e>=2?`<path d="M211 205l24-32 4 24 19-24-4 29Z" fill="#d8f4ff" stroke="#88cfea" stroke-width="1.5"/><path d="m282 231 10-18-1 19 14-7-7 17Z" fill="#dbf8ff" stroke="#6da8d5" stroke-width="1.5"/>`:``}
    </g>
    ${r}
  </g>`}function nn(e,t){let n=Array.from({length:27+e*9},(e,n)=>`<circle cx="${(37+n*113+t*29)%1e3}" cy="${16+n*79%298}" r="${.75+n%4*.39}" opacity="${.35+n%3*.22}"/>`).join(``),r=[[15,332,1.27],[140,283,.62],[485,325,.69],[866,309,.74],[968,329,1.45]].map(([e,t,n])=>`<use href="#frostCrystal" transform="translate(${e} ${t}) scale(${n})"/>`).join(``);return`
  <defs>
    <linearGradient id="frostSky" x2="0" y2="1"><stop stop-color="#111a42"/><stop offset=".53" stop-color="#243e75"/><stop offset="1" stop-color="#77aabb"/></linearGradient>
    <linearGradient id="frostSnow" x2="0" y2="1"><stop stop-color="#adcbdc"/><stop offset="1" stop-color="#34446a"/></linearGradient>
    <linearGradient id="frostAurora" x2=".8" y2="1"><stop stop-color="#8790fa" stop-opacity=".1"/><stop offset=".5" stop-color="${e>=2?`#b199f5`:`#66eccb`}" stop-opacity=".7"/><stop offset=".86" stop-color="#bafafa" stop-opacity=".55"/><stop offset="1" stop-color="#91dfff" stop-opacity="0"/></linearGradient>
    <g id="frostCrystal" stroke="#83c8e4" stroke-linejoin="round">
      <path d="m0 0-19-44 8-21 15 20 8 19 12-38 10-4 3 16L23 0Z" fill="#558fbc"/>
      <path d="m-11-65 3 21L6-4l-7-29 5-12ZM34-68l-10 4-12 38L12-9l13-26Z" fill="#d5faff"/>
      <path d="m20 1 22-20 13-2-6 14-13 11Z" fill="#7bb8d3"/>
    </g>
  </defs>
  <path fill="url(#frostSky)" d="M0 0h1000v350H0Z"/>
  <g class="frostRibbon" fill="url(#frostAurora)">
    <path d="M-22 55C118 125 209 67 350 26S656 0 735 45 918 61 1030 2L1030 40C874 132 776 111 692 77S485 57 347 93 131 163-22 100Z"/>
    <path d="M-11 40C116 37 198 119 377 78S626 8 748 36 915 119 1023 60l-5 20C911 149 843 92 733 65S530 85 389 116 115 68-11 65Z" opacity="${e<2?`.48`:`.85`}"/>
  </g>
  <path fill="#496380" d="M0 207 111 128 193 159 268 116 365 175 459 145 565 207 642 153 712 121 821 178 917 99 1000 144V288H0Z"/>
  <path fill="#7694aa" d="M0 193 90 145 111 128 158 147 140 153 185 168 232 149 268 116 342 161 298 151 278 170 255 150 215 182 179 192 110 160 28 197ZM669 144l43-23 62 29-53-4-16 14-18-12Zm204-3 44-42 53 28-43-8-17 24-14-13Z"/>
  <path fill="#273b62" d="M0 150 68 194 131 201 220 245 341 238 435 262 550 247 633 254 720 209 802 218 910 173 1000 164V350H0Z"/>
  <path fill="url(#frostSnow)" d="M0 239q113-26 198 29t223 0q101-46 218-26t361-51v159H0Z"/>
  <path fill="#ccecf9" opacity=".78" d="M0 250q108-28 194 22 72 39 180 14-77 38-172 6L108 254 0 274Zm492 9q79-30 166-12 135 23 342-52v20q-197 76-348 42-72-15-160 2Z"/>
  <path d="m62 307 146-4m111 14 98-3m21-25 101 1m37 19 169-7m-12-12 70-1m-256 46 66-8 110 6 97-7" stroke="#abdbed" stroke-width="2" fill="none" opacity=".7"/>
  <g>${r}</g>
  <g class="icefall" fill="#f0fbff">${n}</g>
  <g class="frostFlurry" fill="#cff7ff" opacity="0">
    <path d="M936 90 742 144 566 238 730 178 947 114ZM890 112l-99 15-189 112 225-95Z"/>
    <path d="M725 167 700 195 753 182 768 153ZM675 198 658 235 699 210 707 182ZM565 242 548 277 598 243 609 217Z"/>
    ${e>=2?`<path d="M890 121 816 42 871 141 921 178ZM744 182 641 64 681 149 755 228ZM684 197 546 145 619 224 689 239Z" fill="#e2daff"/>`:``}
  </g>`}var rn={id:`frost`,story:`永凍雪原的冰鏡會留下旅人走過的足跡。霜鏡九尾狐循著鏡中的倒影引路，遇上追兵便用冰尾將足跡一一封住。暴風雪停歇時，九條冰尾會把極光折成同一束冷光，照亮湖底沉睡的古道。`,stage:{color:`#b9eeff`,viewBox:`535 9 464 325`,body:tn,background:nn},battle:Zt},an={icon:`💣`,label:`爆裂印記，收招每顆扣 1 血，每排最多 2 血`},on=e=>e.mark?.icon===an.icon,V=e=>e.filter(on).length,H=e=>Math.min(2,V(e)),sn={setup({form:e,rows:t},n){for(let r of t){let t=r.slice(),i=Math.min(e+1,r.length);for(let e=0;e<i;e++){let e=Math.floor(n()*t.length),[r]=t.splice(e,1);r.mark={...an}}}},danger:H,score({rows:e},t,n){let r=e[t],i=new Set(n.flat()),a=r.filter((e,t)=>!i.has(t)),o=V(r)-V(a);return 2*(H(r)-H(a))+o/2},lane({rows:e},t){let n=e[t],r=V(n);return r?`炸彈 `+r+` 顆・收招另扣 `+H(n)+` 血`:`爆裂印記已清除`},hint:()=>`消除💣爆裂印記可拆彈。每顆殘留另扣 1 血，每排最多扣 2 血。`,finish:({rows:e})=>({losses:e.map(H)})};function cn(e){return[[718,151,29,56],[748,137,39,87],[783,142,43,100],[819,153,39,84],[854,176,34,62],[881,201,23,39]].map(([t,n,r,i],a)=>{let o=i+e*(a<4?7:4),s=t+Math.round(r*.52);return`<g>
      <path d="M${t} ${n} ${s} ${n-o} ${t+r} ${n-o+24} ${t+r-4} ${n+17}Z" fill="url(#lavaCrystal)"/>
      <path d="M${s} ${n-o} ${s+4} ${n-11} ${t+r-4} ${n+17} ${t+r} ${n-o+24}Z" fill="#ae3e46" opacity="${e===0?`.54`:`.34`}"/>
      <path d="M${s} ${n-o+7} ${s-6} ${n-21} ${s+5} ${n-o+17}Z" fill="#fff0af" opacity="${.2+e*.22}" stroke="none"/>
      </g>`}).join(``)}function ln(e){let t=[`#514552`,`#5a4853`,`#62404a`,`#e45729`][e],n=[`#8a6a73`,`#a26864`,`#ec8254`,`#ffba65`][e],r=[`#6d494f`,`#d52f35`,`#f66833`,`#ff9c43`][e],i=e===3?`#5c3035`:`#39323c`;return`<g data-lava-form="${e}" stroke="#2b1824" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="lavaHide" x2=".14" y2="1"><stop stop-color="${n}"/><stop offset=".3" stop-color="${t}"/><stop offset="1" stop-color="#241d29"/></linearGradient>
      <linearGradient id="lavaCrystal" x2=".2" y2="1"><stop stop-color="${[`#a8696c`,`#ff8c57`,`#ffe992`,`#fff7c5`][e]}"/><stop offset=".4" stop-color="${r}"/><stop offset="1" stop-color="#472534"/></linearGradient>
      <linearGradient id="lavaBelly" x2=".16" y2="1"><stop stop-color="${r}"/><stop offset="1" stop-color="#5d343c"/></linearGradient>
      <radialGradient id="lavaSpineGlow"><stop stop-color="#ff9c53" stop-opacity=".85"/><stop offset="1" stop-color="#ff492c" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="753" cy="306" rx="218" ry="20" fill="#170f1b" stroke="none" opacity=".71"/>
    <ellipse cx="792" cy="147" rx="${117+e*12}" ry="${57+e*14}" fill="url(#lavaSpineGlow)" stroke="none" opacity="${e*.27}"/>
    ${e===3?`<path d="M682 167Q659 132 704 92L691 126Q727 117 733 69Q741 90 748 109Q788 85 807 30Q808 75 842 92L867 51Q864 95 904 135L899 114Q934 141 918 187Z" fill="#fe6b38" opacity=".59" stroke="none"/><path d="M741 131Q773 114 794 79L799 111Q820 101 831 84L854 130 818 144Z" fill="#ffc563" opacity=".7" stroke="none"/>`:``}
    <path class="limb" d="M844 196Q926 233 955 185 970 157 956 119 986 143 984 183 983 222 954 251 920 283 847 245Z" fill="url(#lavaHide)"/>
    <path d="M890 237 920 237Q952 223 966 201L953 198Q933 218 899 222Z" fill="${r}" stroke="none"/>
    <path class="limb" d="M725 202Q707 208 690 235L662 263 641 267 631 283 663 290 690 280 723 260 748 234Z" fill="#45343d"/>
    <path class="limb" d="M850 214Q886 212 906 243L924 266 916 282 880 281 862 268 842 247Z" fill="#392c36"/>
    <g>${cn(e)}</g>
    <path d="M600 175Q645 180 688 156 754 118 823 141Q870 153 898 197L898 223Q881 249 841 252L780 244Q729 244 673 245 628 244 601 225L580 217Z" fill="url(#lavaHide)"/>
    <path d="M593 216Q625 234 684 228 733 215 777 226L861 239 840 252 783 244Q736 246 681 248L615 243Z" fill="url(#lavaBelly)"/>
    <path d="M622 230 640 241M651 232 669 245M684 229 700 245M717 226 730 244M748 226 761 244" fill="none" stroke="#572a36" opacity=".69"/>
    <g fill="${i}">
      <path d="M642 178 677 161 699 172 683 191 651 197Z"/>
      <path d="M686 160 734 143 754 151 736 177 709 184Z"/>
      <path d="M746 143 791 139 814 151 788 172 752 169Z"/>
      <path d="M801 154 835 149 859 164 842 188 811 181Z"/>
      <path d="M853 175 876 179 893 201 874 220 849 211Z"/>
      <path d="M677 197 714 184 736 197 718 218 690 223Z"/>
      <path d="M735 190 774 175 798 189 780 215 745 218Z"/>
      <path d="M798 193 834 183 854 201 842 222 810 228Z"/>
    </g>
    <path d="M662 173 678 168 688 174 M710 157 732 150 745 154 M760 148 789 145 799 151 M820 156 832 154 849 164 M754 192 774 183 788 188 M815 195 831 190 844 201" stroke="${n}" stroke-width="2.7" opacity=".8" fill="none"/>
    ${e>=1?`<path d="m632 190 32 13 18-13 21 12 18-12 15 8 17-21 32-3 12 13 18-1 6 13 31 11 16 10 18-12M775 177l2-16 18-11m38 50 4 13 20 10" stroke="${r}" stroke-width="${e+1.5}" fill="none"/>`:``}
    ${e>=2?`<g fill="${e===3?`#ffd173`:`#f08859`}">
      <path d="M673 176 681 181 670 190 675 198 663 187Z M737 168 751 159 753 170 747 181 737 181Z M820 181 834 183 838 174 848 192 840 202Z M783 211 794 194 808 202 800 214Z"/>
      <path d="M684 141 691 128 709 133 704 143Z M869 142 881 134 887 149 875 155Z M905 179 919 162 925 177 914 183Z"/>
    </g>`:``}
    <g class="limb">
      <path d="M778 210Q804 190 835 216Q842 231 830 252L818 265 839 277 845 290 824 300 798 294 785 282 782 266 759 255 756 231Z" fill="url(#lavaHide)"/>
      <path d="M790 215 818 213 832 226 824 243 803 251 777 241Z" fill="${i}"/>
      <path d="M783 262 800 269 812 282 796 285Z" fill="${r}" stroke="none"/>
      <path d="M802 289 794 301 809 298 816 294 M817 293 815 305 829 301 833 294 M833 291 836 301 846 294 845 286" fill="#ffe3aa"/>
    </g>
    <g class="limb">
      <path d="M674 193Q703 189 722 207L715 233 687 254 680 273 696 281 694 294 662 299 638 289 637 274 648 246 650 218Z" fill="url(#lavaHide)"/>
      <path d="M664 212 685 200 705 207 702 225 681 241 660 233Z" fill="${i}"/>
      <path d="M652 249 663 247 663 267 677 274 673 281 654 274Z" fill="${r}" stroke="none"/>
      <path d="M652 288 642 300 657 300 667 294 M669 293 666 306 679 301 686 294 M686 289 686 302 698 294 697 282" fill="#ffe3aa"/>
    </g>
    <g class="limb">
      <path d="M651 175Q626 143 601 150L585 147 566 158 549 163 533 180 526 193 534 207 571 211 609 209 634 217 658 201Z" fill="url(#lavaHide)"/>
      <path d="M589 155 608 148 625 155 616 172 591 174 571 182 550 181 560 170Z" fill="${i}"/>
      <path d="M539 191 555 190 569 198 597 190 621 187 644 178 636 199 616 213 576 222 545 212Z" fill="#381e2b"/>
      <path d="M542 211 576 221 625 206 612 226 581 236 557 230 538 225Z" fill="url(#lavaBelly)"/>
      <path d="M545 196 551 211 561 198 M568 198 578 215 584 196 M593 193 601 208 610 189 M614 190 621 201 629 185" fill="#fff0bc" stroke-width="1.8"/>
      <path d="M593 175 615 163 632 170 618 180 601 181Z" fill="#ffd76d"/>
      <path d="M610 167 616 164 614 178 609 179Z" fill="#35131e" stroke="none"/>
      <path d="M585 173 598 166 614 162 628 166" stroke="${n}" fill="none"/>
      <path d="M546 183 556 177 562 184 554 188Z" fill="#25202b" stroke="none"/>
      ${e>=2?`<path d="M528 201 516 207 537 209 527 214 553 216 565 209 544 204Z" fill="#ff9d5b" stroke="none"/>`:``}
    </g>
  </g>`}function un(e,t){let n=Array.from({length:23+7*e},(e,n)=>`<circle cx="${15+(n*151+t*41)%973}" cy="${37+n*43%257}" r="${n%5==0?2.8:1.1}" opacity="${.32+n%4*.13}"/>`).join(``);return`<g>
    <defs>
      <linearGradient id="lavaSky" x2="0" y2="1"><stop stop-color="#231e3b"/><stop offset=".58" stop-color="${e>=2?`#8d394b`:`#633b55`}"/><stop offset="1" stop-color="#e58162"/></linearGradient>
      <linearGradient id="lavaRiver" x2=".08" y2="1"><stop stop-color="#fa7950"/><stop offset=".55" stop-color="#fdaf57"/><stop offset="1" stop-color="#c43542"/></linearGradient>
      <radialGradient id="lavaVent"><stop stop-color="#ffc06c" stop-opacity=".85"/><stop offset="1" stop-color="#e65b45" stop-opacity="0"/></radialGradient>
    </defs>
    <path fill="url(#lavaSky)" d="M0 0H1000V350H0Z"/>
    <ellipse cx="257" cy="134" rx="285" ry="164" fill="url(#lavaVent)" opacity="${.56+e*.13}"/>
    <path d="M140 120Q126 83 203 91 222 30 307 47 363 3 453 39 406 19 499 7H1000V30Q786 35 686 30 536 32 490 60 417 49 403 91 324 72 288 124Z" fill="#35273a" opacity=".72"/>
    <path d="M0 207 66 161 117 173 219 111 244 120 273 114 347 183 418 221 470 194 515 210 631 154 680 168 793 123 879 164 934 148 1000 197V296H0Z" fill="#513247"/>
    <path d="M111 194 219 111 244 120 273 114 349 184 293 153 252 136 242 167 276 199 230 185 202 153Z" fill="#a65553"/>
    <path d="M225 122 242 126 262 121 252 141 266 164 257 173 311 216 270 200 241 180 249 164 232 148Z" fill="#ff9159"/>
    <path d="M0 216 86 198 142 210 191 192 216 224 327 243 378 229 421 252 487 221 585 211 610 231 705 225 765 188 865 207 1000 190V350H0Z" fill="#3b2939"/>
    <path d="M261 222 319 237 449 241 518 257 652 264 696 284 846 299 910 324 1000 329V350H289L490 322 548 300 484 285 353 270 332 250Z" fill="url(#lavaRiver)"/>
    <path class="breakers" d="M278 229 403 245 442 253 375 253 345 243ZM453 265 571 263 622 275 532 274ZM552 293 655 281 712 293 645 298 607 312 733 311 827 325 795 334 607 328 480 351H321Z" fill="#ffe398" opacity=".75"/>
    <path d="M0 260 92 252 152 267 229 252 335 267 302 280 389 295 432 312 360 319 290 350H0ZM1000 234 901 245 840 259 763 274 805 291 903 305 964 325 1000 329Z" fill="#231d2a"/>
    <path d="M0 264 88 253 153 272 236 256 324 268 242 264 184 283 130 282 105 275 59 272 0 282ZM858 260 903 247 1000 238 964 250 913 259 837 276 788 279Z" fill="#60414a"/>
    <g class="icefall" fill="#ccae9d" opacity=".44">${n}</g>
    <g class="seaSpray" fill="#ffcc7d"><path d="M245 133 250 115 254 135ZM237 111 230 97 242 105ZM270 120 279 106 280 121ZM653 278 661 266 664 281ZM743 303 749 283 754 304Z"/><circle cx="225" cy="108" r="3"/><circle cx="265" cy="90" r="2"/><circle cx="663" cy="265" r="2"/></g>
    ${e>1?`<path d="M209 151 221 117 212 92 230 106 245 79 256 111 266 103 278 143Z" fill="#ffa35f" opacity=".56"/><path d="M218 121 203 76 228 103 244 51 255 96 276 71 272 123Z" fill="url(#lavaVent)" class="starlight"/>`:``}
  </g>`}var dn={id:`lava`,story:`熔岩火山的黑岩冷卻後會留下結晶，炎蜥就伏在結晶堆裡等地熱回升。牠爬出岩縫時，背晶一顆顆點亮，坑道裡才聽得見沉重的腳步聲。遇到威脅，牠會把灼熱的岩屑甩出去，岩屑落地後還會爆開。當背甲被熱氣撐裂，熔岩會沿著脊背流遍牠的四肢。`,stage:{body:ln,background:un,color:`#ff8756`,viewBox:`508 16 486 309`},battle:sn},fn=[4,6,8,10],U=`←`,pn=`→`,W=e=>e.mark?.icon===U||e.mark?.icon===pn;function mn(e){let t=e.filter(W);if(t.length<2)return e.slice();t[0].mark?.icon===U?t.push(t.shift()):t.unshift(t.pop());let n=0;return e.map(e=>W(e)?t[n++]:e)}var hn={setup({form:e,rows:t},n){for(let r of t){let t=Math.min(r.length,fn[e]),i=Math.floor(n()*(r.length-t+1)),a=n()<.5?U:pn,o=`流沙區，首對連消完向`+(a===U?`左`:`右`)+`循環一格`;for(let e of r.slice(i,i+t))e.mark={icon:a,label:o}}},afterPair(e,t){if(e.pairs[t]!==1)return;let n=mn(e.rows[t]),r=n.filter(W).length;e.flags[`sandShifted`+t]=r>1?r:0;for(let e of n)W(e)&&delete e.mark;e.rows[t]=n},score({rows:e,pairs:t},n,r){if(t[n])return 0;let i=new Set(r.flat());if(i.size+2>e[n].length)return 0;let a=mn(e[n].filter((e,t)=>!i.has(t)));return a.reduce((e,t,n)=>t.color===a[n+1]?.color?Math.max(e,a[n-1]&&a[n-1].color===a[n+2]?.color?4:1):e,0)},lane({rows:e,pairs:t,flags:n},r){if(t[r]){let e=n[`sandShifted`+r];return e?`流沙已移動 `+e+` 張`:`流沙已散`}let i=e[r].findIndex(W);if(i<0)return`流沙區已清空`;let a=e[r].filter(W).length;return`流沙 `+e[r][i].mark.icon+` 第 `+(i+1)+`–`+(i+a)+` 張`},hint:()=>`第一對連消完，箭頭標記的剩牌沿同一方向循環一格。請依新牌序續配或收招追擊。`},gn=[`#c88a4a`,`#e8ac55`,`#f3c658`,`#ffe899`],_n=[`#e2ac65`,`#efca75`,`#fff2a8`,`#fff6d4`];function G(e,t,n){let r=`M0 6C25-35 30-83 4-133 -13-167-50-167-61-139`;return`<g class="limb sandTail" data-sand-tail="${t+1}" style="--tail-delay:${t*-.27}s">
    <g transform="translate(${770+41*t} ${220+t*7}) rotate(${e}) scale(${.9+t*.06})">
      <path d="${r}" fill="none" stroke="#302139" stroke-width="23"/>
      <path d="${r}" fill="none" stroke="url(#sandCarapace)" stroke-width="17"/>
      ${[[10,-16,25],[19,-40,12],[20,-65,-6],[14,-91,-21],[2,-114,-37],[-15,-136,-65],[-39,-144,-99]].map(([e,t,n])=>`<path d="M-9-2L-12-21 -5-28 11-24 14-11 7 1Z" transform="translate(${e} ${t}) rotate(${n})" fill="url(#sandCarapace)"/>`).join(``)}
      <path d="M-47-151Q-82-153-77-125L-96-111Q-67-110-59-128L-57-135Z" fill="${_n[n]}"/>
      <path d="M-65-140 -69-127 -84-117" stroke="#fff0aa" stroke-width="2" fill="none"/>
    </g>
  </g>`}function vn(e){return`<g class="limb sandClaw"><g transform="${e?`translate(-63 5) scale(1.10 .83)`:`translate(4 11)`}">
    <path d="M710 225 670 230 649 257 610 264 600 249 628 221 682 207Z" fill="url(#sandCarapace)"/>
    <path d="M645 250Q624 271 595 274 561 268 547 247Q560 239 574 243L602 253 596 236Q578 230 575 215L605 217Q635 226 645 250Z" fill="url(#sandCarapace)"/>
    <path d="M553 247 570 248 601 259 615 253M581 221 602 224 615 237" fill="none" stroke="#fff2ad" stroke-width="2"/>
  </g></g>`}function yn(e){let t=gn[e],n=_n[e];return`<g data-sand-form="${e}" stroke="#33213b" stroke-width="2.8" stroke-linejoin="round">
    <defs>
      <linearGradient id="sandCarapace" x1="0" y1="0" x2=".32" y2="1"><stop stop-color="${n}"/><stop offset=".37" stop-color="${t}"/><stop offset=".72" stop-color="#a76043"/><stop offset="1" stop-color="#49274b"/></linearGradient>
      <linearGradient id="sandPlate" x2=".23" y2="1"><stop stop-color="${n}"/><stop offset=".28" stop-color="${t}"/><stop offset="1" stop-color="#683856"/></linearGradient>
      <radialGradient id="sandCrest"><stop stop-color="#fff4b0"/><stop offset="1" stop-color="#ff9c50" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="766" cy="290" rx="235" ry="30" fill="#513557" stroke="none" opacity=".48"/>
    ${G(-25,0,e)}${G(0,1,e)}${G(24,2,e)}
    ${[0,1,2,3].map(e=>`<g class="limb" opacity="${.85+e*.05}"><path d="M${746+e*31} ${226-e*2}l28 9 19 34-6 19 27 17-12-22 8-19-18-39-29-16z" fill="url(#sandCarapace)"/><path d="M${766+e*31} ${230-e*2}l26 6 18 29" fill="none" stroke="${t}" stroke-width="2.5"/></g>`).join(``)}
    ${vn(!0)}
    <path d="M650 203Q672 171 724 166 776 151 833 169L883 193 882 221Q845 249 790 245L714 237 677 233Z" fill="url(#sandCarapace)"/>
    ${[0,1,2,3].map(e=>`<path d="M${707+e*34} ${178-e*3}q22-13 33 0l15 20-11 29-29 5-16-25z" fill="url(#sandPlate)"/><path d="M${711+e*34} ${181-e*3}l20-6 16 16" stroke="${n}" stroke-width="2" fill="none"/>`).join(``)}
    <path d="M661 188Q680 174 711 186L730 205 711 228 667 222 643 208Z" fill="url(#sandPlate)"/>
    <path d="M648 202 660 196 665 206 655 213ZM669 201 681 195 687 204 677 212Z" fill="#56457a"/>
    <circle cx="660" cy="203" r="3" fill="#d5ffff" stroke="none"/><circle cx="681" cy="201" r="3" fill="#d5ffff" stroke="none"/>
    <path d="M651 212 641 221 659 226 672 214M677 216 669 228 688 226 697 212" fill="${t}"/>
    ${vn(!1)}
    ${e>0?`<g fill="none" stroke="#fff0a5" opacity="${.44+e*.16}"><path d="M710 197l13-7 11 7-10 6z M751 191l13-7 11 7-10 6z M789 189l13-7 11 7-10 6z M827 191l13-7 11 7-10 6z"/><path d="M723 190v18m41-24v17m38-19v18m38-16v18"/></g>`:``}
    ${e>1?`<ellipse cx="778" cy="202" rx="127" ry="55" opacity="${e*.19}" fill="url(#sandCrest)" stroke="none"/><path d="M683 183 703 156 725 166 747 144 775 160 798 139 829 163 849 153 870 187" fill="none" stroke="${n}" stroke-width="5"/>`:``}
    ${e===3?`<path d="M702 145l13-21 8 15 28-31 3 25 27-37 11 36 22-23 2 29 28-13-10 23" fill="none" stroke="#fff1ab" opacity=".82" stroke-width="3"/>`:``}
  </g>`}function bn(e,t){return`<g>
    <defs><linearGradient id="sandSky" x2="0" y2="1"><stop stop-color="${[`#403659`,`#544064`,`#6e4b64`,`#5d3652`][e]}"/><stop offset="1" stop-color="${[`#edb983`,`#eabb75`,`#f3b153`,`#f6a353`][e]}"/></linearGradient><linearGradient id="sandDune" x2=".2" y2="1"><stop stop-color="#e9b777"/><stop offset="1" stop-color="#76476a"/></linearGradient></defs>
    <rect width="1000" height="350" fill="url(#sandSky)"/>
    <circle cx="${810-e*21}" cy="78" r="${43+8*e}" fill="#ffe4a1" opacity=".8"/>
    <path d="M0 181Q178 111 318 175T644 168 1000 156V350H0Z" fill="#a8727e"/>
    <path d="M0 225Q233 129 448 217T796 199Q906 167 1000 182V350H0Z" fill="url(#sandDune)"/>
    <g fill="#665363" stroke="#ac8580" stroke-width="2" opacity=".88">
      <path d="M45 202 59 119 52 113 52 98 95 100 94 116 86 125 88 202Z M102 203 114 152 148 149 150 205Z M33 106 35 92 110 95 104 107Z"/>
      <path d="M239 178h34l5-94h-31zM223 89h72l-3-14h-60z M314 186 339 124 375 124 385 193Z M227 194l91-3 5 16-111 1Z"/>
      <path d="M888 194 889 107 912 102 924 195Z M944 192 947 129 942 120 979 116 982 127 969 136 985 190Z"/>
    </g>
    <g fill="#d3a675" opacity=".65"><path d="M62 142h20v5H61zM255 110h15v4h-15zM354 148l12 8-4 5-14-7Z M896 134h15l1 5h-16z"/></g>
    <path d="M0 255Q134 223 269 267T537 250Q719 185 1000 250V350H0Z" fill="url(#sandDune)" opacity=".96"/>
    <path class="sandDrift" d="M-50 273Q153 203 434 271T1060 250 M-80 320Q310 248 484 301T1090 294" fill="none" stroke="#ffd59d" stroke-width="2.3" opacity=".42"/>
    <g class="sandRush" fill="#ffe3a4">${Array.from({length:31},(e,n)=>`<ellipse cx="${(n*137+t*17)%1e3}" cy="${70+n*47%264}" rx="${1+n%7}" ry="${.65+n%4*.29}" opacity="${.17+n%5*.12}"/>`).join(``)}</g>
    <path d="M24 299l26-13 46 4 18 12-39 6Z M157 336l84-22 56 10 9 12-67 8Z M888 319l34-12 64 4 17 11-52 13Z" fill="#805c76" opacity=".7"/>
  </g>`}var xn={id:`sand`,story:`流沙遺跡的石柱每隔一夜就會露出不同的刻文。循著刻文尋路的人發現，帝蠍以三條尾刺挑開石板，將整座遺跡下的沙推往同一方向。牠甲殼上細小的金色刻痕原是古人標記水井的記號。風吹散地表的足跡時，那些刻痕還能映出埋在沙下的舊路。`,stage:{body:yn,background:bn,color:`#ffd18b`,viewBox:`492 0 514 350`},battle:hn},Sn={setup(e,t){let n=[],r=e.rows.map((e,t)=>t);for(;r.length;){let[e]=r.splice(Math.floor(t()*r.length),1);n.push(e)}let i=e.rows.map(e=>e.map((e,t)=>t));for(let r=0;r<=e.form;r++){let a=n[r%n.length],o=n[(r+1)%n.length],[s]=i[a].splice(Math.floor(t()*i[a].length),1),[c]=i[o].splice(Math.floor(t()*i[o].length),1);tt(e,r+1,[a,s],[o,c])}},score(e,t,n){let r=new Set(e.rows.flatMap((e,n)=>n===t?[]:e.map(e=>e.mark?.link)));return n.flat().reduce((n,i)=>{let a=e.rows[t][i].mark?.link;return n+(a!=null&&r.has(a)?2:0)},0)},hint(e){return e.pending.length?`蛛絲待連動 `+e.pending.length+` 張・等對應隊友完成操作`:`消掉有編號的牌，同號蛛絲帶動隊友連消`}},Cn=`http://www.w3.org/2000/svg`;function wn(e){let{right:t,top:n}=e.getBoundingClientRect();return[t-4,n+5]}function Tn(e){let t=document.createElementNS(Cn,`svg`);t.id=`silkThreads`,t.setAttribute(`aria-hidden`,`true`),e.append(t);let n=new Map,r=0;function i(){r||=requestAnimationFrame(a)}function a(){r=0;let a=new Map;for(let t of e.querySelectorAll(`.card[data-link][data-card-id]`)){if(t.parentElement?.classList.contains(`receiving`)&&!t.classList.contains(`landed`))continue;let e=t.dataset.link,n=a.get(e)??[];n.push(t),a.set(e,n)}let o=!1;for(let[e,r]of a){if(r.length!==2)continue;let[i,a]=r,s=n.get(e);s||(s=document.createElementNS(Cn,`path`),s.dataset.link=e,n.set(e,s),t.append(s));let[c,l]=wn(i),[u,d]=wn(a),f=(l+d)/2;s.dataset.first=i.dataset.cardId,s.dataset.second=a.dataset.cardId,s.setAttribute(`d`,`M`+c+` `+l+` C`+c+` `+f+` `+u+` `+f+` `+u+` `+d),o||=r.some(e=>e.getAnimations().some(e=>e.playState===`running`))}for(let[e,t]of n)a.get(e)?.length!==2&&(t.remove(),n.delete(e));o&&i()}let o=new MutationObserver(i);for(let t of e.querySelectorAll(`.palm`))o.observe(t,{attributes:!0,attributeFilter:[`class`,`data-link`,`data-card-id`],childList:!0,subtree:!0});new ResizeObserver(i).observe(e),window.addEventListener(`scroll`,i,{capture:!0,passive:!0}),window.addEventListener(`resize`,i),i()}var En=[`#705384`,`#7c4ca0`,`#994db2`,`#ad5ce4`],Dn=[`#d6a2fe`,`#f4a7f7`,`#ff8edc`,`#ffd2fa`];function On(e,t){let n=4*e;return Array.from({length:4},(r,i)=>{let a=645+46*i,o=a+(i-1.5)*(25+n),s=o+(i-1.5)*(33+n),c=i%2?10:0,l=(t?79:159)-c,u=t?125+17*i:263+(3-i)*9;return`<g class="limb silkLeg" opacity="${t?.72:1}">
      <path fill="#251831" d="M${a-10} 166Q${o-14} ${l+27} ${o} ${l}l14 14L${s+8} ${u-9} ${s} ${u} ${o+3} ${l+30} ${a+9} 184Z"/>
      <path fill="${En[e]}" d="M${a-6} 170 ${o} ${l+1} l8 15L${a+7} 170Z"/>
      <path fill="none" stroke="${Dn[e]}" stroke-width="2" opacity="${.35+e*.15}" d="M${o+3} ${l+14} ${s-5} ${u-22}"/>
    </g>`}).join(``)}function kn(e){let t=En[e],n=Dn[e],r=Array.from({length:e+3},(t,r)=>`<path d="m${729+r*19} ${122-r%3*8} 11-14 9 17-8 12Z" fill="${n}" opacity="${.36+e*.14}"/>`).join(``);return`<g data-silk-form="${e}" class="silkSpider" stroke="#1e142b" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="silkArmor" x1=".1" y1=".2" x2=".65" y2="1"><stop stop-color="${t}"/><stop offset=".44" stop-color="#524063"/><stop offset="1" stop-color="#211726"/></linearGradient>
      <radialGradient id="silkEyeLight"><stop stop-color="#fff4ff"/><stop offset=".4" stop-color="${n}"/><stop offset="1" stop-color="#bb37bc" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="758" cy="282" rx="228" ry="25" fill="#191525" stroke="none" opacity=".46"/>
    ${On(e,!0)}
    <path fill="url(#silkArmor)" d="M699 160q-11-74 72-87 98-10 136 52 23 58-29 96-75 41-146-6-23-13-33-55Z"/>
    <path fill="${t}" opacity=".64" d="M737 111q61-39 120 3l33 34-23-12-19-4 18 27-24-8 14 32-31-25-15 18-17-16-17 13-22-19-33 18Z"/>
    ${r}
    <path class="silkEye" stroke="${n}" stroke-width="2.5" fill="#421648" d="M735 167q66-65 141-10-46 67-141 10Z"/>
    <ellipse class="silkPupil" cx="806" cy="160" rx="${32+5*e}" ry="${19+2*e}" fill="url(#silkEyeLight)" stroke="none"/>
    <path fill="#381843" stroke="none" d="M805 140l8 22-8 21-9-21Z"/>
    <circle fill="#fff8ff" stroke="none" cx="813" cy="151" r="4"/>
    <path fill="url(#silkArmor)" d="M620 150q40-37 88 0l38 54-30 40q-31 20-69 1-33-21-45-48Z"/>
    <path fill="${t}" d="m615 180 27-30 29 17 26-22 15 18-12 33-40 15-35-13Z"/>
    ${On(e,!1)}
    <path fill="url(#silkArmor)" d="M603 190q24-15 51 4l14 22-11 19-20-1-14 17-31-11-14-18Z"/>
    <path fill="#dbc2e1" d="m584 222 12 26 10-13 3 19 15-13-2-14-19-14Z"/>
    <g fill="${n}" stroke="none"><ellipse cx="598" cy="214" rx="6" ry="3"/><ellipse cx="610" cy="209" rx="6" ry="4"/><ellipse cx="622" cy="207" rx="4" ry="3"/></g>
    <path fill="none" stroke="${n}" stroke-width="2" opacity="${e/3}" d="m602 188 23 6 28-10 26 9 18-12m57 27 30 11 32-4 30-12"/>
  </g>`}function An(e){return Array.from({length:10},(t,n)=>`<g transform="translate(${[36,67,107,162,200,393,428,475,946,977][n]} ${305+n*11%31}) scale(${.55+n*3%7/10})" class="silkMushroom">
      <ellipse cy="2" rx="47" ry="35" fill="url(#silkGlow)" opacity="${.6+.13*e}"/>
      <path d="M-6 16Q2 3-1-12h7q-2 17 7 29Z" fill="#e29ecb"/>
      <path d="M-25-6q8-20 26-20T26-6Q9 6-25-6Z" fill="${n%2?`#9a65ce`:`#703da7`}" stroke="#d499f5" stroke-width="2"/>
      <path d="M-16-9q7-10 16-9m5 1 9 5" fill="none" stroke="#fff1fa" stroke-width="2.4" stroke-linecap="round"/>
    </g>`).join(``)}function jn(e,t){return`<defs>
    <linearGradient id="silkCave" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#171225"/><stop offset=".65" stop-color="#473254"/><stop offset="1" stop-color="#785675"/></linearGradient>
    <radialGradient id="silkGlow"><stop stop-color="#f1bafc" stop-opacity=".84"/><stop offset="1" stop-color="#aa68de" stop-opacity="0"/></radialGradient>
  </defs>
  <path fill="url(#silkCave)" d="M0 0H1000V350H0Z"/>
  <path fill="#332541" d="m0 28 103 28 83-5 110 64 59 99 25 53-53 83H0Zm1000-26-83 38-58-6-99 28-37 54-95-21-101 51-29 47 140-27 87 13 169 94 106 60Z"/>
  <path fill="#21182f" d="M0 0h1000v29l-78 23-36-10-48 39-25-52-44 12-22 54-34-50-92-29-29 64-34-37-61-19-46 25-27-31-66 34-65-11-128 48-36-39-60 18L0 79Z"/>
  <g fill="none" stroke="#d5a3ee" stroke-width="1.4" opacity="${.27+e*.15}">
    <path d="m777 35 130 155-61-137-69-18 33 195 8-178-23 79 112 59-97 40-104-41 89-58-18-96m13 48 49-13 45 67-64 16-59-8 29-62m-42 84 65 24 69-14"/>
    <path d="M1000 36 872 90l127 16-91 17 92 83m-59-145 2 74m38-90 1 133"/>
  </g>
  <g class="silkMist" opacity="${.22+e*.12}" fill="url(#silkGlow)">
    <ellipse cx="${328+t%4*16}" cy="247" rx="328" ry="39"/>
    <ellipse cx="690" cy="270" rx="380" ry="31"/>
  </g>
  <path fill="#332740" d="M0 279q130-34 277-6 125 27 223 14 180-41 335 7l165 10v46H0Z"/>
  ${An(e)}
  <path fill="#241b34" d="m0 340 130-7 88 13 115-8 55 12 174-7 132 7H0Zm687 10 119-11 183-4 11 5v10Z"/>
  `}var Mn={id:`silk`,story:`地底洞窟沒有日光，幽絲蛛后仍能用腹部的魔眼追蹤踩過蛛網的獵物。牠把細絲穿過發光菌菇的傘柄，再沿岩壁織成一張又一張網。每當一端震動，另一端也跟著收緊。熟悉這個規律的獵人會等隊友站穩，再用彼此相連的蛛絲破開牠的包圍。`,stage:{body:kn,background:jn,color:`#e1a4f4`,mount:Tn},battle:Sn},K=[10,20,30,40],Nn={bonus({form:e,pairs:t},n,r){let i=K[e];return r===`first`&&t[n]===0?{percent:-i}:t[n]===1&&(r===`second`||r===`follow`)?{percent:i}:{}},score({form:e,rows:t,pairs:n},r,i){if(n[r])return 0;let a=new Set(i.flat()),o=0,s=0,c=-1;for(let[e,n]of t[r].entries())a.has(e)||(s=n.color===c?s+1:1,c=n.color,o=Math.max(o,s));let l=o>=4?2*o-2:o>=2?2:0,u=t[r].length-a.size<=6?a.size:0;return Math.max(0,l-u)*(2*K[e])/100},stageState:({pairs:e})=>e.some(e=>e>0)?`armor-broken`:`armored`,lane({form:e,pairs:t},n){let r=K[e];return t[n]===0?`岩甲完整・首對 −`+r+`%`:t[n]===1?`岩甲已破・次對／追擊 ＋`+r+`%`:`岩甲已破・本波配對已用完`},hint:()=>`每排第一對先破甲，第二對或追擊增加威力。下一波各排的岩甲會復原。`},Pn=[`#697d8d`,`#7c9297`,`#859ba2`,`#a4b9ad`],Fn=[`#62887c`,`#81a48b`,`#a2ba90`,`#d1d59a`];function q(e,t,n){return`<g transform="translate(${e} ${t}) scale(${n})" stroke="#352d40" stroke-width="2.6">
    <path d="M-42 38H42L47 44H-47Z" fill="#b9bf9c"/>
    <path d="M-30 12H30V37H-30Z" fill="#c7856b"/>
    <path d="M-22 13v22m13-22v22m18-22v22m13-22v22" stroke="#603b46"/>
    <path d="M-6 36V22H6v14Z" fill="#5b4b62"/>
    <path d="M-43 17Q-25 9-18-3L0-11 21-2Q29 11 43 17Q23 20 0 6-25 20-43 17Z" fill="#7f4748"/>
    <path d="M-39 16Q-21 10-16-3L0-10 19-1Q29 11 40 16M-31 15 0 1 32 15" fill="none" stroke="#f5c289" stroke-width="2"/>
    <path d="M0-10v-6m-5 4h10" stroke="#f6d49b"/>
  </g>`}function In(e){return`<g data-stone-form="${e}" stroke="#253a55" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="stoneHide" x2=".3" y2="1"><stop stop-color="#a4c3bb"/><stop offset=".45" stop-color="#627d7e"/><stop offset="1" stop-color="#435068"/></linearGradient>
      <linearGradient id="stoneRock" x2=".32" y2="1"><stop stop-color="${Pn[e]}"/><stop offset=".54" stop-color="#4c6278"/><stop offset="1" stop-color="#333e62"/></linearGradient>
      <linearGradient id="stoneLake" x2="0" y2="1"><stop stop-color="#dbfff3"/><stop offset="1" stop-color="#6dcbd5" stop-opacity=".32"/></linearGradient>
    </defs>
    <ellipse cx="762" cy="303" rx="221" ry="27" fill="#484b70" opacity=".4" stroke="none"/>
    <g class="limb"><path d="M875 238 897 222Q939 230 968 204L958 237 917 259 879 261Z" fill="url(#stoneHide)"/><path d="M924 241l20-5 14-13" fill="none" stroke="#a2bca7" stroke-width="2"/></g>
    <g class="limb"><path d="M821 251 852 242 878 259 882 283 903 292 899 305 841 305 829 293Z" fill="url(#stoneHide)"/><path d="M849 293l5-13 9 12m12 0 5-11 9 12" fill="none" stroke="#c6d2b5"/></g>
    <path d="M620 223Q656 193 696 182L744 152 818 154 864 172 908 213 914 245 887 265 822 278 735 273 649 251Z" fill="url(#stoneRock)"/>
    <path d="M649 250 706 249 727 265 819 271 874 255 904 244 890 269 840 282 735 286 673 275Z" fill="#61756d"/>
    <path d="M660 222 691 193 711 204 706 245 681 248Z M710 204 747 174 772 193 766 237 712 248Z M770 196 791 165 829 169 848 209 824 251 766 237Z M848 208 874 188 906 214 903 243 860 251 824 251Z" fill="url(#stoneRock)"/>
    <path d="M658 221 691 193 711 204 748 174 771 194 794 165 830 169 848 208 874 188 904 215" fill="none" stroke="${Fn[e]}" stroke-width="5"/>
    <g class="limb"><path d="M658 231Q637 214 615 218L588 226 567 222 542 235 532 256 545 269 579 271 606 254 643 252Z" fill="url(#stoneHide)"/><path d="M537 249l18-15 25 1 16 12-18 23-34-3Z" fill="#697f7c"/><path d="M535 256q17 3 36-1" stroke="#313d50" fill="none"/><path d="M565 239q8-11 20-4l-6 8Z" fill="#f1d991"/><circle cx="578" cy="237" r="2.5" fill="#353449" stroke="none"/><path d="M593 232l15-6 19 2m-10 31 15-5" stroke="#b9c3a4" fill="none"/></g>
    <g class="limb"><path d="M685 240 721 238 741 259 732 282 747 294 739 308 672 306 658 292 670 268Z" fill="url(#stoneHide)"/><path d="M675 293l8-10 5 12m8-2 8-11 7 14m7-3 8-8 10 11" fill="none" stroke="#c9d4b8"/></g>
    <path d="M657 213 684 156 711 154 735 ${102-e*12} 758 137 785 ${99-e*14} 807 138 831 ${128-e*11} 852 160 873 179 889 201 852 208 825 186 781 199 744 174 715 192 688 190Z" fill="url(#stoneRock)"/>
    <path d="M682 160 713 154 734 ${103-e*12} 725 145 751 156 759 138 785 ${100-e*14} 779 155 807 168 831 ${129-e*11} 824 164 851 177 874 178 886 198 847 188 818 183 783 193 746 172 715 189 691 185Z" fill="${Fn[e]}" stroke="none" opacity=".89"/>
    <path d="M702 181q34-14 40-7l40 14m23-12 22-7 32 20" stroke="#c1cf97" stroke-width="2" fill="none"/>
    ${q(780,136-e*12,.72+e*.08)}
    ${e>=1?q(721,159-e*6,.42+e*.035):``}
    ${e>=2?q(837,156-e*4,.48):``}
    <path d="M831 181Q849 183 854 194L848 213 846 247 839 262 835 243 841 207 835 196 825 190Z" fill="url(#stoneLake)" stroke="none"/>
    <path class="stoneBreak" visibility="hidden" d="M690 194 705 206 695 220 718 231 708 247M775 185 789 202 778 213 795 223 785 240 798 255M849 203 841 220 855 233 847 248" fill="none" stroke="#a7f0cb" stroke-width="3" stroke-linecap="round"/>
    ${e===3?`<path d="M693 150l26-25m63-85 0-22m14 25 15-15m-44 15-16-15m66 103 24 5" opacity=".63" fill="none" stroke="#fff0b2" stroke-width="2.6"/>`:``}
  </g>`}function J(e,t,n,r){return`<g transform="translate(${e} ${t}) scale(${n})" opacity="${.56+r*.11}">
    <path d="M-93 2-68-21-39-20-17-40 9-20 47-24 83-4 70 18 52 49 24 61-3 81-25 63-53 51-72 23Z" fill="#555e81"/>
    <path d="M-93 2-68-21-39-20-17-40 9-20 47-24 83-4 43 2 23 17-18 14-52 7Z" fill="#899d99"/>
    <path d="M-73 15-38 34-48 38-22 59-47 50Z M46 4 40 26 14 46 24 56 54 40 73 14Z" fill="#6b7595"/>
    <path class="stoneFalls" d="M23 12Q30 29 23 45L21 97 15 119 7 105 10 54 13 32 13 15Z" fill="url(#distantFalls)"/>
  </g>`}function Ln(e,t){return`<g>
    <defs>
      <linearGradient id="stoneSky" x2="0" y2="1"><stop stop-color="${[`#334b75`,`#445983`,`#54658b`,`#756e8b`][e]}"/><stop offset="1" stop-color="#c2d8d0"/></linearGradient>
      <linearGradient id="distantFalls" x2="0" y2="1"><stop stop-color="#c6ffff"/><stop offset="1" stop-color="#a2e9e3" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="1000" height="350" fill="url(#stoneSky)"/>
    <circle cx="328" cy="85" r="${39+e*4}" fill="#ffe4a9" opacity=".79"/>
    <path d="M0 164l151-55 77 24 101-83 110 75 42-37 123 69 94-38 67 34 94-50 141 61v109H0Z" fill="#7e97a2" opacity=".56"/>
    ${J(128,171,.82,1)}${J(326,118,.55,0)}${J(927,129,.78,2)}
    <path d="M0 285l85-43 138 3 51-28 132 10 32-13 126 33 130-15 114 22 121-17 71 26v87H0Z" fill="#626981"/>
    <path d="M0 288l85-43 145 11 44-39 131 17 33-13 126 29 150-8 99 22 118-18 69 27-124 26-136-9-215 18-184-20-174 22Z" fill="#97a79a"/>
    <path class="stoneCloud" d="M-54 245Q86 201 218 222T468 233 694 207 1036 229V266Q828 241 607 259T252 258-54 281Z" fill="#d1e1e1" opacity=".49"/>
    <path class="stoneCloud stoneCloudLow" d="M-110 304Q119 267 283 298T536 314 779 287 1039 303V350H-110Z" fill="#dce7e1" opacity=".43"/>
    ${Array.from({length:6+e},(e,n)=>`<path d="M${(44+n*148+t*3)%970} ${97+n*39%145}l${4+n%3}-4 8 2 3 4-6 4-6-1z" fill="#718297" opacity=".7"/>`).join(``)}
  </g>`}var Rn={id:`stone`,story:`浮空岩島曾是山民觀雲和蓄水的地方。神殿落成那天，工匠才在山腳發現蒼岩玄龜沉睡的眼睛。玄龜甦醒後仍讓他們留在背上，每逢乾季就從島邊引下瀑布。牠受驚時會像合門一樣扣緊岩甲，外甲一旦裂開，連神殿檐角的風鈴都會跟著震動。`,stage:{body:In,background:Ln,color:`#b5dec4`,viewBox:`508 0 478 329`},battle:Nn},zn=[2,3,3,4],Bn=[1,1,2,2];function Y(t){let n=Bn[t.form];return e.flatMap((e,r)=>t.flags.resonanceMask&1<<r?[{color:r,label:e,collected:t.counts[r],goal:n}]:[])}var Vn={setup(e,t){let n=[0,1,2,3],r=0;for(let i=0;i<zn[e.form];i++){let[e]=n.splice(Math.floor(t()*n.length),1);r|=1<<e}e.flags.resonanceMask=r,e.flags.grounded=0},hit(e){!e.flags.grounded&&Y(e).every(e=>e.collected>=e.goal)&&(e.flags.grounded=1)},score(e,t,n){if(e.flags.grounded)return 0;let r=[0,0,0,0,0];for(let i of n)for(let n of i)r[e.rows[t][n].color]++;let i=Y(e).map(e=>({missing:Math.max(0,e.goal-e.collected),removed:r[e.color]}));return 3*i.reduce((e,t)=>e+Math.min(t.missing,t.removed),0)+(i.every(e=>e.removed>=e.missing)?12:0)},stageState:e=>e.flags.grounded?`grounded`:`airborne`,hint(e){let t=Y(e).map(({label:e,collected:t,goal:n})=>e+` `+Math.min(t,n)+`/`+n).join(`　`);return(e.flags.grounded?`天鵬墜落・收招合擊　`:`雷電共鳴　`)+t},finish:e=>({teamHit:e.flags.grounded?e.rows.length*7:0})},X=[`#dda453`,`#f1b64f`,`#ffd364`,`#ffe481`],Z=[`#ffe6aa`,`#fff0aa`,`#fff5c3`,`#fffbe7`],Q=[`#684559`,`#684576`,`#503875`,`#49307b`];function Hn(e,t=!1){let n=t?-18:0;return Array.from({length:8},(t,r)=>{let i=825+r*17,a=41+r*(10-e),o=r%3==0?Z[e]:X[e];return`<path fill="url(#thunderWing)" d="M776 172Q${i-29} ${a+18} ${i} ${a+n}l13 -7-13 36q-23 33-72 68Z"/>
      <path fill="${o}" stroke-width="1.2" d="M${i-25} ${a+37+n}l16 -24 16 -13-11 24-25 26Z"/>`}).join(``)}function Un(e){return`<g data-thunder-form="${e}" class="thunderBird" stroke="#2b2339" stroke-width="3" stroke-linejoin="round">
    <defs>
      <linearGradient id="thunderWing" x1="0" y1="1" x2=".8" y2="0"><stop stop-color="${Q[e]}"/><stop offset=".48" stop-color="${X[e]}"/><stop offset="1" stop-color="${Z[e]}"/></linearGradient>
      <linearGradient id="thunderChest" x1=".58" y1="0" x2=".3" y2="1"><stop stop-color="${Z[e]}"/><stop offset=".52" stop-color="${X[e]}"/><stop offset="1" stop-color="#815743"/></linearGradient>
      <radialGradient id="thunderHalo"><stop stop-color="#fffde5" stop-opacity=".61"/><stop offset="1" stop-color="#ffc369" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="782" cy="152" rx="${112+e*21}" ry="${82+e*18}" fill="url(#thunderHalo)" stroke="none" opacity="${.22+e*.2}"/>
    <g class="limb thunderFar" transform="translate(28 -12) rotate(-24 762 154)" opacity=".84">
      ${Hn(e,!0)}
      <path fill="url(#thunderWing)" d="M741 158Q749 101 840 36l-9 26 18-12-15 36q-9 30-65 90Z"/>
    </g>
    <g class="thunderTail">
      <path fill="url(#thunderWing)" d="M752 181q95-4 190 49l40 1-33 16-58-3 52 19-22 11-70-12 29 25-40 2-106-62Z"/>
      <path fill="none" stroke="${Z[e]}" stroke-width="2" d="m797 213 103 32m-88-20 57 34"/>
    </g>
    <path fill="url(#thunderChest)" d="M678 127q31-26 67 9 54 9 100 59-23 37-62 37-53 10-92-9-47-19-49-56-7-29 36-40Z"/>
    <path fill="${Q[e]}" d="M648 173q21 12 44 14 13 14 37 13l-27 11 47 7-14 11-35-8q-41-13-52-48Z"/>
    <g class="limb thunderNear">
      ${Hn(e)}
      <path fill="url(#thunderWing)" d="M711 175Q739 105 827 57l38-11-23 28 33-23-21 38 26-14-30 51-33 28 18 4-34 25q-55 27-90-8Z"/>
      <path fill="none" stroke="${Z[e]}" stroke-width="2.4" d="M743 174q36-50 106-96m-91 102q41-35 93-55m-79 58 44-22"/>
    </g>
    <path fill="url(#thunderChest)" d="M680 132q-19-24-51-12l-16-24 8 29-28-10 15 20q-43 9-54 28l11 11 30-3 6 10 24 1 19 14q29-4 50-41Z"/>
    <path fill="#fff4bf" d="m555 163 34-17 27 2-13 13-17 3-19 15-2-9Z"/>
    <path fill="#34234e" stroke="none" d="m611 142 17-5 18 2-24 8Z"/>
    <path fill="#fffce3" stroke="none" d="m617 142 13-4-3 7-8 1Z"/>
    <path fill="#bc8136" d="M712 218q8 11-1 25l-22 19 16 4 16-8-6 12 13 2 13-18 12-20m37-14q9 12 0 23l-10 9 6 9 13-11 4 9 9-3 7-17"/>
    <path class="thunderRune" fill="none" stroke="#fffbe6" stroke-width="3.5" opacity="${[0,.34,.74,1][e]}" d="m738 148 38-26-9 26 35-16-32 40 5-20-24 10m-82-22 12 8-13 12"/>
    <path class="thunderCrown" fill="none" stroke="${Z[e]}" stroke-width="3" stroke-dasharray="3 5 12 5" opacity="${+(e===3)}" d="M579 122q27-50 81-34 34 9 44 40"/>
  </g>`}function Wn(e,t){return`<defs>
    <linearGradient id="thunderSky" x2="0" y2="1"><stop stop-color="${Q[e]}"/><stop offset=".62" stop-color="#334867"/><stop offset="1" stop-color="#c38268"/></linearGradient>
    <linearGradient id="thunderCliff" x2=".12" y2="1"><stop stop-color="#50506d"/><stop offset="1" stop-color="#201b36"/></linearGradient>
  </defs>
  <path fill="url(#thunderSky)" d="M0 0H1000V350H0Z"/>
  <g class="thunderCloud" fill="#24263f" opacity=".85">
    <path d="M0 8q59-12 113 5t136 2q69-22 151-8l40 22-104 8-91 34L111 61 0 69Z"/>
    <path d="M433 0h567v58l-122 5-91-20-95 27-136-21-142-7Z"/>
  </g>
  <path fill="#5a6480" d="m0 226 94-65 85 11 60-27 92 45 94-57 102 59 73-64 75 40 84-78 113 100 128-70v126H0Z"/>
  <g class="thunderLightning" fill="#fff5b0" opacity="${.45+e*.14}">
    ${[`M1000 30 916 60l40 8-75 57 37-43-35-5 47-51`,`M625 0 580 39l22 8-59 63 28-56-30-4 35-50`,`M345 14 311 43l19 14-66 65 36-61-20-8 26-33`].slice(0,e<1?1:e).map((e,n)=>`<path d="${e}" transform="translate(${(t+n)%4*7} 0)"/>`).join(``)}
  </g>
  <path fill="url(#thunderCliff)" d="m0 269 153-33 146 28 121-20 123 15 73-20 174 28 95-32 115 24v91H0Z"/>
  <path fill="#6c6078" d="m535 293 85-36 113 8 55-7 101 14 72 32-85 14-87-13-139 10-75-5Z"/>
  <g class="thunderWind" fill="none" stroke="#f6c897" stroke-linecap="round" opacity=".46">
    <path d="M0 183q128 5 239-28m-189 38q161 14 309-25m-48 53q144 3 249-33m291-5 149-25" stroke-width="2"/>
    <path d="M20 213 141 200M438 171l103-15m233 55 196-24m-269-32 109-21" stroke-width="1"/>
  </g>`}var Gn={id:`thunder`,story:`暴風山巔的採藥人靠金羽辨認雷鳴天鵬的飛向。雲最密時，牠會迎著風掠過山稜，一次展翼就撕開數道雷光。獵人發現眾人合力消除指定屬性的牌，可以打破羽翼間的雷電共鳴。牠失去升力後會落到石臺，這時收招便能合力追擊。`,stage:{body:Un,background:Wn,color:`#ffdd85`},battle:Vn};function Kn(e,t,n){let r=t.body(n).replace(/(\bid=["']|href=["']#|url\(#)/g,`$1${e}-${n}-`);return`<svg class="beast" aria-hidden="true" viewBox="${t.viewBox??`500 0 500 350`}">${r}</svg>`}function qn(e){let t=e.filter(e=>e&&Object.hasOwn(o,e.id)&&e.story?.trim()&&e.battle&&(e.stage?.body(0).trim()||e.portrait?.trim())),n=new Map(t.map(e=>[e.id,{...e,...o[e.id],portrait:e.stage?Kn(e.id,e.stage,0):e.portrait}])),r=s.filter(e=>n.has(e));function i(e){let t=r.find(t=>t===e);return t&&n.get(t)}function a(e,t=0){let n=i(e);return n?t&&n.stage?Kn(e,n.stage,t):n.portrait:``}return{ids:r,get:i,bossPortrait:a}}var Jn=qn(Object.values(Object.assign({"./bosses/crab/index.ts":wt,"./bosses/dragon/index.ts":kt,"./bosses/eclipse/index.ts":Vt,"./bosses/forest/index.ts":Yt,"./bosses/frost/index.ts":rn,"./bosses/lava/index.ts":dn,"./bosses/sand/index.ts":xn,"./bosses/silk/index.ts":Mn,"./bosses/stone/index.ts":Rn,"./bosses/thunder/index.ts":Gn}))),Yn=`95 93 340 220`,Xn={homura:`
  <g stroke="#210f27" stroke-width="2.8" stroke-linejoin="round">
    <!-- 高束馬尾與翻捲的髮梢 -->
    <path fill="#c92035" d="M239 121Q203 75 163 119L172 115Q148 127 140 158Q134 186 103 193L119 196L104 208Q143 214 166 180Q166 202 136 222Q177 215 186 181L187 196Q202 178 201 157Q204 130 230 142Z"/>
    <path fill="#ff4132" stroke="none" d="M230 125Q193 114 178 144L175 134Q157 148 154 168Q149 185 131 193Q143 181 145 159Q148 137 174 119L171 125Q194 93 230 125ZM157 209Q178 195 176 171L187 154Q189 188 157 209Z"/>
    <path fill="#ffab54" stroke="none" d="M210 111Q187 108 169 134L175 131L160 149Q173 128 192 119L186 125Z M120 203L146 187L142 195Z"/>
    <path fill="#ffa629" d="M216 135L232 110L244 125L230 143Z"/>
    <!-- 闊步的甲靴與分片裙甲 -->
    <path fill="#211d35" d="M223 219L206 248L175 276L157 280L161 305H204L207 296L195 289L235 266L252 242L283 259L289 304H347L338 294L314 286L308 245L274 219Z"/>
    <path fill="#484257" d="M185 272L204 249L226 253L219 269L195 285ZM280 250L311 242L317 283L290 292Z"/>
    <path fill="#ac2336" d="M177 277L200 268L209 279L196 292L186 287L191 302H164L160 284ZM283 251L301 236L319 247L312 268L297 265L292 278Z"/>
    <path fill="#f9553b" stroke="none" d="M168 283L193 274L183 284L191 282L183 293ZM289 251L300 242L310 246L296 250L295 260Z"/>
    <path fill="#ffc04b" d="M161 298L195 296L205 304H162ZM288 295L315 290L341 298L346 305H288Z"/>
    <path fill="#312638" d="M224 191L225 210L187 239L206 237L196 256L230 249L245 234L261 245L292 250L274 201Z"/>
    <path fill="#d42f32" d="M218 217L187 224L172 242L212 234L201 246L227 239L242 221ZM245 220L256 241L273 249L267 225Z"/>
    <path fill="#ffb346" stroke="none" d="M186 234L218 223L210 230Z M224 236L231 225L236 223Z"/>
    <!-- 臉、碎瀏海和金色髮冠 -->
    <path fill="#ffdaae" d="M231 140Q251 113 277 129Q291 133 285 152L290 159L284 160Q278 178 267 174L259 188L235 175L239 165Z"/>
    <path fill="#df7954" stroke="none" d="M237 135L279 139L263 155L254 161L270 172L259 181L237 172Z"/>
    <path fill="#ef3529" d="M227 131Q236 108 259 114L255 106Q288 112 294 143L278 136L282 148L271 141L253 163L256 149L236 179L236 162L216 173L221 156L204 159L216 143L209 141Z"/>
    <path fill="#9e1531" stroke="none" d="M212 155L231 142L226 158L250 132L236 155L246 151L239 168L238 157L220 168L224 153Z"/>
    <path fill="#ff9851" stroke="none" d="M227 136Q251 105 280 126L259 123L246 135L246 129ZM250 145L267 127L263 139L262 134Z"/>
    <path fill="#ffb535" d="M231 142L213 119L228 125L230 113L239 136Z"/>
    <path fill="#fff1a5" d="M229 135L238 129L244 137L235 145Z"/>
    <path fill="#321529" stroke="none" d="M263 147L282 150L281 154H279L277 161L272 158L271 153Z"/>
    <path fill="#ff562d" stroke="none" d="M274 154H278L277 158L274 157Z"/>
    <!-- 黑紅重甲，護肩和甲片以金邊分層 -->
    <path fill="#262033" d="M218 175L246 164L273 178L289 202L272 218L239 225L214 205Z"/>
    <path fill="#c72732" d="M230 158L263 177L278 171L273 184L249 189L221 171ZM239 184L267 190L278 184L287 201L265 216L246 211Z"/>
    <path fill="#ffc459" d="M244 186L264 197L274 186L280 194L266 210L248 202Z"/>
    <path fill="#312337" d="M218 213L269 217L266 229L218 224Z"/>
    <path fill="#d7162b" d="M205 168L220 160L247 170L255 193L240 209L211 199L196 206L203 179L193 166Z"/>
    <path fill="#39283e" d="M200 177L225 170L246 180L251 194L235 190L215 198L199 193Z"/>
    <path fill="#635365" stroke="none" d="M204 181L225 174L241 182L229 181L213 190L216 183Z"/>
    <path fill="#ffb143" d="M198 190L218 193L234 186L250 191L247 199L235 194L218 202L194 199Z"/>
    <!-- 雙手巨劍，灼亮劍脊 -->
    <path fill="#363146" d="M301 182L379 120L428 102L411 153L331 222Z"/>
    <path fill="#dc2b2b" stroke="none" d="M308 184L382 123L419 110L401 127L395 126L378 146L383 135L323 193Z"/>
    <path fill="#ffd15c" d="M317 204L352 174L347 186L382 154L380 163L422 117L411 153L331 222Z"/>
    <path fill="#fff6cc" stroke="none" d="M326 218L408 147L419 121L410 153L332 219Z"/>
    <path fill="#ff7737" stroke="none" d="M332 189L361 154L355 166L398 130L366 164L370 154Z"/>
    <path fill="#34263a" d="M251 251L313 195L324 206L259 261Z"/>
    <path fill="#f8a338" d="M253 243L268 255L257 269L242 256ZM283 167L308 174L308 183L335 210L351 211L358 237L324 223L306 204L291 191Z"/>
    <path fill="#7f1e30" d="M296 199L317 177L344 202L341 221L317 226Z"/>
    <path fill="#ffbe4a" stroke="none" d="M313 214Q304 203 319 192L318 200L328 188L328 199L334 196Q336 215 313 214Z"/>
    <path fill="#fffacf" stroke="none" d="M316 213L325 200L324 206L331 203Q327 214 316 213Z"/>
    <path fill="#30243b" d="M219 201L240 194L257 213L281 201L300 221L274 241L244 237L222 221Z"/>
    <path fill="#bd2230" d="M237 207L256 213L271 206L283 227L260 239L231 228L247 226ZM275 234L295 219L308 233L286 251L273 247Z"/>
    <path fill="#ffcb65" d="M267 206L277 202L289 223L280 229ZM277 234L284 229L297 244L290 250Z"/>
    <path fill="#ff6844" stroke="none" d="M239 211L254 217L266 211L260 224ZM302 182L295 179L300 189Z"/>
    <path fill="#ff9c3a" stroke="none" d="M382 113L390 98L392 106ZM422 175L425 157L430 165ZM137 161L132 152L142 142Z"/>
  </g>`,yukino:`
  <g stroke="#122747" stroke-width="2.8" stroke-linejoin="round">
    <!-- 長髮從肩後掠向左側，內層髮束反捲 -->
    <path fill="#4a9ce0" d="M249 120Q219 94 194 134Q163 186 110 152Q127 186 166 179Q152 196 111 194Q133 208 158 206Q126 233 102 213Q123 251 172 226L154 244Q201 238 226 202L214 226Q254 209 249 158Z"/>
    <path fill="#91e5ff" stroke="none" d="M235 130Q210 124 193 149Q156 191 122 165Q169 183 197 132Q219 105 235 130ZM211 151Q193 202 132 200Q165 197 195 163L186 181ZM113 224Q146 240 188 190Q162 235 128 236Z"/>
    <path fill="#3273ba" stroke="none" d="M157 220Q197 195 201 178L199 190L228 155L236 189L210 196L222 183Q207 222 172 235L191 211Z"/>
    <path fill="#e1ffff" stroke="none" d="M152 168Q180 161 193 139L186 155Q168 169 152 168ZM145 223L167 207L160 217ZM210 126L222 118L238 124Z"/>
    <!-- 銀白腿甲與靛藍戰袍 -->
    <path fill="#273865" d="M217 214L192 244L181 288L167 297L166 305H212L213 289L231 266L245 235L266 249L278 279L271 301L322 304L309 286L307 249L267 210Z"/>
    <path fill="#bacce7" d="M188 246L205 234L226 250L203 285L180 280ZM268 255L286 240L304 250L311 285L280 288Z"/>
    <path fill="#fff" stroke="none" d="M192 246L201 251L188 271L211 258L195 278L184 277ZM274 255L285 248L296 275L285 283Z"/>
    <path fill="#f7ffff" d="M185 272L197 282L209 275L212 292L221 297L226 305H166L168 295L179 287ZM275 286L293 276L310 283L326 301L323 305H271Z"/>
    <path fill="#6f94c9" stroke="none" d="M194 289L209 282L205 295L217 301H181ZM284 289L298 283L317 301H281Z"/>
    <path fill="#3159a5" d="M230 191L274 208L297 264L268 252L251 277L222 256L188 261L202 234L174 238Z"/>
    <path fill="#54ddf9" stroke="none" d="M220 251L249 264L261 253L251 270ZM188 233L210 217L210 227Z"/>
    <path fill="#d7eeff" d="M225 209L258 219L241 253L199 250L215 231ZM255 216L274 209L297 248L265 242Z"/>
    <path fill="#849fc5" d="M223 204L256 216L242 235L204 228ZM257 216L278 209L292 232L265 228Z"/>
    <path fill="#fff" stroke="none" d="M222 208L244 215L214 225ZM214 233L235 237L206 246ZM269 216L276 214L284 228Z"/>
    <!-- 側臉、碎冰髮冠和翼形髮飾 -->
    <path fill="#ffdfc3" d="M222 142Q235 106 266 129Q278 136 273 150L278 157L273 158Q270 171 258 171L251 183L227 170Z"/>
    <path fill="#efae93" stroke="none" d="M234 135L267 138L243 156L254 168L242 174L225 164Z"/>
    <path fill="#b7f5ff" d="M203 132Q225 101 256 116Q276 121 282 146L266 137L261 146L255 136Q248 158 233 163L237 151Q231 169 209 180L216 158L193 168Z"/>
    <path fill="#6ac8f6" stroke="none" d="M210 136L228 131L247 133L256 122L248 147L249 133L229 158L232 141L210 170Z"/>
    <path fill="#f2ffff" stroke="none" d="M215 130Q232 111 257 120L242 120L228 132L230 125ZM238 142L247 127L247 136Z"/>
    <path fill="#163361" stroke="none" d="M250 147L269 149L267 153L266 158L259 158L258 152Z"/>
    <path fill="#1acdee" stroke="none" d="M260 153H265L264 157L261 156Z"/>
    <path fill="#ebffff" d="M214 148L190 137L197 134L184 116L213 127L220 116L224 137ZM233 118L230 105L245 112L254 97L258 115L273 110L266 124L254 119Z"/>
    <path fill="#24c7ff" d="M206 140L216 127L225 139L216 150ZM247 114L254 105L260 116L254 123Z"/>
    <!-- 胸甲、護肩與支撐巨盾的護腕 -->
    <path fill="#91a9cc" d="M214 168L241 158L256 177L266 167L288 190L269 220L224 211Z"/>
    <path fill="#fff" d="M212 166L223 153L249 173L268 164L264 179L247 187ZM236 182L257 193L274 180L282 195L262 211L241 201Z"/>
    <path fill="#ecfbff" d="M196 179L211 161L234 166L246 185L224 196L191 193Z"/>
    <path fill="#7b9ac4" d="M195 183L220 187L241 178L247 193L226 205L185 200Z"/>
    <path fill="#e9fcff" d="M205 192L229 192L247 184L245 200L226 212L194 205Z"/>
    <path fill="#5dd4ff" d="M206 178L214 168L221 180L213 187Z"/>
    <path fill="#d4ecff" d="M222 204L246 191L258 208L282 192L298 214L262 236L238 231Z"/>
    <path fill="#fff" d="M254 206L273 192L291 219L264 233Z"/>
    <path fill="#70a0c5" stroke="none" d="M232 204L241 202L253 222L243 221ZM259 207L275 205L264 211L269 223Z"/>
    <!-- 巨盾的背板、銀邊、藍晶切面和六角雪紋 -->
    <path fill="#476d9b" d="M275 157L345 116L408 162L373 247L315 302L270 241Z"/>
    <path fill="#d9f8ff" d="M289 157L355 113L421 156L389 244L317 303L282 240Z"/>
    <path fill="#fff" stroke="none" d="M292 159L349 121L329 147L296 169L287 225ZM381 241L415 164L389 237L326 292Z"/>
    <path fill="#8eafda" stroke="none" d="M286 238L317 277L318 299ZM360 119L413 154L388 153Z"/>
    <path fill="#206bb3" d="M299 165L352 130L407 162L380 236L319 286L293 235Z"/>
    <path fill="#36bdeb" stroke="none" d="M352 133L338 199L302 165ZM339 200L398 171L379 235L320 279Z"/>
    <path fill="#173d75" stroke="none" d="M294 234L337 202L322 271ZM356 137L402 162L353 177Z"/>
    <g transform="matrix(1 0 -.19 1 339 200)" stroke="#ebffff" stroke-linecap="round">
      <path fill="none" stroke-width="6" d="M0 -50V55M-37 -24L37 24M37 -24L-37 24"/>
      <path fill="none" stroke-width="4" d="M-13 -41L0 -30L13 -41M-13 41L0 30L13 41M-35 -7L-24 -16L-23 -31M35 7L24 16L23 31M-35 7L-24 16L-23 31M35 -7L24 -16L23 -31"/>
      <path fill="#107cc1" stroke="#173561" d="M0 -24L18 0L0 24L-18 0Z"/>
      <path fill="#99ffff" d="M0 -15L11 0L0 15L-11 0Z"/>
    </g>
    <path fill="#f2ffff" stroke="none" d="M404 130L407 145L422 148L407 151L404 166L401 151L386 148L401 145ZM129 227L131 237L141 239L131 241L129 251L127 241L117 239L127 237Z"/>
  </g>`,chidori:`
  <g stroke="#171731" stroke-linejoin="round" stroke-width="2.8">
    <!-- 疾風雙飄帶 -->
    <path fill="#ee921b" d="M263 171Q213 134 177 160L188 147Q145 152 108 192Q147 164 189 178Q219 184 250 189Z"/>
    <path fill="#ffe16c" stroke="none" d="M247 172Q209 154 170 169L178 161Q158 164 139 177Q188 161 210 179Z"/>
    <path fill="#ffcb23" d="M259 183Q221 172 190 190Q151 217 103 208L132 224L115 229Q176 236 199 211Q222 188 253 196Z"/>
    <path fill="#fff394" stroke="none" d="M151 222L213 193L179 215L180 211Z"/>
    <!-- 長靴、護膝與輕甲 -->
    <path fill="#20233c" d="M247 213L219 250L165 289L172 304H208L217 294L207 288L254 263L268 242L292 253L304 298L301 305H348L339 298L325 291L316 239L279 218Z"/>
    <path fill="#5a5e79" stroke="none" d="M238 241L202 280L250 253ZM289 235L309 245L316 271L295 246Z"/>
    <path fill="#ffd445" d="M185 273L204 267L221 281L208 290ZM298 264L319 245L323 269L304 287Z"/>
    <path fill="#ffed82" d="M304 296L331 294L342 302H307ZM172 297L197 296L209 302H175Z"/>
    <path fill="#24273f" d="M253 173L234 188L244 208L196 250L236 241L221 255L261 232L282 240L302 253L283 214L295 194L278 171Z"/>
    <path fill="#ffbe23" d="M269 177L283 183L292 196L277 213L264 209L250 191ZM242 217L203 242L241 231L254 218Z"/>
    <path fill="#fffce1" stroke="none" d="M271 184L282 187L275 193L285 194L266 207L272 196L264 195Z"/>
    <path fill="#ffd453" d="M242 206L281 214L281 221L240 215Z"/>
    <path fill="#80fdff" d="M255 207L266 215L256 222L248 213Z"/>
    <!-- 金色短髮、翼形髮夾 -->
    <path fill="#ffdbaf" d="M244 134Q255 110 284 121Q303 133 296 154L300 160L294 161Q291 177 278 174L270 187L251 176L256 165L242 159Z"/>
    <path fill="#e49259" stroke="none" d="M250 141L291 138L279 148L257 161L275 173L269 181L251 174Z"/>
    <path fill="#ffce36" d="M298 149L286 136L265 162L268 148L255 176L250 165L234 175L236 164L214 166L227 153L207 148L230 139L218 134L236 130Q244 110 267 111L256 102Q269 103 278 112Q306 115 308 145L297 136Z"/>
    <path fill="#fff699" stroke="none" d="M228 146L243 134Q257 108 293 124L268 125L251 138L252 131ZM261 141L264 128L278 125Z"/>
    <path fill="#ed941b" stroke="none" d="M221 151L243 146L248 136L242 157L227 163L234 154ZM266 137L256 160L251 151Z"/>
    <path fill="#3f3042" stroke="none" d="M274 145L291 149L289 153L282 153ZM289 152L289 160L284 157L282 151Z"/>
    <path fill="#99ffff" stroke="none" d="M284 154L288 155L288 158L285 157Z"/>
    <path fill="#fffbcb" d="M247 149L221 130L232 132L225 119L244 135L244 129L254 145Z"/>
    <path fill="#68effc" d="M243 142L252 141L255 150L246 154Z"/>
    <path fill="#ffe22d" d="M248 164L280 178L268 189L237 176Z"/>
    <!-- 單手劍、護腕 -->
    <path fill="#fdfde4" d="M312 191L421 108L406 135L321 201Z"/>
    <path fill="#ffcf2a" stroke="none" d="M317 196L415 116L405 134L320 199Z"/>
    <path fill="#413b54" d="M277 216L313 188L319 196L283 223Z"/>
    <path fill="#ffcf2a" d="M299 173L312 178L309 181L330 201L343 201L330 211L310 197L300 196L305 188Z"/>
    <path fill="#89fffa" d="M307 186L317 186L321 196L311 198Z"/>
    <path fill="#353852" d="M247 181L270 199L294 196L303 208L265 221L237 203Z"/>
    <path fill="#ffcc28" d="M230 194L232 180L244 175L258 184L261 200L245 193L237 201Z M270 198L282 197L288 213L273 219Z"/>
    <path fill="#fff59c" stroke="none" d="M234 189L244 179L254 184L239 186ZM274 200L280 200L284 208Z"/>
    <path fill="#fffadb" stroke="none" d="M409 97L412 115L427 119L412 122L409 140L406 122L390 119L406 115Z"/>
  </g>`,yozuki:`
  <g stroke="#170e2d" stroke-width="2.8" stroke-linejoin="round">
    <!-- 暗紅披風與翻起的血色內襯 -->
    <path fill="#811336" d="M270 174Q212 143 164 180Q139 202 103 188Q119 218 153 217Q133 241 100 236Q123 260 168 250Q149 269 122 270Q187 296 235 245L256 199Z"/>
    <path fill="#d6274d" stroke="none" d="M244 176Q196 168 155 202L169 199Q148 217 115 198Q139 207 165 185Q203 155 244 176ZM111 241Q160 252 198 208L183 229Q144 260 111 241ZM134 271Q182 277 227 231Q196 283 134 271Z"/>
    <path fill="#480e31" stroke="none" d="M150 239Q182 214 188 194L230 176Q182 197 150 239ZM170 258L185 236L240 201L207 244L219 229Z"/>
    <!-- 長靴、裙甲和銀紫月紋 -->
    <path fill="#271936" d="M231 215L208 249L170 288L161 298L169 305H205L209 294L202 287L246 263L260 239L283 256L298 292L295 305H347L339 296L320 287L310 238L272 216Z"/>
    <path fill="#5c4478" d="M190 269L208 241L233 246L223 265L198 283ZM280 253L306 237L315 252L315 282L302 290Z"/>
    <path fill="#b28eea" stroke="none" d="M196 268L213 247L224 248L214 251ZM287 253L306 243L312 249L302 250L296 268Z"/>
    <path fill="#cc2352" d="M193 263L212 270L199 285L192 278L176 292ZM289 267L300 253L316 251L306 268L307 277Z"/>
    <path fill="#9472cf" d="M165 298L193 295L210 300L205 305H162ZM296 298L314 290L337 296L345 305H294Z"/>
    <path fill="#2c1c49" d="M239 193L274 205L306 244L267 235L253 258L231 245L199 256L217 230L190 235Z"/>
    <path fill="#7c57ae" stroke="none" d="M237 214L209 230L223 226L204 250L231 240L252 252L260 235L249 246L226 235ZM271 218L277 234L298 241Z"/>
    <path fill="#c93860" d="M218 211L268 215L269 225L221 222Z"/>
    <!-- 黑紫長髮沿披風上緣向後飄，髮冠為一彎血月 -->
    <path fill="#201832" d="M272 128Q241 95 204 130Q180 156 154 138L163 151Q123 156 109 124Q112 165 153 170L138 177Q179 187 199 161Q176 205 121 176Q152 220 207 187L193 204Q239 196 252 160Z"/>
    <path fill="#513580" stroke="none" d="M235 123Q222 122 199 149Q168 181 123 152Q158 163 183 152L168 147Q187 153 209 129Q223 119 235 123ZM140 190Q179 209 210 159L208 174L224 150Q207 194 169 198Z"/>
    <path fill="#ae7ffb" stroke="none" d="M154 161Q185 163 204 138L191 156L191 151ZM174 195L201 178L189 190Z"/>
    <path fill="#ffdbcb" d="M232 135Q261 111 280 129Q293 139 288 151L293 158L287 160Q283 179 269 172L261 185L240 174Z"/>
    <path fill="#e29193" stroke="none" d="M243 145L278 135L255 158L269 171L258 179L245 169Z"/>
    <path fill="#251c3d" d="M219 148Q224 109 263 112Q294 112 300 148L281 136L286 148L273 140L258 162L259 145Q253 174 230 186L237 164Q218 185 193 181Q213 170 219 148Z"/>
    <path fill="#563b91" stroke="none" d="M223 157Q227 116 264 116L247 123L254 122L235 142L238 131ZM265 126Q286 117 294 139L276 128L263 151L269 130L250 155Z"/>
    <path fill="#ad89fa" stroke="none" d="M232 137L242 123L240 129L254 119L241 135L243 127ZM265 121L276 119L282 125L272 123Z"/>
    <path fill="#280f30" stroke="none" d="M265 147L284 150L283 154H281L279 161L273 159L272 153Z"/>
    <path fill="#ff2651" stroke="none" d="M274 154H280L278 159L275 157Z"/>
    <path fill="#edbedf" d="M225 109Q213 143 252 134Q227 161 212 134Q205 120 225 109Z"/>
    <path fill="#ff365f" d="M221 143L230 130L241 143L230 155ZM249 117L243 102L258 111L268 98L271 117L260 113Z"/>
    <!-- 高領、胸甲和星形肩扣 -->
    <path fill="#342450" d="M222 168L253 161L277 176L295 196L268 218L230 215Z"/>
    <path fill="#7b5a9f" d="M248 180L271 190L281 177L290 194L271 210L246 202Z"/>
    <path fill="#a21540" d="M198 153L236 164L266 178L285 166L279 183L260 193L228 177L209 183Z"/>
    <path fill="#ed3f61" stroke="none" d="M206 161L260 180L232 175L236 172L214 173Z"/>
    <path fill="#c099eb" d="M216 166L232 171L241 162L245 178L252 183L236 187L230 196L222 182Z"/>
    <path fill="#ff346c" d="M224 178L232 170L241 180L231 187Z"/>
    <!-- 彎月護手、雙脊魔劍與發光的劍心 -->
    <path fill="#38204e" d="M301 193L348 143L355 151L388 116L383 129L426 101L405 152L398 142L371 174L383 170L328 220Z"/>
    <path fill="#ab68ef" stroke="none" d="M308 192L347 150L353 159L339 177L349 171L319 201ZM325 211L391 146L383 160L402 133L405 144L420 108L405 149L398 138L366 177L377 173L328 216Z"/>
    <path fill="#fe306a" stroke="none" d="M321 196L370 142L367 154L416 112L363 169L367 158Z"/>
    <path fill="#ffdfed" stroke="none" d="M336 184L365 151L363 159L391 137L356 171L361 161Z"/>
    <path fill="#3b234c" d="M267 226L313 191L322 201L274 239Z"/>
    <path fill="#cfa8ff" d="M289 158Q283 195 330 205L359 202Q348 229 315 216L305 224L299 208Q268 187 289 158Z"/>
    <path fill="#8e3668" d="M295 192L316 190L336 209L318 221L299 211Z"/>
    <path fill="#ff3267" d="M300 204L322 193L326 208L307 215Z"/>
    <path fill="#ffc5d9" stroke="none" d="M305 204L319 197L313 205Z"/>
    <path fill="#332244" d="M224 193L245 185L263 207L288 202L303 221L264 234L238 222Z"/>
    <path fill="#785698" d="M216 183L233 188L242 182L254 205L237 200L220 214ZM254 205L276 204L288 224L265 232Z"/>
    <path fill="#ecb7f9" d="M268 203L275 200L289 222L280 228ZM218 193L236 196L225 201Z"/>
    <path fill="#ef4983" stroke="none" d="M353 121L357 132L369 134L357 136L353 147L350 136L338 134L350 132ZM405 163L416 151L415 160ZM143 111L147 130L134 122Z"/>
  </g>`};function Zn(e,t){e===`flame`&&$(`crab`,t,`#ff8861`),e===`frost`&&$(`dragon`,t,`#54e4ff`)}function $(e,t,n=h[e].color){if(!(e===`basic`||matchMedia(`(prefers-reduced-motion: reduce)`).matches))for(let r of t){let t=r.getBoundingClientRect(),i=Math.max(34,Math.min(106,t.width*1.75)),a=document.createElement(`span`);a.innerHTML=`<svg viewBox="0 0 100 100" style="width:100%;height:100%"><path d="`+(e===`crab`?`M4 91 52 26 45 43 92 4 40 72 46 55Z M36 96 64 56 95 31 74 60Z`:`M10 8Q-1 86 95 44Q27 96 10 8Z M80 2 83 13 94 16 83 19 80 31 77 19 66 16 77 13Z`)+`" fill="#fff9d6" stroke="`+n+`" stroke-width="2"/></svg>`,Object.assign(a.style,{position:`fixed`,zIndex:`99`,pointerEvents:`none`,width:i+`px`,height:i+`px`,left:t.left+(t.width-i)/2+`px`,top:t.top+(t.height-i)/2+`px`,filter:`drop-shadow(0 0 6px `+n+`)`}),(r.closest(`dialog`)||document.body).appendChild(a);let o=a.animate([{transform:`scale(.5) rotate(-28deg)`,opacity:0},{transform:`scale(1.04) rotate(0deg)`,opacity:1,offset:.29},{transform:`scale(1.38) rotate(16deg)`,opacity:0}],{duration:370,easing:`ease-out`});o.onfinish=o.oncancel=()=>a.remove()}}export{Ie as $,Qe as A,o as At,Ce as B,P as C,ee as Ct,N as D,h as Dt,j as E,ne as Et,Ne as F,He as G,Ue as H,Ae as I,ze as J,Te as K,Ee as L,O as M,Ge as N,M as O,te as Ot,Ke as P,Oe as Q,Fe as R,at as S,g as St,A as T,re as Tt,Be as U,w as V,Ve as W,ke as X,Le as Y,De as Z,st as _,y as _t,Jn as a,ye as at,ot as b,v as bt,lt as c,x as ct,gt as d,ue as dt,je as et,ft as f,b as ft,vt as g,ae as gt,_t as h,oe as ht,Xn as i,be as it,Ze as j,e as jt,k,s as kt,F as l,he as lt,L as m,de as mt,$ as n,S as nt,ut as o,_e as ot,pt as p,fe as pt,Me as q,Yn as r,C as rt,ht as s,ve as st,Zn as t,Se as tt,dt as u,ge as ut,I as v,ie as vt,$e as w,_ as wt,yt as x,se as xt,mt as y,ce as yt,Re as z};