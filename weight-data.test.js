const { test } = require('node:test');
const assert = require('node:assert/strict');
const data = require('./weight-data.js');
function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
test('starts empty, persists entries, and replaces a same-day entry', () => {
  const store = storage();
  assert.deepEqual(data.readEntries(store), []);
  assert.equal(data.chartModel([]), null);
  data.saveWeight(store, 175, '2026-10-01');
  data.saveWeight(store, 174.5, '2026-10-01');
  assert.deepEqual(data.readEntries(store), [{ date: '2026-10-01', weight: 174.5 }]);
});
test('missed dates are not filled and points reflect calendar spacing', () => {
  const store = storage();
  data.saveWeight(store, 173, '2026-10-11');
  data.saveWeight(store, 175, '2026-10-01');
  data.saveWeight(store, 174, '2026-10-02');
  const entries = data.readEntries(store);
  assert.equal(entries.length, 3);
  assert.deepEqual(data.chartModel(entries).points.map(point => point.x), [0, 0.1, 1]);
});
test('single entries and constant weights have a finite chart range', () => {
  for (const entries of [[{ date: '2026-10-01', weight: 175 }], [{ date: '2026-10-01', weight: 175 }, { date: '2026-10-03', weight: 175 }]]) {
    const model = data.chartModel(entries);
    assert.ok(model.max > model.min);
    assert.ok(model.points.every(point => Number.isFinite(point.x) && Number.isFinite(point.y)));
  }
});
test('rejects invalid input without modifying saved entries', () => {
  const store = storage();
  data.saveWeight(store, 175, '2026-10-01');
  const original = store.getItem(data.STORAGE_KEY);
  for (const weight of [0, -1, NaN, Infinity, 170.55, '175']) assert.throws(() => data.saveWeight(store, weight));
  assert.throws(() => data.saveWeight(store, 175, '2026-02-30'));
  assert.equal(store.getItem(data.STORAGE_KEY), original);
});
test('corrupt storage is preserved and write failures propagate', () => {
  const store = storage();
  store.setItem(data.STORAGE_KEY, '{broken');
  assert.throws(() => data.saveWeight(store, 175));
  assert.equal(store.getItem(data.STORAGE_KEY), '{broken');
  assert.throws(() => data.saveWeight({ getItem: () => null, setItem: () => { throw new Error('Quota exceeded'); } }, 175));
});
test('local dates use the local calendar and DST does not change day spacing', () => {
  assert.equal(data.localDate(new Date(2026, 9, 1, 23, 59)), '2026-10-01');
  assert.equal(data.dayNumber('2026-03-09') - data.dayNumber('2026-03-08'), 1);
  assert.equal(data.dayNumber('2026-11-02') - data.dayNumber('2026-11-01'), 1);
});
