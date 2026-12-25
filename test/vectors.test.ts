import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as dinar from '../src/index.js';
import { FILES, answer } from './vectors/check.mjs';

// The files of test/vectors are those of the Rust crate, https://github.com/bakissation/dinar-rs, copied as they are.
describe('answers as the Rust crate', () => {
  it.each(FILES)('%s', (name) => {
    const text = readFileSync(new URL(`./vectors/${name}.json`, import.meta.url), 'utf8');
    const { cases, npm_only: ours = [] } = JSON.parse(text);

    expect(cases.length).toBeGreaterThan(20);
    for (const vector of [...cases, ...ours]) {
      expect(answer(dinar, vector), JSON.stringify(vector)).toEqual(vector.expect);
    }
  });
});
