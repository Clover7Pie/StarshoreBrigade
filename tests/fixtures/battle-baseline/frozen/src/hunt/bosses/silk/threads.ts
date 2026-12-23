const svgNamespace = 'http://www.w3.org/2000/svg';

function anchor(card: HTMLElement) {
  const { right, top } = card.getBoundingClientRect();
  return [right - 4, top + 5] as const;
}

export function mountThreads(board: HTMLElement) {
  const layer = document.createElementNS(svgNamespace, 'svg');
  layer.id = 'silkThreads';
  layer.setAttribute('aria-hidden', 'true');
  board.append(layer);
  const paths = new Map<string, SVGPathElement>();
  let frame = 0;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function render() {
    frame = 0;
    const threads = new Map<string, HTMLElement[]>();
    for (const card of board.querySelectorAll<HTMLElement>('.card[data-link][data-card-id]')) {
      if (card.parentElement?.classList.contains('receiving') && !card.classList.contains('landed')) continue;
      const link = card.dataset.link!;
      const ends = threads.get(link) ?? [];
      ends.push(card);
      threads.set(link, ends);
    }
    let moving = false;
    for (const [link, ends] of threads) {
      if (ends.length !== 2) continue;
      const [first, second] = ends;
      let line = paths.get(link);
      if (!line) {
        line = document.createElementNS(svgNamespace, 'path');
        line.dataset.link = link;
        paths.set(link, line);
        layer.append(line);
      }
      const [x1, y1] = anchor(first), [x2, y2] = anchor(second);
      const mid = (y1 + y2) / 2;
      line.dataset.first = first.dataset.cardId!;
      line.dataset.second = second.dataset.cardId!;
      line.setAttribute('d', 'M'+x1+' '+y1+' C'+x1+' '+mid+' '+x2+' '+mid+' '+x2+' '+y2);
      moving ||= ends.some(card => card.getAnimations().some(animation => animation.playState === 'running'));
    }
    for (const [link, line] of paths) {
      if (threads.get(link)?.length === 2) continue;
      line.remove();
      paths.delete(link);
    }
    if (moving) schedule();
  }

  const observer = new MutationObserver(schedule);
  for (const lane of board.querySelectorAll('.palm')) {
    observer.observe(lane, { attributes: true, attributeFilter: ['class', 'data-link', 'data-card-id'], childList: true, subtree: true });
  }
  new ResizeObserver(schedule).observe(board);
  window.addEventListener('scroll', schedule, { capture: true, passive: true });
  window.addEventListener('resize', schedule);
  schedule();
}
