(() => {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (!hash.has('motion-tune')) return;
  try {
    const edits = JSON.parse(hash.get('motion-tune'));
    const config = structuredClone(TUNE);
    for (const item of config.timeline) {
      const change = Object.hasOwn(edits.events, item.id) ? edits.events[item.id] : null;
      if (!change) continue;
      if (Number.isInteger(change.offset)) item.offset = change.offset;
      if (Number.isInteger(change.durationFrames) && change.durationFrames > 0 &&
          item.dur !== undefined && item.id !== 'tweetIn') item.dur = change.durationFrames;
      if (item.curve && Array.isArray(change.bezier)) item.ease = { bezier: change.bezier };
      if (item.id === 'tweetIn' && Number.isFinite(change.params?.stagger)) {
        item.stagger = M.clamp(change.params.stagger, 0.25, 4);
      }
    }
    Object.assign(config.global.enter, edits.enter);
    const { TL, shots, order } = TIMELINE.resolve(config, M, FilmCopy);
    const end = TL.end.f0;
    if (end <= 0 || end > M.FPS * 180 || order.some(x => x.f0 < 0 || x.f1 < x.f0 || x.f1 > end) ||
        shots.some((shot, i) => shot.f0 >= end || i > 0 && shot.f0 <= shots[i - 1].f0)) {
      throw new Error('调整会导致事件超出范围或镜头重叠，请缩小修改幅度。');
    }
    window.TUNE = config;
  } catch (error) {
    window.workbenchTuneError = error.message;
  }
})();
