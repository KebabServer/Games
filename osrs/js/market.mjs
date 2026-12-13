export function mergeMarket(mapping, latest) {
  return mapping.map(item => {
    const p = latest[String(item.id)] || {};
    const high = Number.isFinite(p.high) ? p.high : null;
    const low = Number.isFinite(p.low) ? p.low : null;
    const times = [p.highTime, p.lowTime].filter(t => Number.isFinite(t) && t > 0);
    return {...item, high, low, spread: high === null || low === null ? null : high-low,
      observed: times.length ? Math.min(...times) : null};
  });
}
export function selectMarket(items, {query='', membership='free', sort='name'}={}) {
  const q = query.trim().toLowerCase();
  const result = items.filter(i => (membership === 'all' || (membership === 'free' ? !i.members : i.members)) && i.name.toLowerCase().includes(q));
  return result.sort((a,b) => sort === 'name' ? a.name.localeCompare(b.name) : (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity) || a.name.localeCompare(b.name));
}
export function validMapping(x) { return Array.isArray(x) && x.length > 0 && x.every(i => Number.isInteger(i.id) && typeof i.name === 'string' && typeof i.members === 'boolean'); }
export function validLatest(x) { return !!x && typeof x.data === 'object' && x.data !== null && !Array.isArray(x.data) && Object.keys(x.data).length > 0; }