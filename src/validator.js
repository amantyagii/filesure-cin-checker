import { STATE_CODES, COMPANY_TYPES } from './codes.js';

export const MCA_NOTICE =
  'Format and code checks only. Entity existence, registration status, and current details have not been verified against MCA records.';

const CIN_PATTERN = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const LLPIN_PATTERN = /^[A-Z]{3}-[0-9]{4}$/;

// Only ASCII lowercase is normalised. Unicode lookalikes are not repaired.
function normalize(input) {
  return input.trim().replace(/[a-z]/g, char => char.toUpperCase());
}

// Used only to choose useful diagnostics, not to establish entity identity.
function candidateType(value) {
  if (value.length === 21 || /^[A-Z][0-9]{5}/.test(value) ||
      (value.length >= 15 && /[A-Z]/.test(value))) return 'CIN';
  if (value.includes('-') || /^[A-Z]{3}[0-9]/.test(value) ||
      (value.length <= 10 && /^[A-Z]{3}/.test(value))) return 'LLPIN';
  return null;
}

const issue = (code, field, message) => ({ code, field, message });

function emptyDetails() {
  return {
    entityType: null,
    listedStatus: null,
    stateCode: null,
    state: null,
    incorporationYear: null,
    companyTypeCode: null,
    companyType: null,
    industryCode: null,
    registrationNumber: null,
    llpSeries: null,
    llpSequence: null
  };
}

function validateCIN(value, result, currentYear) {
  const { errors, warnings, details } = result;
  if (value.length !== 21) {
    errors.push(issue('CIN_LENGTH', 'identifier',
      `A CIN must contain 21 characters; received ${value.length}.`));
    return;
  }

  // Use the fixed boundaries only when the length is correct.
  const listing = value.slice(0, 1);
  const industry = value.slice(1, 6);
  const state = value.slice(6, 8);
  const year = value.slice(8, 12);
  const type = value.slice(12, 15);
  const registration = value.slice(15, 21);

  if (!/^[LU]$/.test(listing))
    errors.push(issue('CIN_LISTING', 'listedStatus', 'Character 1 must be L or U.'));
  if (!/^[0-9]{5}$/.test(industry))
    errors.push(issue('CIN_INDUSTRY', 'industryCode', 'Characters 2–6 must be five digits.'));
  if (!/^[A-Z]{2}$/.test(state))
    errors.push(issue('CIN_STATE_FORMAT', 'stateCode', 'Characters 7–8 must be two ASCII letters.'));
  if (!/^[0-9]{4}$/.test(year))
    errors.push(issue('CIN_YEAR_FORMAT', 'incorporationYear', 'Characters 9–12 must be four digits.'));
  if (!/^[A-Z]{3}$/.test(type))
    errors.push(issue('CIN_TYPE_FORMAT', 'companyTypeCode', 'Characters 13–15 must be three ASCII letters.'));
  if (!/^[0-9]{6}$/.test(registration))
    errors.push(issue('CIN_REGISTRATION_FORMAT', 'registrationNumber', 'Characters 16–21 must be six digits.'));

  // Do not decode malformed strings into potentially misleading facts.
  if (!result.formatValid) return;

  Object.assign(details, {
    entityType: 'Company',
    listedStatus: listing === 'L' ? 'Listed' : 'Unlisted',
    industryCode: industry,
    stateCode: state,
    state: STATE_CODES[state] ?? null,
    incorporationYear: Number(year),
    companyTypeCode: type,
    companyType: COMPANY_TYPES[type] ?? null,
    registrationNumber: registration
  });

  // A missing lookup entry is not evidence of an invalid CIN.
  if (details.state === null)
    warnings.push(issue('UNKNOWN_STATE_CODE', 'stateCode',
      `State code "${state}" is not in the local reference; verify with MCA.`));
  if (details.companyType === null)
    warnings.push(issue('UNKNOWN_COMPANY_TYPE', 'companyTypeCode',
      `Company type "${type}" is not in the local reference; verify with MCA.`));

  // Make known reference discrepancies visible to the future UI.
  if (state === 'CG')
    warnings.push(issue('PROVISIONAL_STATE_CODE', 'stateCode',
      'CG is mapped provisionally to Chhattisgarh; confirm the CIN token with MCA.'));
  if (type === 'FLC')
    warnings.push(issue('AMBIGUOUS_COMPANY_TYPE', 'companyTypeCode',
      'Government reference manuals describe FLC differently; confirm its classification with MCA.'));

  // Application plausibility check, not a separately verified MCA validation rule.
  if (details.incorporationYear === 0 || details.incorporationYear > currentYear)
    errors.push(issue('IMPLAUSIBLE_YEAR', 'incorporationYear',
      `Incorporation year must be non-zero and no later than ${currentYear} (application check).`));
}

function validateLLPIN(value, result) {
  const { errors, details } = result;
  if (value.length !== 8)
    errors.push(issue('LLPIN_LENGTH', 'identifier',
      `An LLPIN must contain 8 characters including the hyphen; received ${value.length}.`));
  if (value.length !== 8) {
    // A misplaced/missing separator is useful feedback even on shorter inputs.
    if (value[3] !== '-')
      errors.push(issue('LLPIN_HYPHEN', 'identifier', 'A hyphen is required after the first three letters.'));
    return;
  }
  if (!/^[A-Z]{3}$/.test(value.slice(0, 3)))
    errors.push(issue('LLPIN_SERIES', 'llpSeries', 'Characters 1–3 must be ASCII letters.'));
  if (value[3] !== '-')
    errors.push(issue('LLPIN_HYPHEN', 'identifier', 'Character 4 must be a hyphen.'));
  if (!/^[0-9]{4}$/.test(value.slice(4)))
    errors.push(issue('LLPIN_SEQUENCE', 'llpSequence', 'Characters 5–8 must be four digits.'));

  if (result.formatValid) {
    Object.assign(details, {
      entityType: 'LLP',
      companyType: 'Limited Liability Partnership',
      listedStatus: 'Not applicable',
      llpSeries: value.slice(0, 3),
      llpSequence: value.slice(4)
      // State and year are not encoded.
    });
  }
}

export function validateIdentifier(input, { currentYear = new Date().getFullYear() } = {}) {
  if (typeof input !== 'string') throw new TypeError('Identifier must be a string.');
  const normalized = normalize(input);
  const result = {
    input,
    normalized,
    candidateType: candidateType(normalized),
    formatValid: CIN_PATTERN.test(normalized) || LLPIN_PATTERN.test(normalized),
    status: 'invalid',
    registrationVerification: 'not_checked',
    details: emptyDetails(),
    errors: [],
    warnings: []
  };

  if (!normalized) {
    result.errors.push(issue('EMPTY_INPUT', 'identifier', 'Enter a CIN or LLPIN.'));
  } else if (result.candidateType === 'CIN') {
    validateCIN(normalized, result, currentYear);
  } else if (result.candidateType === 'LLPIN') {
    validateLLPIN(normalized, result);
  } else {
    result.errors.push(issue('UNKNOWN_FORMAT', 'identifier',
      'Expected a 21-character CIN or an LLPIN in the form AAA-0000.'));
  }

  if (/[^A-Z0-9-]/.test(normalized))
    result.errors.push(issue('UNEXPECTED_CHARACTERS', 'identifier',
      'Internal spaces, non-ASCII characters, and punctuation other than the LLPIN hyphen are not accepted.'));

  if (result.errors.length === 0) {
    result.status = result.warnings.length ? 'needs_review' : 'valid_format';
  }
  return result;
}

export function validateBatch(text, options = {}) {
  if (typeof text !== 'string') throw new TypeError('Batch input must be a string.');
  const results = [];
  const seen = new Map();
  const lines = text.split(/\r\n|\n|\r/);

  for (let index = 0; index < lines.length; index++) {
    if (!lines[index].trim()) continue;
    const lineNumber = index + 1;
    const result = { ...validateIdentifier(lines[index], options), lineNumber, duplicateOf: null };
    if (seen.has(result.normalized)) {
      result.duplicateOf = seen.get(result.normalized);
      result.warnings.push(issue('DUPLICATE_INPUT', 'identifier',
        `Repeated input; first appears on line ${result.duplicateOf}.`));
    } else {
      seen.set(result.normalized, lineNumber);
    }
    results.push(result);
  }

  const summary = { total: results.length, validFormat: 0, needsReview: 0, invalid: 0, duplicates: 0 };
  for (const result of results) {
    if (result.status === 'valid_format') summary.validFormat++;
    else if (result.status === 'needs_review') summary.needsReview++;
    else summary.invalid++;
    if (result.duplicateOf !== null) summary.duplicates++;
  }
  return { results, summary, notice: MCA_NOTICE };
}
