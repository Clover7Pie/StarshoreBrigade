// 供 Q118 操作示意及文件驗算使用。僅處理普通牌與基本三招。
globalThis.paymentExample = (() => {
  const moves = [
    { name: '迅斬', cost: 1, base: 2 },
    { name: '迴旋斬', cost: 2, base: 3 },
    { name: '破浪斬', cost: 3, base: 5 },
  ];

  function preview(stage, cards) {
    const { base, cost } = moves[stage];
    if (cards.length > cost) throw Error('超出付款格數');
    let attack = base, time = base, shield = 0, self = 0;
    for (const card of cards) {
      switch (card) {
        case '火': attack += 2; time++; break;
        case '冰': shield++; break;
        case '電': attack--; time--; break;
        case '暗': attack += 2; self++; break;
        case '物': attack++; break;
        default: throw Error('示意頁不支援此牌');
      }
    }
    return { attack: Math.max(0, attack), time: Math.max(1, time), shield, self };
  }

  // 保留獨立卡號。預覽使用副本，確認後封住這次付款，直到切換範例。
  function example(stage, hand) {
    const move = moves[stage];
    const slots = Array(move.cost).fill(null);
    let submitted = false;
    function state() {
      const ids = slots.filter(id => id !== null);
      return { slots: [...slots], ready: ids.length === move.cost, submitted,
        ...preview(stage, ids.map(id => hand[id])) };
    }
    function confirm() {
      if (submitted || slots.includes(null)) return false;
      submitted = true;
      return true;
    }
    function select(id, auto = false) {
      if (submitted || !Number.isInteger(id) || !hand[id] || slots.includes(id)) return false;
      const free = slots.indexOf(null);
      if (free === -1) return false;
      slots[free] = id;
      if (auto) confirm();
      return true;
    }
    function withdraw(index) {
      if (submitted || !Number.isInteger(index) || slots[index] == null) return false;
      slots[index] = null;
      return true;
    }
    return { state, select, confirm, withdraw };
  }
  return { moves, preview, example };
})();
