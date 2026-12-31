import { validateBatch, MCA_NOTICE } from './src/validator.js';

const $ = id => document.getElementById(id);
const form = $('checker-form');
const input = $('identifiers');
const resultList = $('result-list');
const filters = [...document.querySelectorAll('[data-filter]')];
const samples = [
  'U72900UP2020PTC123456',
  'L12345MH1999PLC000001',
  'AAB-1234',
  'U72900XX2020XYZ123456',
  'X72900UP2020PTC123456',
  'AAB-123'
].join('\n');

let batch = null;
let filter = 'all';

$('mca-notice').textContent = MCA_NOTICE;

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = String(value);
  return node;
}

function updateLineCount() {
  const count = input.value.split(/\r\n|\n|\r/).filter(line => line.trim()).length;
  $('line-count').textContent = count + (count === 1 ? ' entry' : ' entries');
}

function selectFilter(value) {
  filter = value;
  for (const button of filters) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === value));
  }
}

function resetResults(changed = false) {
  batch = null;
  selectFilter('all');
  $('result-content').hidden = true;
  $('duplicate-summary').hidden = true;
  resultList.replaceChildren();
  $('empty-state').hidden = false;
  $('empty-title').textContent = changed ? 'Input changed' : 'Ready when you are';
  $('empty-message').textContent = changed
    ? 'Select Check identifiers to validate the updated input.'
    : 'Paste identifiers above and select Check identifiers to see the results.';
  $('announcement').textContent = changed ? 'Previous results cleared because the input changed.' : '';
}

function addDetail(grid, label, value, unavailable = false) {
  const group = element('div', 'detail');
  group.append(element('dt', '', label), element('dd', unavailable ? 'unavailable' : '', value));
  grid.append(group);
}

function addIssues(card, items, level) {
  if (!items.length) return;
  const list = element('ul', 'issue-list ' + level);
  list.setAttribute('aria-label', level === 'errors' ? 'Validation errors' : 'Validation warnings');
  for (const item of items) list.append(element('li', '', item.message));
  card.append(list);
}

function resultCard(row) {
  const card = element('article', 'result-card');
  const head = element('div', 'result-card-header');
  const ident = element('div', 'result-ident');
  ident.append(element('div', 'result-line', `Line ${row.lineNumber}`));
  ident.append(element('h3', 'identifier', row.normalized));
  if (row.input !== row.normalized) {
    ident.append(element('p', 'original', 'Original input: ' + row.input));
  }

  const tags = element('div', 'result-tags');
  const labels = { valid_format: 'Valid format', needs_review: 'Needs review', invalid: 'Invalid' };
  tags.append(element('span', 'status ' + row.status, labels[row.status]));
  if (row.duplicateOf !== null) tags.append(element('span', 'status duplicate-tag', 'Duplicate'));
  head.append(ident, tags);
  card.append(head);

  // Only decoded details from a structurally matching identifier are shown.
  if (row.formatValid) {
    const d = row.details;
    const isLLP = d.entityType === 'LLP';
    const grid = element('dl', 'details-grid');
    addDetail(grid, 'Entity', d.entityType);
    addDetail(grid, 'Listed status', d.listedStatus, isLLP);
    addDetail(grid, 'State', isLLP ? 'Not encoded' : d.state ? `${d.state} (${d.stateCode})` : `Unknown code (${d.stateCode})`, isLLP || !d.state);
    addDetail(grid, 'Incorporation year', isLLP ? 'Not encoded' : d.incorporationYear, isLLP);
    addDetail(grid, 'Company type', isLLP ? d.companyType : d.companyType ? `${d.companyType} (${d.companyTypeCode})` : `Unknown code (${d.companyTypeCode})`, !d.companyType);
    const extra = element('div', 'extra-details');
    if (isLLP) {
      extra.append(element('span', '', 'LLP series: ' + d.llpSeries), element('span', '', 'Sequence: ' + d.llpSequence));
    } else {
      extra.append(element('span', '', 'Industry code: ' + d.industryCode), element('span', '', 'Registration number: ' + d.registrationNumber));
    }
    // Supplemental details use a second list within the card rather than
    // treating unknown fields as if they were decoded.
    card.append(grid, extra);
    extra.classList.add('extra-footer');
  }
  addIssues(card, row.errors, 'errors');
  addIssues(card, row.warnings, 'warnings');
  return card;
}

function renderResults() {
  if (!batch) return;
  const rows = batch.results.filter(row => filter === 'all' || row.status === filter);
  const fragment = document.createDocumentFragment();
  for (const row of rows) fragment.append(resultCard(row));
  if (!rows.length) fragment.append(element('p', 'filter-empty', 'No identifiers match this filter.'));
  resultList.replaceChildren(fragment);
  $('visible-count').textContent = `${rows.length} of ${batch.summary.total} shown`;
}

function runCheck({ focusResults = true } = {}) {
  const next = validateBatch(input.value);
  if (!next.summary.total) {
    $('form-error').textContent = 'Enter at least one CIN or LLPIN to check.';
    $('form-error').hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  $('form-error').hidden = true;
  input.removeAttribute('aria-invalid');
  batch = next;
  selectFilter('all');
  const s = batch.summary;
  $('count-total').textContent = s.total;
  $('count-valid').textContent = s.validFormat;
  $('count-review').textContent = s.needsReview;
  $('count-invalid').textContent = s.invalid;
  $('duplicate-summary').textContent = s.duplicates + (s.duplicates === 1 ? ' duplicate entry' : ' duplicate entries');
  $('duplicate-summary').hidden = s.duplicates === 0;
  $('empty-state').hidden = true;
  $('result-content').hidden = false;
  renderResults();
  $('announcement').textContent = `Checked ${s.total}: ${s.validFormat} valid format, ${s.needsReview} need review, ${s.invalid} invalid.`;
  if (focusResults) $('results-heading').focus();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  runCheck();
});

// Ctrl/Cmd + Enter checks the batch without preventing a plain newline.
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
    event.preventDefault();
    runCheck();
  }
});

input.addEventListener('input', () => {
  updateLineCount();
  $('form-error').hidden = true;
  input.removeAttribute('aria-invalid');
  if (batch) resetResults(true);
});

$('load-sample').addEventListener('click', () => {
  input.value = samples;
  updateLineCount();
  runCheck();
});

$('clear').addEventListener('click', () => {
  input.value = '';
  $('form-error').hidden = true;
  input.removeAttribute('aria-invalid');
  resetResults();
  updateLineCount();
  input.focus();
});

for (const button of filters) {
  button.addEventListener('click', () => {
    selectFilter(button.dataset.filter);
    renderResults();
    $('announcement').textContent = $('visible-count').textContent;
  });
}

updateLineCount();
