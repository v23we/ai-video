/* Shared by the preview, script compiler and exporter. All times are in seconds. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BeatSheet = factory();
})(globalThis, function () {
  'use strict';
  const kinds = ['beat', 'impact', 'turn', 'cut', 'caption'];

  function parse(data) {
    const { bpm, duration, firstBeatAt = 0, beatsPerBar = 4, tempoChanges = [], markers: rawMarkers = [], soundtrack = null } = data || {};
    if (!Number.isFinite(bpm) || bpm <= 0 || !Number.isFinite(duration) || duration <= 0 ||
        !Number.isFinite(firstBeatAt) || !Number.isInteger(beatsPerBar) || beatsPerBar < 1 || !Array.isArray(rawMarkers)) {
      throw new Error('beats.json 需要有效的 bpm、duration 和 markers。');
    }
    if (soundtrack !== null && (!soundtrack || typeof soundtrack.file !== 'string' ||
        !soundtrack.file.trim() || (soundtrack.volume !== undefined &&
        (!Number.isFinite(soundtrack.volume) || soundtrack.volume < 0 || soundtrack.volume > 1)))) {
      throw new Error('soundtrack 需要文件路径和可选的 0–1 音量。');
    }
    if (!Array.isArray(tempoChanges)) throw new Error('tempoChanges 需要按小节排列。');
    const tempo = [{ bar: 1, bpm, time: firstBeatAt }];
    for (const change of tempoChanges) {
      const previous = tempo.at(-1);
      if (!Number.isInteger(change?.bar) || change.bar <= previous.bar || !Number.isFinite(change.bpm) || change.bpm <= 0) {
        throw new Error('变速点需要递增的小节号和正数 BPM。');
      }
      const time = previous.time + (change.bar - previous.bar) * beatsPerBar * 60 / previous.bpm;
      if (time >= duration) throw new Error('变速点超出片长。');
      tempo.push({ bar: change.bar, bpm: change.bpm, time });
    }
    const byId = new Map();
    const markers = rawMarkers.map(({ id, kind = 'beat', label = id, time, bar, beat = 1 }) => {
      if (typeof id !== 'string' || !id.trim() || byId.has(id) || !kinds.includes(kind) || typeof label !== 'string') {
        throw new Error('卡点需要唯一 id、有效 kind 和文字标签。');
      }
      if ((time === undefined) === (bar === undefined)) throw new Error(id + ' 需要填写 time 或 bar。');
      if (bar !== undefined) {
        if (!Number.isInteger(bar) || bar < 1 || !Number.isFinite(beat) || beat < 1 || beat >= beatsPerBar + 1) {
          throw new Error(id + ' 的小节或拍号超出范围。');
        }
        const change = tempo.findLast(segment => segment.bar <= bar);
        time = change.time + ((bar - change.bar) * beatsPerBar + beat - 1) * 60 / change.bpm;
      }
      if (!Number.isFinite(time) || time < 0 || time > duration) throw new Error(id + ' 的时间超出片长。');
      const marker = { id, time, label, kind };
      byId.set(id, marker);
      return marker;
    }).sort((a, b) => a.time - b.time);

    function timeOf(anchor) {
      if (Number.isFinite(anchor) && anchor >= 0 && anchor <= duration) return anchor;
      if (byId.has(anchor)) return byId.get(anchor).time;
      throw new Error('无效的剧本时间或卡点：' + anchor);
    }
    return { bpm, duration, firstBeatAt, beatsPerBar, tempo, soundtrack, markers, timeOf };
  }

  return { parse };
});
