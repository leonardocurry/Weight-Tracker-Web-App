(function (root) {
  'use strict';
  const STORAGE_KEY = 'my-weight-loss-journey.entries.v1';
  const DAY = 86400000;

  function localDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  // Use calendar-day coordinates so daylight saving changes don't distort spacing.
  function dayNumber(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date.');
    const value = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(value.getTime()) || value.toISOString().slice(0, 10) !== date) throw new Error('Invalid date.');
    return value.getTime() / DAY;
  }

  function validWeight(weight) {
    return Number.isFinite(weight) && weight >= 0.1 && Math.abs(weight * 10 - Math.round(weight * 10)) < 0.000001;
  }

  function readEntries(storage) {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) throw new Error('Invalid saved data.');
    const dates = new Set();
    for (const entry of entries) {
      if (!entry || !validWeight(entry.weight)) throw new Error('Invalid saved weight.');
      dayNumber(entry.date);
      if (dates.has(entry.date)) throw new Error('Duplicate saved date.');
      dates.add(entry.date);
    }
    return entries.sort((a, b) => a.date.localeCompare(b.date));
  }

  function saveWeight(storage, weight, date = localDate()) {
    if (!validWeight(weight)) throw new Error('Enter a positive weight with at most one decimal place.');
    dayNumber(date);
    const entries = readEntries(storage).filter(entry => entry.date !== date);
    entries.push({ date, weight: Math.round(weight * 10) / 10 });
    entries.sort((a, b) => a.date.localeCompare(b.date));
    storage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return entries;
  }

  function chartModel(entries) {
    if (!entries.length) return null;
    const days = entries.map(entry => dayNumber(entry.date));
    const weights = entries.map(entry => entry.weight);
    let first = Math.min(...days), last = Math.max(...days);
    if (first === last) { first -= 1; last += 1; }
    const low = Math.min(...weights), high = Math.max(...weights);
    const padding = Math.max(1, (high - low) * 0.15);
    const min = Math.max(0, Math.floor(low - padding));
    const max = Math.ceil(high + padding);
    return { first, last, min, max, points: entries.map((entry, index) => ({ ...entry, x: (days[index] - first) / (last - first), y: (max - entry.weight) / (max - min) })) };
  }

  const api = { STORAGE_KEY, DAY, localDate, dayNumber, validWeight, readEntries, saveWeight, chartModel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WeightData = api;
})(globalThis);
