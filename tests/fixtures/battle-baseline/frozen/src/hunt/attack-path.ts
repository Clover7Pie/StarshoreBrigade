type Spell = { id: string; size: number; baseSize: number; bonus: number };

// 只按格子排定取牌順序。缺牌保留位置，實際出招才補抽及套用終階屬性。
export function attackPath(spell: Spell, crew: number, available: number) {
  const n=Math.max(available,spell.size*crew),rows=Math.floor(n/10);
  const used=new Set<number>(),dest=Array.from({length:crew},()=>new Array<number>()),batches:number[][]=[];
  function pick(seat:number,y:number,x:number,batch:number[],lo=0,hi=n){
    let best=-1,distance=Infinity;
    for(let i=lo;i<hi;i++){
      if(used.has(i))continue;
      const d=(Math.floor(i/10)-y)**2+(i%10-x)**2;
      if(d<distance){best=i;distance=d}
    }
    if(best<0)throw Error('首領牌陣不足');
    used.add(best);batch.push(best);dest[seat].push(best);
  }
  if(['pincer','breaker','surf','eddy'].includes(spell.id)){
    const side=spell.id==='pincer',split=side||spell.id==='breaker';
    const size=spell.baseSize/(split?2:1),last=Math.ceil(n/10)-1;
    for(let k=0;k<(split?2:1);k++){
      const batch:number[]=[];
      const priority=(i:number)=>{
        const x=i%10,y=Math.floor(i/10);
        if(side)return (k?9-x:x)*n+y;
        if(spell.id==='breaker')return k?n-i:i;
        if(spell.id==='surf')return -y*10+x;
        return (x-4.5)**2+((y-last/2)*10/(last+1))**2;
      };
      const ordered=Array.from({length:n},(_,i)=>i).filter(i=>!used.has(i)).sort((a,b)=>priority(a)-priority(b));
      for(let j=0;j<size*crew;j++){
        const id=ordered[j];used.add(id);batch.push(id);dest[Math.floor(j/size)].push(id);
      }
      batches.push(batch);
    }
  }else if(spell.id==='wind'){
    const half=Math.floor(n/2);
    for(let k=0;k<2;k++){
      const batch:number[]=[],top=Math.floor(rows*(k?.75:.25)-crew/2+.5);
      for(let seat=0;seat<crew;seat++)for(let i=0;i<9;i++)pick(seat,top+seat,i+k,batch,k?half:0,k?n:half);
      batches.push(batch);
    }
  }else if(spell.id==='ice'){
    const batch:number[]=[],startRow=Math.max(0,Math.floor((rows-crew*3)/2));
    for(let seat=0;seat<crew;seat++){
      const single=crew===1||crew===3&&seat===2;
      const widths=single?[3,7,10]:[1,2,3,4,5,5];
      const top=startRow+Math.floor(seat/2)*6;
      widths.forEach((width,y)=>{
        const x0=single?Math.floor((10-width)/2):seat%2*5+Math.floor((5-width)/2);
        for(let i=0;i<width;i++)pick(seat,top+y,x0+i,batch);
      });
    }
    batches.push(batch);
  }else if(spell.id==='moon'){
    const batch:number[]=[];
    const widths=spell.baseSize===24?{
      1:[4,6,8,6],2:[4,6,9,10,9,6,4],3:[4,6,8,8,10,10,8,8,6,4],4:[4,6,8,10,10,10,10,10,10,8,6,4]
    }[crew]!:{
      1:[4,6,8,4],
      2:[4,8,10,10,8,4],
      3:[4,6,8,10,10,10,8,6,4],
      4:[4,6,8,8,8,10,10,8,8,8,6,4]
    }[crew]!;
    const top=Math.floor((rows-widths.length)/2);
    widths.forEach((w,y)=>{
      for(let i=0;i<w;i++)pick(Math.floor(batch.length/spell.baseSize),top+y,(10-w)/2+i,batch);
    });
    batches.push(batch);
  }else{
    // 其餘招式取牌陣中央的連續區段，保留兩側供蓄力追加。
    const count=spell.baseSize*crew, start=Math.floor((n-count)/2);
    const batch=Array.from({length:count},(_,i)=>start+i);
    batch.forEach((id,i)=>{
      used.add(id);
      dest[Math.floor(i/spell.baseSize)].push(id);
    });
    batches.push(batch);
  }
  // 追加牌與一般牌採相同規則，動畫和結算共用首領牌陣的索引。
  const bonusSlots=[6,14,2,11].slice(0,spell.bonus).sort((a,b)=>a-b);
  if(spell.bonus){
    const batch:number[]=[];
    for(let seat=0;seat<crew;seat++){
      for(let j=0;j<spell.bonus;j++)pick(seat,Math.floor(n/10*(j+1)/(spell.bonus+1)),seat*2+1,batch);
      const slots=dest[seat],added=slots.splice(spell.baseSize);
      bonusSlots.forEach((slot,i)=>slots.splice(slot,0,added[i]));
    }
    batches.push(batch);
  }
  return {used,dest,batches};
}
