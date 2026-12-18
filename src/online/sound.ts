// 倒數的「嘟」聲。瀏覽器要求先有使用者操作才能發聲，所以在按下準備時就先建立。
let context: AudioContext | undefined;

export function unlockAudio() {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch { /* 沒有音訊裝置就靜音 */ }
}

export function beep(frequency: number, ms = 160) {
  try {
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, context.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + ms / 1000);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + ms / 1000 + 0.02);
  } catch { /* 靜音 */ }
}
