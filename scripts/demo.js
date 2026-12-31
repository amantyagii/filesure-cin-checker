import { validateBatch } from '../src/validator.js';

const sample = [
  'U72900UP2020PTC123456',
  'L12345MH1999PLC000001',
  'AAB-1234',
  'U72900XX2020XYZ123456',
  'X72900UP2020PTC123456',
  'AAB-123',
  'uab-0001',
  'u72900up2020ptc123456'
].join('\n');

// Synthetic identifiers, not verified company records.
console.log(JSON.stringify(validateBatch(sample), null, 2));
