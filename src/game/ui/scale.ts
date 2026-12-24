/** 介面以 844×390 為基準等比放大。比基準小的手機不縮小，按鈕才不會低於 44。 */
export function watchScale() {
  const fit = () => {
    const unit = Math.max(1, Math.min(innerWidth / 844, innerHeight / 390));
    document.documentElement.style.setProperty('--u', unit.toFixed(4));
  };
  addEventListener('resize', fit);
  fit();
}
