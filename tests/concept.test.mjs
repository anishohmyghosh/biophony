import assert from 'node:assert';
import { loudest, nearestSanct } from '../js/studio/noaa.js';
assert.deepEqual(loudest([0, 0, 1, 1, 0.5, 0.5, 0, 0], 1, 2, 2), [2, 4]);
assert.equal(nearestSanct(42.4, -70.5).id, 'sb01');
assert.equal(nearestSanct(48, 8), null);
console.log('ok');
