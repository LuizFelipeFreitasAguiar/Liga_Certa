import { ageOnReference } from './youth';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(ageOnReference('2015-12-09', '2026-12-08') === 10, 'idade 10');
assert(ageOnReference('2015-12-08', '2026-12-08') === 11, 'aniversário no dia');
assert(ageOnReference('2017-06-01', '2026-12-08') === 9, 'idade 9');
assert(ageOnReference('2011-01-01', '2026-12-08') === 15, 'idade 15');
assert(ageOnReference('2010-12-07', '2026-12-08') === 16, 'fora da faixa 16');

console.log('youth-age.test.ts OK');
