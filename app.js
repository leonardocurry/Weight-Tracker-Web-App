'use strict';
const data = window.WeightData;
const chart = document.getElementById('progress-chart');
const input = document.getElementById('daily-weight');
const dateInput = document.getElementById('weight-date');
let pickerDay = data.localDate();
function refreshEntryDate(reset = false) {
  const today = data.localDate();
  dateInput.max = today;
  if (reset || today !== pickerDay) dateInput.value = today;
  pickerDay = today;
}
refreshEntryDate(true);
dateInput.min = '0001-01-01';
dateInput.addEventListener('focus', () => refreshEntryDate());
window.addEventListener('pageshow', () => refreshEntryDate(true));
window.addEventListener('focus', () => refreshEntryDate());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshEntryDate();
});
window.setInterval(() => refreshEntryDate(), 60000);
const status = document.getElementById('weight-status');
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const formatDate = day => dateFormat.format(new Date(day * data.DAY));

function svgElement(name, attributes = {}, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function render(entries) {
  const model = data.chartModel(entries);
  const svg = svgElement('svg', { viewBox: '0 0 800 310', role: 'img', 'aria-labelledby': 'plot-title plot-description' });
  svg.append(svgElement('title', { id: 'plot-title' }, 'Weight over time'));
  svg.append(svgElement('desc', { id: 'plot-description' }, model ? `${entries.length} recorded weights. Only saved entries are plotted; lines connect across missed days. Exact values are available below.` : 'No weight entries recorded.'));
  const left = 65, top = 30, width = 700, height = 220;
  svg.append(svgElement('text', { x: left, y: 15, class: 'plot-label' }, 'Weight (lbs)'));
  for (let i = 0; i <= 4; i++) {
    const y = top + height * i / 4;
    svg.append(svgElement('line', { x1: left, x2: left + width, y1: y, y2: y, class: 'plot-grid' }));
    if (model) svg.append(svgElement('text', { x: left - 12, y: y + 4, 'text-anchor': 'end', class: 'plot-label' }, number.format(model.max - (model.max - model.min) * i / 4)));
  }
  svg.append(svgElement('path', { d: `M${left} ${top}V${top + height}H${left + width}`, class: 'plot-axis' }));
  if (model) {
    const coordinates = model.points.map(point => `${left + point.x * width},${top + point.y * height}`);
    if (coordinates.length > 1) svg.append(svgElement('polyline', { points: coordinates.join(' '), class: 'plot-line' }));
    model.points.forEach(point => {
      const dot = svgElement('circle', { cx: left + point.x * width, cy: top + point.y * height, r: 4, class: 'plot-dot' });
      dot.append(svgElement('title', {}, `${formatDate(data.dayNumber(point.date))}: ${number.format(point.weight)} lbs`));
      svg.append(dot);
    });
    const ticks = [...new Set([model.first, Math.round((model.first + model.last) / 2), model.last])];
    ticks.forEach((day, index) => svg.append(svgElement('text', { x: left + (day - model.first) / (model.last - model.first) * width, y: 276, 'text-anchor': index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle', class: 'plot-label' }, formatDate(day))));
  }
  svg.append(svgElement('text', { x: left + width / 2, y: 302, 'text-anchor': 'middle', class: 'plot-label' }, 'Date'));
  chart.replaceChildren(svg);
  document.getElementById('chart-note').textContent = model ? 'Dots show recorded weights. The line connects entries across missed days.' : 'Your chart will begin with your first saved weight.';
  const rows = entries.slice().reverse().map(entry => {
    const row = document.createElement('tr');
    for (const value of [formatDate(data.dayNumber(entry.date)), number.format(entry.weight)]) {
      const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
    }
    return row;
  });
  document.getElementById('history-rows').replaceChildren(...rows);
  document.getElementById('weight-history').hidden = entries.length === 0;
  const lowest = entries.reduce((best, entry) => !best || entry.weight < best.weight || (entry.weight === best.weight && entry.date < best.date) ? entry : best, null);
  document.getElementById('lowest-weight').textContent = lowest ? `${number.format(lowest.weight)} lbs` : 'No entries yet';
  document.getElementById('lowest-date').textContent = lowest ? `First recorded on ${formatDate(data.dayNumber(lowest.date))}` : 'Save your first weight to see your lowest recorded weight and date.';
  const latest = entries.length ? entries[entries.length - 1].weight : 175;
  document.getElementById('current-weight').textContent = number.format(latest);
  document.getElementById('goal-distance').textContent = latest > 155 ? `${number.format(latest - 155)} lbs to my goal` : 'Goal reached';
}

function load() {
  try {
    render(data.readEntries(window.localStorage));
  } catch {
    render([]);
    document.getElementById('chart-note').textContent = 'Saved entries could not be loaded.';
    document.getElementById('lowest-weight').textContent = 'Unavailable';
    document.getElementById('lowest-date').textContent = 'Saved entries could not be loaded.';
    status.textContent = 'Unable to read saved weights. Your stored data has not been changed. Check browser storage access and reload.';
    status.dataset.error = 'true';
  }
}

document.getElementById('weight-form').addEventListener('submit', event => {
  event.preventDefault();
  const weight = input.valueAsNumber;
  const entryDate = dateInput.value;
  dateInput.max = data.localDate();
  try {
    data.dayNumber(entryDate);
    if (entryDate < '0001-01-01' || entryDate > data.localDate()) throw new Error('Invalid entry date.');
  } catch {
    status.textContent = 'Choose a valid date today or earlier.';
    status.dataset.error = 'true';
    return;
  }
  if (!data.validWeight(weight)) {
    status.textContent = 'Enter a positive weight with at most one decimal place.';
    status.dataset.error = 'true';
    return;
  }
  try {
    const entries = data.saveWeight(window.localStorage, weight, entryDate);
    render(entries);
    status.textContent = `Saved ${number.format(weight)} lbs for ${formatDate(data.dayNumber(entryDate))}.`;
    status.dataset.error = 'false';
    input.value = '';
    refreshEntryDate(true);
  } catch {
    status.textContent = 'Weight was not saved. Browser storage may be unavailable, full, or contain unreadable data. Your previous entries have not been overwritten.';
    status.dataset.error = 'true';
  }
});
window.addEventListener('storage', event => {
  if (event.key === data.STORAGE_KEY || event.key === null) load();
});
load();
