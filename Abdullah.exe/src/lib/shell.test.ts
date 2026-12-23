import { expect, test } from 'vitest';
import { answer } from './shell';

test('commands work in any spelling', () => {
  expect(answer('  WORK ').go).toBe('/work.html');
  expect(answer('sudo  hire   Abdullah').go).toBe('/index.html#contact');
  expect(answer('clear').clear).toBe(true);
});

test('nothing and nonsense are answered safely', () => {
  expect(answer('   ').lines).toEqual([]);
  for (const odd of ['constructor', '__proto__', 'toString', 'rm -rf /']) {
    expect(answer(odd).lines[0]).toContain('not found');
    expect(answer(odd).go).toBeUndefined();
  }
});
