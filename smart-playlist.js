(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SonicGlassSmartPlaylist = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const FIELDS = Object.freeze(['title','artist','album','genre','year','duration','bpm','key','favorite','source','playCount','skipCount','lastPlayed','dateAdded']);
  const OPERATORS = Object.freeze(['equals','contains','greater','less','between','before','after']);
  const NUMERIC_FIELDS = new Set(['year','duration','bpm','playCount','skipCount','lastPlayed','dateAdded']);

  function defaultRules() {
    return { match: 'all', terms: [{ field: 'title', operator: 'contains', value: '', value2: '' }], sort: { field: 'title', direction: 'asc' }, limit: 100 };
  }

  function operatorsForField(field) {
    if (field === 'favorite' || field === 'source') return ['equals'];
    if (field === 'lastPlayed' || field === 'dateAdded') return ['before','after','between'];
    if (NUMERIC_FIELDS.has(field)) return ['equals','greater','less','between'];
    return ['contains','equals'];
  }

  function normalizeRules(value) {
    const fallback = defaultRules();
    const terms = Array.isArray(value?.terms) ? value.terms.map(term => {
      const field = FIELDS.includes(term?.field) ? term.field : 'title';
      const operators = operatorsForField(field);
      return { field, operator: operators.includes(term?.operator) ? term.operator : operators[0], value: term?.value ?? '', value2: term?.value2 ?? '' };
    }).slice(0, 20) : fallback.terms;
    return {
      match: value?.match === 'any' ? 'any' : 'all',
      terms: terms.length ? terms : fallback.terms,
      sort: { field: FIELDS.includes(value?.sort?.field) ? value.sort.field : 'title', direction: value?.sort?.direction === 'desc' ? 'desc' : 'asc' },
      limit: Math.max(1, Math.min(1000, Math.trunc(Number(value?.limit) || 100)))
    };
  }

  function valueFor(track, field, context) {
    if (field === 'duration') return Number(track?.secs) || 0;
    if (field === 'favorite') return Boolean(context?.favoriteIds?.includes(track?.id));
    if (field === 'source') return track?.src || '';
    if (['playCount','skipCount','lastPlayed','dateAdded'].includes(field)) return Number(context?.stats?.[track?.id]?.[field]) || 0;
    return track?.[field] ?? '';
  }

  function compare(actual, term) {
    if (term.field === 'favorite') {
      const expected = term.value === true || String(term.value).toLowerCase() === 'true';
      return term.operator === 'equals' && actual === expected;
    }
    if (NUMERIC_FIELDS.has(term.field)) {
      const parse = value => ['lastPlayed','dateAdded'].includes(term.field) && typeof value === 'string' && value.includes('-') ? Date.parse(value) : Number(value);
      const number = Number(actual) || 0, first = parse(term.value), second = parse(term.value2);
      if (term.operator === 'equals') return number === first;
      if (term.operator === 'greater' || term.operator === 'after') return number > first;
      if (term.operator === 'less' || term.operator === 'before') return number < first;
      if (term.operator === 'between') return number >= Math.min(first, second) && number <= Math.max(first, second);
      return false;
    }
    const left = String(actual || '').toLocaleLowerCase(), right = String(term.value || '').toLocaleLowerCase();
    if (term.operator === 'equals') return left === right;
    if (term.operator === 'contains') return left.includes(right);
    return false;
  }

  function matches(track, rules, context = {}) {
    const normalized = normalizeRules(rules);
    const results = normalized.terms.map(term => compare(valueFor(track, term.field, context), term));
    return normalized.match === 'any' ? results.some(Boolean) : results.every(Boolean);
  }

  function resolve(tracks, rules, context = {}) {
    const normalized = normalizeRules(rules);
    const selected = (tracks || []).filter(track => matches(track, normalized, context));
    selected.sort((a, b) => {
      const left = valueFor(a, normalized.sort.field, context), right = valueFor(b, normalized.sort.field, context);
      const result = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right));
      return normalized.sort.direction === 'desc' ? -result : result;
    });
    return selected.slice(0, normalized.limit);
  }

  return { FIELDS, OPERATORS, defaultRules, operatorsForField, normalizeRules, valueFor, matches, resolve };
});
