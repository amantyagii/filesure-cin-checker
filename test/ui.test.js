import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Small DOM double to exercise UI event wiring without runtime dependencies.
// This checks rendering logic, not layout or actual browser compatibility.
class TestElement {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.handlers = {};
    this.className = '';
    this.value = '';
    this.hidden = false;
    this.text = '';
    this.classList = { add: name => { this.className += ' ' + name; } };
  }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(' '); }
  append(...children) {
    for (const child of children) {
      if (child.tagName === 'fragment') this.children.push(...child.children);
      else this.children.push(child);
    }
  }
  replaceChildren(...children) { this.children = []; this.text = ''; this.append(...children); }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  focus() { this.focused = true; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  fire(name, event = {}) {
    let prevented = false;
    this.handlers[name]({ preventDefault() { prevented = true; }, ...event });
    return prevented;
  }
}

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let version = 0;
async function setup() {
  const ids = new Map([...html.matchAll(/id="([^"]+)"/g)].map(match => [match[1], new TestElement()]));
  const filters = [...html.matchAll(/data-filter="([^"]+)"/g)].map(match => {
    const button = new TestElement('button');
    button.dataset = { filter: match[1] };
    return button;
  });
  globalThis.document = {
    getElementById: id => {
      assert.ok(ids.has(id), 'Missing HTML element: ' + id);
      return ids.get(id);
    },
    querySelectorAll: () => filters,
    createElement: tag => new TestElement(tag),
    createDocumentFragment: () => new TestElement('fragment')
  };
  await import('../app.js?test=' + version++);
  const get = id => ids.get(id);
  return {
    get, filters,
    fill: text => { get('identifiers').value = text; get('identifiers').fire('input'); },
    check: () => get('checker-form').fire('submit'),
    click: id => get(id).fire('click'),
    cards: () => get('result-list').children
  };
}

test('empty submission shows a helpful error', async () => {
  const ui = await setup();
  ui.check();
  assert.equal(ui.get('form-error').hidden, false);
  assert.match(ui.get('form-error').textContent, /Enter at least one/);
});

test('sample renders mixed outcomes and decoded fields', async () => {
  const ui = await setup();
  ui.click('load-sample');
  assert.equal(ui.get('count-total').textContent, '6');
  assert.equal(ui.get('count-valid').textContent, '3');
  assert.equal(ui.get('count-review').textContent, '1');
  assert.equal(ui.get('count-invalid').textContent, '2');
  assert.equal(ui.cards().length, 6);
  assert.match(ui.cards()[2].textContent, /LLP.*Not applicable.*Not encoded/);
  assert.match(ui.cards()[3].textContent, /Unknown code \(XX\).*Unknown code \(XYZ\)/);
  assert.match(ui.cards()[4].textContent, /Character 1 must be L or U/);
  assert.match(ui.get('mca-notice').textContent, /not been verified/);
});

test('result filters show only the chosen status', async () => {
  const ui = await setup();
  ui.click('load-sample');
  ui.filters.find(button => button.dataset.filter === 'invalid').fire('click');
  assert.equal(ui.cards().length, 2);
  assert.equal(ui.get('visible-count').textContent, '2 of 6 shown');
  ui.filters.find(button => button.dataset.filter === 'needs_review').fire('click');
  assert.equal(ui.cards().length, 1);
  ui.filters.find(button => button.dataset.filter === 'all').fire('click');
  assert.equal(ui.cards().length, 6);
});

test('edited input clears stale results; duplicate line numbers are retained', async () => {
  const ui = await setup();
  ui.click('load-sample');
  ui.fill(' aab-1234 \n\nAAB-1234');
  assert.equal(ui.get('result-content').hidden, true);
  assert.equal(ui.get('empty-title').textContent, 'Input changed');
  ui.check();
  assert.equal(ui.get('duplicate-summary').textContent, '1 duplicate entry');
  assert.match(ui.cards()[1].textContent, /Line 3.*Duplicate.*first appears on line 1/);
});

test('clear resets input and results', async () => {
  const ui = await setup();
  ui.click('load-sample');
  ui.click('clear');
  assert.equal(ui.get('identifiers').value, '');
  assert.equal(ui.get('result-content').hidden, true);
  assert.equal(ui.get('line-count').textContent, '0 entries');
});

test('markup-like input remains text, not an HTML element', async () => {
  const ui = await setup();
  ui.fill('<img src=x onerror=alert(1)>');
  ui.check();
  assert.match(ui.cards()[0].textContent, /<IMG SRC=X ONERROR=ALERT\(1\)>/);
  assert.equal(ui.cards()[0].children[0].children[0].children[1].tagName, 'h3');
});

test('keyboard shortcut checks input and focuses the results heading', async () => {
  const ui = await setup();
  ui.fill('AAB-1234');
  assert.equal(ui.get('identifiers').fire('keydown', { key: 'Enter', ctrlKey: true }), true);
  assert.equal(ui.get('count-valid').textContent, '1');
  assert.equal(ui.get('results-heading').focused, true);
});

test('plain Enter and IME composition are not intercepted', async () => {
  const ui = await setup();
  ui.fill('AAB-1234');
  assert.equal(ui.get('identifiers').fire('keydown', { key: 'Enter' }), false);
  assert.equal(ui.get('identifiers').fire('keydown', { key: 'Enter', metaKey: true, isComposing: true }), false);
  assert.equal(ui.cards().length, 0);
  assert.equal(ui.get('identifiers').fire('keydown', { key: 'Enter', metaKey: true }), true);
  assert.equal(ui.cards().length, 1);
});

test('clear restores focus to the identifier input', async () => {
  const ui = await setup();
  ui.click('load-sample');
  ui.click('clear');
  assert.equal(ui.get('identifiers').focused, true);
});
