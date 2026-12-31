import test from 'node:test';
import assert from 'node:assert/strict';
import { validateIdentifier, validateBatch, MCA_NOTICE } from '../src/validator.js';

const check = value => validateIdentifier(value, { currentYear: 2026 });
const errorCodes = result => result.errors.map(item => item.code);
const warningCodes = result => result.warnings.map(item => item.code);

test('decodes all six CIN segments and preserves leading zeros', () => {
  const result = check('U01234UP2020PTC000001');
  assert.equal(result.status, 'valid_format');
  assert.equal(result.formatValid, true);
  assert.deepEqual(result.details, {
    entityType: 'Company', listedStatus: 'Unlisted', stateCode: 'UP',
    state: 'Uttar Pradesh', incorporationYear: 2020,
    companyTypeCode: 'PTC', companyType: 'Private limited company',
    industryCode: '01234', registrationNumber: '000001',
    llpSeries: null, llpSequence: null
  });
  assert.equal(result.registrationVerification, 'not_checked');
});

test('decodes a listed company', () => {
  const result = check('L12345MH1999PLC000001');
  assert.equal(result.details.listedStatus, 'Listed');
  assert.equal(result.details.companyType, 'Public limited company');
  assert.equal(result.status, 'valid_format');
});

test('supports an OPC and documented CIN state variants', () => {
  for (const [state, expected] of [['CT', 'Chhattisgarh'], ['OR', 'Odisha'], ['TG', 'Telangana'], ['LH', 'Ladakh'], ['UT', 'Uttarakhand']]) {
    const result = check(`U12345${state}2020OPC000001`);
    assert.equal(result.status, 'valid_format');
    assert.equal(result.details.state, expected);
    assert.equal(result.details.companyType, 'One Person Company');
  }
});

test('decodes an LLPIN without inventing missing information', () => {
  const result = check('AAB-0001');
  assert.equal(result.status, 'valid_format');
  assert.equal(result.details.entityType, 'LLP');
  assert.equal(result.details.listedStatus, 'Not applicable');
  assert.equal(result.details.state, null);
  assert.equal(result.details.incorporationYear, null);
  assert.equal(result.details.llpSequence, '0001');
  assert.equal(result.details.companyType, 'Limited Liability Partnership');
  assert.equal(result.registrationVerification, 'not_checked');
});

test('normalises outer whitespace and ASCII lowercase', () => {
  const result = check('  u72900up2020ptc123456\t');
  assert.equal(result.normalized, 'U72900UP2020PTC123456');
  assert.equal(result.status, 'valid_format');
  assert.equal(check(' aab-1234 ').status, 'valid_format');
});

test('unknown state is not a malformed identifier', () => {
  const result = check('U72900XX2020PTC123456');
  assert.equal(result.status, 'needs_review');
  assert.equal(result.formatValid, true);
  assert.equal(result.details.stateCode, 'XX');
  assert.equal(result.details.state, null);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(warningCodes(result), ['UNKNOWN_STATE_CODE']);
});

test('unknown type is not a malformed identifier', () => {
  const result = check('U72900UP2020XYZ123456');
  assert.equal(result.status, 'needs_review');
  assert.equal(result.details.companyTypeCode, 'XYZ');
  assert.equal(result.details.companyType, null);
  assert.equal(result.formatValid, true);
  assert.deepEqual(warningCodes(result), ['UNKNOWN_COMPANY_TYPE']);
});

test('reports both unknown codes', () => {
  const result = check('U72900XX2020XYZ123456');
  assert.equal(result.status, 'needs_review');
  assert.equal(result.warnings.length, 2);
});

const malformedCases = [
  ['X72900UP2020PTC123456', 'CIN_LISTING'],
  ['U72A00UP2020PTC123456', 'CIN_INDUSTRY'],
  ['U72900U12020PTC123456', 'CIN_STATE_FORMAT'],
  ['U72900UP20A0PTC123456', 'CIN_YEAR_FORMAT'],
  ['U72900UP2020P1C123456', 'CIN_TYPE_FORMAT'],
  ['U72900UP2020PTC12345X', 'CIN_REGISTRATION_FORMAT'],
  ['U72900UP2020PTC12345', 'CIN_LENGTH'],
  ['U72900UP2020PTC1234567', 'CIN_LENGTH'],
  ['AAB-123', 'LLPIN_LENGTH'],
  ['AAB-12345', 'LLPIN_LENGTH'],
  ['AAB1234', 'LLPIN_HYPHEN'],
  ['AAB_1234', 'LLPIN_HYPHEN'],
  ['AA1-1234', 'LLPIN_SERIES'],
  ['AAB-12X4', 'LLPIN_SEQUENCE'],
  ['AAB–1234', 'LLPIN_HYPHEN'],
  ['AAB-１２３４', 'LLPIN_SEQUENCE'],
  ['AAB-12 4', 'UNEXPECTED_CHARACTERS'],
  ['123456789', 'UNKNOWN_FORMAT'],
  ['', 'EMPTY_INPUT']
];
for (const [input, expected] of malformedCases) {
  test(`rejects malformed input ${JSON.stringify(input)}: ${expected}`, () => {
    const result = check(input);
    assert.equal(result.status, 'invalid');
    assert.equal(result.formatValid, false);
    assert.ok(errorCodes(result).includes(expected), JSON.stringify(result));
    assert.equal(result.details.entityType, null);
  });
}

test('returns multiple field errors for correctly sized malformed CIN', () => {
  const result = check('X72A00U120A0P1C12345X');
  assert.equal(result.errors.length, 6);
  assert.equal(result.formatValid, false);
});

test('year plausibility is separate from syntax and uses an injectable year', () => {
  for (const input of ['U72900UP2099PTC123456', 'U72900UP0000PTC123456']) {
    const result = check(input);
    assert.equal(result.formatValid, true);
    assert.equal(result.status, 'invalid');
    assert.deepEqual(errorCodes(result), ['IMPLAUSIBLE_YEAR']);
  }
  assert.equal(check('U72900UP2026PTC123456').status, 'valid_format');
  assert.equal(check('U72900UP1899PTC123456').status, 'valid_format');
});

test('does not invent NIC, registration sequence or cross-field restrictions', () => {
  const result = check('L00000UP2020PTC000000');
  assert.equal(result.status, 'valid_format');
  assert.equal(result.details.industryCode, '00000');
  assert.equal(result.details.registrationNumber, '000000');
  assert.equal(check('AAA-0000').status, 'valid_format');
});

test('batch handles CRLF, LF, CR, blank lines, duplicates and counts', () => {
  const batch = validateBatch('U72900UP2020PTC123456\r\n\r\naab-1234\n U72900UP2020PTC123456 \rAAB-123\nU72900XX2020XYZ123456', { currentYear: 2026 });
  assert.deepEqual(batch.results.map(row => row.lineNumber), [1, 3, 4, 5, 6]);
  assert.equal(batch.results[2].duplicateOf, 1);
  assert.ok(warningCodes(batch.results[2]).includes('DUPLICATE_INPUT'));
  assert.equal(batch.results[2].status, 'valid_format');
  assert.deepEqual(batch.summary, { total: 5, validFormat: 3, needsReview: 1, invalid: 1, duplicates: 1 });
  assert.equal(batch.notice, MCA_NOTICE);
});

test('empty batch returns zero counts', () => {
  assert.deepEqual(validateBatch(' \n\t\r\n').summary,
    { total: 0, validFormat: 0, needsReview: 0, invalid: 0, duplicates: 0 });
});

test('non-string input is rejected rather than silently converted', () => {
  assert.throws(() => validateIdentifier(null), TypeError);
  assert.throws(() => validateBatch(123), TypeError);
});

test('flags provisional and conflicting known codes for review', () => {
  const result = check('U72900CG2020FLC123456');
  assert.equal(result.status, 'needs_review');
  assert.equal(result.formatValid, true);
  assert.equal(result.details.state, 'Chhattisgarh');
  assert.deepEqual(warningCodes(result), ['PROVISIONAL_STATE_CODE', 'AMBIGUOUS_COMPANY_TYPE']);
  assert.equal(result.errors.length, 0);
});
