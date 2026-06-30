(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassHarmonicMix = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STRATEGIES = Object.freeze(['harmonic', 'mood', 'energy']);
  const MAJOR = Object.freeze({ B:1, 'F#':2, Db:3, Ab:4, Eb:5, Bb:6, F:7, C:8, G:9, D:10, A:11, E:12 });
  const MINOR = Object.freeze({ Ab:1, Eb:2, Bb:3, F:4, C:5, G:6, D:7, A:8, E:9, B:10, 'F#':11, 'C#':12 });
  const ENHARMONIC = Object.freeze({ 'G#':'Ab', 'D#':'Eb', 'A#':'Bb', 'C#':'Db', 'Gb':'F#' });
  const moodFeatureCache = new WeakMap();

  function normalizeRules(value) {
    return {
      kind: 'harmonicMix',
      seedPlaylistId: String(value?.seedPlaylistId || ''),
      strategy: STRATEGIES.includes(value?.strategy) ? value.strategy : 'harmonic',
      limit: Math.max(3, Math.min(100, Math.trunc(Number(value?.limit) || 30)))
    };
  }

  function isMixRules(value) {
    return value?.kind === 'harmonicMix' && Boolean(value.seedPlaylistId);
  }

  function camelotForKey(value) {
    const match = String(value || '').trim().match(/^([A-G](?:#|b)?)(m| minor| major)?$/i);
    if (!match) return null;
    let root = match[1][0].toUpperCase() + match[1].slice(1);
    const mode = String(match[2] || '').trim().toLowerCase();
    const minor = mode === 'm' || mode === 'minor';
    const wheel = minor ? MINOR : MAJOR;
    if (!Object.prototype.hasOwnProperty.call(wheel, root) && ENHARMONIC[root]) root = ENHARMONIC[root];
    const number = wheel[root];
    return number ? { number, mode: minor ? 'A' : 'B', label: `${number}${minor ? 'A' : 'B'}` } : null;
  }

  function wheelDistance(left, right) {
    const difference = Math.abs(left - right);
    return Math.min(difference, 12 - difference);
  }

  function harmonicCompatibility(left, right) {
    const a = camelotForKey(left?.key), b = camelotForKey(right?.key);
    if (!a || !b) return 0;
    if (a.number === b.number && a.mode === b.mode) return 1;
    if (a.number === b.number) return 0.94;
    const distance = wheelDistance(a.number, b.number);
    if (a.mode === b.mode && distance === 1) return 0.92;
    if (a.mode === b.mode && distance === 2) return 0.72;
    if (distance === 1) return 0.68;
    return Math.max(0, 0.5 - distance * 0.1);
  }

  function moodFeatures(track) {
    const colors = Array.isArray(track?.moodBar) ? track.moodBar : [];
    if (colors.length !== 1000) return null;
    const cached = moodFeatureCache.get(track);
    if (cached?.moodBar === colors) return cached.features;
    let red = 0, green = 0, blue = 0, energy = 0, energySquared = 0;
    for (const color of colors) {
      if (!Array.isArray(color) || color.length < 3) return null;
      const r = Number(color[0]) || 0, g = Number(color[1]) || 0, b = Number(color[2]) || 0;
      const brightness = (r + g + b) / 765;
      red += r / 255; green += g / 255; blue += b / 255;
      energy += brightness; energySquared += brightness * brightness;
    }
    const count = colors.length;
    const meanEnergy = energy / count;
    const features = {
      red: red / count,
      green: green / count,
      blue: blue / count,
      energy: meanEnergy,
      movement: Math.sqrt(Math.max(0, energySquared / count - meanEnergy * meanEnergy))
    };
    moodFeatureCache.set(track, { moodBar:colors, features });
    return features;
  }

  function moodSimilarity(left, right) {
    const a = moodFeatures(left), b = moodFeatures(right);
    if (!a || !b) return 0;
    const distance = Math.sqrt(
      (a.red - b.red) ** 2 + (a.green - b.green) ** 2 + (a.blue - b.blue) ** 2 +
      (a.energy - b.energy) ** 2 + (a.movement - b.movement) ** 2
    );
    return Math.max(0, 1 - distance / Math.sqrt(5));
  }

  function bpmCompatibility(left, right) {
    const a = Number(left?.bpm), b = Number(right?.bpm);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return 0;
    const ratios = [b, b / 2, b * 2];
    const difference = Math.min(...ratios.map(value => Math.abs(a - value)));
    return Math.max(0, 1 - difference / 24);
  }

  function isAnalyzed(track) {
    return track?.analysisStatus === 'complete' && Boolean(camelotForKey(track.key)) && Number.isFinite(Number(track.bpm)) && Boolean(moodFeatures(track));
  }

  function transitionScore(left, right, strategy) {
    const harmonic = harmonicCompatibility(left, right);
    const mood = moodSimilarity(left, right);
    const bpm = bpmCompatibility(left, right);
    if (strategy === 'mood') return mood * 0.62 + harmonic * 0.28 + bpm * 0.10;
    if (strategy === 'energy') {
      const a = moodFeatures(left), b = moodFeatures(right);
      const rise = a && b ? Math.max(-0.2, Math.min(0.2, b.energy - a.energy)) : 0;
      return harmonic * 0.5 + bpm * 0.25 + mood * 0.15 + (rise + 0.2) * 0.25;
    }
    return harmonic * 0.62 + bpm * 0.23 + mood * 0.15;
  }

  function relevanceToSeeds(track, seeds, strategy) {
    if (!seeds.length) return 0;
    return Math.max(...seeds.map(seed => transitionScore(seed, track, strategy)));
  }

  function resolve(tracks, rules, context = {}) {
    const normalized = normalizeRules(rules);
    const seedIds = new Set(context.seedTrackIds || []);
    const analyzed = (tracks || []).filter(isAnalyzed);
    const seeds = analyzed.filter(track => seedIds.has(track.id));
    if (!seeds.length) return [];
    const extraLimit = Math.max(100, normalized.limit * 4);
    const extras = analyzed
      .filter(track => !seedIds.has(track.id))
      .map(track => ({ track, relevance:relevanceToSeeds(track, seeds, normalized.strategy) }))
      .filter(item => item.relevance >= 0.58)
      .sort((a, b) => b.relevance - a.relevance || a.track.id.localeCompare(b.track.id))
      .slice(0, extraLimit)
      .map(item => item.track);
    const candidates = [...seeds, ...extras]
      .sort((a, b) => {
        const aIsSeed = seedIds.has(a.id), bIsSeed = seedIds.has(b.id);
        if (aIsSeed !== bIsSeed) return aIsSeed ? -1 : 1;
        const seedOrder = (context.seedTrackIds || []).indexOf(a.id) - (context.seedTrackIds || []).indexOf(b.id);
        if (aIsSeed && seedOrder) return seedOrder;
        return a.id.localeCompare(b.id);
      });
    if (!candidates.length) return [];

    const result = [];
    const remaining = [...candidates];
    let current;
    if (normalized.strategy === 'energy') {
      current = remaining.reduce((best, track) => moodFeatures(track).energy < moodFeatures(best).energy ? track : best);
    } else current = seeds[0];
    result.push(current);
    remaining.splice(remaining.findIndex(track => track.id === current.id), 1);

    while (remaining.length && result.length < normalized.limit) {
      remaining.sort((a, b) => {
        const score = transitionScore(current, b, normalized.strategy) - transitionScore(current, a, normalized.strategy);
        if (Math.abs(score) > 1e-9) return score;
        return a.id.localeCompare(b.id);
      });
      current = remaining.shift();
      result.push(current);
    }
    return result;
  }

  function preview(tracks, seedTrackIds, limit = 30) {
    return STRATEGIES.map(strategy => {
      const result = resolve(tracks, { kind:'harmonicMix', seedPlaylistId:'preview', strategy, limit }, { seedTrackIds });
      return { strategy, trackIds: result.map(track => track.id), count: result.length };
    });
  }

  return { STRATEGIES, normalizeRules, isMixRules, camelotForKey, harmonicCompatibility, moodFeatures, moodSimilarity, bpmCompatibility, isAnalyzed, transitionScore, resolve, preview };
});
