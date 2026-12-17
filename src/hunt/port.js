import './port.css';
import './save-transfer.css';
import { setupSaveTransfer } from './save-transfer-view';
import { choosePassive, passiveSlot } from './passive-picker';
import './quest-views.css';
import { boardCards, drawMap, questViews } from './quest-views';
import { cpuStyleFor, cpuStyles } from './cpu-styles';
import { beastCodex } from './beast-codex';
import { affinityText, elementMove, waveDamage } from './damage';
import { openProgress } from './progress';
import { openTeamPresets } from './team-presets';
import { passiveName } from './passives';
import { huntAccess, recordHunt, startHunt } from './records';
import { bosses, elements } from './roster';
import { commissions } from './commissions';
import town from '../../docs/art/lobby.png';
import { swords, validPair, cascade, resolveMove, deal } from './rules';
import { skillIds, skills, equippedSkill, mastery, recipe, skillOptions, validTarget } from './skills';
import { heroes, heroIds, replayOpening } from './heroes';
import { portraitBox, portraits } from './portraits';
import { skillFlash, swordFlash } from './sword-flash';

const $=id=>document.getElementById(id);
$('town').src = town;
const data={...bosses,basic:{blade:swords.basic.name}};
const keys=commissions.ids,weapons=Object.keys(swords);
const {save,persist,snapshot,replaceProgress}=openProgress(keys);
const teamDigits=(size=save.team)=>'234'.slice(0,size-1);
const activeManual=()=>save.manual.split('').filter(d=>+d<=save.team).join('');
const driverFor=i=>i&&!save.manual.includes(String(i+1))?'電腦':'手動';
const validManual=value=>typeof value==='string'&&/^[234]*$/.test(value);
// 只更新本次出戰的隊友，保留縮編前的其他席位。
function setManual(manual){
 save.maxTeam=Math.max(save.maxTeam,save.team);
 save.manual=[...'234'].filter(d=>(+d<=save.team?manual:save.manual).includes(d)).join('');
}
function showSaveState(lasting){
 $('saveState').innerText=lasting?'本機共用存檔':'無法存檔，僅本次有效';
 $('saveState').classList.toggle('error',!lasting);
 return lasting;
}
function write(){return showSaveState(persist())}
let mode='quests',piece=save.target,trip=null,lastHunt=null,timer=0;
let codexBoss=save.target,codexForm=0;
let lesson=save.skill,fromReport=false;
let seat=0;
const loadout=i=>save.loadouts[i][save.party[i]];
const seatWeapon=i=>loadout(i).weapon;
const icon=(key,cls='')=>'<svg class="'+cls+'" aria-hidden="true"><use href="#'+key+'"/></svg>';
const onMap=()=>mode==='quests'&&save.preferences.questView==='map';
const owned=id=>id==='basic'||save[id].owned;
const craftable=id=>!owned(id)&&save[id].ore>=recipe.ore&&save[id].core>=recipe.core;
const pressed=on=>'aria-pressed="'+(!!on)+'"';
const line=(id,num,label,amt,ok)=>'<div>'+icon(id)+'<span>'+label+'</span><b class="'+(ok?'ok':'')+'">'+num+amt+'</b></div>';
const primary=(action,label,disabled=false)=>'<button class="primary" data-go="'+action+'" '+(disabled?'disabled':'')+'>'+icon('star')+label+'</button>';
function tell(text){
 clearTimeout(timer);
 $('notice').textContent=text;
 $('notice').hidden=false;
 timer=setTimeout(()=>$('notice').hidden=true,2000)
}
function formation(){
 const selected=save.party[seat],spec=heroes[selected],suit=symbols[spec.element];
 const seats=save.party.slice(0,save.team).map((id,i)=>{
   return '<button data-go="seat" data-seat="'+i+'" '+pressed(i===seat)+'><small>'+(i+1)+'P '+driverFor(i)+'</small>'+heroes[id].name+'<small>'+swords[seatWeapon(i)].name+'</small></button>';
 });
 const options=heroIds.map(id=>'<button data-go="choose" data-hero="'+id+'" '+pressed(selected===id)+'>'+
   icon('ic'+heroes[id].element,'sigil')+heroes[id].name+'</button>');
 const player=(seat+1)+'P';
 const portrait='<svg class="portrait" viewBox="'+portraitBox+'" role="img" aria-label="'+spec.name+'・'+spec.job+'">'+portraits[selected]+'</svg>';
 const note=suit+'牌充能・滿 20 點施放';
 const manual=save.manual.includes(String(seat+1));
 const control=seat?'<button id="seatMode" data-go="driver" aria-label="'+
   (manual?'將 '+player+' 交給電腦':'手動接管 '+player)+'">'+(manual?'交給電腦':'手動接管')+'</button>':'';
 const style=seat?'<label class="cpuStyle">作戰風格<select id="cpuStyle" aria-label="'+player+' 作戰風格">'+
   Object.entries(cpuStyles).map(([id,label])=>'<option value="'+id+'" '+(id===save.cpuStyles[seat]?'selected':'')+'>'+label+'</option>').join('')+
   '</select></label>':'';
 return '<div class="seats" role="group" aria-label="選擇席位">'+seats.join('')+'</div>'+
   '<div class="roster" role="group" aria-label="替 '+(seat+1)+'P 選角">'+options.join('')+'</div>'+
   '<div id="profile" aria-live="polite"><div class="profileHead"><h2>'+player+' '+spec.name+'・'+spec.job+
   '<small>'+(selected==='chidori'?'電（雷牌）':suit)+'</small></h2><div class="profileActions">'+control+style+'</div></div>'+
   '<div class="skillSheet"><div><p><b>主動</b> '+spec.active+'　'+spec.activeEffect+'</p>'+
   '<p><b>被動</b> '+spec.passive+'　'+spec.passiveEffect+'</p>'+
   '</div>'+portrait+'</div>'+
   '<div class="passiveSlotRow"><p class="previewNote">'+note+'</p>'+passiveSlot(loadout(seat).passive)+'</div></div>';
}
function huntSummary(id){
 const r=save[id],access=huntAccess(r);
 const codex={unknown:'尚未遭遇',basic:'基本圖鑑',complete:'完整圖鑑'}[access.codex];
 const passive=access.passive?'已解鎖':'再勝 '+(3-r.wins)+' 次解鎖';
 const fastest=r.fastest===null?'尚無紀錄':r.fastest+' 波';
 const flawless=r.flawless===null?'尚無紀錄':r.flawless+' 次';
 return '<p>'+codex+'　・　'+data[id].passive+' '+passive+'<br><span>最快 '+fastest+'　無傷 '+flawless+'</span></p>';
}
function guild(){
 const k=save.target,task=data[k],r=save[k];
 const manual=activeManual().length;
 return questViews(onMap())+(onMap()?'':boardCards(k))+
 '<div class="quest" aria-live="polite" data-kind="'+k+'"><h2>'+task.name+'<small>'+task.place+'</small><span>'+(r.wins?'討伐 '+r.wins+' 次':'尚未討伐')+'</span>'+(r.skips?'<span>跳階 '+r.skips+' 次</span>':'')+'</h2><p>弱點 '+elements[task.weak]+'　抗性 '+elements[task.resist]+'　'+task.hint+'</p>'+
 huntSummary(k)+
 '<button class="loot" data-go="recipe" title="前往武器工坊"><em>討伐報酬</em><span>'+icon('scale')+task.ore+' ×3（持有 '+r.ore+'）</span><span>'+icon('gem')+task.core+' ×1（持有 '+r.core+'）</span><span class="source">'+task.blade+(r.owned?' 已持有':craftable(k)?' 可鍛造':' 未製作')+' ›</span></button></div>'+
 '<div class="crew"><label>隊伍人數</label><div class="controls" role="group" aria-label="隊伍人數">'+[2,3,4].map(n=>'<button data-go="team" data-n="'+n+'" '+pressed(n===save.team)+'>'+n+' 人</button>').join('')+'</div>'+
 '<button id="teamMode" title="切換全員手動或電腦隊友" '+pressed(manual<save.team-1)+' data-go="partner">'+(manual===0?'電腦隊友':manual===save.team-1?'全員手動':'混合隊伍')+'</button>'+
 '<button class="secondary" id="teamPresets" data-go="presets" aria-haspopup="dialog">編成預設</button></div>'+
 (onMap()?'<div class="mapActions"><button class="secondary" data-go="arrange">調整編成</button>'+primary('start','出發討伐')+'</div>':primary('start','出發討伐'))
}
function smith(){
 const k=piece,d=data[k],r=save[k],have=owned(k),worn=seatWeapon(seat);
 return '<div class="shelf armory" role="group" aria-label="選擇武器">'+weapons.map(id=>{
   const mark=id===worn?'裝備中':owned(id)?'已持有':craftable(id)?'可鍛造':'未製作';
   return '<button class="item" data-kind="'+id+'" data-go="preview" '+pressed(id===k)+'>'+icon('sword','icon')+'<b>'+data[id].blade+'</b><small>'+mark+'</small></button>'
 }).join('')+'</div>'+
 '<div class="craft"><div class="preview" data-kind="'+k+'">'+icon('duelist','icon')+'<div><h2>'+d.blade+'</h2><p class="technique">'+swords[k].art+'　·　'+(seat+1)+'P '+heroes[save.party[seat]].name+'</p><p>'+swords[k].rule+'。</p></div></div>'+
 (k==='basic'?'<p>初始配備。選一把首領武器，查看需要的素材和討伐地點。</p>':
 '<p>'+d.place+'・'+d.name+'　／　'+(have?'鍛造後餘額':'鍛造需求')+'</p><div class="recipe" data-kind="'+k+'">'+
 line('scale',r.ore,d.ore,have?'':' / '+recipe.ore,r.ore>=recipe.ore)+line('gem',r.core,d.core,have?'':' / '+recipe.core,r.core>=recipe.core)+'</div>')+
 '</div><div class="tryTools"><button class="secondary" data-go="trial">同牌試劍</button>'+
 (have?primary(k===worn?'quests':'wear',k===worn?'返回委託':'裝備武器'):craftable(k)?primary('make','鍛造並裝備'):primary('source',keys.includes(k)?'前往'+d.name+'委託':'委託尚未開放',!keys.includes(k)))+'</div>'
}
const skillIcon=id=>icon('ic'+skills[id].element,'sigil');
function school(){
 const points=mastery(save),spec=skills[lesson],locked=points<spec.unlock;
 const max=skills[skillIds.at(-1)].unlock;
 const marks=Array.from({length:max},(_,i)=>'<i class="'+(i<points?'lit':'')+'"></i>').join('');
 const targets=spec.span===0?[2]:[1,1+spec.span];
 const example=[3,0,1,2,3].map((c,i)=>'<span data-c="'+c+'" class="card '+(targets.includes(i)?'cut':'')+'">'+icon('ic'+c)+'</span>').join('');
 const canEquip=!locked&&lesson!==save.skill;
 const back=fromReport?primary('report','回到結算'):primary('quests','返回委託');
 const returnButton=fromReport&&canEquip?'<button class="secondary" data-go="report">回結算</button>':'';
 return '<div class="mastery"><h2>劍術熟練度 <b>'+points+' 點</b></h2><p>所有武器共用，每份素材、每顆核心各加 1 點</p>'+
 '<div class="marks" aria-hidden="true">'+marks+'</div></div>'+
 '<div class="shelf lessons" role="group" aria-label="選擇主動技">'+skillIds.map(id=>{
   const s=skills[id],state=id===save.skill?'裝備中':points>=s.unlock?'可裝備':s.unlock+' 點解鎖';
   return '<button class="item" data-go="lesson" data-skill="'+id+'" '+pressed(lesson===id)+'>'+
     skillIcon(id)+'<b>'+s.name+'</b><small>'+state+'</small></button>';
 }).join('')+'</div>'+
 '<section class="lesson" data-skill="'+lesson+'"><div class="diagram" aria-hidden="true">'+example+'</div>'+
 '<div><h2>'+spec.name+'<small>'+symbols[spec.element]+'牌充能</small></h2><p>'+spec.rule+'。</p></div></section>'+
 '<p class="studyNote">'+(locked?'還差 '+(spec.unlock-points)+' 點解鎖，可先試招。':'')+
 '道場裝備只用於試招。討伐時依各排選角決定技能。</p>'+
 '<div class="tryTools">'+returnButton+'<button class="secondary" data-go="practice">同牌試招</button>'+
 (canEquip?primary('learn','裝備'+spec.name):back)+'</div>';
}
function progress(t){
 const points=mastery(save),gain=t.paid+Number(t.won);
 const unlocked=skillIds.find(id=>skills[id].unlock>points-gain&&skills[id].unlock<=points);
 const next=skillIds.find(id=>skills[id].unlock>points);
 const label=unlocked?'解鎖'+skills[unlocked].name:next?'再 '+(skills[next].unlock-points)+' 點解鎖'+skills[next].name:'已學會全部技能';
 return '<button class="studyLink" data-go="school" data-skill="'+(unlocked||next||save.skill)+'">'+
   icon('arts')+'劍術熟練度 ＋'+gain+'<span>'+label+' ›</span></button>';
}
// 只呈現本次回港的那一波。戰鬥數值不寫入編成或下一次討伐。
function waveReport(){
 const {wave,life,rows,boss,total,teamHit}=lastHunt;
 const sub=text=>text?'<small>'+text+'</small>':'';
 return '<div class="waveTitle"><b>第 '+wave+' 波・合計 '+total+' 點</b><span>'+
   (life?'首領剩 '+life+' 血':data[boss].name+'倒下')+'</span></div>'+
   (teamHit?'<p class="waveAssist">全隊合擊 '+teamHit+' 點</p>':'')+
   '<table class="waveRows"><thead><tr><th>隊員</th><th>威力</th><th>生命</th><th>剩牌／防禦</th><th>充能</th></tr></thead><tbody>'+
   rows.map((r,i)=>{
     const spec=heroes[r.hero];
     const driver=r.auto?'電腦・'+cpuStyles[r.cpuStyle]:'手動';
     const taken=r.loss?'扣 '+r.loss+' 血':'';
     return '<tr><th scope="row"><div><svg viewBox="'+portraitBox+'" role="img" aria-label="'+spec.name+'・'+spec.job+'">'+portraits[r.hero]+
       '</svg><span>'+(i+1)+'P '+spec.name+sub(driver)+sub(swords[r.weapon].name)+sub(r.passive&&passiveName(r.passive))+'</span></div></th>'+
       '<td>'+r.power+sub(r.counter!=null?'反擊 '+r.counter:'')+sub(r.pursuit?'追擊 '+r.pursuit:'')+sub(r.fixed?'追加 '+r.fixed:'')+'</td>'+
       '<td>'+(r.health||'<strong>倒下</strong>')+sub(taken)+sub(r.specialLoss?'額外 '+r.specialLoss:'')+sub(r.roar?'咆哮 '+r.roar:'')+'</td>'+
       '<td>'+r.remaining+' / '+r.defense+sub(r.encounter)+'</td><td>'+r.charge+'</td></tr>';
   }).join('')+'</tbody></table>';
}
function report(){
 const t=lastHunt,id=t.boss,d=data[id],r=save[id];
 const title=t.won?'討伐成功':t.dead?'討伐失敗':'已回港';
 const desc=t.won?(t.skip?'跨階擊殺，三份素材全數入袋！':'成功取得'+d.core+'！'):(t.paid?'已取得的素材都會保留。':'這場沒有取得素材。');
 return '<div class="recap"><h2>'+title+'</h2><p>'+d.name+'　／　第 '+t.wave+' 波</p>'+
 '<div class="summary">'+[[t.peak,'本場最高連消'],[r.best||'—','歷來最高連消'],[r.wins,'累計討伐成功']].map(([n,label])=>'<div class="stat"><b>'+n+'</b>'+label+'</div>').join('')+'</div>'+
 huntSummary(id)+
 '<div class="recipe" data-kind="'+id+'">'+line('scale','＋'+t.paid,d.ore,'',t.paid>0)+line('gem','＋'+Number(t.won),d.core,'',t.won)+'</div>'+
 '<p>'+desc+(craftable(id)?' 可以鍛造'+d.blade+'。':'')+'</p>'+progress(t)+'</div>'+
  (t.opening?'<div class="tryTools"><button class="secondary" data-go="review">實戰試劍</button>':'')+
  (craftable(id)?primary('recipe','鍛造'+d.blade):primary('start','再次討伐'))+
  (t.opening?'</div>':'')+
 '<div class="twins"><button class="secondary" data-go="quests">返回委託</button><button class="secondary" data-go="'+(craftable(id)?'start':'recipe')+'">'+(craftable(id)?'再次討伐':'前往工坊')+'</button></div>'
}
function renderWeapon(){
 const id=seatWeapon(seat);
 $('worn').dataset.kind=id;
 $('worn').title=(seat+1)+'P '+heroes[save.party[seat]].name+'・'+swords[id].rule;
 $('worn').innerHTML=icon('sword','icon')+'<span><em>'+(seat+1)+'P　更換武器</em><b>'+swords[id].name+'</b></span><span>›</span>';
}
function render(focus=''){
 renderWeapon();
 $('currentSkill').dataset.skill=save.skill;
 $('currentSkill').innerHTML=skillIcon(save.skill)+'<span><em>道場　試招</em><b>'+skills[save.skill].name+'</b></span><span>›</span>';
 for(const tab of ['quests','forge','school','codex'])$(tab).setAttribute('aria-pressed',mode===tab);
 $('spark').hidden=!weapons.some(craftable);
 const atlas=$('atlas');
 $('scene').hidden=onMap()||mode==='codex';
 drawMap(atlas,onMap()?save.target:null);
 const panel=$('formation');
 panel.hidden=mode!=='quests'&&mode!=='report';
 panel.setAttribute('aria-label',mode==='report'?'回港戰況':'出戰編成');
 if(!panel.hidden)panel.innerHTML=mode==='report'?waveReport():formation();
 $('content').innerHTML=mode==='quests'?guild():mode==='forge'?smith():mode==='school'?school():
   mode==='codex'?beastCodex(save,codexBoss,codexForm):report();
 if(focus)($('content').querySelector(focus)||atlas.querySelector(focus))?.focus({preventScroll:true});
}
function show(tab){
 mode=tab;render();window.scrollTo(0,0);
}
function forge(want){
 piece=want;show('forge');
}
function equip(make){
 if(make){
  if(!craftable(piece))return;
  const r=save[piece];
  r.ore-=recipe.ore;r.core-=recipe.core;r.owned=true;
 }else if(!owned(piece))return;
 loadout(seat).weapon=piece;write();render();
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
   document.querySelector('.preview svg').animate([{opacity:.5,filter:'brightness(3)',transform:'scale(.8)'},{opacity:1,filter:'brightness(1)',transform:'scale(1)'}],{duration:430,easing:'ease-out'});
 tell((make?'鍛造完成，已裝備':'已裝備')+data[piece].blade);
}
function enter(){
 if(trip)return;
 const id=crypto.getRandomValues(new Uint32Array(2)).join('-');
 const frame=document.createElement('iframe');
 const key=save.target;
 if(!commissions.get(key))return tell('這份委託尚未開放');
 frame.title=data[key].name+'討伐戰';
 trip={id,frame,boss:key,...startHunt(save[key])};
 write();
 const params=new URLSearchParams({id,boss:key,crew:save.team,manual:activeManual(),mute:save.sound?'0':'1',weapons:save.party.slice(0,save.team).map((_,i)=>seatWeapon(i)).join(','),party:save.party.slice(0,save.team).join(',')});
 params.set('passives',save.party.slice(0,save.team).map((_,i)=>loadout(i).passive).join(','));
 params.set('cpuStyles',save.cpuStyles.slice(0,save.team).join(','));
 frame.dataset.options = params.toString();
 const embedded = $('embeddedBattle');
 if (embedded) frame.srcdoc = JSON.parse(embedded.textContent);
 else frame.src = './hunt.html';
 $('notice').hidden=true;$('port').hidden=true;$('field').hidden=false;
 $('field').replaceChildren(frame);frame.focus();window.scrollTo(0,0)
}
window.addEventListener('message',e=>{
 const t=trip,m=e.data;
 if(!t||e.source!==t.frame.contentWindow||!m||m.id!==t.id||m.boss!==t.boss)return;
 // 離線檔的 srcdoc 傳訊來源為 null，仍須符合本次討伐的視窗與識別碼。
 if(e.origin!==location.origin&&!(location.protocol==='file:'&&e.origin==='null'))return;
 if(!validManual(m.manual))return;
 if(m.event==='control'){setManual(m.manual);write();return}
 if(!['progress','finish'].includes(m.event))return;
 const r=save[t.boss];
 if(!Number.isInteger(m.paid)||m.paid<0||m.paid>3)return;
 recordHunt(r,t,m);
 t.peak=m.peak;t.wave=m.wave;t.dead=m.dead;
 save.sound=!!m.sound;setManual(m.manual);
 write();
 if(m.event==='finish'){
   t.opening=m.opening;
   t.rows=m.rows;t.life=m.life;t.total=m.total;t.teamHit=m.teamHit;
   lastHunt=t;trip=null;
   $('field').hidden=true;$('field').replaceChildren();t.frame=null;
   $('port').hidden=false;show('report');document.querySelector('#content .primary').focus({preventScroll:true});
 }
});
$('port').addEventListener('change',e=>{
 if(e.target.id!=='cpuStyle'||!seat||trip)return;
 save.cpuStyles[seat]=cpuStyleFor(e.target.value);write();
});
$('port').addEventListener('click',e=>{
 const btn=e.target.closest('button[data-go]');
 if(!btn||btn.disabled||trip)return;
 const cmd=btn.dataset.go;
 switch(cmd){
  case 'quests':show('quests');break;
  case 'codex':
   if(mode!=='codex'){codexBoss=save.target;codexForm=0}
   show('codex');break;
  case 'codexBoss':
   codexBoss=btn.dataset.kind;codexForm=0;
   render('[data-go="codexBoss"][data-kind="'+codexBoss+'"]');break;
  case 'codexForm':
   codexForm=Number(btn.dataset.form);
   render('[data-go="codexForm"][data-form="'+codexForm+'"]');break;
  case 'school':
   if(mode!=='school')fromReport=mode==='report';
   lesson=btn.dataset.skill||save.skill;
   show('school');break;
  case 'lesson':lesson=btn.dataset.skill;render('[data-go="lesson"][data-skill="'+lesson+'"]');break;
  case 'practice':openDojo(lesson);break;
  case 'learn':
   if(equippedSkill(lesson,mastery(save))!==lesson)return;
   save.skill=lesson;write();render('.primary');tell('道場已裝備'+skills[lesson].name);break;
  case 'report':show('report');break;
  case 'forge':forge(weapons.find(craftable)||save.target);break;
  case 'showWorn':forge(seatWeapon(seat));break;
  case 'passive':{
   const gear=loadout(seat);
   choosePassive((seat+1)+'P '+heroes[save.party[seat]].name,gear.passive,save,id=>{
    gear.passive=id;write();
    $('formation').innerHTML=formation();
    $('passiveSlot').focus({preventScroll:true});
   });
   break;
  }
  case 'recipe':forge(save.target);break;
  case 'source':if(keys.includes(piece)){save.target=piece;write();show('quests')}break;
  case 'make':equip(true);break;
  case 'trial':openDojo(piece);break;
  case 'review':openDojo(lastHunt.opening.weapon, lastHunt.opening.row);break;
  case 'wear':equip(false);break;
  case 'preview':piece=btn.dataset.kind;render('[data-kind="'+piece+'"]');break;
  case 'board':
  case 'map':
  case 'arrange':
   save.preferences.questView=cmd==='map'?'map':'board';
   write();render('[data-go="'+cmd+'"]');
   if(cmd==='arrange')$('formation').querySelector('[data-go="seat"][aria-pressed=true]').focus();
   break;
  case 'boss':save.target=btn.dataset.kind;write();render('[data-go="boss"][data-kind="'+save.target+'"]');break;
  case 'team':{
   const size=+btn.dataset.n;
   // 首次增加的席位沿用全員手動，曾經出戰的則沿用自己的設定。
   if(size>save.maxTeam&&activeManual()===teamDigits())save.manual+=teamDigits(size).slice(save.maxTeam-1);
   save.maxTeam=Math.max(save.maxTeam,size);
   save.team=size;
   seat=Math.min(seat,save.team-1);
   write();render('[data-n="'+save.team+'"]');break;
  }
  case 'partner':setManual(activeManual()===teamDigits()?'':teamDigits());write();render('#teamMode');break;
  case 'presets':
   openTeamPresets(save,write,name=>{
    seat=Math.min(seat,save.team-1);
    render('#teamPresets');tell('已套用「'+name+'」');
   });
   break;
  case 'driver':{
   if(!seat)break;
   const digit=String(seat+1);
   setManual(save.manual.includes(digit)?save.manual.replace(digit,''):save.manual+digit);
   write();render();$('seatMode').focus({preventScroll:true});break;
  }
  case 'seat':
  case 'choose':{
   if(cmd==='seat')seat=Number(btn.dataset.seat);
   else{
    save.party[seat]=btn.dataset.hero;
    save.maxTeam=Math.max(save.maxTeam,seat+1);
    write();
   }
   renderWeapon();
   $('formation').innerHTML=formation();
   const focus=cmd==='seat'?'[data-seat="'+seat+'"]':'[data-hero="'+save.party[seat]+'"]';
   $('formation').querySelector(focus).focus({preventScroll:true});
   break;
  }
  case 'start':enter();break;
 }
});

const symbols=[...elements];
const dojo=$('dojo'),hand=$('practiceHand'),rack=$('trialRack');
const sampleHand=[0,3,1,2,0,3,2,1,3,0,2,0,3,3,3,2,2,0,3,2];
let row=sampleHand,trialId='basic',bestOnHand={},roundID=0,chosen=-1,gesture=null,demoPair=[],busy=false,done=false;
const trainingSkill=()=>mode==='school';
const singleCut=()=>trainingSkill()&&!skills[trialId].span;
const reviewedOpening=()=>row===lastHunt?.opening?.row?lastHunt.opening:null;
const frozen=i=>!trainingSkill()&&reviewedOpening()?.locked.includes(i);
const legal=(a,b)=>trainingSkill()?validTarget(row.length,trialId,a,b):
 !frozen(a)&&!frozen(b)&&validPair(row,a,b,false,trialId);
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
function showScores(){
 for(const btn of rack.children){
  const id=btn.dataset.trial;
  btn.setAttribute('aria-pressed',String(id===trialId));
  const score=bestOnHand[id];
  btn.querySelector('small').textContent=score?score.chain+' 連　'+score.power+' 點':trainingSkill()?'尚未出招':swords[id].art;
 }
}
function openDojo(id, initial=sampleHand){
 $('notice').hidden=true;
 trialId=id;
 const active=trainingSkill();
 $('dojoTitle').querySelector('span').textContent=active?'同牌試招':'同牌試劍';
 $('back').textContent=active?'回道場':mode==='report'?'回結算':'回工坊';
 rack.setAttribute('aria-label',active?'試用主動技':'試用武器');
 $('lastHand').hidden=!lastHunt?.opening;
 rack.innerHTML=(active?skillIds:weapons).map(k=>
   '<button '+(active?'data-skill':'data-kind')+'="'+k+'" data-trial="'+k+'">'+
   (active?skillIcon(k):icon('sword','icon'))+'<span>'+(active?skills[k].name:data[k].blade)+'<small></small></span></button>'
 ).join('');
 dojo.showModal();dojo.scrollTop=0;switchHand(initial)
}
function markTrial(hover=-1){
 if(busy||done)return;
 const has=chosen>=0;
 const original=demoPair===lastHunt?.opening?.pair;
 for(const el of hand.querySelectorAll('.card')){
  const i=Number(el.dataset.at),alt=has&&(trainingSkill()||row[chosen]!==row[i])&&legal(chosen,i);
  el.classList.toggle('selected',chosen===i);
  el.classList.toggle('faded',has&&chosen!==i&&!legal(chosen,i));
  el.classList.toggle('alt',alt);
  el.classList.toggle('aim',i===hover&&legal(chosen,i));
  el.classList.toggle('suggest',demoPair.includes(i));
   el.classList.toggle('trialFrozen',!!frozen(i));
  el.setAttribute('aria-pressed',String(chosen===i));
   el.setAttribute('aria-label','第 '+(i+1)+' 張 '+symbols[row[i]]+(frozen(i)?'，冰封':alt?'，可用'+(trainingSkill()?skills[trialId].name:swords[trialId].art):demoPair.includes(i)?(original?'，實戰起手':'，提示牌'):''))
 }
 $('trialHint').textContent=singleCut()?(demoPair.length?'試著點金框牌':'點一張牌出招'):
   has?'再選一張亮牌配對':original?'金框是你當時選的兩張牌':demoPair.length?'試著配對兩張金框牌':'點選兩張牌，或拖曳配對';
}
function resetTrial(){
 roundID++;busy=false;done=false;chosen=-1;gesture=null;demoPair=[];
 const active=trainingSkill(),spec=active?skills[trialId]:swords[trialId];
 $('tech').textContent=active?spec.name:spec.art;
 const replay=lastHunt?.opening;
 const reviewing=row===replay?.row;
 const target=data[reviewing?lastHunt.boss:save.target];
 symbols[4]=target.fifth;
 dojo.querySelector('.dojoNote').textContent=active
   ?'可試用未解鎖的主動技。從滿充能、0 連開始，第一刀每張 1 點，合攏後才計連。試招不改變裝備和熟練度。'
   :target.name+'・'+affinityText(target)+'。所有劍都可試用。只計第一對和連消，不含追擊。換劍會還原這手牌，不消耗素材。';
 const effects=!active&&reviewing?[replay.enraged?'狂暴':replay.hero==='homura'?'燃燒':'',
   replay.passive?passiveName(replay.passive):''].filter(Boolean):[];
 const baseRates=waveDamage(target).rates;
 const rates=!active&&reviewing?replay.damageWave.rates.flatMap((rate,i)=>
   rate===baseRates[i]?[]:[symbols[i]+' '+rate+'%']):[];
 $('instruction').textContent=spec.rule+(effects.length?'・本場 '+effects.join('、'):'')+
   (rates.length?'・起手倍率 '+rates.join('、'):'');
 $('clue').textContent=singleCut()?'提示一張':'提示一對';
 $('handType').textContent=reviewing?'1P 第 '+replay.wave+' 波':row===sampleHand?'示範牌':'隨機牌';
 $('lastHand').disabled=reviewing;
 $('firstHand').disabled=row===sampleHand;
 $('clue').disabled=active&&row.length<=spec.span;hand.inert=false;
 $('trialResult').textContent=active?'充能已滿，試著讓手牌合攏連消':reviewing
   ?'實戰起手　'+swords[replay.weapon].name+'　'+replay.chain+' 連　'+replay.power+' 點'
      +(replay.pursuit?'　追擊另計 '+replay.pursuit+' 點':'')
      +(replay.bossHeal?'　首領回復 '+replay.bossHeal+' 血':'')
   :'找出能引發長連消的第一對';
 if(!active&&reviewing&&trialId===replay.weapon)demoPair=replay.pair;
 hand.style.setProperty('--cards',Math.max(18,row.length));
 hand.style.setProperty('--half',Math.max(9,Math.ceil(row.length/2)));
 const targetId=reviewing?lastHunt.boss:save.target;
 const fifth=targetId==='crab'?'tideCard':targetId==='dragon'?'starCard':null;
 hand.innerHTML=row.map((c,i)=>'<button class="card" data-c="'+c+'" data-at="'+i+'">'+
   (c===4?(fifth?icon(fifth):'<span>'+target.fifth+'</span>'):icon('ic'+c))+'</button>').join('');
 showScores();markTrial()
}
function switchHand(next){
 row=next;bestOnHand={};resetTrial()
}
function clue(){
 if(busy||done)return;
 if(trainingSkill()){
   const options=skillOptions(row,trialId);
   const power=steps=>resolveMove(row,steps,true).power;
   options.sort((a,b)=>b.length-a.length||power(b)-power(a));
   demoPair=options[0]?.[0]||[];chosen=-1;markTrial();return;
 }
 let possible=[],special=[];
 for(let i=0;i<row.length;i++)for(let j=i+1;j<row.length;j++){
   if(!legal(i,j))continue;
   const steps=cascade(row,i,j);
   possible.push(steps);
   if(row[i]!==row[j])special.push(steps);
 }
 // 優先示範劍技，若同色起手能連得更長，仍會提示最長解。
 possible.sort((a,b)=>b.length-a.length||Number(special.includes(b))-Number(special.includes(a))||b.flat().length-a.flat().length);
 demoPair=possible[0]?.[0]??[];chosen=-1;markTrial();
}
async function tryAction(a,b){
 if(busy||done||!legal(a,b))return;
 const token=++roundID,id=trialId,active=trainingSkill();
 const replay=reviewedOpening();
 const exact=!active&&replay&&id===replay.weapon&&replay.pair.includes(a)&&replay.pair.includes(b);
 const allSteps=cascade(row,a,b);
 const steps=exact?allSteps.slice(0,replay.hits.length):allSteps;
 const move=exact?replay:active?resolveMove(row,steps,true):replay
   ?replayOpening(replay,row,steps)
   :elementMove(waveDamage(data[save.target]),resolveMove(row,steps));
 const label=active?skills[id].name:row[a]===row[b]?'同色配對':swords[id].art;
 const result=$('trialResult');
 chosen=-1;demoPair=[];markTrial();busy=true;hand.inert=true;$('clue').disabled=true;
 $('trialHint').textContent=label+'　'+steps[0].map(i=>symbols[row[i]]).join(' ＋ ');
 if(active&&b!==undefined)skillFlash(id,[hand.children[a],hand.children[b]]);
 if(!active&&row[a]!==row[b])swordFlash(id,[hand.children[a],hand.children[b]]);
 let dmg=0,removed=0;
 for(const [k,batch] of steps.entries()){
  const hit=move.hits[k];dmg+=hit.points;removed+=hit.count;
  if(k===steps.length-1)dmg+=move.fixed??0;
  const tiles=batch.map(i=>hand.querySelector('[data-at="'+i+'"]'));
  const ms=reduce.matches?35:Math.max(135,240-15*k);
  if(!reduce.matches)for(const tile of tiles){
    tile.animate([{filter:'brightness(1.2)'},{filter:'brightness(2)',transform:'scale(1.11)',offset:.38},{transform:'scale(.25)',opacity:0}],{duration:ms,fill:'forwards'})
  }
  result.innerHTML='<b>'+(hit.cut?'第一刀':hit.depth+' 連')+'</b><span>消掉 '+removed+' 張</span><span>'+dmg+' 點</span>';
  await pause(ms);
  if(token!==roundID)return;
  const keep=Array.from(hand.querySelectorAll('.card')).filter(el=>!tiles.includes(el));
  const boxes=keep.map(el=>el.getBoundingClientRect());
  for(const tile of tiles){tile.remove();const slot=document.createElement('span');slot.className='empty';hand.append(slot)}
  if(!reduce.matches)keep.forEach((el,i)=>{
    const r=el.getBoundingClientRect(),old=boxes[i];
    el.animate([{transform:'translate('+(old.left-r.left)+'px,'+(old.top-r.top)+'px)'},{transform:'none'}],{duration:150,easing:'ease-out'})
  });
  await pause(reduce.matches?18:172);
  if(token!==roundID)return;
 }
 const last=bestOnHand[id],chain=move.hits.at(-1).depth;
 if(!last||chain>last.chain||chain===last.chain&&move.power>last.power)bestOnHand[id]={chain,power:move.power};
 showScores();busy=false;done=true;
 $('trialHint').textContent=label+(active?'　換招可再試同一手':'　換劍可再試同一手');
 $('resetHand').focus({preventScroll:true});
}
function tapCard(i){
 if(busy||done||frozen(i))return;
 if(singleCut()){void tryAction(i);return}
 if(legal(chosen,i)){void tryAction(chosen,i);return}
 chosen=i===chosen?-1:i;demoPair=[];markTrial()
}
function atTrial(e){
 const tile=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-at]');
 return tile&&hand.contains(tile)?Number(tile.dataset.at):-1
}
hand.addEventListener('pointerdown',e=>{
 if(busy||done||gesture||e.button!==0)return;
 const i=atTrial(e);if(i<0||frozen(i))return;
 gesture={id:e.pointerId,from:i,old:chosen,x:e.clientX,y:e.clientY,drag:false};hand.setPointerCapture(e.pointerId)
});
hand.addEventListener('pointermove',e=>{
 const g=gesture;
 if(!g||g.id!==e.pointerId||(!g.drag&&Math.hypot(g.x-e.clientX,g.y-e.clientY)<7))return;
 g.drag=true;if(singleCut())return;
 chosen=g.from;demoPair=[];markTrial(atTrial(e))
});
hand.addEventListener('pointerup',e=>{
 const g=gesture;if(!g||g.id!==e.pointerId)return;
 const dest=atTrial(e);gesture=null;chosen=g.old;
 if(g.drag&&legal(g.from,dest)){void tryAction(g.from,dest);return}
 if(!g.drag&&dest===g.from){tapCard(dest);return}
 markTrial();
});
for(const ev of ['pointercancel','lostpointercapture'])hand.addEventListener(ev,e=>{
 if(gesture&&gesture.id===e.pointerId){chosen=gesture.old;gesture=null;markTrial()}
});
hand.addEventListener('click',e=>{const tile=e.target.closest('[data-at]');if(tile&&e.detail===0)tapCard(+tile.dataset.at)});
rack.onclick=e=>{const btn=e.target.closest('button[data-trial]');if(btn){trialId=btn.dataset.trial;resetTrial()}};
$('clue').onclick=clue;
$('resetHand').onclick=resetTrial;
$('newHand').onclick=()=>switchHand(deal(20));
$('firstHand').onclick=()=>switchHand(sampleHand);
$('lastHand').onclick=()=>switchHand(lastHunt.opening.row);
$('back').onclick=()=>dojo.close();
dojo.addEventListener('close',()=>{roundID++;gesture=null;hand.replaceChildren()});
setupSaveTransfer({
 snapshot,replaceProgress,available:keys,
 accepted(){
  seat=0;piece=save.target;lesson=save.skill;lastHunt=null;fromReport=false;
  showSaveState(true);show('quests');tell('進度已匯入');
 }
});
write();render();
