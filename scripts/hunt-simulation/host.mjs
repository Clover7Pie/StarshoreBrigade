const idle = () => {};
const bounds = { x: 0, y: 0, left: 0, top: 0, width: 20, height: 20, right: 20, bottom: 20 };
const animation = { finished: Promise.resolve(), cancel: idle };

// 傳回戰鬥畫面需要的節點介面。真正的繪圖、音效和瀏覽器輸入由 Playwright 回歸驗證。
class Node {
  #html = '';
  #kids = [];
  #selectors = new Map();
  #listeners = new Map();
  focused = 0;
  cleared = 0;
  tags = new Set();
  dataset = {};
  style = { setProperty: idle };
  classList = {
    add: (...tags) => tags.forEach(tag => this.tags.add(tag)),
    remove: (...tags) => tags.forEach(tag => this.tags.delete(tag)),
    contains: tag => this.tags.has(tag),
    toggle: (tag, force = !this.tags.has(tag)) => force ? this.tags.add(tag) : this.tags.delete(tag),
  };
  constructor(kind = '') { this.kind = kind; }
  get className() { return [...this.tags].join(' '); }
  set className(value) { this.tags = new Set(value.split(/\s+/)); }
  get innerHTML() { return this.#html; }
  set innerHTML(value) {
    this.#html = value;
    this.#kids = this.kind === 'rivalCards' ? Array.from(value.matchAll(/<i(?: [^>]*)?>/g), () => new Node('i')) : [];
  }
  get children() { return this.#kids; }
  get childNodes() { return this.#kids; }
  get firstElementChild() { return this.#kids[0] ??= new Node(); }
  get lastElementChild() { return this.#kids.at(-1) ?? this.firstElementChild; }
  append(node) { node.parentElement = this; this.#kids.push(node); }
  replaceChildren(...children) { this.#kids = []; children.forEach(node => this.append(node)); }
  remove() {
    const list = this.parentElement?.children;
    const index = list?.indexOf(this) ?? -1;
    if (index >= 0) list.splice(index, 1);
  }
  querySelector(selector) {
    if (!this.#selectors.has(selector)) this.#selectors.set(selector, new Node(selector));
    return this.#selectors.get(selector);
  }
  querySelectorAll(selector) {
    return selector.startsWith('.') ? this.#kids.filter(child => child.tags.has(selector.slice(1)))
      : this.#kids.filter(child => child.kind === selector);
  }
  setAttribute() {}
  removeAttribute() { this.cleared++; }
  addEventListener(type, listener) { this.#listeners.set(type, [...this.#listeners.get(type) ?? [], listener]); }
  dispatch(type, event) { for (const listener of this.#listeners.get(type) ?? []) listener(event); }
  focus() { this.focused++; }
  showModal() { this.open = true; }
  close() { this.open = false; }
  cloneNode() { return new Node(this.kind); }
  getBoundingClientRect() { return bounds; }
  getAnimations() { return []; }
  animate() { return animation; }
}

function documentForSimulation() {
  const nodes = new Map();
  const getElementById = id => {
    if (!nodes.has(id)) nodes.set(id, new Node(id));
    return nodes.get(id);
  };
  getElementById('callout').replaceChildren(new Node(), new Node());
  getElementById('demos').replaceChildren(...Array.from({ length: 4 }, (_, i) => {
    const button = new Node('button');
    button.dataset.demo = String(i);
    return button;
  }));
  const paths = Array.from({ length: 4 }, () => new Node('path'));
  return {
    documentElement: new Node('html'), body: new Node('body'), getElementById,
    createElement: kind => new Node(kind), createElementNS: (_, kind) => new Node(kind),
    querySelectorAll: selector => selector === '#link path' ? paths : [],
  };
}

// 援護斬、繼續配對、無牌可配的收招與換手沒有直接的指令入口，照玩家的操作按手牌列上的按鈕和牌。
// 能不能做一律由戰鬥程式判斷，這裡只看它有沒有反應。
export function seatControls(document, seat) {
  const pane = document.getElementById('lane' + seat), hand = pane.querySelector('.palm');
  const path = document.querySelectorAll('#link path')[seat];
  const click = index => hand.dispatch('click', { detail: 0, target: { closest: () => ({ dataset: { i: String(index) } }) } });
  // 可以求援時，按鈕會清掉選牌線並等玩家點牌。
  function aim() {
    const before = path.cleared;
    pane.querySelector('.help').onclick();
    return path.cleared !== before;
  }
  return {
    aim,
    // 正在出招時點牌沒有反應，不會留下選到一半的牌。
    pair(a, b) { click(a); click(b); },
    active() { pane.querySelector('.active').onclick(); },
    ward() { pane.querySelector('.charm').onclick(); },
    finish() { pane.querySelector('.accept').onclick(); },
    // 戰鬥程式接受後會把焦點移回手牌，以此判斷是否成立。
    continuePairing() {
      const before = hand.focused;
      pane.querySelector('.continue').onclick();
      return hand.focused > before;
    },
    // 點了不存在的牌就再按一次取消。
    aid(index, done, aimed = false) {
      if (!aimed && !aim()) return false;
      click(index);
      if (done()) return true;
      if (!aimed) aim();
      return false;
    },
    settle() { pane.querySelector('.hint').onclick(); },
    // 1P 的編號不能換手，沒有按鈕動作。
    swapDriver() { pane.querySelector('.who').onclick?.(); },
  };
}

export function virtualClock() {
  let now = 0, id = 0;
  const tasks = new Map();
  return {
    get time() { return now; },
    // 還有這一刻到期、尚未執行的排程。
    get due() { return [...tasks.values()].some(task => task.at <= now); },
    setTimeout(task, ms = 0) {
      const key = ++id;
      tasks.set(key, { at: now + Math.max(0, ms), task });
      return key;
    },
    clearTimeout(key) { tasks.delete(key); },
    step() {
      let first;
      for (const [key, candidate] of tasks) {
        if (!first || candidate.at < first.at) first = { key, ...candidate };
      }
      if (!first) return false;
      tasks.delete(first.key);
      now = first.at;
      first.task();
      return true;
    },
  };
}

export function simulationGlobals(options, rng, clock, receiver, hook) {
  const memory = new Map([
    ['starshore.hunt.autoFollow', String(options.autoFollow)],
    ['starshore.hunt.effects', options.effects],
  ]);
  const settings = new URLSearchParams({
    id: 'simulation', boss: options.boss, mute: '1', crew: options.team.length,
    party: options.team.map(p => p.hero).join(','),
    weapons: options.team.map(p => p.weapon).join(','),
    passives: options.team.map(p => p.passive).join(','),
    cpuStyles: options.team.map(p => p.style).join(','),
    manual: options.team.map((p, i) => p.control === 'manual' ? i + 1 : '').join(''),
  });
  return {
    document: documentForSimulation(), URLSearchParams, structuredClone, queueMicrotask,
    window: { addEventListener: idle, frameElement: { dataset: { options: settings.toString() } } },
    parent: { postMessage: receiver }, __starshoreHuntSimulation: hook,
    Math: Object.assign(Object.create(Math), { random: rng.random }),
    crypto: { getRandomValues: rng.getRandomValues },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    performance: { now: () => clock.time },
    localStorage: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) },
    ResizeObserver: class { observe() {} },
    matchMedia: () => ({ matches: false, addEventListener: idle }),
  };
}
