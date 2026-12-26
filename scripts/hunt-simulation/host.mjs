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
