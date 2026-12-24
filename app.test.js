const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const data = require('./weight-data.js');

function start(storage, dataApi = data) {
  function element(tag = 'div') {
    return { tag, attributes: {}, children: [], dataset: {}, value: '', textContent: '',
      setAttribute(key, value) { this.attributes[key] = value; },
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, callback) { this[name] = callback; }
    };
  }
  const elements = new Map();
  const document = {
    addEventListener(name, callback) { this[name] = callback; },
    getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    createElement: element,
    createElementNS: (_, tag) => element(tag)
  };
  const window = { WeightData: dataApi, localStorage: storage, addEventListener(name, callback) { this[name] = callback; }, setInterval(callback) { this.tick = callback; } };
  vm.runInNewContext(readFileSync(require.resolve('./app.js'), 'utf8'), { document, window, Intl, Date });
  return { window, document, get: id => document.getElementById(id), save(weight) {
    document.getElementById('daily-weight').valueAsNumber = weight;
    document.getElementById('weight-form').submit({ preventDefault() {} });
  } };
}

test('save updates chart, card, history, and survives app reload', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const app = start(storage);
  assert.equal(app.get('weight-history').hidden, true);
  assert.equal(app.get('lowest-weight').textContent, 'No entries yet');
  app.save(174.5);
  assert.equal(app.get('current-weight').textContent, '174.5');
  assert.equal(app.get('lowest-weight').textContent, '174.5 lbs');
  assert.equal(app.get('weight-history').hidden, false);
  assert.equal(app.get('history-rows').children.length, 1);
  assert.equal(app.get('progress-chart').children[0].children.filter(node => node.tag === 'circle').length, 1);
  assert.match(app.get('weight-status').textContent, /Saved/);
  app.save(174);
  assert.equal(app.get('history-rows').children.length, 1);
  const reloaded = start(storage);
  assert.equal(reloaded.get('current-weight').textContent, '174');
  assert.equal(reloaded.get('lowest-weight').textContent, '174 lbs');
  assert.equal(reloaded.get('history-rows').children.length, 1);
});

test('failed storage writes show an error and do not plot unsaved data', () => {
  const app = start({ getItem: () => null, setItem() { throw new Error('Storage blocked'); } });
  app.save(174);
  assert.match(app.get('weight-status').textContent, /not saved/);
  assert.equal(app.get('weight-status').dataset.error, 'true');
  assert.equal(app.get('history-rows').children.length, 0);
  assert.equal(app.get('current-weight').textContent, '175');
  assert.equal(app.get('lowest-weight').textContent, 'No entries yet');
});

test('lowest weight uses saved history and the earliest date for ties', () => {
  const entries = [{ date: '2026-01-01', weight: 173 }, { date: '2026-01-04', weight: 170.5 }, { date: '2026-01-09', weight: 170.5 }, { date: '2026-01-10', weight: 172 }];
  const app = start({ getItem: () => JSON.stringify(entries) });
  assert.equal(app.get('lowest-weight').textContent, '170.5 lbs');
  const expectedDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date('2026-01-04T00:00:00Z'));
  assert.equal(app.get('lowest-date').textContent, `First recorded on ${expectedDate}`);
});

test('correcting today upward recalculates the lowest from remaining entries', () => {
  let raw = JSON.stringify([{ date: '2020-01-01', weight: 172 }]);
  const app = start({ getItem: () => raw, setItem: (_, value) => { raw = value; } });
  app.save(170);
  assert.equal(app.get('lowest-weight').textContent, '170 lbs');
  app.save(174);
  assert.equal(app.get('lowest-weight').textContent, '172 lbs');
});

test('unreadable storage shows lowest weight as unavailable', () => {
  const app = start({ getItem: () => '{broken' });
  assert.equal(app.get('lowest-weight').textContent, 'Unavailable');
});

test('past entries are plotted in order, survive reload, and can be corrected', () => {
  let raw = null;
  const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  const app = start(storage);
  assert.equal(app.get('weight-date').value, data.localDate());
  app.save(175);
  app.get('weight-date').value = '2020-01-02';
  app.save(170);
  assert.equal(app.get('current-weight').textContent, '175');
  assert.equal(app.get('lowest-weight').textContent, '170 lbs');
  assert.equal(data.readEntries(storage)[0].date, '2020-01-02');
  assert.equal(app.get('progress-chart').children[0].children.filter(node => node.tag === 'circle').length, 2);
  assert.equal(app.get('weight-date').value, data.localDate());
  app.get('weight-date').value = '2020-01-02';
  app.save(171);
  assert.equal(data.readEntries(storage).length, 2);
  assert.equal(data.readEntries(storage)[0].weight, 171);
  assert.equal(start(storage).get('lowest-weight').textContent, '171 lbs');
});

test('date follows local day changes and resets on page restore without interrupting same-day past selection', () => {
  let today = '2026-12-16';
  const app = start({ getItem: () => null }, { ...data, localDate: () => today });
  assert.equal(app.get('weight-date').value, today);
  app.get('weight-date').value = '2026-12-01';
  app.window.tick();
  app.window.focus();
  assert.equal(app.get('weight-date').value, '2026-12-01');
  today = '2026-12-17';
  app.window.tick();
  assert.equal(app.get('weight-date').value, today);
  assert.equal(app.get('weight-date').max, today);
  today = '2026-12-18';
  app.document.visibilityState = 'visible';
  app.document.visibilitychange();
  assert.equal(app.get('weight-date').value, today);
  app.get('weight-date').value = '2026-12-01';
  app.window.pageshow();
  assert.equal(app.get('weight-date').value, today);
});

test('missing, invalid, and future entry dates do not write to storage', () => {
  let writes = 0;
  const app = start({ getItem: () => null, setItem() { writes++; } });
  for (const date of ['', '2026-02-30', '9999-12-31']) {
    app.get('weight-date').value = date;
    app.save(170);
    assert.match(app.get('weight-status').textContent, /today or earlier/);
  }
  assert.equal(writes, 0);
});
