import './battle.css';
import { chooseCpuMove } from './cpu';
import { cpuStyleFor, cpuStyles, seatCpuStyles } from './cpu-styles';
import { passiveFor, passiveName } from './passives';
import { blessingAfter, frostAfter, healthLimit, openingCharge } from './guard-passives';
import { affinityText, elementHit } from './damage';
import { allyChargeGain, attackPercent, handAttackBonus } from './attack-passives';
import { elements } from './roster';
import { commissions } from './commissions';
import {
  applyHit, attackDamage, bonusAt, bossHealing, canPair, completePair, counterSeat, formAt, formHP,
  handColors, pairChoices, planTurn, selectable, settleEncounter, spellAt, takePending
} from './encounter';
import { baseDefense, startHuntWave } from './wave';
import { attackPath } from './attack-path';
import { thunder, partition, skillName, swords, cascade, deal } from './rules';
import { waveStreams } from '../online/shared-random';
import { maxCharge } from './balance';
import {
  absorbDark, activeReady, chargeAfter, drainThreshold, followUp, handMove, heroes, iceCounter, iceShield,
  outside, outsideDamage, partyFor, payHealth, rageCost, selectFlames, selectThunder, surgeAllowed, thunderTargets, wantsFlames, wantsRage
} from './heroes';
import { portraits } from './portraits';
import { swordFlash } from './sword-flash';
import { isHuntEffects, storedBattlePreferences, storeBattlePreferences } from './progress-settings';

// 首領專屬演出樣式只送給戰鬥頁，和各自的場景一起獨立維護。
import.meta.glob('./bosses/*/stage.css', { eager: true });

const $=id=>document.getElementById(id);
const simulation=import.meta.env.MODE==='hunt-simulation'?globalThis.__starshoreHuntSimulation:null;
const symbols=[...elements], glow=['#ff8861','#54e4ff','#ffd45d','#db8aff'];

// 討伐參數只在港口與當前戰鬥之間傳遞，重新整理不會重領報酬。
const settings = new URLSearchParams(window.frameElement?.dataset.options);
const crew=[1,2,3,4].includes(Number(settings.get('crew')))?Number(settings.get('crew')):3;
const wardBonus=3;
// 連線共鬥：每個人跑同一份戰鬥程式，房主替指令排順序，大家依同一個順序套用。
const online=settings.get('online')==='1';
const onlineSeat=Number(settings.get('seat')),onlineHost=settings.get('host')==='1';
const onlineSeed=Number(settings.get('seed'))>>>0;
// 斷線重連的玩家：不從第一波開始，等房主補給目前這一波的戰況再接上。
const onlineRestore=online&&settings.get('restore')==='1';
// 房間暫停（有人斷線或恢復倒數）：不收本機操作，房主也不收指令。
let onlinePaused=false;
// 連線時每一席的玩家 ID、顏色與 AI 代理狀態，由房間頁提供；中途換人接手時會再送一次。
let onlineTags=online?JSON.parse(settings.get('seats')??'[]'):[];
if(online)document.documentElement.dataset.online='';
// 玩家 ID 是別人輸入的文字，放進 HTML 前要跳脫。
const plain=text=>String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const stage=$('stage'),call=$('callout');
const enemy=commissions.get(settings.get('boss')??commissions.ids[0]);
if(!enemy){
  document.body.textContent='這份委託尚未開放，請回港重新選擇。';
  throw Error('找不到對應的討伐委託');
}
const battle=enemy.battle,enemyId=enemy.id,isCrab=enemyId==='crab',isDragon=enemyId==='dragon';
const healthAtForm=form=>formHP(form,crew,enemyId);
const currentForm=()=>formAt(boss,crew,enemyId);
const dragonHP=healthAtForm(0);
symbols.push(enemy.fifth);glow.push('#60ffd4');
if(isCrab||isDragon)$('ic4').querySelector(isCrab?'.dragonMark':'.crabMark').remove();
else $('ic4').innerHTML='<text fill="currentColor" text-anchor="middle" x="20" y="36" font-size="37" font-weight="900">'+enemy.fifth+'</text>';
const fifthName='「'+symbols[4]+'」';
const lastForm=enemy.forms.length-1;
const usesFifth=spell=>spell.form===lastForm;
const avatar=$('beastBody');
const limb=()=>isCrab?$('crabRight'):isDragon?$('wingR'):avatar.querySelector('.limb')||avatar;
stage.style.setProperty('--aura',enemy.stage?.color??'#9ff');
document.documentElement.dataset.boss=enemyId;
const weapons=settings.get('weapons')?.split(',')??[];
const passives=settings.get('passives')?.split(',')??[];
const configuredStyles=settings.get('cpuStyles')?.split(',');
const drivers=seatCpuStyles(configuredStyles);
if(simulation?.autoLead)drivers[0]=cpuStyleFor(configuredStyles?.[0]);
const party=partyFor(settings.get('party')?.split(','));
$('cargoName').textContent=enemy.name;
let paid=0,settled=false,flawless=true,teamHit=0;
let bestOpening = null;
const material=enemy.ore;
const renderCargo=()=>{$('cargo').textContent=material+' '+paid+'/3'+(settled?' ＋核心':'')};
renderCargo();
function notifyPort(event){
  if (parent === window) {
    if (event === 'finish') location.replace('./index.html');
    return;
  }
  const message={event,id:settings.get('id'),boss:enemyId,
    manual:peers.filter(p=>!p.auto).map(p=>p.id+1).join('')};
  if(event!=='control')Object.assign(message,{paid,won:settled,peak:best,wave,flawless,
    opening: event === 'finish' ? bestOpening : null,
    skip:skippedFinal(),sound,dead:players.some(p=>p.health<=0)});
  if(event==='finish'){
    message.life=boss;message.total=total;message.teamHit=teamHit;
    message.rows=players.map(p=>({
      hero:p.hero,weapon:p.weapon,passive:p.passive,auto:p.auto,cpuStyle:p.cpuStyle,
      power:p.power,health:p.health,remaining:p.row.length,defense:p.defense,charge:p.charge,counter:p.counter,
      pursuit:p.moves.reduce((points,move)=>points+(move.followUp?.points??0),0),
      fixed:p.moves.reduce((points,move)=>points+(move.fixed??0)+(move.followUp?.fixed??0),0),
      loss:p.loss,specialLoss:p.extraLoss,roar:roarLoss,
      encounter:battle.lane?.(encounter,p.id),
    }));
  }
  parent.postMessage(message,'*');
}
stage.setAttribute('aria-label',enemy.name+'討伐戰');
if(online&&!onlineHost)$('retry').title='只有房主能重試這一波'
if(online)$('training').hidden=true
$('bossLife').setAttribute('aria-label',enemy.name+'生命');
$('rival').setAttribute('aria-label',enemy.name+'牌陣');
$('bookTitle').textContent=enemy.name+'・共鬥規則';
$('book').title='共鬥規則與設定・可關閉自動追擊';
$('gridTitle').textContent=enemy.name+'牌陣';
$('foeTag').textContent=enemy.short+'牌陣';
$('expandGrid').title='放大'+enemy.short+'牌陣';
$('expandGrid').setAttribute('aria-label',$('expandGrid').title);
const narrowMode=matchMedia('(max-width:600px)');
function updateButtons(){
  for(const [id,full,small] of [['book','共鬥規則','規則'],['retry','重試這波','重試']]){
    $(id).textContent=id==='retry'&&online&&!onlineHost?'等待房主':narrowMode.matches?small:full;
    $(id).setAttribute('aria-label',full);
  }
}
narrowMode.addEventListener('change',updateButtons);updateButtons();

let wave,boss,huntWave,action,encounter,phase='busy',total=0,brokenBy='',roarLoss=0,aid=true,best=0;
let audio,sound=settings.get('mute')!=='1',ending=false;
document.documentElement.dataset.crew=crew;
const playerColors=['#85fff0','#d6bfff','#ffca8e','#a7ed97'];
const poses={
  1:[[40,52,.92]],
  2:[[93,54,.87],[-52,44,.77]],
  3:[[104,61,.81],[-60,76,.73],[50,28,.64]],
  4:[[134,79,.78],[-10,83,.72],[-64,40,.60],[78,34,.60]]
};
for(let i=0;i<4;i++){
  if(i>=crew){
    $('lane'+i).remove();$('avatar'+i).remove();$('meter'+i).remove();
  }else{
    const [x,y,k]=poses[crew][i];
    $('avatar'+i).setAttribute('transform','translate('+x+' '+y+') scale('+k+')');
  }
}
const players=Array.from({length:crew},(_,id)=>{
  const pane=$('lane'+id),get=cls=>pane.querySelector('.'+cls);
  const hero=party[id],spec=heroes[hero],name=(id+1)+'P';
  const profile=name+' '+spec.name+'・'+spec.job+'（'+(hero==='chidori'?'電／雷牌':symbols[spec.element])+'）';
  $('avatar'+id).firstElementChild.innerHTML=portraits[hero];
  pane.setAttribute('aria-label',profile+' 手牌');
  const weapon=Object.hasOwn(swords,weapons[id])?weapons[id]:'basic';
  if(weapon!=='basic'){
    pane.dataset.skin=weapon;
    pane.style.setProperty('--silk',swords[weapon].color);
    if(id===0)document.documentElement.dataset.skin=weapon;
  }
  get('who').title=profile+'・'+swords[weapon].name+'・'+swords[weapon].rule+
    (id&&!online?'・'+cpuStyles[drivers[id]]+'作戰・切換手動或電腦':'');
  get('active').dataset.hero=hero;
  get('active').title=spec.active+'・'+spec.activeEffect+(online?id===onlineSeat?'（快捷鍵 1）':'':'（快捷鍵 '+(id+1)+'）');
  get('passive').textContent=spec.passive;
  get('passive').title=spec.passiveEffect;
  const passive=passiveFor(passives[id])?.id??null;
  return {id,name,hero,weapon,passive,profile,pane,get,cpuStyle:drivers[id],hand:get('palm'),path:document.querySelectorAll('#link path')[id],
    auto:(id>0||simulation?.autoLead===true)&&!settings.get('manual')?.includes(String(id+1)),timer:0,
    health:healthLimit(passive),charge:openingCharge(passive),ward:true,aim:'',gesture:null,state:'waiting',row:[],moves:[],playing:0,show:Promise.resolve()};
});
const peers=players.slice(1);
const scheduledSeats=simulation?.autoLead?players:peers;
// 第一列是自己操作的席位。只搬畫面上的順序，席位編號（指令、血量、元素 id）都不變。
const lead=online?players[onlineSeat]:players[0];
lead.pane.classList.add('lead');
if(online){
  if(lead.id>0){
    $('lane0').before(lead.pane);
    $('meter0').before($('meter'+lead.id));
  }
  for(const p of players){
    const job=document.createElement('b'),line=document.createElement('div');
    job.className='job';job.textContent=heroes[p.hero].name;
    // 直向手機把 ID、被動與訊息放在第二行，第一行留給按鈕；其他畫面攤平成同一行。
    line.className='tagline';line.append(...['who','passive','message','danger'].map(p.get));
    p.pane.querySelector('.lanehead').prepend(job);
    p.pane.querySelector('.lanehead').append(line);
  }
  dressSeats();
  $('crewRule').textContent='每個人操作自己那一排，自己的手牌和血條固定排在最前面，隊友依席位順序排在後面。名牌顏色是各人在房間裡選的顏色，標著 AI 的席位暫時由電腦代打。';
  $('keysRule').textContent='用 A、D 或 ←、→ 移動，空白鍵或 Enter 選牌。Esc 取消選取。按數字鍵 1 施放自己的主動技，也可用 Tab 選到技能按鈕，按空白鍵或 Enter 出招。';
}
// 把玩家 ID 與顏色套到手牌列、血條與特效。
function dressSeats(){
  for(const p of players){
    const tag=onlineTags[p.id];
    if(!tag)continue;
    const spec=heroes[p.hero],meter=$('meter'+p.id),who=p.get('who');
    p.name=tag.name;
    p.profile=p.name+' '+spec.name+'・'+spec.job+'（'+(p.hero==='chidori'?'電／雷牌':symbols[spec.element])+'）';
    p.pane.setAttribute('aria-label',p.profile+' 手牌');
    p.hand.setAttribute('aria-label',p.name+' 配對手牌');
    who.textContent=p.name;
    if(tag.ai)who.append(Object.assign(document.createElement('small'),{textContent:'AI'}));
    who.title=p.profile+(tag.ai?'・AI 代理中':'')+'・'+swords[p.weapon].name+'・'+swords[p.weapon].rule;
    meter.firstChild.data=p.name;
    for(const el of [p.pane,meter]){
      el.classList.remove(...Array.from(el.classList).filter(name=>/^c\d+$/.test(name)));
      el.classList.add('c'+tag.color);
    }
    playerColors[p.id]=getComputedStyle(p.pane).getPropertyValue('--bright').trim();
    document.documentElement.style.setProperty('--seat'+p.id,playerColors[p.id]);
    p.path.style.stroke=playerColors[p.id];
  }
}

const required=Math.min(2,crew);
let moonBannerUntil=0;
const landed=new Map();
const named=()=>[...landed.keys()].map(id=>players[id].name).join('＋');
const moonHint=()=>required===1?'一人 4 連或追擊即可破月':landed.size>0?named()+' 已打裂，換人 4 連或追擊':'兩人各自 4 連或追擊，打碎月亮';
function resetMoon(dom=true){
  landed.clear();moonBannerUntil=0;
  if(!dom)return;
  stage.classList.remove('cracked');
  for(const p of players)$('meter'+p.id).removeAttribute('data-landed');
  for(const el of [$('moonBurst'),$('moonTrail'),$('moonCore'),$('moonShards'),...$('moonShards').children]){
    for(const a of el.getAnimations())a.cancel();
  }
}
// 血量決定招式。牌陣取出牌前才判斷強化，補抽不能觸發強化。
const forms=enemy.forms,roman=['Ⅰ','Ⅱ','Ⅲ','Ⅳ'];
const tiers=[40*crew,70*crew];

$('bossLife').style.setProperty('--last',100*healthAtForm(lastForm)/dragonHP+'%');
$('bossLife').style.setProperty('--bars',[1,2,3].map(i=>{
  const x=100*healthAtForm(i)/dragonHP+'%';
  return 'linear-gradient(to right,transparent calc('+x+' - 1px),#211732 calc('+x+' - 1px) calc('+x+' + 1px),transparent calc('+x+' + 1px))';
}).join(','));
const nextSpell=()=>spellAt(enemyId,currentForm(),crew,dragonCards.length);
const labelFor=spell=>roman[spell.form]+' '+forms[spell.form];
const bonusText=s=>s.bonus?'（含追加 '+s.bonus+' 張）':'';
const forecast=s=>s.title+'　每人 '+s.size+' 張'+bonusText(s);
const mechanicForecast=()=>battle.forecast?.(encounter,nextSpell().form)??'';
function setForm(i){
  stage.dataset.form=i;
  if(simulation?.headless)return;
  $('scene').setAttribute('aria-label',enemy.place+'・'+enemy.name+'・'+roman[i]+' '+forms[i]+'・'+enemy.moves[i].title+'・全隊');
  $('habitat').innerHTML=enemy.stage?.background(i,wave)??'';
  avatar.innerHTML=enemy.stage?.body(i)??enemy.portrait;
  $('formName').textContent=roman[i]+' '+forms[i];
  $('bossLife').title=enemy.name+'　'+forms[i]+'　'+(i===lastForm?'終階加入'+fifthName+'牌':'波末剩 '+healthAtForm(i+1)+' 血以下時換階');
}
function paintCharge(count,casting=false){
  const extra=bonusAt(count,crew),limit=tiers[1],rail=$('chargeRail');
  const stopped=!casting&&phase==='end'&&(!boss||players.some(p=>!p.health));
  rail.dataset.extra=extra;
  $('chargeFill').style.width=Math.min(100,100*count/limit)+'%';
  for(let i=0;i<2;i++)$('step'+i).classList.toggle('on',count>=tiers[i]);
  const effect=extra?'每人追加 '+extra+' 張牌':'沒有追加牌';
  rail.title=count+' 張牌，'+effect+(extra<4?'。再 '+(tiers[extra/2]-count)+' 張升級':'，已滿階');
  rail.setAttribute('aria-label',rail.title);
  if(!casting)$('rivalNote').textContent=stopped?'戰鬥結束':extra?'下招 ＋'+extra+' 張':'差 '+(tiers[0]-count)+' 張強化';
}
function evolve(){
  const next=nextSpell();
  if(next.form===action.form)return;
  setForm(next.form);
  const dragon=avatar;
  animate(dragon,[{filter:'brightness(1.07)'},{filter:'brightness(2.3) drop-shadow(0 0 16px #ffefbe)',offset:.37},{filter:'brightness(1)'}],705);
  castTween($('ascendFX'),[{transform:'scale(.15)',opacity:0},{opacity:.9,offset:.24},{transform:'scale(1.35)',opacity:0}],790);
  castTween(limb(),[{transform:'rotate(10deg)'},{transform:'rotate(-22deg)',offset:.42},{transform:'none'}],670);
  const box=stage.getBoundingClientRect();
  sparks(box.x+box.width*.74,box.y+box.height*.59,['#8affdc','#83ebff','#db98ff','#ffac57'][next.form],22);
  [165,247,330,494].forEach((f,j)=>note(f,.36,.045,j*.068,'triangle',f*1.15));
  const jump=next.form-action.form;
  const line=usesFifth(next)?'下一波加入'+fifthName+'牌':'下一波每人 '+next.size+' 張';
  banner(jump>1?enemy.short+'連跳 '+jump+' 階':enemy.short+'換階',line,true);
}
function setupHunt(){
  for(const b of $('demos').querySelectorAll('button')){
    const spell=patterns[+b.dataset.demo];b.textContent=spell.short;
    b.setAttribute('aria-label','試看'+spell.title);
  }
  $('ruleIntro').textContent='前三階只有火、冰、雷、暗。血條上的綠線是第四階門檻（'+healthAtForm(lastForm)+' 血）。跨線後，這一波還能繼續出招。全隊收招前擊倒'+enemy.short+'，就能跳過第四階。';
  $('suitRule').textContent='只有第四階出招時，每張發出的牌才有 20% 機會變成綠色的'+fifthName+'牌，發牌總數不變。'+fifthName+'牌照常配對、連消，也能搭配引雷。';
  $('thresholdRule').textContent=crew+' 人局存滿 '+tiers[0]+' 張，每人追加 2 張牌。滿 '+tiers[1]+' 張改為追加 4 張。換人數會依比例調整門檻。';
  $('training').onclick=()=>{
    if(now()||online)return;
    if(phase==='end'&&(!boss||players.some(p=>!p.health)))return notifyPort('finish');
    $('lab').showModal();scheduleAI();
  };
  $('stay').onclick=()=>$('lab').close();
  $('leave').onclick=()=>notifyPort('finish');
}
function burstMoon(){
  if(motion.matches)return;
  const el=$('moonShards');
  el.replaceChildren();
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const shard=document.createElementNS('http://www.w3.org/2000/svg','path');
    shard.setAttribute('d',i%2?'M563 201L576 196L572 211Z':'M563 200L581 197L584 208L572 213Z');
    shard.setAttribute('fill',['#fff7d9','var(--first)','#ffd288','var(--second)'][i%4]);
    el.append(shard);
    const radius=70+(i*31)%74;
    castTween(shard,[{transform:'rotate('+a+'rad) scale(.18)'},{transform:'translate('+Math.cos(a)*radius+'px,'+Math.sin(a)*radius+'px) rotate('+(a+2.8)+'rad) scale(.65)'}],570);
  }
  castTween(el,[{opacity:0},{opacity:1,offset:.13},{opacity:.87,offset:.6},{opacity:0}],570);
  castTween($('moonBurst'),[{transform:'scale(.25)',opacity:0},{transform:'scale(.98)',opacity:1,offset:.35},{transform:'scale(1.56)',opacity:0}],545);
}
// 規則：登記這一席已經命中月亮。滿足破月人數就打斷咆哮。傳回給畫面的描述。
function breakRule(p,reason){
  if(!raging()||landed.has(p.id))return null;
  landed.set(p.id,reason);
  const by=named(),size=landed.size;
  if(size>=required){
    brokenBy=by;
    return {kind:'break',by,size};
  }
  return {kind:'crack',by,size};
}
async function breakView(p,result){
  if(!result)return;
  $('meter'+p.id).setAttribute('data-landed','');
  stage.style.setProperty(result.size===1?'--first':'--second',playerColors[p.id]);
  if(result.kind==='break'){
    if(required===1)stage.style.setProperty('--second',playerColors[p.id]);
    return roarBroken(result.by);
  }
  stage.classList.add('cracked');
  showIntent();
  $('tip').textContent=moonHint();
  banner(p.name+' 裂月','換隊友接招',true,340);
  castTween($('moonTrail'),[{strokeDashoffset:215,opacity:0},{strokeDashoffset:0,opacity:1,offset:.34},{strokeDashoffset:-215,opacity:0}],375);
  castTween($('moonCore'),[{transform:'scale(.8)'},{transform:'scale(1.34) rotate(-6deg)',offset:.38},{transform:'none'}],355);
  [495,740,988].forEach((x,i)=>note(x,.25,.05,i*.042,'triangle',x*.88));
  const r=stage.getBoundingClientRect();
  sparks(r.left+r.width*.563,r.top+r.height*.57,playerColors[p.id],14);
  await wait(motion.matches?30:285);
}
$('sound').textContent=sound?'音效 開':'音效 關';
$('sound').setAttribute('aria-pressed',String(sound));
const autoFollow=$('autoFollow');
const battlePreferences=storedBattlePreferences();
autoFollow.checked=online||battlePreferences.autoFollow;
// 連線時每個人的自動追擊必須一致，固定為開，不能個別改。
if(online)autoFollow.disabled=true;
autoFollow.onchange=()=>{
  if(!storeBattlePreferences({autoFollow:autoFollow.checked}))
    autoFollow.parentElement.querySelector('small').textContent='無法儲存，僅本場有效';
};
const acting=()=>players.some(p=>p.playing>0);
const paused=()=>$('gridDialog').open||$('guidebook').open||$('lab').open;
// 規則上這一席能不能出招，與演出是否播完無關。
const unlocked=p=>phase==='play'&&boss>0&&['free','offer'].includes(p.state);
// 畫面上這一席能不能操作：規則允許，而且上一段演出已播完。
const idle=p=>unlocked(p)&&!p.playing&&!onlinePaused&&(!online||p.id===onlineSeat);
const bot=p=>p.auto;
const changingBlocked=(p,toCPU)=>!!p.gesture||!!p.aim||toCPU&&p.selected>=0;
const updatePartner=()=>{$('partner').disabled=online||peers.some(p=>changingBlocked(p,!peers.some(bot)))};
const raging=()=>action.id==='moon'&&!brokenBy&&boss>0;
const safe=p=>outside(p)===0;
const wardOK=p=>p.ward&&!safe(p)&&(p.left===0||p.left===1&&outside(p)<=wardBonus);
const canPursue=p=>p.left===1&&!p.continuing&&safe(p);
const canFinish=p=>p.state==='offer'||p.state==='free'&&canPursue(p);
const helperFor=p=>players.find(q=>q!==p&&q.state==='ready'&&safe(q));
const pendingAid=()=>players.find(p=>p.aim==='aid');
// 手上無合法對子時也會進入待收招，仍可求援，避免電腦等待一個不能用的援護。
const eligible=p=>aid&&p.state==='offer'&&!safe(p)&&!!helperFor(p);
const canAid=p=>eligible(p)&&(!pendingAid()||p.aim==='aid');
const allowed=p=>index=>selectable(encounter,p.id,index);
const hasThunder=p=>p.row.some((c,i)=>c===thunder&&selectable(encounter,p.id,i));
const readySkill=p=>activeReady(p,dragonCards,allowed(p));
const canCast=p=>unlocked(p)&&!p.gesture&&!p.aim&&readySkill(p);
const tiles=p=>Array.from(p.hand.querySelectorAll('.card'));
const now=()=>phase==='busy'||acting()||players.some(p=>p.gesture);

const badge=c=>'<svg aria-hidden="true" viewBox="0 0 40 44" style="color:'+glow[c]+'"><use href="#ic'+c+'"/></svg>';

const hasSurge=p=>surgeAllowed(p.hero,p.left);
const openingSword=p=>p.left===2?p.weapon:'basic';
const mayPair=(p,a,b)=>!p.aim&&canPair(encounter,p.id,a,b,hasSurge(p),openingSword(p),p.row);
function describeSeats(){
  $('weaponRule').textContent=players.map(p=>{
    const blade=swords[p.weapon];
    return p.name+' '+blade.name+'・'+blade.rule+'。';
  }).join(' ');
  $('activeRule').textContent=players.map(p=>{
    const spec=heroes[p.hero];
    const gear=passiveFor(p.passive);
    return p.profile+'・'+spec.active+'・'+spec.passive+(gear?'　'+passiveName(p.passive)+'・'+gear.effect:'');
  }).join('　／　');
}
describeSeats();
const choices=p=>pairChoices(battle,encounter,p.id,hasSurge(p),openingSword(p));
new ResizeObserver(()=>{
  const scale=stage.clientHeight/stage.clientWidth*1000/350;
  stage.style.setProperty('--stretch',Math.min(1.2,Math.max(.60,scale)));
  stage.style.setProperty('--orb-x',Math.min(scale,1.24));
  stage.style.setProperty('--orb-y',Math.min(1,1.24/scale));
}).observe(stage);
const effects=$('effects');
effects.value=battlePreferences.effects??(matchMedia('(prefers-reduced-motion: reduce)').matches?'simple':'full');
document.documentElement.dataset.effects=effects.value;
effects.onchange=()=>{
  document.documentElement.dataset.effects=effects.value;
  if(isHuntEffects(effects.value)&&!storeBattlePreferences({effects:effects.value}))
    $('effectNote').textContent='無法儲存，僅本場有效';
};
const motion={
  get matches(){return effects.value==='simple'},
  get rate(){return effects.value==='fast'?.42:1}
};
// 連線時，預演被房主的順序推翻會換掉整條時間線，舊的演出在下一次等待時中止。
let epoch=0;
const cancelled=Symbol('cancelled');
const wait=online?ms=>{
  const at=epoch;
  return new Promise(resolve=>setTimeout(resolve,ms*motion.rate)).then(()=>{if(at!==epoch)throw cancelled});
}:ms=>new Promise(resolve=>setTimeout(resolve,ms*motion.rate));

function lightning(el){
  if(simulation?.headless)return;
  const r=el.getBoundingClientRect();
  const bolt=document.createElement('div');
  bolt.className='bolt';
  bolt.style.left=(r.x+r.width/2)+'px';
  bolt.style.top=(r.y+r.height/2)+'px';
  bolt.innerHTML='<svg viewBox="0 0 70 180" width="70" height="180"><path d="M55 0 17 77 42 69 8 129 34 117 35 180 55 95 29 106 65 43 36 56Z" fill="#fffde4" stroke="#ffce4c" stroke-width="2"/></svg>';
  document.body.append(bolt);
  animate(bolt,[{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0)',offset:.4,opacity:1},{opacity:0}],350);
  setTimeout(()=>bolt.remove(),355);
  note(1480,.33,.055,0,'sawtooth',70);
  note(85,.42,.08,.08,'triangle',38);
}

function unlock(){
  if(!sound) return;
  try {
    audio??=new AudioContext();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
  }catch{}
}
function note(frequency,duration=.14,volume=.035,offset=0,type='sine',end=frequency){
  if(!sound||!audio||audio.state!=='running') return;
  const t=audio.currentTime+offset, tone=audio.createOscillator(), gain=audio.createGain();
  tone.type=type;
  tone.frequency.setValueAtTime(frequency,t);
  tone.frequency.exponentialRampToValueAtTime(end,t+duration);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(volume,t+.008);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  tone.connect(gain).connect(audio.destination);
  tone.start(t); tone.stop(t+duration+.02);
}
function hitSound(step){
  const hz=[330,392,494,587,659,784,988,1175,1318,1568,1976][step];
  note(hz,.28,.064,0,'triangle');
  note(hz*1.5,.31,.03,.035);
  note(145,.2,.08,0,'sine',40);
  if(step>2) note(hz*2,.28,.02,.075);
}
function animate(node,frames,duration){
  if(!motion.matches) node.animate(frames,{duration:duration*motion.rate,easing:'ease-out'});
}
function sparks(x,y,color,n=9){
  if(motion.matches) return;
  for(let i=0;i<n;i++){
    const dot=document.createElement('i');
    dot.className='spark';
    dot.style.cssText='left:'+x+'px;top:'+y+'px;color:'+color;
    document.body.append(dot);
    const r=.3+.7*((i*37+n*13)%101)/100, a=i*2*Math.PI/n, dx=70*r*Math.cos(a), dy=65*r*Math.sin(a);
    dot.animate([{transform:'scale(1.4) rotate(45deg)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.1) rotate(165deg)',opacity:0}],
      {duration:260+150*r,easing:'ease-out'}).finished.then(()=>dot.remove());
  }
}
function strike(k,color,points,parts=null,seat=0,fixed=0){
  if(simulation?.headless)return;
  if(k===4){
    const surge=document.createElement('div');
    surge.className='slash surge';
    surge.innerHTML='<i></i><i></i><i></i>';
    stage.append(surge);
    animate(surge,[{transform:'translateX(-20%) scale(.72)',opacity:.3},{opacity:1,offset:.4},{transform:'translateX(9%) scale(1.15)',opacity:0}],330);
    setTimeout(()=>surge.remove(),330*motion.rate);
  }
  const heavy=k>=3, sign=k%2?1:-1;
  const streak=document.createElement('div');
  streak.className='slash';
  streak.style.color=color;
  streak.style.filter='drop-shadow(0 0 9px '+color+')';
  streak.innerHTML='<i style="transform:rotate('+sign*23+'deg)"></i>'+(heavy?'<i style="transform:rotate('+(-sign*19)+'deg)"></i>':'');
  if(k===2) {
    streak.innerHTML+='<i style="transform:rotate('+(-sign*20)+'deg)"></i>';
  }
  stage.append(streak);
  animate(streak,[{transform:'translateX(-16%)',opacity:.3},{opacity:1,offset:.36},{transform:'translateX(6%)',opacity:0}],230);
  setTimeout(()=>streak.remove(),230*motion.rate);
  const pop=document.createElement('b');
  pop.className=seat?'number partner':'number';
  if(seat){pop.style.setProperty('--left',['','76%','64%','84%'][seat]);pop.style.setProperty('--top',['','71%','56%','44%'][seat])}
  if(parts){
    const entries=parts.map((value,i)=>value?'<span>'+badge(i)+'−'+value+'</span>':'').filter(Boolean);
    if(fixed)entries.push('<span>固定−'+fixed+'</span>');
    pop.classList.toggle('mixed',entries.length>1);
    pop.innerHTML=entries.join('');
  }else pop.textContent='−'+points;
  stage.append(pop);
  animate(pop,[{transform:'translateY(0) scale(1.15)'},{transform:'translateY(-96%) scale(.87)',opacity:0}],365);
  setTimeout(()=>pop.remove(),365*motion.rate);
  animate(avatar,[{transform:'translate(0)'},{transform:'translate('+(heavy?24:12)+'px,-3px)',filter:'brightness(1.8)'},{transform:'translate(0)'}],245);
  animate(stage.querySelector(seat?'#hero'+(seat+1):'.hero'),[{transform:'translate(0)'},{transform:'translate('+(heavy?114:72)+'px,0)'},{transform:'translate(0)'}],220);
  if(heavy&&!players[seat].auto) animate(stage,[{transform:'translateX(-3px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],165);
  const r=stage.getBoundingClientRect();
  sparks(r.x+r.width*.66,r.y+r.height*.52,color,heavy?20:9);
  hitSound(k);
}
function banner(title,line,big=false,hold=0) {
  if(hold)moonBannerUntil=performance.now()+(motion.matches?30:hold);
  else if(phase==='play'&&performance.now()<moonBannerUntil)return;
  call.classList.toggle('big',big);
  call.firstElementChild.textContent=title;
  call.lastElementChild.textContent=line;
  animate(call.firstElementChild,[{transform:'scale(1.24)'},{transform:'scale(1)'}],185);
}

function popRing(x,y,color,width){
  if(motion.matches)return;
  const el=document.createElement('div');
  el.className='snapRing';
  Object.assign(el.style,{width:width+'px',height:width+'px',color,left:(x-width/2)+'px',top:(y-width/2)+'px'});
  document.body.append(el);
  el.animate([{transform:'scale(.14) rotate(0deg)',opacity:.98},{opacity:.88,offset:.26},{transform:'scale(1.23) rotate(36deg)',opacity:0}],{duration:290,easing:'ease-out'}).finished.then(()=>el.remove());
}
// 只聚合同一段中、同一排、彼此相鄰的同色牌。跨行與遠端配對在各自原位消除。
async function collapse(els,hit){
  const ms=motion.matches?60:Math.max(83,148-hit.depth*10);
  if(simulation?.headless)return wait(ms);
  const groups=[];
  for(const el of els){
    const r=el.getBoundingClientRect();
    const part={el,x:r.left+r.width/2,y:r.top+r.height/2,width:r.width,color:+el.dataset.c,index:+el.dataset.i};
    const last=groups.at(-1)?.at(-1);
    if(!last||last.index+1!==part.index||last.color!==part.color||Math.abs(last.y-part.y)>r.height*.6)groups.push([]);
    groups.at(-1).push(part);
  }
  for(const cluster of groups){
    const x=(cluster[0].x+cluster.at(-1).x)/2;
    for(const card of cluster){
      card.el.classList.remove('join');card.el.classList.add('hit');
      if(!motion.matches)card.el.animate([
        {transform:'scale(1)',opacity:1},
        {transform:'translateY(-4px) scale(1.05)',offset:.35},
        {transform:'translateX('+(x-card.x)+'px) scale(.34)',opacity:.2}
      ],{duration:ms*motion.rate,easing:'cubic-bezier(.5,0,.86,.48)',fill:'forwards'});
    }
  }
  await wait(ms);
  for(const cluster of groups){
    const {x,y,color,width}=cluster[0], cx=(x+cluster.at(-1).x)/2;
    popRing(cx,y,glow[color],Math.max(32,width*1.2));
    sparks(cx,y,glow[color],Math.min(16,6+cluster.length+hit.depth));
  }
}

const patterns=enemy.moves.map((_,form)=>spellAt(enemyId,form,crew,0));
let dragonCards=[],watching=false,skipTurn=false,stopBeat=null;
setupHunt();


function drawRival(colors,added=0){
  if(simulation?.headless)return;
  const rack=$('rivalCards'),rows=Math.max(6,Math.ceil(colors.length/10));
  rack.style.setProperty('--rows',rows);
  rack.classList.toggle('dense',rows>8);
  rack.classList.toggle('tiny',rows>14);
  rack.classList.toggle('packed',rows>24&&rack.clientHeight<rows*5);
  rack.innerHTML=Array.from({length:rows*10},(_,i)=>{
    const c=colors[i];
    const status=added?(i<colors.length-added?'old':'new'):'';
    return c===undefined?'<i></i>':'<i class="'+status+'" data-suit="'+c+'"><svg viewBox="0 0 40 44"><use href="#ic'+c+'"/></svg></i>';
  }).join('');
  rack.setAttribute('aria-label',enemy.name+'牌陣，共 '+colors.length+' 張，每排 10 張。');
  $('rivalCount').textContent=colors.length+' 張';
}
// 每種招式使用牌陣上不同的區域。傳給玩家的牌在他們動手前就已確定。
function seaAttack(spell,part){
  const left=$('crabLeft'),right=$('crabRight');
  const claw=spell.id==='pincer',both=spell.id==='breaker';
  if(part===0||!claw)castTween(left,[{transform:'none'},{transform:'rotate(31deg) translate(-5px,2px)',offset:.38},{transform:'rotate(-20deg) translate(-33px,6px)',offset:.57},{transform:'none'}],650);
  if(part===1||!claw)castTween(right,[{transform:'none'},{transform:'rotate(-24deg)',offset:.36},{transform:'rotate(32deg) translate(-15px,9px)',offset:.58},{transform:'none'}],650);
  castTween(avatar,[{transform:'none'},{transform:'translateY(-13px)',offset:.26},{transform:'translateY(6px)',offset:.58},{transform:'none'}],635);
  note(claw?196:147,.39,.075,.18,'triangle',48);
  const fx=magicSvg(spell.id==='eddy'?
    '<g fill="none" stroke="#d9ffff" stroke-linecap="round"><path d="M0 140Q0 10 210 10T391 149Q375 281 184 250T78 87Q216 -5 293 118T184 210Q132 167 195 117L223 148" stroke-width="8"/><ellipse cx="200" cy="150" rx="146" ry="112" stroke="#59d9f1" stroke-width="11" stroke-dasharray="77 40"/></g>':
    claw?'<path d="M0 0Q153 10 260 165L118 89 169 151 94 133 0 93Z M0 300Q192 277 247 146L151 196 173 157 86 199 0 198Z" fill="#ffa43cbd" stroke="#fff2bf" stroke-width="6"/>':
    '<path d="M-24 148Q36 80 88 132T193 118T311 137T430 99V297H0Z" fill="#24baf8a8" stroke="#e0ffff" stroke-width="10"/><path d="M-20 198Q60 141 118 194T242 175T425 150" fill="none" stroke="#93ffff" stroke-width="7"/>');
  fx.style.transformOrigin='center';
  const mirror=claw&&part?'scaleX(-1) ':'';
  if(both)fx.innerHTML+='<g transform="rotate(180 200 150)">'+fx.innerHTML+'</g>';
  const poses=spell.id==='eddy'?['scale(.15)','scale(.9) rotate(175deg)','scale(1.25) rotate(360deg)']:claw?['translateX(-95%)','translateX(0)','translateX(22%)']:both?['scaleY(2.7)','scaleY(1.25)','scaleY(.12)']:['translateY(82%)','translateY(0)','translateY(-92%)'];
  castTween(fx,poses.map((t,i)=>({transform:mirror+t,opacity:i===1?1:0})),655);
}
// 舊牌在前、新牌在後。移除任意牌位只改留存張數，不倒退抽牌進度。
let scattered=0,burnt=0,oldCount=0;
const liveDraws=()=>dragonCards.length-oldCount;
function scatterImpact(){
  const normal=bonusAt(dragonCards.length+scattered,crew);
  const reduced=normal-bonusAt(dragonCards.length,crew);
  return reduced?'下招追加減少 '+reduced+' 張':'下招追加不變';
}
const rivalChanges=()=>'出招後剩 '+huntWave.plan.left.length+' 張，本波新增 '+huntWave.drawn+' 張'+
  (scattered?'，震碎 '+scattered+' 張，'+scatterImpact():'')+(burnt?'，燒掉 '+burnt+' 張':'');
function scatterRow(p,requested){
  scatterView(p,scatterRule(p,requested));
}
// 規則：震碎首領牌陣前幾張。傳回實際震碎數與牌陣快照。
function scatterRule(p,requested){
  const count=Math.min(requested,dragonCards.length);
  if(!count)return null;
  dragonCards.splice(0,count);oldCount=Math.max(0,oldCount-count);scattered+=count;p.broken+=count;
  return {count,rival:rivalShot()};
}
function scatterView(p,shot){
  if(!shot)return;
  const {count,rival}=shot;
  const rack=$('rivalCards'),fx=$('scatterFx'),root=fx.getBoundingClientRect();
  if(!motion.matches)for(const [i,tile] of [...rack.children].slice(0,count).entries()){
    const r=tile.getBoundingClientRect();
    const shard=document.createElement('i');
    Object.assign(shard.style,{left:r.left-root.left+'px',top:r.top-root.top+'px',width:r.width+'px',height:Math.max(6,r.height)+'px'});
    fx.append(shard);
    shard.animate([{transform:'scale(1.1)',opacity:1},{transform:'translate('+(i-4.5)*9+'px,'+(root.height*(.45+.22*(i%3)))+'px) rotate('+(i%2?170:-152)+'deg) scale(.25)',opacity:0}],{duration:450+i%3*40,easing:'ease-out'}).finished.then(()=>shard.remove());
  }
  drawRival(rival.cards,rival.live);rivalNote();
  const badge=document.createElement('b');
  fx.querySelector('b')?.remove();
  badge.textContent=p.name+' 震碎 '+count+' 張';fx.append(badge);
  animate(badge,[{scale:'1.18'},{scale:'1'}],180);
  setTimeout(()=>badge.remove(),680);
  castTween(avatar,[{transform:'rotate(0)'},{transform:'rotate(6deg) translate(10px,-10px)',offset:.37},{transform:'none'}],305);
  note(680,.19,.042,0,'triangle',258);
}
function zoomGrid(fresh){
  const grid=$('zoomRack');
  const list=fresh?dragonCards.slice(oldCount):dragonCards;
  grid.replaceChildren(...list.map((c,i)=>{
    const tile=document.createElement('i');tile.dataset.suit=c;
    const index=fresh?i+oldCount:i;
    if(huntWave.drawn)tile.className=index<oldCount?'old':'new';
    tile.setAttribute('aria-label','第 '+(i+1)+' 張 '+symbols[c]);
    tile.innerHTML='<svg viewBox="0 0 40 44" aria-hidden="true"><use href="#ic'+c+'"/></svg>';
    return tile;
  }));
  $('zoomAll').setAttribute('aria-pressed',String(!fresh));
  $('zoomNew').setAttribute('aria-pressed',String(fresh));
  $('zoomText').textContent=rivalChanges()+'。'+
    (fresh?'顯示本波新增且仍在牌陣中的 '+liveDraws()+' 張。':'金框是本波新增的牌，目前共 '+dragonCards.length+' 張。');
  if(!fresh&&boss&&players.every(p=>p.health))$('zoomText').textContent+=' 以目前牌量，下一招'+forecast(nextSpell())+'。';
  $('zoomScroll').scrollTop=0;
}
function inspectGrid(){
  if(watching||now()||$('gridDialog').open)return;
  $('zoomAll').textContent='全陣 '+dragonCards.length+' 張';
  $('zoomNew').textContent='新增留存 '+liveDraws()+' 張';
  $('zoomNew').disabled=!liveDraws();
  zoomGrid(false);
  $('gridDialog').showModal();
}
$('zoomAll').onclick=()=>zoomGrid(false);
$('zoomNew').onclick=()=>zoomGrid(true);
$('expandGrid').onclick=inspectGrid;
$('field').onclick=inspectGrid;
$('field').onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();inspectGrid()}
};
function rivalNote(){
  $('training').disabled=now();
  $('expandGrid').disabled=now();
  $('field').setAttribute('aria-disabled',String(phase==='busy'));
  $('field').tabIndex=phase==='busy'?-1:0;
  if(watching)return;
  paintCharge(dragonCards.length);
  for(const b of $('demos').querySelectorAll('button'))b.disabled=now()||players.some(p=>p.aim);
}
function takeCards(count){
  takeView(takeRule(count),count);
}
// 規則：從波初預定的牌堆取牌，傳回新牌從哪個位置開始，以及當下牌陣的快照給畫面用。
function takeRule(count){
  const from=dragonCards.length;
  dragonCards.push(...huntWave.drawCards(count));
  return {from,rival:rivalShot()};
}
const rivalShot=()=>({cards:dragonCards.slice(),live:liveDraws()});
function takeView({from,rival},count){
  if(simulation?.headless)return;
  drawRival(rival.cards,rival.live);rivalNote();
  for(let i=from;i<rival.cards.length;i++){
    const el=$('rivalCards').children[i];
    castTween(el,[{transform:'translateY(-7px) scale(.25)',opacity:.12},{transform:'scale(1.08)',filter:'brightness(2.1)',offset:.62},{transform:'none'}],160,(i-from)*Math.min(13,125/count));
  }
  animate($('rivalCount'),[{transform:'scale(1.2)',color:'#ffed9e'},{transform:'none'}],250);
}
// 最終招式分兩道浪或一次月落，將蓄力、命中與發牌壓在約兩秒。
let castRate=1;
function pauseBeat(ms){
  if(skipTurn)return Promise.resolve();
  return new Promise(resolve=>{
    function done(){clearTimeout(timer);stopBeat=null;resolve()}
    const timer=setTimeout(done,ms*castRate);
    stopBeat=done;
  });
}
$('skipCast').onclick=()=>{
  if(!watching)return;
  skipTurn=true;
  if(stopBeat)stopBeat();
};

function castSound(type){
  if(!sound||!audio||audio.state!=='running')return;
  // 氣流、碎冰和咆哮各自有不同的音色與起伏。
  if(type==='ice')[1175,1568,1976,2349].forEach((f,i)=>note(f,.36,.032,.20+i*.065,'sine',f*.94));
  if(type==='moon'){note(84,.87,.095,0,'triangle',205);note(246,.69,.035,.19,'sine',494)}
  if(type==='break'){note(220,.36,.09,0,'triangle',52);note(784,.32,.055);note(1175,.36,.04,.09)}
  if(type==='wind')note(180,.43,.06,.11,'triangle',54);
  if(type==='roar'){note(140,.65,.093,0,'triangle',39);note(65,.82,.08,.04,'sawtooth',35)}
  const length=type==='break'?.3:type==='roar'?.76:.63;
  const buf=audio.createBuffer(1,Math.ceil(audio.sampleRate*length),audio.sampleRate);
  const samples=buf.getChannelData(0);
  // 音效、飛濺粒子不消耗抽牌與技能亂數。
  let noise=17;
  for(let i=0;i<samples.length;i++){
    noise=Math.imul(noise,1664525)+1013904223|0;
    samples[i]=noise/2147483648;
  }
  const breath=audio.createBufferSource(),tone=audio.createBiquadFilter(),vol=audio.createGain(),t=audio.currentTime;
  breath.buffer=buf;tone.type='bandpass';
  tone.frequency.value=type==='ice'?5400:type==='break'?3000:type==='roar'?650:1200;
  tone.frequency.exponentialRampToValueAtTime(type==='moon'?2400:180,t+length);
  vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(type==='roar'?.23:.13,t+length*.39);
  vol.gain.exponentialRampToValueAtTime(.0001,t+length);
  breath.connect(tone).connect(vol).connect(audio.destination);breath.start();
}
function castTween(node,frames,ms,delay=0){
  if(!motion.matches)node.animate(frames,{duration:ms*castRate,delay:delay*castRate,easing:'cubic-bezier(.3,.08,.18,1)'});
}
function jaws(ms,extent=22){
  castTween($('jaw'),[{transform:'rotate(0)'},{transform:'rotate(-'+extent+'deg)',offset:.25},{transform:'rotate(-'+extent+'deg)',offset:.72},{transform:'rotate(0)'}],ms);
}
function gust(){
  castTween($('wingL'),[{transform:'none'},{transform:'rotate(19deg)',offset:.25},{transform:'rotate(-39deg) scaleX(1.16)',offset:.53},{transform:'none'}],840);
  castTween($('wingR'),[{transform:'none'},{transform:'rotate(-13deg)',offset:.25},{transform:'rotate(52deg) scaleX(.87)',offset:.54},{transform:'none'}],875);
  castTween($('head'),[{transform:'none'},{transform:'rotate(8deg)'},{transform:'rotate(-5deg)'},{transform:'none'}],770);
  castTween(stage.querySelector('.dragon'),[{transform:'none'},{transform:'translate(18px,-9px)',offset:.25},{transform:'translate(-65px,10px) rotate(-5deg)',offset:.5},{transform:'none'}],860);
  castTween($('galeFX'),[{transform:'translate(125px,-48px) scaleX(.34)',opacity:0},{opacity:1,offset:.35},{opacity:1,offset:.60},{transform:'translate(-364px,42px) scaleX(1.24)',opacity:0}],530,180);
}
function breathe(){
  castTween($('head'),[{transform:'none'},{transform:'rotate(19deg) translate(6px,-7px)',offset:.21},{transform:'rotate(-4deg) translate(-14px,1px)',offset:.39},{transform:'translate(-8px,0)',offset:.76},{transform:'none'}],940);
  jaws(900,25);
  castTween($('wingR'),[{transform:'none'},{transform:'rotate(23deg)'},{transform:'none'}],920);
  castTween($('frostFX'),[{transform:'scale(.04,.3)',opacity:.5},{transform:'scale(1,.82)',offset:.28,opacity:1},{transform:'scale(1,1.08)',offset:.62,opacity:.95},{transform:'scale(1.15,1.3)',opacity:0}],665,225);
  $('frostBits').innerHTML=Array.from({length:20},(_,i)=>'<use href="#iceShard" transform="translate('+(120+i*20)+' '+(210+Math.sin(i*13.33)*(110-i*3))+') rotate('+(-72+i%3*8)+') scale('+(i%3*.25+.5)+')"/>').join('');
  castTween($('frostBits'),[{transform:'translate(120px,-12px)'},{transform:'translate(-150px,15px)'}],580,245);
}
function gather(){
  stage.classList.add('charging');
  jaws(790,18);
  castTween($('head'),[{transform:'none'},{transform:'rotate(17deg)',offset:.32},{transform:'none'}],765);
  castTween($('wingL'),[{transform:'none'},{transform:'rotate(11deg)'},{transform:'none'}],800);
  castTween($('wingR'),[{transform:'none'},{transform:'rotate(-13deg)'},{transform:'none'}],800);
  castTween($('chargeFX'),[{transform:'scale(.05)',opacity:0},{transform:'scale(1.32)',opacity:1,offset:.74},{transform:'scale(1)',opacity:1}],780);
}
// 在牌陣上按實際格子位置繪製風路、冰錐或月落。出招特效結束後不會再抽新牌。
function positions(tiles){
  const r=$('field').getBoundingClientRect();
  const cell=tiles.map(el=>el.getBoundingClientRect());
  const l=Math.min(...cell.map(c=>c.left))-r.left,t=Math.min(...cell.map(c=>c.top))-r.top;
  const w=Math.max(...cell.map(c=>c.right))-r.left-l,h=Math.max(...cell.map(c=>c.bottom))-r.top-t;
  return {x:l+w/2,y:t+h/2,l,t,w,h,W:r.width,H:r.height};
}
function magicSvg(body){
  $('magic').innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="none">'+body+'</svg>';
  return $('magic').firstElementChild;
}
function windLine(tiles,lower){
  const {y,H,h}=positions(tiles);
  const wave=magicSvg(
    '<defs><linearGradient id="gustPath"><stop stop-color="#6de8ff" stop-opacity="0"/><stop offset=".52" stop-color="#96ffea" stop-opacity=".6"/><stop offset=".98" stop-color="#fff"/></linearGradient></defs>'+
    '<g transform="translate(0 '+(300*y/H)+') scale(1 '+Math.max(.6,h/H*6)+')">'+
    '<path d="M-30 -4 Q112 -45 245 -8 T427 -18 Q377 20 272 9 T-30 15Z" fill="url(#gustPath)"/>'+
    '<g fill="none" stroke="#dffff6" stroke-linecap="round"><path d="M-43 -13Q55 -37 191 -14 T349 -20Q369 -47 323 -32M-4 20Q110 -1 226 19T430 1" stroke-width="3"/>'+
    '<path d="M40 -26L160 -32M118 32Q268 15 303 26M284 -5L420 -23M178 20L326 12" stroke-width="1.5"/></g>'+
    '<path fill="#fff" d="M18 0Q253 -6 393 -2Q288 0 235 6Z"/></g>');
  if(lower)wave.firstElementChild.nextElementSibling.setAttribute('transform','translate(400 '+(300*y/H)+') scale(-1 '+Math.max(.6,h/H*6)+')');
  castTween(wave,[{transform:'translateX('+(lower?'88%':'-88%')+')',opacity:0},{opacity:1,offset:.31},{opacity:.88,offset:.69},{transform:'translateX('+(lower?'-58%':'58%')+')',opacity:0}],605);
}
function cone(tiles){
  const {x,t,h,w,W,H}=positions(tiles);
  const a=x*400/W,b=t*300/H-10,rx=w*200/W+5,ry=h*300/H+18;
  const fan=magicSvg(
    '<defs><linearGradient id="freezeFan" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".23" stop-color="#65e8ff" stop-opacity=".88"/><stop offset="1" stop-color="#2c98ff" stop-opacity=".18"/></linearGradient></defs>'+
    '<g transform="translate('+a+' '+b+') scale('+(rx/160)+' '+(ry/200)+')">'+
    '<path d="M-21 0H21L168 183Q0 221 -168 183Z" stroke="#bff9ff" stroke-width="3" fill="url(#freezeFan)"/>'+
    '<path stroke="#ecffff" stroke-width="2" fill="none" d="M-10 1L-121 181M-7 1L-49 184M9 1L100 185M12 2L150 180M0 0L15 179"/>'+
    Array.from({length:19},(_,i)=>{
      const cy=26+i*8.4,cx=Math.cos(i*18.13)*cy*.76;
      return '<path d="M0 -18 5 0 0 11 -5 0Z" fill="#f3ffff" stroke="#82eafa" transform="translate('+cx+' '+cy+') rotate('+(-cx*.26)+')"/>';
    }).join('')+'</g>');
  castTween(fan,[{clipPath:'inset(0 0 100% 0)',opacity:1},{clipPath:'inset(0 0 0 0)',opacity:.91,offset:.62},{opacity:0}],850);
}
async function moonfall(tiles){
  const {x,y,w,h,W,H}=positions(tiles);
  const moon=document.createElement('div'),d=Math.min(w,h,W*.5,H*.68);
  moon.className='luna';
  Object.assign(moon.style,{width:d+'px',top:y-d/2+'px',left:x-d/2+'px'});
  $('magic').append(moon);
  if(!motion.matches){
    moon.animate([{transform:'translate(-18%,-140%) scale(.46)',opacity:.3},
      {transform:'translate(-8%,-55%) scale(.87)',opacity:1,offset:.46},
      {transform:'translate(-7%,-50%) scale(.93)',opacity:1,offset:.69},
      {transform:'scale(1.08,.94)',opacity:1}],{duration:750*castRate,easing:'ease-in',fill:'forwards'});
  }
  await pauseBeat(740);
  if(skipTurn)return;
  const r=$('field').getBoundingClientRect();
  popRing(r.left+x,r.top+y,'#ffe9a9',d*1.5);
  sparks(r.left+x,r.top+y,'#ffda8e',21);
  note(120,.52,.13,0,'triangle',31);
  animate($('field'),[{transform:'translateY(-5px)'},{transform:'translateY(4px)'},{transform:'none'}],310);
  castTween(moon,[{transform:'scale(1.08,.94)',opacity:1},{transform:'scale(1.85)',opacity:0}],295);
  const halo=magicSvg('<defs><radialGradient id="nova"><stop stop-color="#fffbd9"/><stop offset="1" stop-color="#ffc07c" stop-opacity="0"/></radialGradient></defs>'+
    '<circle cx="'+x*400/W+'" cy="'+y*300/H+'" r="150" fill="url(#nova)"/>'+
    '<ellipse cx="'+x*400/W+'" cy="'+y*300/H+'" rx="'+w*195/W+'" ry="'+h*146/H+'" stroke-width="4" stroke="#fff7c0" fill="none"/>');
  halo.style.transformOrigin=(100*x/W)+'% '+(100*y/H)+'%';
  castTween(halo,[{transform:'scale(.3)',opacity:1},{transform:'scale(1.38)',opacity:0}],525);
}
function toss(src,dst,kind,i,n,seat){
  if(motion.matches){dst.classList.add('landed');src.classList.add('sent');return}
  const a=src.getBoundingClientRect(),b=dst.getBoundingClientRect();
  const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
  const el=document.createElement('i');
  el.className='voyage';el.dataset.suit=src.dataset.suit;el.innerHTML=src.innerHTML;
  Object.assign(el.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'});
  el.style.setProperty('--aura',kind==='wind'?'#98ffdb':kind==='ice'?'#8feaff':'#ffd190');
  document.body.append(el);
  const delay=seat*56+i*(n>12?13:24),dir=i/(n-1)-.5;
  const high=kind==='moon'?105:kind==='ice'?47:29;
  const duration=kind==='moon'?665:530;
  const animation=el.animate([
    {transform:'translate(0,0) scale(1)',opacity:1},
    {transform:'translate('+(dx*.22+dir*69)+'px,'+(dy*.1-high)+'px) rotate('+(dir*45)+'deg) scale(1.16)',offset:.32},
    {transform:'translate('+dx+'px,'+dy+'px) scale('+(b.width/a.width)+','+(b.height/a.height)+')',opacity:1}
  ],{delay:delay*castRate,duration:duration*castRate,easing:'cubic-bezier(.32,.06,.24,1)',fill:'forwards'});
  src.classList.add('sent');src.classList.remove('lit');
  animation.finished.then(()=>{
    el.remove();dst.classList.add('landed');
    animate(dst,[{filter:'brightness(1.65)',transform:'translateY(3px)'},{transform:'none'}],140);
  },()=>el.remove());
}
async function playRival(plan,preview=false){
  const {source,spell,batches}=plan;
  const panel=$('rival'),kind=spell.id;
  watching=true;skipTurn=false;
  const finalRate=kind==='breaker'?.5:kind==='moon'?.72:1;
  castRate=(usesFifth(spell)?finalRate:1)*(motion.matches?.32:motion.rate);
  stage.classList.add('casting');stage.classList.remove('charging');
  stage.dataset.action=kind;
  panel.dataset.cast=kind;panel.classList.add('running');
  setForm(spell.form);
  paintCharge(source.length,true);
  $('demos').hidden=true;$('skipTools').hidden=false;
  $('round').dataset.kind=kind;
  $('round').innerHTML=(preview?'試招':'第 '+wave+' 波')+'<b>'+spell.title+'</b><span>每人 '+spell.size+' 張</span>';
  drawRival(source);
  const rack=[...$('rivalCards').children],landing=players.map(p=>Array.from(p.hand.querySelectorAll('.card')));
  for(const p of players)p.hand.classList.add('receiving');
  $('rivalNote').textContent=plan.topUp?'補抽 '+plan.topUp+' 張':'準備出招';
  $('castStep').textContent=enemy.short+'瞄準牌陣';
  $('tip').textContent=preview?'試招結束後會回到原本的牌局':'全隊同時接招，每人一份手牌';
  banner((usesFifth(spell)?'必殺・':'')+spell.title,'全隊每人 '+spell.size+' 張',usesFifth(spell));
  stage.classList.add('aiming');
  await pauseBeat(320);
  let dealt=0;
  for(const [k,ids] of batches.entries()){
    if(skipTurn)break;
    const tiles=ids.map(i=>rack[i]);
    stage.classList.remove('aiming');
    for(const tile of tiles)tile.classList.add('targeted');
    rack.forEach(tile=>{if(!tile.classList.contains('sent'))tile.classList.add('shaded')});
    const extra=spell.bonus>0&&k===batches.length-1;
    $('rivalNote').textContent=extra?'追加出招':!isDragon?spell.short:kind==='wind'?(k?'下半陣':'上半陣'):kind==='ice'?'冰霜擴散':'月輪降下';
    $('castStep').textContent=extra?enemy.short+'蓄力釋放':!isDragon?spell.line:kind==='wind'?(k?'第二道風':'第一道風'):kind==='ice'?'冰封範圍':'月輪衝擊';
    castSound(extra?'wind':!isDragon?'roar':kind);
    if(extra){
      banner(isCrab?'浪花追擊':isDragon?'龍翼追擊':enemy.short+'追擊','每人追加 '+spell.bonus+' 張',true);
      const r=stage.getBoundingClientRect();
      sparks(r.left+r.width*.73,r.top+r.height*.45,'#92edff',18);
      castTween(limb(),[{transform:'rotate(-8deg)'},{transform:'rotate(28deg)'},{transform:'none'}],560);
      if(!skipTurn)await pauseBeat(125);
      if(skipTurn)break;
    }else if(isCrab){
      seaAttack(spell,k);
      if(kind==='pincer'||kind==='breaker')banner(spell.title,kind==='pincer'?(k?'右鉗夾擊':'左鉗夾擊'):(k?'下方浪潮':'上方浪潮'));
      await pauseBeat(210);
      if(skipTurn)break;
    }else if(!isDragon){
      for(const [index,part] of avatar.querySelectorAll('.limb').entries()){
        const angle=(index%2?-1:1)*(16+spell.form*6);
        castTween(part,[{rotate:'0deg'},{rotate:-angle+'deg',offset:.3},{rotate:angle+'deg',offset:.55},{rotate:'0deg'}],730);
      }
      castTween(avatar,[{transform:'none'},{transform:'translate(15px,-11px)',offset:.29},{transform:'translate(-58px,5px)',offset:.52},{transform:'none'}],730);
      castTween($('impact'),[{transform:'scale(.08)',opacity:0},{transform:'scale(1)',opacity:1,offset:.56},{transform:'scale(1.22)',opacity:0}],560,240);
      await pauseBeat(350);
      if(skipTurn)break;
    }else if(kind==='wind'){
      banner('翼掃',k?'下半陣　·　第二道風':'上半陣　·　第一道風');
      gust();await pauseBeat(194);
      if(skipTurn)break;
      windLine(tiles,k);
    }else if(kind==='ice'){
      breathe();await pauseBeat(220);
      if(skipTurn)break;
      const fans=[];
      for(const p of players){
        cone(tiles.slice(p.id*20,(p.id+1)*20));fans.push($('magic').firstElementChild);
      }
      $('magic').replaceChildren(...fans);
    }else{
      gather();await moonfall(tiles);
      if(skipTurn)break;
      stage.classList.remove('charging');
    }
    $('tip').textContent=extra?'每人追加 '+spell.bonus+' 張，照常配對':isCrab?'單招第 4 連起，每一連都能震碎一排牌':!isDragon?enemy.hint:kind==='wind'?'兩道風各送 9 張給每個人':kind==='ice'?'冰霜落到手上就會化開，所有牌都能配對':moonHint();
    tiles.forEach((tile,i)=>{
      tile.classList.remove('shaded','targeted');tile.classList.add('lit',extra?'bonus':kind);
      const owner=Math.floor(i/(tiles.length/crew));
      if(owner)tile.classList.add(['first','second','third','fourth'][owner]);
      if(!extra&&kind==='ice'&&i%5===0)tile.classList.add('sealed');
      const delay=extra?i*14:isCrab?i*225/tiles.length:kind==='wind'?(k?8-i%9:i%9)*39:kind==='ice'?Math.floor((i%20)/4)*76:0;
      castTween(tile,[{transform:'scale(.83)',filter:'brightness(.46)'},{transform:'scale(1.16)',filter:'brightness(2.2)',offset:.63},{transform:'none'}],250,delay);
    });
    await pauseBeat(extra?360:kind==='ice'?850:kind==='wind'?560:460);
    if(skipTurn)break;
    $('magic').replaceChildren();
    $('rivalNote').textContent='命中 '+tiles.length+' 張';
    $('castStep').textContent='移入手牌';
    await pauseBeat(extra?60:kind==='ice'?400:158);
    if(skipTurn)break;
    tiles.forEach((el,i)=>{
      const n=tiles.length/crew,j=i%n,seat=Math.floor(i/n);
      const slot=plan.dest[seat].indexOf(ids[i]);
      toss(el,landing[seat][slot],extra?'wind':kind,j,n,seat);
    });
    dealt+=tiles.length;
    paintCharge(source.length-dealt,true);
    $('rivalCount').textContent=(source.length-dealt)+' 張';
    $('castStep').textContent='每人接到 '+dealt/crew+' 張';
    [392,523,659].forEach((f,i)=>note(f,.21,.027,.14+i*.09));
    await pauseBeat((extra?660:kind==='wind'?807:kind==='ice'?897:isCrab?880:1015)+56*(crew-1));
  }
  if(!skipTurn&&preview){
    $('castStep').textContent='試招完成';
    $('tip').textContent='每人收到 '+spell.size+' 張，牌陣剩下 '+plan.left.length+' 張';
    await pauseBeat(750);
  }
  document.querySelectorAll('.voyage').forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.remove()});
  if(skipTurn)for(const el of stage.querySelectorAll('svg *'))for(const animation of el.getAnimations())if(animation instanceof Animation&&!(animation instanceof CSSAnimation))animation.cancel();
  $('magic').replaceChildren();
  watching=false;stopBeat=null;castRate=motion.rate;
  for(const p of players)p.hand.classList.remove('receiving');
  stage.classList.remove('casting','charging','aiming');
  panel.classList.remove('running');panel.removeAttribute('data-cast');
  $('skipTools').hidden=true;$('demos').hidden=false;
  drawRival(dragonCards,liveDraws());rivalNote();
}


// 畫面：咆哮被打斷的演出。brokenBy 已由 breakRule 寫入。
async function roarBroken(reason){
  burstMoon();
  stage.classList.remove('charging');
  showIntent();
  $('tip').textContent=reason+'打斷滿月咆哮！';
  banner(required===2?'合力破月！':'破月！',reason+' 打斷咆哮',true,590);
  castSound('break');
  castTween($('breakFX'),[{transform:'scale(.3)',opacity:0},{opacity:1,offset:.31},{transform:'scale(1.5)',opacity:0}],465);
  castTween($('head'),[{transform:'none'},{transform:'rotate(28deg) translateX(20px)',offset:.35},{transform:'none'}],550);
  castTween($('wingR'),[{transform:'none'},{transform:'rotate(31deg)'},{transform:'none'}],530);
  const r=stage.getBoundingClientRect();
  sparks(r.left+r.width*.58,r.top+r.height*.57,'#ffe4fd',23);
  await wait(motion.matches?80:510);
}
async function fireRoar(roarDamage){
  stage.classList.remove('charging');
  banner(action.title,'咆哮命中　−'+roarDamage+' 血',true);
  $('tip').textContent='沒打斷咆哮，額外扣 '+roarDamage+' 血';
  castSound('roar');
  jaws(795,29);
  castTween($('head'),[{transform:'none'},{transform:'rotate(12deg)',offset:.18},{transform:'translate(-21px,2px)',offset:.45},{transform:'none'}],805);
  castTween($('roarFX'),[{transform:'scale(.1)',opacity:0},{transform:'scale(1,.86)',opacity:1,offset:.29},{transform:'scale(1.1,1.12)',opacity:1,offset:.62},{transform:'scale(1.22,1.25)',opacity:0}],610,145);
  for(const p of players)castTween(stage.querySelector(p.id?'#hero'+(p.id+1):'.hero'),[{transform:'none'},{transform:'translate(-56px,-8px) rotate(-15deg)',offset:.31},{transform:'none'}],495,306);
  await wait(motion.matches?115:790);
}

function draw(p,display=p.row,capacity=Math.max(action.size,p.defense)){
  const hand=p.hand;
  setWidth(hand,capacity);
  hand.replaceChildren();
  for(let i=0;i<capacity;i++){
    const el=document.createElement(i<display.length?'button':'div');
    if(i<display.length){
      el.className='card';
      el.dataset.i=i;
      el.dataset.c=display[i];
      el.setAttribute('aria-label','第 '+(i+1)+' 張 '+symbols[display[i]]);
      el.innerHTML='<svg viewBox="0 0 40 44" aria-hidden="true"><use href="#ic'+display[i]+'"/></svg>';
    }else el.className='slot';
    hand.append(el);
  }
  if(display===p.row)mark(p);
}


function showIntent(){
  if(watching)return;
  const ended=phase==='end';
  let label=action.title,line=action.id==='moon'?moonHint():'每人 '+action.size+' 張'+'・各配兩對';
  let kind=action.id;
  if(raging()&&landed.size){label=named()+' 裂月';kind='crack';line='換另一人 4 連或追擊'}
  if(brokenBy){label=required===2?'合力破月':'破月成功';line=brokenBy+' 保護全隊';kind='broken'}
  if(ended){
    if(boss>0&&players.every(p=>p.health>0)){
      kind='rival';label='下招・'+nextSpell().title;
      line='每人 '+nextSpell().size+' 張'+bonusText(nextSpell());
    }
    else line=boss===0?'討伐成功':'隊伍倒下';
  }
  const r=$('round');r.dataset.kind=kind;
  const text=('第 '+wave+' 波')+'<b>'+plain(label)+'</b><span>'+plain(line)+'</span>';
  if(text!==r.innerHTML)r.innerHTML=text;
  document.querySelectorAll('#lunarOrbit .seal').forEach((el,i)=>el.classList.toggle('lit',players.some(p=>p.chain>i)));
}
// view 可指定要畫的牌列（顏色與牌身分）。出招播放時，用那一步結束當下的牌列，不是整招算完的牌列。
function mark(p,hover=-1,view=null){
  if(simulation?.headless)return;
  const row=view?.row??p.row,cards=view?.cards??encounter.rows[p.id];
  const bridges=new Set();
  if(p.aim){
    for(let i=0;i<p.row.length;i++){
      if(cascade(p.row,i).length>1)bridges.add(i);
    }
  }
  for(const el of tiles(p)){
    const i=+el.dataset.i,c=row[i],chosen=p.selected;
    const card=cards[i],tag=card?.mark;
    const locked=!!tag?.locked&&!p.aim;
    if(!card)continue;
    el.dataset.cardId=card.id;
    if(tag){
      el.dataset.mark=tag.icon;
      el.title=tag.label;
      if(tag.link!=null)el.dataset.link=tag.link;
    }else{
      delete el.dataset.mark;delete el.dataset.link;
      el.removeAttribute('title');
    }
    el.setAttribute('aria-disabled',String(locked));
    const bridge=bridges.has(i);
    el.classList.toggle('bridge',bridge);
    el.classList.toggle('pick',chosen===i);
    el.classList.toggle('target',hover===i);
    el.classList.toggle('guide',p.hint===i);
    el.classList.toggle('keypick',p.cursor===i);
    const match=chosen>=0&&mayPair(p,chosen,i);
    const swordLink=match&&p.state==='free'&&!p.aim&&openingSword(p)!=='basic'&&p.row[chosen]!==c;
    el.classList.toggle('dim',chosen>=0&&chosen!==i&&!match);
    el.classList.toggle('swordLink',swordLink);
    el.setAttribute('aria-pressed',String(chosen===i));
    const hint=swordLink?'，可用'+swords[p.weapon].art:bridge?'，可接連消':
      !locked&&c===thunder&&hasSurge(p)&&!p.aim&&p.state==='free'?'，引雷可配任意牌':'';
    el.setAttribute('aria-label',p.name+' 第 '+(i+1)+' 張 '+symbols[c]+(tag?'，'+tag.label:'')+hint);
  }
}
const damageTaken=p=>p.loss?'收招扣 '+p.loss+' 血'+(p.extraLoss?'（含額外 '+p.extraLoss+'）':''):p.enraged?'收招未扣血':'無傷';
function status(p){
  if(phase==='end')return '威力 '+p.power+'　'+damageTaken(p)+(p.peak?'　最高 '+p.peak+' 連':'')+(p.broken?'　震碎 '+p.broken+' 張':'');
  if(p.playing)return p.line;
  if(phase==='busy')return p.state==='ready'?'已收招':'等待'+enemy.short+'出招';
  if(p.state==='ready'&&autoFollow.checked&&!bot(p)&&p.moves.at(-1)?.followUp)return '已追擊・可在共鬥規則關閉自動追擊';
  if(p.state==='ready')return (safe(p)?'已守住':'已收招')+'　威力 '+p.power+'　'+p.peak+' 連';
  if(p.aim)return '援護斬・點一張牌，金框可接連消';
  const link=hasSurge(p)&&hasThunder(p),weapon=openingSword(p);
  if(p.selected>=0){
    const c=p.row[p.selected];
    if(link)return c===thunder?'引雷・可配任意一張':'選「'+symbols[c]+'」或任一張雷牌';
    if(weapon!=='basic'&&p.row.some((v,i)=>v!==c&&mayPair(p,p.selected,i)))return '選「'+symbols[c]+'」或亮框牌發動'+swords[weapon].art;
    return '再選一張「'+symbols[c]+'」';
  }
  if(p.hint>=0&&weapon!=='basic')return '從亮牌起手，可以用同色或'+swords[weapon].art;
  if(p.hint>=0)return link?'從亮牌起手，同色或搭雷牌':'從亮牌起手，找另一張同色牌';
  if(canAid(p))return '可請 '+helperFor(p).name+' 幫你斬一張';
  if(bot(p)&&p.state!=='offer')return swords[p.weapon].name+'・電腦'+cpuStyles[p.cpuStyle]+'正在選牌';
  if(p.state==='offer'){
    if(safe(p))return canCast(p)?'可接技或保留充能':'已守住';
    if(aid&&players.some(q=>q!==p&&q.state!=='ready')&&!canCast(p))return (p.ward?'可開護符，或':'可')+'等隊友守住再求援';
    return (p.ward?'護符擋 '+Math.min(wardBonus,outsideDamage(p))+' 血　':'')+'收招扣 '+outsideDamage(p)+' 血';
  }
  if(canFinish(p))return '已守住，可追擊或再配一對';
  if(wardOK(p)&&p.left===1&&!autoFollow.checked)return '護符可擴框，仍能選擇第二對';
  if(link)return wardOK(p)?'雷可配任意牌，或護符追擊':'引雷・雷可配任意牌';
  if(wardOK(p)&&p.left===1)return '可用護符追擊，或再配一對';

  if(p.left===2)return swords[weapon].name+'・'+swords[weapon].rule;
  if(p.left===1)return p.chain+' 連　威力 '+p.power+'　再配一對';
  return '選兩張同色牌，讓缺口合攏';
}
function updatePlayer(p){
  const get=p.get,open=idle(p),thinking=bot(p),active=open&&(!thinking||canAid(p));
  const done=p.state==='ready',safeNow=safe(p);
  $('life'+p.id).textContent=p.health;
  const healthMax=healthLimit(p.passive);
  $('bar'+p.id).style.width=(100*p.health/healthMax)+'%';
  const spec=heroes[p.hero],toggle=get('who');
  if(!online)toggle.textContent=p.name+' '+spec.name+(p.id?(thinking?' 電腦':' 手動'):'');
  if(p.id){
    if(!online)toggle.setAttribute('aria-pressed',String(thinking));
    toggle.disabled=online||changingBlocked(p,!thinking);
  }
  p.pane.classList.toggle('waiting',open&&canAid(p));
  p.pane.classList.toggle('conducting',open&&p.state==='free'&&!p.aim&&hasSurge(p)&&hasThunder(p));
  get('message').classList.toggle('weaponOn',open&&p.state==='free'&&!p.aim&&openingSword(p)!=='basic');
  get('message').classList.toggle('live',p.playing>0);
  get('hearts').textContent='♥ '+p.health;
  get('hearts').title='生命 '+p.health+' / '+healthMax;
  get('pairs').textContent=done?'✓':'◆'.repeat(p.left)+'◇'.repeat(2-p.left);
  const lane=battle.lane?.(encounter,p.id);
  get('message').textContent=(lane?lane+'　':'')+status(p);
  get('danger').textContent=safeNow?'守住 '+p.defense+' 格':'框外 '+outside(p)+' 張';
  get('danger').classList.toggle('clear',safeNow);
  p.pane.classList.toggle('done',done);
  if(p.hero==='yukino'){
    const power=p.counter??(phase==='end'?'－':iceCounter(counterSeat(battle,encounter,p.id,p)));
    get('passive').textContent=spec.passive+' '+power;
    get('danger').title='防禦 '+p.defense+' 格，剩牌 '+p.row.length+' 張，框外 '+outside(p)+' 張';
  }else if(p.hero==='yozuki'){
    get('passive').textContent=spec.passive+'×'+p.chances+' '+p.progress+'/'+drainThreshold;
    get('passive').title='吸血剩 '+p.chances+' 次，再累計 '+(drainThreshold-p.progress)+' 點有效暗傷回 1 血';
    p.pane.classList.toggle('enraged',p.enraged&&phase!=='end');
  }
  const skill=get('active'),charm=get('charm'),help=get('help'),accept=get('accept');
  const suit=symbols[spec.element],charge=p.charge+' / '+maxCharge;
  const missing=p.charge===maxCharge&&!readySkill(p);
  const reason=p.hero==='homura'?'陣無火牌':p.hero==='yozuki'?'需3血':'無'+suit+'牌';
  const boost=p.enraged&&phase!=='end';
  skill.querySelector('span').textContent=spec.active+'　'+(missing?reason:suit)+(boost?'×2':'')+' '+charge;
  skill.setAttribute('aria-label',p.name+' '+spec.active+'，'+suit+'牌充能 '+charge+(missing?'，'+reason:'')+(boost?'，本波暗傷加倍':''));
  skill.querySelector('i').style.width=(100*p.charge/maxCharge)+'%';
  skill.disabled=!active||!canCast(p);
  charm.disabled=!active||!wardOK(p)||!!p.aim;
  charm.textContent=p.ward?(wardOK(p)&&active&&p.left===1?(autoFollow.checked?'護符追擊':'護符擴框'):'護符'):'已用';
  help.hidden=!open||!canAid(p);
  help.textContent=p.aim==='aid'?'取消':'援護斬';
  help.setAttribute('aria-pressed',String(p.aim==='aid'));
  accept.hidden=!open||!canFinish(p)||!!p.aim||thinking&&!canAid(p);
  get('continue').hidden=accept.hidden||p.state!=='free'||!canPursue(p);
  accept.textContent=canPursue(p)?(autoFollow.checked?'追擊':'立即追擊'):safeNow?'收招':'承受 '+outsideDamage(p);
  accept.classList.toggle('hurt',outsideDamage(p)>0);
  get('hint').hidden=!active||p.state!=='free'||!accept.hidden||!!p.aim;
  const canPick=open&&(!!p.aim||!thinking&&p.state==='free');
  p.hand.inert=!canPick;
  p.hand.classList.toggle('locked',!canPick);
  p.hand.classList.toggle('aiming',!!p.aim);
  p.hand.style.setProperty('--defense',p.defense);
  p.hand.classList.toggle('shielded',p.defense>baseDefense);
  p.hand.classList.toggle('wrapped',p.defense>Math.ceil(action.size/2));
  p.hand.classList.toggle('safe',safeNow);
}
const skippedFinal=()=>boss===0&&!usesFifth(action);
const canFinishEarly=()=>phase==='play'&&boss>0&&boss<=healthAtForm(lastForm)&&!usesFifth(action);
function tipText(){
  if(phase==='end'){
    if(!boss)return skippedFinal()?'跳過第四階！'+enemy.short+'來不及使出「'+patterns[lastForm].title+'」':enemy.short+'倒下，全隊獲勝！';
    if(players.some(p=>!p.health))return '有隊員倒下，可以重試這波';
    const next=nextSpell();
    if(usesFifth(next)&&!usesFifth(action))return '進入第四階，'+enemy.short+'出招將加入'+fifthName+'牌';
    return (roarLoss?'咆哮各扣 3　':brokenBy?brokenBy+' 破月　':'')+'下招 '+forecast(next);
  }
  const reserved=pendingAid();
  if(reserved)return '請點 '+reserved.name+' 的一張牌，接續連消';
  const targets=players.filter(eligible);
  if(targets.length)return targets.map(p=>p.name).join('、')+(online&&targets.length>1?' 可求援':' 可求援，全隊共用一次');
  const hint=battle.hint?.(encounter);
  if(hint)return hint;
  if(canFinishEarly())return '這波擊倒'+enemy.short+'，就能跳過第四階！';
  if(players[0].state==='free'&&!players[0].aim&&hasSurge(players[0])&&hasThunder(players[0]))return '引雷只作用在起手，合攏仍要同色';
  if(isCrab)return scattered?'已震碎 '+scattered+' 張　'+scatterImpact():'單招第 4 連起，每連震碎巨蟹 10 張牌';
  if(raging())return moonHint();
  if(brokenBy)return brokenBy+'打斷咆哮，全隊免受咆哮';
  if(crew===1)return '配對消牌，擊倒'+enemy.short;
  const waiting=players.filter(p=>p.state!=='ready');
  if(waiting.length===1)return '等 '+waiting[0].name+' 收招，一起結算';
  if(!peers.some(bot))return '各自配對，同時出招';
  return peers.every(bot)?'你操作 1P，點隊友編號可換手':'點隊友編號可切換電腦和手動';
}
// 首領血條、機制預告與隊伍分數。依畫格播放時，這一段讀的是畫格的狀態。
function paintBoss(){
  if(battle.stageState)stage.dataset.condition=battle.stageState(encounter);
  if(battle.forecast){
    const prediction=$('mechanicForecast');
    prediction.hidden=false;
    prediction.textContent=mechanicForecast();
  }
  $('bossLife').classList.toggle('clutch',canFinishEarly());
  $('dh').textContent=boss+' / '+dragonHP;
  $('dragon').style.width=(100*boss/dragonHP)+'%';
  $('score').textContent='合計 '+total+' 點　最高 '+best+' 連';
}
// 演出開始或結束時，只更新「有人在播」會影響的按鈕，不重畫其他畫面。
function paintBusy(){
  const busy=now();
  $('retry').disabled=busy||settled||online&&!onlineHost;
  $('book').disabled=busy;
  $('training').disabled=busy;
  $('expandGrid').disabled=busy;
}
function refreshView(){
  // 有人在演出時，首領與分數顯示播放到哪就是哪，演出中的席位由自己的畫格負責，不用規則的最終值重畫。
  if(acting()){
    const keep={boss,total,best};
    ({boss,total,best}=shown);
    try{paintBoss()}finally{({boss,total,best}=keep)}
  }else paintBoss();
  for(const p of players)if(!p.playing)updatePlayer(p);
  paintBusy();
  updatePartner();
  $('partner').hidden=crew===1;
  $('partner').textContent=peers.some(bot)?'全員手動':'隊友交電腦';
  $('partner').setAttribute('aria-pressed',String(peers.some(bot)));
  $('advance').hidden=phase!=='end';
  // 連線時：房主在波結束且全員還活著時才能進下一波，其他人看到灰色的等待房主。
  // 打完（獲勝或有人倒下）時房主按「回房間」，全員一起回到房間；否則是進下一波。
  if(online)$('advance').disabled=!onlineHost;
  $('advance').textContent=online&&!onlineHost?'等待房主':online&&(players.some(p=>!p.health)||!boss)?'回房間':players.some(p=>!p.health)||!boss?'回港結算':enemy.short+'出招';
  const locked=players.filter(p=>p.state==='ready').length;
  $('teamInfo').textContent=crew===1?'':locked+' / '+crew+' 收招';
  $('teamInfo').hidden=phase==='end';
  const keep=$('keepAid');
  keep.hidden=phase!=='play'||!!pendingAid()||!peers.some(p=>bot(p)&&eligible(p))||!players.every(p=>p.state==='ready'||bot(p)&&eligible(p));
  keep.disabled=now();
  if(!keep.hidden)$('teamInfo').hidden=true;
  $('aidState').hidden=crew===1;
  $('aidState').textContent=aid?'援護斬　全隊 1 次':'援護斬　已使用';
  if(phase!=='busy')$('tip').textContent=tipText();
  showIntent();rivalNote();
}
// 出招的規則在收到指令時一次算完，畫面再依畫格播放。每一格存當下這一席與首領的顯示狀態，
// 播放到那一格時暫時換入，讓畫面只讀自己這一格的狀態，不讀已經算完的結果。
const seatKeys=['state','health','left','chain','power','peak','line','charge','defense','row','frostIce','fireRemoved',
  'chances','progress','enraged','counter','loss','extraLoss','broken','effective','healed','ward','hint','selected','aim','cursor'];
// 目前畫面上顯示的首領血量、隊伍分數與最高連數。每一格依自己的變化量推進，兩席同時播放也不會倒退。
const shown={boss:0,total:0,best:0,playing:0};
function captureView(p){
  if(simulation?.headless)return null;
  const seat={};
  for(const key of seatKeys)seat[key]=Array.isArray(p[key])?p[key].slice():p[key];
  return {seat,encounter:structuredClone(encounter),dragonCards:dragonCards.slice()};
}
// 把畫格的狀態暫時換進模組變數與這一席，執行同步的畫面函式，再還原。畫面函式不可寫入規則狀態。
function inView(p,view,paint){
  if(!view)return;
  const keep={seat:{},boss,total,best,encounter,dragonCards};
  for(const key of seatKeys)keep.seat[key]=p[key];
  Object.assign(p,view.seat);
  boss=shown.boss;total=shown.total;best=shown.best;
  encounter=view.encounter;dragonCards=view.dragonCards;
  try{paint()}
  finally{
    Object.assign(p,keep.seat);
    ({boss,total,best,encounter,dragonCards}=keep);
  }
}
function paintFrame(p,view){
  inView(p,view,()=>{paintBoss();updatePlayer(p)});
}
function refresh(){
  if(silent)return;
  if(!simulation?.headless)refreshView();
  scheduleAI();
  scheduleProxy();
  if(phase==='play'&&encounter.pending.length)queueMicrotask(resolvePending);
}

function damageDetail(hits){
  return symbols.flatMap((name,color)=>{
    const raw=hits.reduce((n,h)=>n+h.raw[color],0);
    if(!raw)return [];
    const final=hits.reduce((n,h)=>n+h.damage[color],0);
    return [name+' '+raw+'→'+final];
  }).join('、');
}
function describeMove(m,hero,passive){
  let line;
  if(m.shield)line=m.shield+' 張冰牌，防禦 ＋'+m.shield+' 格';
  else if(m.cost)line='付 '+m.cost+' 血，吸血 ＋'+m.cost+' 次，本波後續暗傷加倍';
  else{
    const detail=m.blast?'燒掉 '+m.blast+' 張，首領抽回 '+m.draws+' 張':m.hits.map(h=>h.count+' 張').join(' → ');
    line=detail+'　'+m.power+' 點'+(m.burn?'（倍率前燃燒 ＋'+m.burn+' 點）':'');
  }
  if(m.followUp)line+='，追擊 '+m.followUp.points+' 點';
  if(m.followUp?.fixed)line+='（含'+passiveName(passive)+' ＋'+m.followUp.fixed+' 點）';
  if(m.fixed)line+='（含'+passiveName(passive)+' ＋'+m.fixed+' 點）';
  if(m.bossHeal)line+='，'+enemy.short+'回復 '+m.bossHeal+' 血';
  if(m.hits.length)line+='<br>分色　'+damageDetail(m.hits);
  if(m.followUp)line+='<br>追擊分色　'+damageDetail([m.followUp]);
  if(hero==='yozuki'){
    const hits=m.followUp?[...m.hits,m.followUp]:m.hits;
    for(const [i,hit] of hits.entries()){
      const dark=hit.damage[heroes.yozuki.element];
      if(!dark)continue;
      line+='<br>'+(hit===m.followUp?'追擊':'第 '+(i+1)+' 段')+' 暗傷 '+dark+' 點'+
        (hit.effective?'（有效'+(hit.healed?'，回復 '+hit.healed+' 血':'')+'）':'（無吸血次數）');
    }
  }
  return '<p>'+plain(m.name)+'　'+line+'</p>';
}
function book(){
  if(now())return;
  const outcome=!boss?'討伐成功':players.some(p=>!p.health)?'隊員倒下':'下招 '+forecast(nextSpell());
  $('report').innerHTML='<h3>'+('第 '+wave+' 波')+'　隊伍威力 '+total+'</h3>'+
    '<p class="boss-log">'+enemy.name+' 剩 '+boss+' 血　'+outcome+
    (roarLoss?'。未能破月，咆哮每人承受 '+roarLoss+' 點':'')+'</p>'+
    (battle.hint?'<p>'+battle.hint(encounter)+'</p>':'')+
    (battle.forecast?'<p>'+mechanicForecast()+'</p>':'')+
    (teamHit?'<p>全隊合擊 '+teamHit+' 點</p>':'')+
    '<p>'+affinityText(enemy)+'。分色顯示燃燒、狂暴後的傷害 → 實際威力。每排各色的小數留到本波下一次命中。</p>'+
    (action.id==='moon'?'<p>'+ (required===2?'合力 2 人':'原版 1 人')+'　'+(landed.size?[...landed].map(([id,why])=>plain(players[id].name)+' '+why).join('、'):'還沒有人擊中月亮')+'</p>':'')+players.map(p=>{
    const state=phase==='end'?damageTaken(p):p.state==='ready'?'已收招':'剩 '+p.left+' 次配對';
    const head='<div class="recap"><b>'+plain(p.name)+' '+heroes[p.hero].name+'　'+p.power+' 點'+(p.broken?'　震碎 '+p.broken+' 張':'')+'</b><span>'+p.peak+' 連　'+p.health+' 血　'+state+'</span></div>';
    const counter=p.hero!=='yukino'?'':p.counter!=null?'冰晶反擊 '+p.counter+' 點':
      phase==='end'?'出招中已擊倒首領，未反擊':'預計反擊 '+iceCounter(counterSeat(battle,encounter,p.id,p))+' 點';
    const guard='<p>防禦 '+p.defense+' 格，剩牌 '+p.row.length+' 張，框外 '+outside(p)+' 張。'+counter+'</p>';
    const blood=p.hero==='yozuki'?'<p>本波有效暗傷 '+p.effective+' 點，回復 '+p.healed+' 血。'+
      (p.loss?'收招吸血 ＋'+p.loss+' 次。':'')+'吸血剩 '+p.chances+' 次，累積 '+p.progress+' / '+drainThreshold+' 點。</p>':'';
    const effect=battle.lane?.(encounter,p.id);
    let stateText=p.blocked?'抵擋 '+p.blocked+' 點':p.shellUsed?'已使用':passiveFor(p.passive)?.firstOutside?'可用':'';
    if(p.passive==='frost')stateText=p.frostIce===3?'　防禦 ＋1 格':'　已消冰牌 '+p.frostIce+' / 3 張';
    if(p.passive==='forest')stateText=p.blessingHealed?'　回復 1 血':'　連續無傷 '+p.blessingStreak+' / 2 波';
    if(p.passive==='thunder')stateText='　開場 16 充能';
    if(p.passive==='stone')stateText='　生命 '+p.health+' / '+healthLimit(p.passive);
    if(p.resonanceGain!==null)stateText='　充能 ＋'+p.resonanceGain;
    const extraPercent=attackPercent(p);
    if(extraPercent)stateText='　傷害 ＋'+extraPercent+'%';
    const gear=p.passive?'<p>討伐被動　'+passiveName(p.passive)+stateText+'</p>':'';
    return head+(effect?'<p>'+effect+'</p>':'')+p.moves.map(m=>describeMove(m,p.hero,p.passive)).join('')+guard+gear+blood;
  }).join('')+'<p>'+labelFor(action)+'・'+action.title+'。出招前 '+huntWave.plan.source.length+' 張，每人接到 '+action.baseSize+' 張'+(action.bonus?'，再追加 '+action.bonus+' 張':'')+'。'+rivalChanges()+'，現有 '+dragonCards.length+' 張。'+(brokenBy?plain(brokenBy)+'打斷咆哮。':'')+'</p>';
  $('guidebook').showModal();$('guidebook').scrollTop=0;
}

function resetCursor(p){
  p.selected=p.hint=p.cursor=-1;p.gesture=null;p.path.removeAttribute('d');
}
function setWidth(hand,size){
  hand.style.setProperty('--n',size);
  hand.style.setProperty('--half',Math.ceil(size/2));
  hand.dataset.size=size;
}
// 回到這一波的起點（規則狀態），不碰畫面。重試與連線時的重建共用。
function resetWave(dom=true){
  total=0;roarLoss=0;teamHit=0;brokenBy='';resetMoon(dom);
  const restored=huntWave.restore();
  ({encounter,boss,aid,best,bestOpening,flawless,rivalCards:dragonCards}=restored);
  action=huntWave.plan.spell;
  oldCount=dragonCards.length;scattered=burnt=0;
  for(const p of players){
    Object.assign(p,restored.seats[p.id],{state:'waiting',aim:'',line:''});
    resetCursor(p);
  }
}
async function prepare(retry=false){
  for(const p of scheduledSeats){clearTimeout(p.timer);p.timer=0}
  phase='busy';ending=false;awaitingPlay=true;
  round++;
  if(online){
    // 這一波重來：中止舊演出，還在路上的舊預演之後會被房主回覆不採用。
    epoch++;
    for(const p of players){p.playing=0;p.show=Promise.resolve()}
  }
  confirmed.length=0;predicted.length=0;hostLog.length=0;
  if(online&&lastOver){lastOver=false;parent.postMessage({type:'online-over',over:false},'*')}
  if(!retry){
    waveStart=structuredClone({wave,rivalCards:dragonCards,
      progress:{boss,aid,best,bestOpening,flawless},
      seats:players.map(({health,charge,ward,chances,progress,shellUsed,blessingStreak})=>
        ({health,charge,ward,chances,progress,shellUsed,blessingStreak}))});
    if(online){
      document.documentElement.dataset.waveStart=JSON.stringify(waveStart);
      parent.postMessage({type:'online-wave',snapshot:waveStart},'*');
      checkWave();
    }
  }
  if(!retry)huntWave=startHuntWave(enemy,wave,dragonCards,{boss,aid,best,bestOpening,flawless},players,online?waveStreams(onlineSeed,wave):undefined);
  resetWave();
  shown.boss=boss;shown.total=total;shown.best=best;
  $('scatterFx').replaceChildren();
  stage.classList.remove('casting','charging','aiming');
  stage.dataset.action=action.id;setForm(action.form);
  $('tide').hidden=true;
  stage.classList.remove('defeated');
  for(const p of players){
    $('avatar'+p.id).classList.remove('fallen');
    draw(p);
  }
  drawRival(dragonCards);refresh();
  if(!retry&&!simulation?.headless)await playRival(huntWave.plan);
  phase='play';for(const p of players)p.state='free';
  stage.classList.toggle('charging',action.id==='moon');
  banner(action.title,'每人 '+action.size+' 張'+(usesFifth(action)?'・加入'+fifthName+'牌':action.bonus?bonusText(action):'　各配兩對'));refresh();drainOnline();
  simulation?.capture(retry?'retry':'ready',simulationState());
}
function restart(form=0,reserve=30,life=healthAtForm(form)){
  wave=1;boss=life;best=0;aid=true;flawless=true;dragonCards=online?waveStreams(onlineSeed,0).draw(reserve*crew):deal(reserve*crew);
  for(const p of players)Object.assign(p,{health:healthLimit(p.passive),charge:openingCharge(p.passive),
    ward:true,chances:0,progress:0,shellUsed:false,blessingStreak:0});
  return prepare();
}
async function demo(spell){
  if(online||now()||players.some(p=>p.aim))return;
  const saved={phase,tip:$('tip').textContent,banner:call.innerHTML,big:call.classList.contains('big'),nodes:players.map(p=>[...p.hand.childNodes]),charging:stage.classList.contains('charging')};
  const plan=planTurn(enemyId,spell.form,crew,dragonCards,null);
  spell=plan.spell;const savedForm=+stage.dataset.form;
  phase='busy';refresh();
  for(const p of players)draw(p,plan.hands[p.id],spell.size);
  await playRival(plan,true);
  stage.dataset.action=action.id;stage.classList.toggle('charging',saved.charging);setForm(savedForm);
  for(const p of players){p.hand.replaceChildren(...saved.nodes[p.id]);setWidth(p.hand,Math.max(action.size,p.defense))}
  phase=saved.phase;call.innerHTML=saved.banner;call.classList.toggle('big',saved.big);
  refresh();$('tip').textContent=saved.tip;
}
const damageFor=(p,kind)=>attackDamage(battle,encounter,p.id,kind,p.damageWave);
function strikeBoss(p,hit,actor=p){
  strikeView(p,hit,actor,strikeRule(p,hit));
}
// 規則：首領扣血、隊伍威力、夜月吸血、發牌進首領牌陣。不碰畫面。
function strikeRule(p,hit){
  total+=hit.points;p.power+=hit.points;boss=Math.max(0,boss-hit.points);
  // 援護斬和追擊均按手牌所屬排結算，一段只換算一次。
  if(p.hero==='yozuki'&&hit.damage[heroes.yozuki.element]){
    const {effective,healed,...state}=absorbDark(p,hit.damage[heroes.yozuki.element]);
    Object.assign(p,state);
    hit.effective=effective;hit.healed=healed;
    p.effective+=effective;p.healed+=healed;
    if(effective)p.line+='　有效暗傷 '+effective;
    if(healed)p.line+='　回復 '+healed+' 血';
  }
  const taken=takeRule(hit.draws??hit.points);
  if(!boss)encounter.pending.length=0;
  return {taken,count:hit.draws??hit.points,healed:p.hero==='yozuki'&&!!hit.healed,alive:boss>0};
}
// 畫面：吸血特效、首領牌陣、打擊數字。
function strikeView(p,hit,actor,blow){
  if(blow.healed)bloodFX(p,true);
  takeView(blow.taken,blow.count);
  strike(hit.cut?0:Math.min(10,Math.max(0,hit.depth-1)),glow[hit.element??hit.removed[0]]||playerColors[actor.id],hit.points,hit.damage,actor.id,hit.fixed);
  if(!blow.alive)stage.classList.remove('charging');
}
// 畫面：把這一步消掉的牌從手牌畫面移走，其餘補位，並做補位的位移動畫。
function compactView(p,f){
  const rects=simulation?.headless?null:tiles(p).map(el=>el.getBoundingClientRect());
  draw(p,f.row,Math.max(action.size,f.view?.seat.defense??p.defense));
  mark(p,-1,{row:f.row,cards:f.cards});
  if(rects)tiles(p).forEach((el,i)=>{
    const old=rects[f.shown.indexOf(f.rest[i])],r=el.getBoundingClientRect();
    if(old)animate(el,[{transform:'translate('+(old.x-r.x)+'px,'+(old.y-r.y)+'px)'},{transform:'none'}],f.duration);
  });
}
function spendCharge(p){
  p.charge-=maxCharge;
  for(const q of players){
    const gain=allyChargeGain(q,p.id);
    if(gain===null)continue;
    q.resonanceGain=gain;
    q.charge+=gain;
  }
}
// 每一席的演出排成佇列，一次播一段。規則在指令到達當下已經算完，演出只是依畫格重播。
function show(p,script){
  // 重建狀態時只要規則結果，不播演出。
  if(silent)return Promise.resolve();
  const mine=epoch;
  const run=async()=>{
    if(mine!==epoch)return;
    try{await script()}
    catch(error){if(error!==cancelled)throw error}
    finally{
      if(mine!==epoch)return;
      p.playing--;
      if(!acting()){
        shown.boss=boss;shown.total=total;shown.best=best;
        if(!simulation?.headless)drawRival(dragonCards,liveDraws());
      }
      refresh();void checkEnd();
    }
  };
  p.playing++;paintBusy();
  p.show=p.playing===1?run():p.show.then(run,run);
  return p.show;
}
// 目前畫面顯示的首領血量與分數，和規則的最新結果之間差多少，每個畫格各自帶著差值，兩席同時播放也不會倒退。
function ledger(){
  if(!silent&&!acting()){shown.boss=boss;shown.total=total;shown.best=best}
  let last={boss,total};
  return ()=>{
    const d={boss:boss-last.boss,total:total-last.total,best};
    last={boss,total};
    return d;
  };
}
function advance(d){
  shown.boss+=d.boss;shown.total+=d.total;shown.best=Math.max(shown.best,d.best);
}
// 結算待處理的跨排連動。規則上它們在觸發的那一道指令之後立刻發生。
function afterRule(){
  if(phase==='play'&&boss>0&&encounter.pending.length)resolvePending();
}
// 依畫格的牌列與防禦格數重畫手牌。
function redraw(p,view){
  const seat=view?.seat??p;
  draw(p,seat.row,Math.max(action.size,seat.defense));
  mark(p,-1,view?{row:seat.row,cards:view.encounter.rows[p.id]}:null);
}
// 把命中的火牌留在原位做短特效，牌陣本身立即補位，隊友不會再選到同一張。
function castFlames(p){
  const {used}=attackPath(nextSpell(),crew,dragonCards.length);
  const {indices,points,draws}=selectFlames(dragonCards,used,huntWave.skillRoll);
  if(!indices.size)return;
  simulation?.act(wave,p.id,'active',[...indices]);
  const {active:name,element}=heroes[p.hero];
  const tick=ledger(),before=rivalShot();
  spendCharge(p);
  resetCursor(p);
  oldCount-=[...indices].filter(i=>i<oldCount).length;
  burnt+=indices.size;
  dragonCards=dragonCards.filter((_,i)=>!indices.has(i));
  p.line=name+'・燒掉 '+indices.size+' 張';
  const hit=elementHit(damageFor(p,'skill'),{element,points,draws,depth:5,damage:partition([element],points)},{percent:attackPercent(p)});
  p.moves.push({name,skill:true,hits:[],blast:indices.size,draws,power:hit.points});
  const blow=strikeRule(p,hit),delta=tick();
  const view=captureView(p),next=finishRule(p,tick);
  const task=show(p,async()=>{
    const ms=motion.matches?60:360,fx=$('magic'),root=fx.getBoundingClientRect();
    const flames=[];
    if(!simulation?.headless){
      drawRival(before.cards,before.live);
      for(const i of indices){
        const tile=$('rivalCards').children[i],r=tile.getBoundingClientRect();
        const flame=tile.cloneNode(true);
        flame.className='flameTile';
        Object.assign(flame.style,{left:r.left-root.left+'px',top:r.top-root.top+'px',width:r.width+'px',height:r.height+'px'});
        fx.append(flame);flames.push(flame);
        animate(flame,[{transform:'scale(1)'},{transform:'scale(1.18)',filter:'brightness(1.6)',offset:.48},
          {transform:'translateY(-50%) scale(.5)',opacity:0}],ms);
      }
    }
    mark(p,-1,view&&{row:view.seat.row,cards:view.encounter.rows[p.id]});
    banner(p.name+' '+name,'燒掉 '+indices.size+' 張　首領抽回 '+draws+' 張',true);
    advance(delta);strikeView(p,hit,p,blow);
    paintFrame(p,view);
    await wait(ms);
    for(const el of flames)el.remove();
    if(next)await lockView(p,next);
  });
  afterRule();
  return task;
}
function castShield(p){
  simulation?.act(wave,p.id,'active');
  const {active:name,element}=heroes.yukino;
  const tick=ledger();
  const shield=iceShield(p.row),from=p.defense;
  spendCharge(p);p.defense+=shield;
  p.line=name+'・防禦 ＋'+shield+' 格';
  p.moves.push({name,skill:true,hits:[],shield});
  resetCursor(p);
  const view=captureView(p),next=finishRule(p,tick);
  const task=show(p,async()=>{
    redraw(p,view);paintFrame(p,view);
    banner(p.name+' '+name,from+' 格 → '+(from+shield)+' 格');
    const ms=motion.matches?50:350;
    animate(p.hand,[{filter:'brightness(1.55)'},{filter:'none'}],ms);
    for(const el of [...p.hand.children].slice(from,from+shield)){
      animate(el,[{boxShadow:'inset 0 0 15px '+glow[element]},{boxShadow:'none'}],ms);
    }
    [784,1175,1568].forEach((f,i)=>note(f,.3,.04,i*.06));
    await wait(ms);
    if(next)await lockView(p,next);
  });
  afterRule();
  return task;
}
function bloodFX(p,healing){
  const color=healing?'#76ffd7':'#ff427d';
  const heart=p.get('hearts'),r=heart.getBoundingClientRect();
  animate(heart,[{color,transform:'scale(1.25)'},{transform:'none'}],360);
  animate($('avatar'+p.id),[{filter:'drop-shadow(0 0 14px '+color+') brightness(1.6)'},{filter:'none'}],420);
  popRing(r.left+r.width/2,r.top+r.height/2,color,45);
  note(healing?523:196,.35,.055,0,'triangle',healing?1046:65);
}
function castRage(p){
  simulation?.act(wave,p.id,'active');
  const {active:name}=heroes.yozuki;
  const tick=ledger();
  spendCharge(p);p.enraged=true;
  Object.assign(p,payHealth(p,rageCost));
  p.line=name+'・付 '+rageCost+' 血，暗傷加倍';
  p.moves.push({name,skill:true,hits:[],cost:rageCost});
  resetCursor(p);
  const chances=p.chances,view=captureView(p),next=finishRule(p,tick);
  const task=show(p,async()=>{
    mark(p,-1,view&&{row:view.seat.row,cards:view.encounter.rows[p.id]});
    paintFrame(p,view);
    banner(p.name+' '+name,'本波暗傷加倍　吸血剩 '+chances+' 次',true);
    bloodFX(p,false);
    await wait(motion.matches?50:350);
    if(next)await lockView(p,next);
  });
  afterRule();
  return task;
}
// ── 連線共鬥的指令 ──
// 房主直接裁決自己的操作；訪客在本機立即預演，同時把意圖送給房主。
// 房主依到達順序排定每道指令並廣播，大家依同一順序套用。訪客的預演若與房主排的順序不同，
// 就從這一波的起點依房主的順序重算，再把畫面修正到一致。
let silent=false;
// 房主已排定的指令（含別人的與自己已被確認的），以及自己送出、還沒被確認的預演。
const confirmed=[],predicted=[];
const sameAct=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2].join()===b[2].join();
function command(p,kind,indices=[]){
  if(!online||p.id!==onlineSeat||onlinePaused)return;
  if(onlineHost)return void onlineAct(p.id,kind,indices);
  if(!applyAct(p.id,kind,indices))return;
  const act=[p.id,kind,indices];
  predicted.push(act);
  // 房主一直沒有回覆（訊息遺失、斷線）時，預演不能永遠掛著，過一陣子就收回。
  setTimeout(()=>{if(predicted[0]===act)denied()},12000);
  parent.postMessage({type:'online-command',kind,indices,round},'*');
}
// 第一波開場演出還沒結束時收到的指令先排隊，演出結束再依序套用。
let awaitingPlay=true;
const onlineQueue=[];
// 房主：這一波已成立並廣播的指令（依順序）。有人重連時連同波初狀態補給他，換波與重試時清空。
const hostLog=[];
// 這一波的編號：每次開波或重試加一，所有人數到同一個數字。舊的一波留下的指令不能套用到新的一波。
let round=0;
// 訪客：房主排好順序、但還沒輪到的指令。換波與重試要等這一端演出完才執行，後面的指令跟著等。
const inbox=[];
let restoring=false;
const heldActs=[];
function onlineAct(seat,kind,indices=[],actRound){
  if(!onlineHost){
    // 重連還原中：還原完成後再接上，免得被還原前的開場動作搶先套用。
    if(restoring){heldActs.push([seat,kind,indices]);return true}
    inbox.push([seat,kind,indices]);pump();return true;
  }
  if(awaitingPlay){onlineQueue.push([seat,kind,indices,actRound]);return true}
  const ok=!onlinePaused&&(actRound===undefined||actRound===round)&&applyAct(seat,kind,indices);
  if(ok)hostLog.push([seat,kind,indices]);
  parent.postMessage({type:ok?'online-applied':'online-rejected',seat,kind,indices,round:actRound},'*');
  return ok;
}
function drainOnline(){
  awaitingPlay=false;
  while(onlineQueue.length&&!awaitingPlay)onlineAct(...onlineQueue.shift());
  pump();
}
// 訪客依房主的順序處理收到的指令。
// 告訴房間頁：這個畫面是否已經完整打完（獲勝或有人倒下，而且房主排的指令都處理完了）。
let lastOver=false;
function reportOver(){
  if(!online)return;
  const over=phase==='end'&&!ending&&!inbox.length&&(!boss||players.some(p=>!p.health));
  if(over===lastOver)return;
  lastOver=over;
  parent.postMessage({type:'online-over',over},'*');
}
function pump(){pumpInbox();reportOver()}
function pumpInbox(){
  if(!online||onlineHost)return;
  while(inbox.length){
    if(awaitingPlay||ending)return;
    const [seat,kind,indices]=inbox[0];
    if(kind==='advance'){
      if(phase!=='end')return;
      inbox.shift();wave++;void prepare();
    }else if(kind==='retry'){
      if(phase==='busy')return;
      inbox.shift();void prepare(true);
    }else{
      inbox.shift();ordered(seat,kind,indices);
    }
  }
}
// 訪客收到房主排好順序的一道指令。
function ordered(seat,kind,indices){
  const act=[seat,kind,indices];
  if(seat===onlineSeat&&predicted.length&&sameAct(predicted[0],act)){
    // 房主確認了我的預演：畫面早就播過了，什麼都不用動。
    confirmed.push(predicted.shift());
    void checkEnd();
    return;
  }
  confirmed.push(act);
  if(seat===onlineSeat)predicted.length=0;
  if(predicted.length||seat===onlineSeat){
    // 別人的指令排在我的預演前面：先照到達順序套上去，再用房主的順序重算並比對。
    applyAct(seat,kind,indices);
    reconcile();
  }else applyAct(seat,kind,indices);
  void checkEnd();
}
// 房主沒收我的預演（例如牌已被別人先動過）。
// 換波或重試前送出的舊指令被拒絕（帶著舊的 round）時，不能收回新一波的預演。
function denied(deniedRound){
  if(deniedRound!==undefined&&deniedRound!==round)return;
  if(!predicted.length)return;
  predicted.shift();
  reconcile();
  void checkEnd();
}
// 規則狀態的摘要：兩份狀態摘要相同，代表畫面不用修正。
const ruleKeys=seatKeys.filter(key=>!['hint','selected','aim','cursor'].includes(key));
function digest(){
  return JSON.stringify([boss,total,best,aid,brokenBy,scattered,burnt,oldCount,dragonCards,encounter,[...landed.keys()],
    players.map(p=>[ruleKeys.map(key=>p[key]),p.moves.length,p.continuing,p.fireRemoved,p.frostIce])]);
}
// 從這一波的起點依序重算，不播演出，也不動玩家正在做的選牌與拖曳。
function rebuild(log){
  const keep=players.map(p=>({gesture:p.gesture,selected:p.selected,cursor:p.cursor,hint:p.hint,aim:p.aim,
    path:p.path.getAttribute('d')}));
  silent=true;
  try{
    resetWave(false);
    phase='play';ending=false;
    for(const p of players)p.state='free';
    for(const [seat,kind,indices] of log)applyAct(seat,kind,indices);
  }finally{
    silent=false;
    players.forEach((p,i)=>{
      const {path,...ui}=keep[i];
      Object.assign(p,ui);
      if(path===null)p.path.removeAttribute('d');else p.path.setAttribute('d',path);
    });
  }
}
// 以房主的順序為準重算；結果與畫面上的狀態不同，就換掉整條時間線並重畫。
function reconcile(){
  // 已經在結算的波不重算：結算要等預演全部確認，這時畫面與房主一致。
  if(phase!=='play'||ending)return;
  const live=digest();
  rebuild([...confirmed,...predicted]);
  if(digest()!==live){
    epoch++;
    for(const p of players){p.playing=0;p.show=Promise.resolve()}
    repaintAll();
  }
  void checkEnd();
}
function repaintAll(){
  shown.boss=boss;shown.total=total;shown.best=best;
  stage.classList.toggle('cracked',landed.size>0&&!brokenBy);
  stage.classList.toggle('charging',raging());
  // 被中止的演出留下的暫時特效一併清掉；牌列換了，舊的選牌位置也不再有意義。
  $('magic').replaceChildren();$('scatterFx').replaceChildren();
  for(const p of players){
    resetCursor(p);
    $('meter'+p.id).toggleAttribute('data-landed',landed.has(p.id));
    $('avatar'+p.id).classList.toggle('fallen',!p.health);
    draw(p);
  }
  drawRival(dragonCards,liveDraws());
  document.documentElement.dataset.repaints=String(Number(document.documentElement.dataset.repaints??0)+1);
  refresh();
}
// 規則層套用一道指令，成立傳回 true。不看這一席的畫面狀態（演出、拖曳、選牌），只看規則。
function applyAct(seat,kind,indices){
  const p=players[seat];
  if(!p||phase!=='play'||!Array.isArray(indices)||!unlocked(p))return false;
  if(p.gesture){if(silent)p.gesture=null;else cancelInput(p)}
  const had=p.aim;
  p.aim=kind==='aid'?'aid':'';
  const fail=()=>{p.aim=had;return false};
  const [a,b]=indices;
  if(kind==='pair'){
    if(indices.length!==2||p.state!=='free'||p.left<1||!mayPair(p,a,b))return fail();
    void execute(p,'pair',a,b);
  }else if(kind==='aid'){
    if(indices.length!==1||!canAid(p))return fail();
    void execute(p,'aid',a);
  }else if(kind==='active'){
    if(!canCast(p))return fail();
    void execute(p,'active');
  }else if(kind==='ward'){
    if(!wardOK(p))return fail();
    void lockIn(p,true);
  }else if(kind==='finish'){
    if(!canFinish(p))return fail();
    void lockIn(p);
  }else if(kind==='settle'){
    if(p.state!=='free'||hasPair(p))return fail();
    void finishAction(p);
  }else if(kind==='continue'){
    if(!canPursue(p))return fail();
    p.continuing=true;
    resetCursor(p);
    if(!silent){mark(p);refresh()}
  }else return fail();
  return true;
}
if(online)window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin)return;
  const m=e.data;
  if(m?.type==='online-apply'&&Number.isInteger(m.seat)&&typeof m.kind==='string')onlineAct(m.seat,m.kind,m.indices,Number.isInteger(m.round)?m.round:undefined);
  else if(m?.type==='online-denied')denied(m.round);
  else if(m?.type==='online-wave-host'){hostWave=m.snapshot;checkWave()}
  else if(m?.type==='online-pause'){onlinePaused=m.on===true;if(action)refresh()}
  else if(m?.type==='online-seats'&&Array.isArray(m.seats)&&m.seats.length===crew){
    onlineTags=m.seats;dressSeats();describeSeats();
    // 破月與援護斬的人名是當時記下的文字，跟著換成新的 ID。
    if(brokenBy)brokenBy=named();
    for(const p of players)for(const move of p.moves)if(move.aidedBy!==undefined)move.name=players[move.aidedBy].name+' 援護斬';
    if(action){for(const p of players)if(!p.playing)mark(p);refresh()}
  }
  else if(m?.type==='online-proxy'&&onlineHost&&Array.isArray(m.seats)){
    proxied.clear();for(const i of m.seats)if(Number.isInteger(i))proxied.add(i);
    if(action)refresh();
  }
  else if(m?.type==='online-dump-request'&&onlineHost){
    // 房主轉移後新房主還在從波初狀態還原：等還原完再回答，免得補給重連者一份空的戰況。
    if(restoring)pendingDumps.push(m.to);else sendDump(m.to);
  }else if(m?.type==='online-restore'&&onlineRestore&&m.dump)void restoreWave(m.dump);
});
const pendingDumps=[];
function sendDump(to){
  parent.postMessage({type:'online-dump',to,dump:{snapshot:waveStart,round,log:hostLog.slice()}},'*');
}
// 重連的玩家：用房主補給的波初狀態開這一波，再把這一波已成立的指令靜默重算一遍，接回目前的戰況。
async function restoreWave(dump){
  const {snapshot,log,round:hostRound}=dump;
  if(!snapshot||!Array.isArray(log))return;
  restoring=true;
  wave=snapshot.wave;dragonCards=snapshot.rivalCards.slice();
  ({boss,aid,best,bestOpening,flawless}=snapshot.progress);
  players.forEach((p,i)=>Object.assign(p,snapshot.seats[i]));
  // 房主的波次編號減一：prepare 會加一，之後送出的指令才對得上房主。
  round=Number.isInteger(hostRound)?hostRound-1:0;
  await prepare();
  confirmed.length=0;
  for(const act of log)confirmed.push(act);
  rebuild(confirmed);
  epoch++;
  for(const p of players){p.playing=0;p.show=Promise.resolve()}
  repaintAll();
  void checkEnd();
  restoring=false;
  for(const act of heldActs.splice(0))inbox.push(act);
  pump();
  for(const to of pendingDumps.splice(0))sendDump(to);
}
// 隊友的游標：房間頁收不到 iframe 內的滑鼠，由戰鬥畫面回報位置（畫面比例，房間頁負責限速）。
if(online){
  const cursorTo=(x,y,lane)=>parent.postMessage({type:'online-cursor',x,y,lane},'*');
  window.addEventListener('pointermove',e=>{
    // 每個人的手牌列順序不同：指著手牌列時回報席位與在那一列裡的高度，隊友才看得到指著同一排。
    // 拖曳時事件會固定送給起點的牌，所以用座標找，不看 e.target。
    const row=players.find(p=>{const box=p.pane.getBoundingClientRect();return e.clientY>=box.top&&e.clientY<box.bottom});
    if(!row)return cursorTo(e.clientX/innerWidth,e.clientY/innerHeight);
    const box=row.pane.getBoundingClientRect();
    cursorTo(e.clientX/innerWidth,(e.clientY-box.top)/box.height,row.id);
  });
  document.documentElement.addEventListener('pointerleave',()=>cursorTo(null,null));
}
// 通知房間頁：這個畫面已經在聽指令了，之前壓著的指令可以送來。
if(online)parent.postMessage({type:'online-ready'},'*');
// 房主在每波開始時廣播的波初狀態：訪客留一份，並與自己算出來的核對。
let waveStart=null,hostWave=null;
function checkWave(){
  if(!hostWave||!waveStart||hostWave.wave!==waveStart.wave)return;
  document.documentElement.dataset.waveCheck=JSON.stringify(hostWave)===JSON.stringify(waveStart)?'ok':'mismatch';
}

// 先完成當下的指標事件。就緒排可被牽動，不能因此再取得行動權。
function resolvePending(){
  if(phase!=='play'||!boss||!online&&paused()||!encounter.pending.length)return;
  // 連線時各端的選牌與視窗不同，結算不能看它們，否則各端會算出不同的結果。
  const target=takePending(encounter,seat=>{
    const p=players[seat];
    return !online&&(!!p.gesture||p.selected>=0||!!p.aim);
  });
  if(!target)return;
  // 連線時各端的拖曳狀態不同，連動不能被本機拖曳擋掉，否則這一端會與其他端分歧。
  if(online&&players[target.seat].gesture)cancelInput(players[target.seat]);
  void execute(players[target.seat],'linked',target.index);
}
function execute(p,kind,a,b){
  const crossed=kind==='linked',wasReady=p.state==='ready';
  if(!(unlocked(p)||crossed&&wasReady)||p.gesture)return;
  const helper=kind==='aid',cut=helper||kind==='active'||crossed;
  if(kind==='active'){
    if(!canCast(p))return;
    if(p.hero==='homura')return castFlames(p);
    if(p.hero==='yukino')return castShield(p);
    if(p.hero==='yozuki')return castRage(p);
    a=selectThunder(p.row,huntWave.skillRoll,allowed(p));
  }else if(helper){
    if(p.aim!=='aid'||!canAid(p)||!Number.isInteger(a)||a<0||a>=p.row.length||b!==undefined)return;
  }else if(!crossed&&(p.state!=='free'||p.left<1||!mayPair(p,a,b)))return;
  simulation?.act(wave,p.id,kind,b===undefined?[a]:[a,b]);
  const steps=cascade(p.row,a,b);
  const attack=cut?'skill':p.left===2?'first':'second';
  const damage=damageFor(p,attack);
  const move=handMove(p.hero,p.row,steps,cut,crossed?1:p.chain,p.enraged);
  const secondPair=!cut&&p.left===1;
  const opening=p.id===0&&!cut&&p.left===2?{
    wave,weapon:p.weapon,hero:p.hero,enraged:p.enraged,passive:p.passive,health:p.health,chances:p.chances,
    progress:p.progress,fireRemoved:p.fireRemoved,bossLife:boss,damageWave:structuredClone(damage),row:p.row.slice(),
    locked:encounter.rows[p.id].flatMap((card,i)=>card.mark?.locked?[i]:[]),
    pair:steps[0],
  }:null;
  const actor=helper?helperFor(p):p;
  const linked=!cut&&p.row[a]!==p.row[b];
  const weapon=openingSword(p),art=linked?(hasSurge(p)?'引雷':swords[weapon].art):'';
  if(linked)move.name=art+'・'+move.name;
  if(kind==='active')move.name=heroes[p.hero].active;
  if(crossed){move.name='跨排連動';move.crossed=true}
  if(helper){move.name=actor.name+' 援護斬';move.aidedBy=actor.id;aid=false}
  // 規則先算完整招。演出照這份結果重播，所以兩席同時出招時，結果只取決於哪個指令先到。
  const tick=ledger();
  const startRow=p.row.slice(),startCards=structuredClone(encounter.rows[p.id]);
  p.aim='';resetCursor(p);
  if(kind==='active')spendCharge(p);
  if(!cut){p.left--;p.chain=0}
  p.line=cut?move.name+'・接續連消':linked?art+'・跨色配對':'兩張配對';
  const first=captureView(p);
  const cardIds=encounter.rows[p.id].map(card=>card.id);
  const rawHits=move.hits;
  let ids=p.row.map((_,i)=>i),count=0,pendingHeal=0;
  move.power=0;move.hits=[];
  const frames=[];
  for(const [k,indices] of steps.entries()){
    if(!boss)break;
    const raw=rawHits[k];
    const hit=elementHit(damage,raw,{percent:attackPercent(p)});
    move.hits.push(hit);move.power+=hit.points;
    count+=hit.count;p.chain=hit.depth;p.peak=Math.max(p.peak,p.chain);best=Math.max(best,p.peak);
    p.charge=chargeAfter(p.charge,hit.removed,p.hero);
    p.line=(hit.cut?move.name:(helper?'援護・':'')+p.chain+' 連')+'　消掉 '+count+' 張';
    if(p.passive==='frost'){
      const {total,shield}=frostAfter(p.frostIce,iceShield(hit.removed));
      p.frostIce=total;p.defense+=shield;
      if(shield)p.line+='　寒霜結界・防禦 ＋1 格';
    }
    const blow=strikeRule(p,hit);
    const effect=applyHit(battle,encounter,{
      seat:p.id,kind:attack,depth:hit.depth,cut:hit.cut,ids:indices.map(i=>cardIds[i]),
    },boss);
    const scatter=effect.scatter?scatterRule(p,effect.scatter):null;
    pendingHeal+=effect.heal;
    const crack=effect.crack?breakRule(p,p.chain+' 連'):null;
    // 這一步消掉的牌離開手牌，後面的牌補位。畫面依各步的牌陣逐步重畫。
    const shown=ids,row=[],rest=[];
    ids.forEach((id,i)=>{if(!indices.includes(id)){row.push(p.row[i]);rest.push(id)}});
    p.row=row;ids=rest;
    frames.push({indices,raw,hit,blow,scatter,crack,shown,rest,row,cards:structuredClone(encounter.rows[p.id]),
      chain:p.chain,alive:boss>0,view:captureView(p),delta:tick(),
      duration:motion.matches?48:Math.max(98,190-raw.depth*12)});
  }
  const removed=move.hits.flatMap(hit=>hit.removed);
  if(p.hero==='homura')move.burn=removed.filter(c=>c===heroes.homura.element).length;
  const bonus=handAttackBonus(p.passive,p.fireRemoved,removed,secondPair);
  p.fireRemoved=bonus.fireRemoved;
  let fixed=null;
  if(boss&&bonus.fixed){
    move.fixed=bonus.fixed;move.power+=bonus.fixed;
    p.line+= '　'+passiveName(p.passive)+' ＋'+bonus.fixed+' 點';
    const hit={points:bonus.fixed,fixed:bonus.fixed,depth:1,removed:[],damage:partition([],0)};
    fixed={hit,blow:strikeRule(p,hit)};
  }
  const restored=bossHealing(encounter,boss,pendingHeal,dragonHP);
  if(restored){
    boss+=restored;move.bossHeal=restored;
    p.line+='　'+enemy.short+'回復 '+restored+' 血';
  }
  // 第一對既保留起手牌序，也保留命中時實際結算出的傷害。
  if(opening&&move.hits.length&&(!bestOpening||move.hits.length>bestOpening.chain||
      move.hits.length===bestOpening.chain&&move.power>bestOpening.power)){
    bestOpening={...opening,chain:move.hits.length,power:move.power,fixed:move.fixed??0,
      hits:structuredClone(move.hits),bossHeal:move.bossHeal??0};
  }
  if(move.hits.length)p.moves.push(move);
  const settleOnly=crossed&&wasReady;
  let refilled=false;
  if(!settleOnly&&!cut&&boss){
    completePair(battle,encounter,p.id);
    if(battle.afterPair){
      p.row=handColors(encounter,p.id);
      refilled=true;
    }
  }
  const tail=tick(),settled=captureView(p);
  const next=settleOnly?null:finishRule(p,tick);
  const task=show(p,async()=>{
    // 演出：依規則算好的畫格播放。每一格只讀自己那一格的狀態。
    mark(p,-1,{row:startRow,cards:startCards});
    paintFrame(p,first);
    if(linked){
      if(!bot(p))banner(p.name+' '+art,symbols[startRow[a]]+' ＋ '+symbols[startRow[b]],false,420);
      if(!simulation?.headless&&!motion.matches&&weapon!=='basic')swordFlash(weapon,[p.hand.children[a],p.hand.children[b]]);
      for(const i of [a,b]){
        const el=p.hand.children[i],r=el.getBoundingClientRect();
        popRing(r.left+r.width/2,r.top+r.height/2,weapon==='basic'?'#ffe88f':swords[weapon].color,Math.max(20,r.width));
        animate(el,[{filter:'brightness(1.8)'},{filter:'brightness(1)'}],230);
      }
      const pitch=weapon==='crab'?392:weapon==='dragon'?880:698;
      note(pitch,.15,.026);note(pitch*1.5,.17,.027,.055);
    }
    if(cut){
      lightning(p.hand.children[a]);
      banner(move.name,helper?actor.name+' 支援 '+p.name:p.name+' 接招',helper);
      await wait(motion.matches?40:225);
    }
    for(const [k,f] of frames.entries()){
      const els=f.indices.map(id=>p.hand.children[f.shown.indexOf(id)]);
      await collapse(els,f.raw);
      advance(f.delta);
      strikeView(p,f.hit,actor,f.blow);
      if(f.scatter)scatterView(p,f.scatter);
      if(!f.hit.cut&&(!p.auto||!players.some(q=>!q.auto&&q.playing)))banner(p.name+'・'+f.chain+' 連',skillName(f.chain)+'　'+f.hit.points+' 點',f.chain>=5);
      compactView(p,f);
      if(f.alive)for(const id of frames[k+1]?.indices??[])p.hand.children[f.rest.indexOf(id)].classList.add('join');
      paintFrame(p,f.view);
      if(f.crack)await breakView(p,f.crack);
      await wait(f.duration+(motion.matches?1:60));
    }
    advance(tail);
    if(fixed)strikeView(p,fixed.hit,p,fixed.blow);
    if(restored)banner(enemy.short+'回復 '+restored+' 血');
    if(refilled)redraw(p,settled);
    paintFrame(p,settled);
    if(next)await lockView(p,next);
  });
  afterRule();
  return task;
}
function hasPair(p){
  return p.row.some((_,i)=>p.row.some((_,j)=>j>i&&mayPair(p,i,j)));
}
const cpuConsidersPair=p=>bot(p)&&(p.cpuStyle!=='balanced'||
  (battle.danger?.(encounter.rows[p.id])??0)>=p.health);
// 規則：出招後這一席接下來的狀態。需要自動收招時，傳回要播放的收招段。
function finishRule(p,tick){
  if(!boss){p.state='ready';return null}
  // 開盾可在第一次配對前就守住。等待玩家決定時仍可直接選牌。
  const choose=p.continuing||(!bot(p)&&!autoFollow.checked)||p.hero==='yukino'&&p.defense>baseDefense||
    cpuConsidersPair(p);
  if(p.left>0&&(p.left===2||!safe(p)||choose)&&hasPair(p)){p.state='free';return null}
  p.state='offer';
  if(canCast(p)||!safe(p))return null;
  return lockRule(p,false,tick);
}
// 玩家或電腦自己決定不再出招時，由這裡結束這一席的出招階段。
function finishAction(p){
  const tick=ledger(),next=finishRule(p,tick);
  if(!next){refresh();if(!silent)void checkEnd();return}
  const task=show(p,()=>lockView(p,next));
  afterRule();
  return task;
}
function pursuitMoves(p){
  const start=p.moves.findIndex(move=>!move.skill);
  return p.moves.slice(start).filter(move=>!move.crossed);
}
function lockIn(p,useWard=false){
  const tick=ledger(),script=lockRule(p,useWard,tick);
  if(!script)return;
  const task=show(p,()=>lockView(p,script));
  afterRule();
  return task;
}
// 規則：用護符、追擊、收招。傳回演出需要的結果，不能收招時傳回 null。
function lockRule(p,useWard,tick){
  if(phase!=='play'||p.aim||p.state==='ready'||(useWard&&!wardOK(p)))return null;
  simulation?.act(wave,p.id,useWard?'ward':canPursue(p)?'follow':'finish');
  resetCursor(p);p.line='收招';
  const script={};
  if(useWard){
    const from=p.defense;
    p.ward=false;p.defense+=wardBonus;p.line='潮汐護符・防禦擴至 '+p.defense+' 格';
    script.ward={from,to:p.defense,view:captureView(p)};
    if(p.left===1&&(!bot(p)&&!autoFollow.checked||cpuConsidersPair(p)&&hasPair(p))){
      script.next=finishRule(p,tick);
      return script;
    }
  }
  if(canPursue(p)&&boss>0){
    const moves=pursuitMoves(p),move=moves.at(-1);
    const all=moves.flatMap(m=>m.hits.flatMap(h=>h.removed));
    const fixed=passiveFor(p.passive)?.followUp??0;
    const hit=elementHit(damageFor(p,'follow'),followUp(p.hero,all,p.enraged),{fixed,percent:attackPercent(p)});
    move.followUp=hit;p.left=0;p.line='追擊 ＋'+hit.points;
    if(p.id===0&&bestOpening?.wave===wave)bestOpening={...bestOpening,pursuit:hit.points};
    const blow=strikeRule(p,hit);
    const effect=applyHit(battle,encounter,{seat:p.id,kind:'follow',depth:hit.depth,ids:[]},boss);
    const crack=effect.crack?breakRule(p,'追擊'):null;
    script.pursuit={hit,blow,crack,delta:tick()};
  }
  p.state='ready';
  script.view=captureView(p);
  return script;
}
async function lockView(p,script){
  if(script.ward){
    const {from,to,view}=script.ward;
    redraw(p,view);paintFrame(p,view);
    banner('潮汐護符',p.name+'　'+from+' 格 → '+to+' 格');note(523,.32);note(784,.38,.045,.1);
    animate(p.hand,[{filter:'brightness(1.45)'},{filter:'none'}],400);
    await wait(motion.matches?50:420);
  }
  if(script.next)return lockView(p,script.next);
  if(script.pursuit){
    const {hit,blow,crack,delta}=script.pursuit;
    banner(p.name+' 追擊','再打 '+hit.points+' 點',true);
    advance(delta);strikeView(p,hit,p,blow);
    paintFrame(p,script.view);
    if(crack)await breakView(p,crack);
    await wait(motion.matches?60:355);
  }
  paintFrame(p,script.view);
}
async function checkEnd(){
  try{await settle()}
  catch(error){if(error!==cancelled)throw error}
}
async function settle(){
  // 訪客還有預演沒被房主確認時先不結算，免得這一波被推翻後已經收尾。
  if(silent||ending||phase!=='play'||predicted.length)return;
  if(boss>0&&encounter.pending.length)resolvePending();
  if(boss>0&&(encounter.pending.length||!players.every(p=>p.state==='ready')))return;
  if(acting())return;
  ending=true;phase='busy';
  for(const p of players){p.state='ready';p.aim='';resetCursor(p);mark(p)}
  refresh();await wait(motion.matches?30:220);
  const result=settleEncounter(battle,encounter,players,boss);
  if(boss){
    const {element,passive}=heroes.yukino;
    for(const p of players){
      if(p.hero!=='yukino')continue;
      p.counter=result.counters[p.id];
      if(p.counter)strikeBoss(p,{element,points:p.counter,depth:1,damage:partition([element],p.counter)});
    }
    const points=result.counters.reduce((sum,n)=>sum+n,0);
    if(points){
      banner(passive,'合計 '+points+' 點',true);refresh();
      await wait(motion.matches?60:365);
    }
  }
  if(result.teamHit){
    teamHit=result.teamHit;
    boss=Math.max(0,boss-teamHit);
    total+=teamHit;
    takeCards(teamHit);
    banner('全隊合擊',teamHit+' 點',true);
    refresh();
    await wait(motion.matches?60:360);
  }
  if(result.roar){await fireRoar(result.roar);roarLoss=result.roar}
  stage.classList.remove('charging');
  for(const p of players){
    p.blocked=boss?outside(p)-outsideDamage(p):0;
    if(p.blocked)p.shellUsed=true;
    p.extraLoss=result.extra[p.id];
    p.loss=result.losses[p.id];
    Object.assign(p,payHealth(p,p.loss));
    if(p.passive==='forest'){
      const {streak,heal}=blessingAfter(p.health,p.blessingStreak,!!(p.loss||p.enraged));
      p.blessingStreak=streak;p.blessingHealed=heal;p.health+=heal;
      if(heal)bloodFX(p,true);
    }
    if(p.loss)animate($('avatar'+p.id),[{filter:'brightness(2.1)'},{transform:'translateX(-15px)'},{filter:'none'}],300);
    if(p.loss)animate(p.hand,[{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],260);
  }
  // 夜月付血也算失血，吸回血量並不撤銷；重試才還原波初紀錄。
  if(players.some(p=>p.loss||p.enraged))flawless=false;
  const dead=players.some(p=>!p.health);
  if(players.some(p=>p.loss))note(150,.43,.09,0,'triangle',40);
  else [523,659,784,1047].forEach((f,i)=>note(f,.32,.047,i*.075));
  phase='end';ending=false;
  stage.classList.toggle('defeated',!boss);
  for(const p of players){
    $('avatar'+p.id).classList.toggle('fallen',!p.health);
    mark(p);
  }
  banner(!boss?'討伐成功':dead?'再戰一次':players.some(p=>p.loss)?'合計 '+total+' 點':'全隊無傷',
    '隊伍威力 '+total+'　最高 '+Math.max(...players.map(p=>p.peak))+' 連',!boss);
  // 同一場只結算每個門檻一次。重試可以重打傷害，不能重抽報酬。
  paid=Math.max(paid,boss?currentForm():lastForm);
  settled=boss===0;renderCargo();notifyPort('progress');
  if(!dead&&boss>0)evolve();
  refresh();
  simulation?.capture('settled',simulationState());
  pump();
}

function aimAid(p){
  if(!idle(p)||p.gesture||!canAid(p))return;
  p.aim=p.aim?'':'aid';
  resetCursor(p);mark(p);refresh();
}
function pick(p,i){
  if(!idle(p)||i<0||i>=p.row.length)return;
  unlock();
  if(p.aim){if(online)command(p,'aid',[i]);else void execute(p,'aid',i);return}
  if(p.state!=='free'||bot(p)||!selectable(encounter,p.id,i))return;

  if(p.selected===i)p.selected=-1;
  else if(p.selected>=0&&mayPair(p,p.selected,i)){if(online)command(p,'pair',[p.selected,i]);else void execute(p,'pair',p.selected,i);return}
  else p.selected=i;
  p.hint=-1;note(370+i*8,.12,.027);mark(p);updatePlayer(p);updatePartner();
  if(p.selected<0)resolvePending();
}
function canInput(p){
  return idle(p)&&(!!p.aim||!bot(p)&&p.state==='free');
}
function atPoint(p,e){
  const tile=document.elementFromPoint(e.clientX,e.clientY)?.closest('.card');
  return tile&&p.hand.contains(tile)?+tile.dataset.i:-1;
}
function cancelInput(p){
  if(p.gesture)p.selected=p.gesture.old;
  p.gesture=null;p.path.removeAttribute('d');mark(p);refresh();
}
function wire(p){
  const hand=p.hand;
  hand.tabIndex=-1;
  hand.addEventListener('pointerdown',e=>{
    if(!canInput(p)||p.gesture||e.button!==0)return;
    const from=atPoint(p,e);
    if(from<0||!p.aim&&!selectable(encounter,p.id,from))return;

    unlock();p.cursor=-1;
    p.gesture={id:e.pointerId,from,x:e.clientX,y:e.clientY,old:p.selected,drag:false};
    hand.setPointerCapture(e.pointerId);refresh();
  });
  hand.addEventListener('pointermove',e=>{
    const g=p.gesture;
    if(!g||g.id!==e.pointerId||p.aim||(!g.drag&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<8))return;
    g.drag=true;p.selected=g.from;
    const dest=atPoint(p,e);
    mark(p,mayPair(p,g.from,dest)?dest:-1);
    const r=hand.children[g.from].getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    p.path.setAttribute('d','M'+x+' '+y+' Q'+(x+e.clientX)/2+' '+(Math.min(y,e.clientY)-36)+' '+e.clientX+' '+e.clientY);
  });
  hand.addEventListener('pointerup',e=>{
    const g=p.gesture;if(!g||g.id!==e.pointerId)return;
    const dest=atPoint(p,e);
    cancelInput(p);
    if(!canInput(p))return;
    if(!g.drag&&dest===g.from)pick(p,dest);
    else if(g.drag&&mayPair(p,g.from,dest)){if(online)command(p,'pair',[g.from,dest]);else void execute(p,'pair',g.from,dest)}
    else if(g.drag)p.get('message').textContent=p.aim?status(p):openingSword(p)!=='basic'?swords[p.weapon].rule:hasSurge(p)?'請選同色，或用雷牌配對':'請拖到這排的另一張同色牌';
  });
  for(const event of ['pointercancel','lostpointercapture'])hand.addEventListener(event,e=>{
    if(p.gesture?.id===e.pointerId)cancelInput(p);
  });
  hand.addEventListener('click',e=>{
    const tile=e.target.closest('.card');
    if(tile&&e.detail===0&&canInput(p))pick(p,+tile.dataset.i);
  });
  p.get('active').onclick=()=>{unlock();if(online)command(p,'active');else void execute(p,'active')};
  p.get('help').onclick=()=>{unlock();aimAid(p)};
  p.get('continue').onclick=()=>{
    if(!canInput(p)||p.gesture||!canPursue(p))return;
    if(online)return command(p,'continue');
    p.continuing=true;
    resetCursor(p);mark(p);refresh();
    hand.focus({preventScroll:true});
  };
  p.get('accept').onclick=()=>{if(idle(p)&&canFinish(p)&&!p.gesture){if(online)command(p,'finish');else void lockIn(p)}};
  p.get('charm').onclick=()=>{if(idle(p)&&wardOK(p)&&!p.gesture){if(online)command(p,'ward');else void lockIn(p,true)}};
  p.get('hint').onclick=()=>{
    if(!canInput(p)||p.gesture||p.aim)return;
    if(!hasPair(p))return online?command(p,'settle'):void finishAction(p);
    resetCursor(p);p.hint=choices(p)[0][0][0];mark(p);updatePlayer(p);
    resolvePending();
  };
}
function setDrivers(targets,useCPU){
  if(online||targets.some(p=>!p.id||changingBlocked(p,useCPU)))return;
  unlock();
  for(const p of targets){
    if(p.auto===useCPU)continue;
    p.auto=useCPU;
    clearTimeout(p.timer);p.timer=0;
    resetCursor(p);
    if(!p.playing)mark(p);
  }
  refresh();notifyPort('control');
}
function wantsActive(p){
  if(!canCast(p))return false;
  if(p.hero==='yukino')return p.left===2;
  const hold=battle.holdSkill?.(encounter,heroes[p.hero].element)??false;
  if(p.hero==='homura')return wantsFlames(dragonCards,boss,damageFor(p,'skill'),attackPercent(p),hold);
  if(hold)return false;
  if(p.hero==='chidori')return thunderTargets(p.row,allowed(p)).canChain;
  if(p.cpuStyle==='guard'&&p.health-rageCost<=outsideDamage(p))return false;
  return wantsRage(p);
}
const canThink=p=>bot(p)&&idle(p)&&!changingBlocked(p,true)&&!paused();

// 電腦想求援時選哪張牌；不求援傳回 -1。botLike 判斷「這一席是不是電腦（或 AI 代理）」。
function cpuAidTarget(p,botLike){
  if(!canAid(p)||outsideDamage(p)===0)return -1;
  if(p.cpuStyle!=='support'&&!players.every(q=>q.state==='ready'||q.state==='offer'&&botLike(q)))return -1;
  let best=-1, most=0;
  for(let i=0;i<p.row.length;i++){
    const count=cascade(p.row,i).reduce((total,step)=>total+step.length,0);
    if(count>most){best=i;most=count}
  }
  return best;
}
function requestCpuAid(p){
  const best=cpuAidTarget(p,bot);
  if(best<0)return false;
  p.aim='aid';
  void execute(p,'aid',best);
  return true;
}

function cpuChoice(p){
  const pursuit=canPursue(p)?{
    removed:pursuitMoves(p).flatMap(m=>m.hits.flatMap(h=>h.removed)),
    fixed:passiveFor(p.passive)?.followUp,
  }:undefined;
  return chooseCpuMove(p.cpuStyle,battle,encounter,p.id,
    {...p,surge:hasSurge(p),weapon:openingSword(p),percent:attackPercent(p)},boss,
    {rivalCount:dragonCards.length},pursuit);
}

function scheduleAI(){
  for(const p of scheduledSeats){
    if(!canThink(p)){
      clearTimeout(p.timer);p.timer=0;continue;
    }
    if(p.timer)continue;
    // 錯開第一次起手，之後各自連消，不必等其他人的演出。
    const tempo=p.moves.length?580+55*p.id:480+390*p.id;
    p.timer=setTimeout(()=>{
      p.timer=0;
      if(!canThink(p))return;
      if(wantsActive(p)){void execute(p,'active');return}
      if(wardOK(p)&&(p.cpuStyle==='guard'||p.left===1||outside(p)>=2||outside(p)>=p.health)){void lockIn(p,true);return}
      if(p.state==='offer'){
        if(requestCpuAid(p))return;
        // 隊員全都擋不住時不能互相等待。電腦只等仍有機會守住的隊員。
        const possible=players.some(q=>q!==p&&(
          q.state==='free'||safe(q)||
          q.state==='offer'&&!bot(q)&&(canCast(q)||wardOK(q)&&outside(q)<=wardBonus)
        ));
        if(outsideDamage(p)>0&&aid&&possible)return;
        void lockIn(p);return;
      }
      const best=cpuChoice(p);
      if(best?.type==='follow')return void lockIn(p);
      if(best?.type==='pair')return void execute(p,'pair',...best.steps[0]);
      void finishAction(p);
    },motion.matches?110+45*p.id:tempo);
  }
}
// ── 連線：AI 代理 ──
// 斷線的席位被大家選了 AI 代理（或房主強制）後，由房主這端用電腦的判斷替他出招，
// 每一招都像真人的指令一樣編號廣播，所有人照同一順序套用。規則層與真人完全相同。
const proxied=new Set();
const proxyTimers=new Map();
const proxyLike=q=>bot(q)||proxied.has(q.id);
function proxyMove(p){
  if(wantsActive(p))return ['active',[]];
  if(wardOK(p)&&(p.cpuStyle==='guard'||p.left===1||outside(p)>=2||outside(p)>=p.health))return ['ward',[]];
  if(p.state==='offer'){
    const target=cpuAidTarget(p,proxyLike);
    if(target>=0)return ['aid',[target]];
    // 隊員全都擋不住時不能互相等待。只等仍有機會守住的真人隊員。
    const possible=players.some(q=>q!==p&&(
      q.state==='free'||safe(q)||
      q.state==='offer'&&!proxyLike(q)&&(canCast(q)||wardOK(q)&&outside(q)<=wardBonus)
    ));
    if(outsideDamage(p)>0&&aid&&possible)return null;
    return ['finish',[]];
  }
  const best=cpuChoice(p);
  if(best?.type==='follow')return ['finish',[]];
  if(best?.type==='pair')return ['pair',best.steps[0]];
  return ['settle',[]];
}
const canProxy=p=>onlineHost&&proxied.has(p.id)&&unlocked(p)&&!p.playing&&!onlinePaused&&!awaitingPlay&&!ending&&!settled;
function scheduleProxy(){
  if(!onlineHost)return;
  for(const p of players){
    if(!canProxy(p)){clearTimeout(proxyTimers.get(p.id));proxyTimers.delete(p.id);continue}
    if(proxyTimers.has(p.id))continue;
    proxyTimers.set(p.id,setTimeout(()=>{
      proxyTimers.delete(p.id);
      if(!canProxy(p))return;
      const move=proxyMove(p);
      if(move)onlineAct(p.id,move[0],move[1]);
      // 沒有可行的招（例如等隊友）時，等下一次畫面更新再看。
    },motion.matches?150:650+120*p.id));
  }
}
function declineBots(){
  if(phase!=='play'||pendingAid()||now())return;
  for(const p of peers)if(bot(p)&&eligible(p)&&!p.aim)void lockIn(p);
}
$('keepAid').onclick=declineBots;
for(const p of players){
  wire(p);
  if(p.id)p.get('who').onclick=()=>setDrivers([p],!bot(p));
}
window.addEventListener('blur',()=>{for(const p of players)if(p.gesture)cancelInput(p)});
window.addEventListener('keydown',e=>{
  if(paused()||phase!=='play'||e.altKey||e.ctrlKey||e.metaKey)return;
  if(/^Digit[1-4]$/.test(e.code)){
    const seat=Number(e.code.at(-1))-1;
    // 連線時只有自己的席位能操作，固定用第一組按鍵。
    if(!e.repeat)(online?seat?undefined:lead:players[seat])?.get('active').click();
    return;
  }
  if(e.key==='Escape'){
    for(const p of players)if(idle(p)){p.aim='';resetCursor(p);mark(p)}
    refresh();return;
  }
  const keys=['KeyA','KeyD','Space','ArrowLeft','ArrowRight','Enter','KeyJ','KeyL','KeyK','KeyF','KeyH','KeyG'];
  const n=keys.indexOf(e.code);if(n<0)return;
  const p=online?n<6?lead:undefined:players[Math.floor(n/3)];if(!p||!canInput(p)||p.gesture)return;
  if(n%3===2&&n<6&&document.activeElement?.matches('button:focus-visible'))return;
  e.preventDefault();
  // 切到手牌操作時移走按鈕焦點，避免放開空白鍵再次啟動按鈕。
  p.hand.focus({preventScroll:true});
  if(n%3===2){if(!e.repeat)pick(p,Math.max(0,p.cursor));return}
  const step=n%3===0?-1:1;
  let i=p.cursor<0?(step>0?-1:0):p.cursor;
  i=(i+step+p.row.length)%p.row.length;
  p.cursor=i;mark(p);
});
$('partner').onclick=()=>setDrivers(peers,!peers.some(bot));

$('book').onclick=book;
for(const id of ['guidebook','gridDialog','lab'])$(id).addEventListener('close',()=>{
  scheduleAI();
  if(phase==='play'&&encounter.pending.length)void checkEnd();
});
$('sound').onclick=()=>{
  sound=!sound;$('sound').textContent=sound?'音效 開':'音效 關';
  $('sound').setAttribute('aria-pressed',String(sound));
  if(sound){unlock();note(523)}
};
// 連線時只有房主能換波或重試；結果隨指令廣播給所有人。
$('retry').onclick=()=>{
  if(online&&onlinePaused)return;
  if(online){
    if(!onlineHost||now()||settled)return;
    void prepare(true);
    parent.postMessage({type:'online-applied',seat:onlineSeat,kind:'retry',indices:[]},'*');
    return;
  }
  if(!now()&&!settled)void prepare(true);
};
$('advance').onclick=()=>{
  if(phase!=='end'||online&&onlinePaused)return;
  if(online){
    if(!onlineHost)return;
    if(!boss||players.some(p=>p.health<=0)){parent.postMessage({type:'online-finish'},'*');return}
    unlock();
    wave++;void prepare();
    parent.postMessage({type:'online-applied',seat:onlineSeat,kind:'advance',indices:[]},'*');
    return;
  }
  unlock();
  if(!boss||players.some(p=>p.health<=0)){notifyPort('finish');return}
  wave++;void prepare();
};
$('demos').onclick=e=>{
  const b=e.target.closest('button[data-demo]');
  if(b&&!b.disabled){unlock();void demo(patterns[+b.dataset.demo])}
};
$('keys').textContent=online?'A／D 或 ←／→ 移動　　空白或 Enter 選牌　　數字 1 出招':['1P A／D 空白','2P ←／→ Enter','3P J／L K','4P F／H G'].slice(0,crew).join('　　')+'　　數字 '+(crew===1?'1':'1～'+crew)+' 出招';
// 完整的規則狀態，供模擬器比對新舊戰鬥。只輸出具名的純資料，不含選牌、提示等畫面狀態。
function simulationState(){
  return {
    wave,phase,boss,total,aid,paid,settled,flawless,rival:dragonCards.length,
    attack:{id:action.id,title:action.title,form:action.form,size:action.size,bonus:action.bonus},
    next:{id:nextSpell().id,form:nextSpell().form,size:nextSpell().size},
    manualSeats:players.filter(p=>!p.auto).map(p=>p.id),busySeats:players.filter(p=>p.playing>0).map(p=>p.id),
    best,brokenBy,moonHits:[...landed.keys()],scattered,burnt,teamHit,roarLoss,
    rivalCards:dragonCards.slice(),rivalKept:oldCount,drawn:huntWave.drawn,
    encounter:{form:encounter.form,wave:encounter.wave,pairs:encounter.pairs.slice(),counts:encounter.counts.slice(),
      pending:encounter.pending.slice(),flags:{...encounter.flags}},
    rows:players.map(p=>({cards:p.row.slice(),marks:encounter.rows[p.id].map(card=>card.mark?.label??null),
      health:p.health,charge:p.charge,defense:p.defense,power:p.power,counter:p.counter,ward:p.ward,
      state:p.state,pairs:p.left,loss:p.loss,cpuStyle:p.cpuStyle,
      hand:encounter.rows[p.id].map(({id,color,mark})=>({id,color,mark:mark?{...mark}:null})),
      continuing:p.continuing,chain:p.chain,peak:p.peak,line:p.line,moves:p.moves.length,
      enraged:p.enraged,chances:p.chances,progress:p.progress,effective:p.effective,healed:p.healed,
      frostIce:p.frostIce,fireRemoved:p.fireRemoved,broken:p.broken,extraLoss:p.extraLoss,blocked:p.blocked,
      shellUsed:p.shellUsed,blessingStreak:p.blessingStreak,blessingHealed:p.blessingHealed,
      resonanceGain:p.resonanceGain,carry:p.damageWave.carry.slice()})),
  };
}
if(simulation)simulation.attach({
  state:simulationState,
  advance:()=>$('advance').onclick(),
  retry:()=>$('retry').onclick(),
  command:(seat,kind,indices=[])=>{
    const p=players[seat];
    if(!p||now()||!unlocked(p)||bot(p))return false;
    if(kind==='pair'&&(p.state!=='free'||p.left<1||!mayPair(p,...indices))||kind==='active'&&!canCast(p)||
        kind==='ward'&&!wardOK(p)||kind==='finish'&&!canFinish(p))return false;
    if(kind==='pair'||kind==='active')void execute(p,kind,...indices);
    else if(kind==='ward'||kind==='finish')void lockIn(p,kind==='ward');
    else return false;
    return true;
  },
});
if(!simulation?.headless)enemy.stage?.mount?.($('duo'));
if(!onlineRestore)void restart();
