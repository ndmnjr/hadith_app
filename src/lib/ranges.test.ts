import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromRanges, toRanges } from './ranges.ts';

test('ids become ranges, whatever their order', () => {
	assert.equal(toRanges([5, 1, 2, 3, 9]), '1-3_5_9');
	assert.equal(toRanges([]), '');
});

test('ranges give the same ids back', () => {
	assert.deepEqual(fromRanges('1-3_5_9'), [1, 2, 3, 5, 9]);
	assert.deepEqual(fromRanges(''), []);
});

test('what is not a range is left out', () => {
	assert.deepEqual(fromRanges('x_0_-4_7-5_1-999999999_8'), [8]);
});
