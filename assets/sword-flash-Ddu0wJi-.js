var e={basic:{name:`星岸旅劍`,art:`同色配對`,span:0,rule:`第一對選任意兩張同色牌`,color:`#8ef5e6`},crab:{name:`赤潮劍`,art:`並斬`,span:1,rule:`第一對也能配相鄰的兩張異色牌`,color:`#ffb575`},dragon:{name:`月華劍`,art:`穿月`,span:2,rule:`第一對也能配隔一張的兩張異色牌`,color:`#d1b8ff`}};function t(e){return Array.from(crypto.getRandomValues(new Uint8Array(e)),e=>e%4)}function n(t,n,r,i=!1,a=`basic`){return!Number.isInteger(n)||!Number.isInteger(r)||n===r||n<0||r<0||n>=t.length||r>=t.length?!1:t[n]===t[r]?!0:i?t[n]===2||t[r]===2:Math.abs(n-r)===e[a].span}function r(e,t,n){let r=e.map((e,t)=>({color:e,id:t})),i=new Set(n===void 0?[t]:[t,n]),a=[];for(;i.size;){a.push(r.filter(e=>i.has(e.id)).map(e=>e.id));let e=new Set,t=[];for(let n of r)i.has(n.id)?e.add(t.length):t.push(n);r=t,i=new Set;for(let t of e){if(t===0||t===r.length||r[t-1].color!==r[t].color)continue;let e=r[t].color;for(let n=t-1;n>=0&&r[n].color===e;n--)i.add(r[n].id);for(let n=t;n<r.length&&r[n].color===e;n++)i.add(r[n].id)}}return a}function i(e,t){let n=[,,,,,].fill(0);for(let r of e)n[r]+=t;return n}var a=e=>e>=5?`破浪斬`:e>=3?`迴旋斬`:`迅斬`;function o(e,t,n=!1,r=0){let o=t.map((t,a)=>{let o=n&&a===0,s=n?r+a:a+1,c=t.map(t=>e[t]),l=i(c,o?1:s);return{cut:o,depth:s,removed:c,count:t.length,damage:l,points:l.reduce((e,t)=>e+t,0)}});return{hits:o,count:o.reduce((e,t)=>e+t.count,0),power:o.reduce((e,t)=>e+t.points,0),extra:0,skill:n,name:n?`迅雷斬`:a(o.length)}}var s={thunder:{name:`迅雷斬`,element:2,span:0,unlock:0,rule:`任選一張牌`},flame:{name:`烈焰斬`,element:0,span:1,unlock:4,rule:`選相鄰兩張，不限顏色`},frost:{name:`霜月斬`,element:1,span:2,unlock:8,rule:`選隔一張的兩張牌，不限顏色`}},c=Object.keys(s),l={ore:3,core:1};function u(e){return[e.crab,e.dragon].reduce((e,t)=>e+t.ore+t.core+(t.owned?l.ore+l.core:0),0)}function d(e,t){return c.find(n=>n===e&&s[n].unlock<=t)??`thunder`}function f(e,t,n,r){if(!Number.isInteger(n)||n<0||n>=e)return!1;let i=s[t].span;return i===0?r===void 0:r!==void 0&&Number.isInteger(r)&&r>=0&&r<e&&Math.abs(n-r)===i}function p(e,t,n=-1){let i=s[t].span,a=[];for(let t=0;t+i<e.length;t++)n>=0&&t!==n&&t+i!==n||a.push(r(e,t,i?t+i:void 0));return a}var m={homura:{name:`焰華`,job:`狂戰士`,element:0,active:`爆炎斬`,activeEffect:`優先燒首領下招的火牌，最多 8 張。每張打 2 點，首領抽 1 張`,passive:`燃燒`,passiveEffect:`手上每消 1 張火牌多打 1 點`},yukino:{name:`雪乃`,job:`守護騎士`,element:1,active:`冰晶護盾`,activeEffect:`每張冰牌本波防禦＋1，保留冰牌`,passive:`冰晶反擊`,passiveEffect:`扣血前每個防禦空格反擊 1 點`},chidori:{name:`千鳥`,job:`疾風劍士`,element:2,active:`迅雷斬`,activeEffect:`隨機斬 1 張雷牌，優先接連消`,passive:`引雷`,passiveEffect:`每波第二對可用雷牌配任意牌`},yozuki:{name:`夜月`,job:`血月魔劍士`,element:3,active:`狂暴`,activeEffect:`花 2 血，本波後續暗傷加倍`,passive:`吸血`,passiveEffect:`每失 1 血可計一段暗傷，每 15 點回 1 血`}},h=Object.keys(m),g=[`chidori`,`homura`,`yukino`,`yozuki`];function _(e){return Array.isArray(e)?g.map((t,n)=>h.find(t=>t===e[n])??t):g.slice()}function v(e,t,n){let r=t.filter(e=>e===m[n].element).length;return Math.min(20,e+r)}var y=(e,t)=>e===`chidori`&&t===1;function b(e){let t=e.flatMap((e,t)=>e===2?[t]:[]),n=t.filter(t=>r(e,t).length>1);return n.length?{indices:n,canChain:!0}:{indices:t,canChain:!1}}function x(e,t=Math.random){let{indices:n}=b(e);return n.length?n[Math.floor(t()*n.length)]:-1}var S=m.yozuki.element;function C({hero:e,row:t,charge:n,health:r},i=[]){return n===20?e===`yozuki`?r>2:(e===`homura`?i:t).includes(m[e].element):!1}function w({health:e,row:t}){return e>=5&&t.includes(S)}function T({hero:e,health:t,chances:n},r){let i=Math.min(t,r);return{health:t-i,chances:e===`yozuki`?n+i:n}}function E({health:e,chances:t,progress:n},r){let i=t>0&&r>0?r:0,a=n+i,o=Math.min(12-e,Math.floor(a/15));return{health:e+o,chances:i?t-1:t,progress:a%15,effective:i,healed:o}}function D(e){e.points+=e.damage[S],e.damage[S]*=2}function O(e,t,n){let r={removed:t,points:t.length,depth:7,damage:i(t,1)};return e===`yozuki`&&n&&D(r),r}var k=m.homura.element,A=8;function j(e,t){let n=e.filter(e=>e===k).length;return n>=A||n>0&&n*2>=t}function M(e,t,n=Math.random){let r=[],i=[];e.forEach((e,n)=>{e===k&&(t.has(n)?r:i).push(n)});let a=new Set;for(let e of[r,i])for(;e.length&&a.size<A;){let[t]=e.splice(Math.floor(n()*e.length),1);a.add(t)}return{indices:a,points:a.size*2,draws:a.size}}function N(e,t,n,r=!1,i=0,a=!1){let s=o(t,n,r,i),c=0;if(e===`homura`){for(let e of s.hits){let t=e.removed.filter(e=>e===k).length;e.damage[k]+=t,e.points+=t,c+=t}s.power+=c}else if(e===`yozuki`&&a){for(let e of s.hits)D(e);s.power=s.hits.reduce((e,t)=>e+t.points,0)}return{...s,burn:c}}var P=e=>e.filter(e=>e===m.yukino.element).length,F=e=>Math.max(0,e.row.length-e.defense),I=e=>e.hero===`yukino`?Math.max(0,e.defense-e.row.length):0;function L(e,t,n){let r=e.map(e=>t>0?I(e):0),i=t<=r.reduce((e,t)=>e+t,0),a=i?0:n;return{counters:r,losses:e.map(e=>i?0:Math.min(F(e)+a,e.health)),roar:a}}var R=`95 93 340 220`,z={homura:`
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
  </g>`};function B(e,t){e===`flame`&&V(`crab`,t,`#ff8861`),e===`frost`&&V(`dragon`,t,`#54e4ff`)}function V(t,n,r=e[t].color){if(!(t===`basic`||matchMedia(`(prefers-reduced-motion: reduce)`).matches))for(let e of n){let n=e.getBoundingClientRect(),i=Math.max(34,Math.min(106,n.width*1.75)),a=document.createElement(`span`);a.innerHTML=`<svg viewBox="0 0 100 100" style="width:100%;height:100%"><path d="`+(t===`crab`?`M4 91 52 26 45 43 92 4 40 72 46 55Z M36 96 64 56 95 31 74 60Z`:`M10 8Q-1 86 95 44Q27 96 10 8Z M80 2 83 13 94 16 83 19 80 31 77 19 66 16 77 13Z`)+`" fill="#fff9d6" stroke="`+r+`" stroke-width="2"/></svg>`,Object.assign(a.style,{position:`fixed`,zIndex:`99`,pointerEvents:`none`,width:i+`px`,height:i+`px`,left:n.left+(n.width-i)/2+`px`,top:n.top+(n.height-i)/2+`px`,filter:`drop-shadow(0 0 6px `+r+`)`}),(e.closest(`dialog`)||document.body).appendChild(a);let o=a.animate([{transform:`scale(.5) rotate(-28deg)`,opacity:0},{transform:`scale(1.04) rotate(0deg)`,opacity:1,offset:.29},{transform:`scale(1.38) rotate(16deg)`,opacity:0}],{duration:370,easing:`ease-out`});o.onfinish=o.oncancel=()=>a.remove()}}export{f as A,w as C,c as D,l as E,a as F,e as I,n as L,t as M,i as N,p as O,o as P,j as S,u as T,T as _,E as a,y as b,L as c,h as d,m as f,_ as g,F as h,z as i,r as j,s as k,O as l,P as m,V as n,C as o,I as p,R as r,v as s,B as t,N as u,M as v,d as w,b as x,x as y};