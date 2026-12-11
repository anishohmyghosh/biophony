import assert from 'node:assert';
import { HOURS, followSteps, inHours, solarHour } from '../js/studio/util.js';
assert.equal(solarHour({ t: '2026-12-10T12:00:00Z', st: { coords: { lon: -75 } } }), 7);
assert(inHours(23, HOURS.night) && inHours(2, HOURS.night) && !inHours(12, HOURS.night) && inHours(7, HOURS.dawn));
const hits = followSteps([{ t: 0.9 }, { t: 1 }, { t: 1.5 }, { t: 99 }], 1, 1, 0.125);   // before the start and far past the window are ignored
assert.deepEqual(hits.map((v, j) => v ? j : null).filter(j => j !== null), [0, 4]);
console.log('ok');
