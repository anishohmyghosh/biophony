import assert from 'node:assert';
import { followSteps } from '../js/studio/util.js';
import { loudest, nearestSanct } from '../js/studio/noaa.js';
const hits = followSteps([{ t: 0.9 }, { t: 1 }, { t: 1.5 }, { t: 99 }], 1, 1, 0.125);   // before the start and far past the window are ignored
assert.deepEqual(hits.map((v, j) => v ? j : null).filter(j => j !== null), [0, 4]);
assert.deepEqual(loudest([0, 0, 1, 1, 0.5, 0.5, 0, 0], 1, 2, 2), [2, 4]);
assert.equal(nearestSanct(42.4, -70.5).id, 'sb01');
assert.equal(nearestSanct(48, 8), null);
console.log('ok');
