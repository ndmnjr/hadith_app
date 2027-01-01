import assert from 'node:assert/strict';
import { test } from 'node:test';
import { knownSize, musnadPageSize, pageAfter } from './page-sizes.ts';

test('only the offered sizes are used', () => {
	assert.equal(knownSize(50), 50);
	for (const other of [undefined, null, 0, 7, 100000, '50']) assert.equal(knownSize(other), 20);
});

test('the first result stays in the page when the size changes', () => {
	assert.equal(pageAfter(1, 20, 100), 1);
	assert.equal(pageAfter(7, 20, 50), 3); // 121 is in 101 to 150
	assert.equal(pageAfter(3, 50, 10), 11); // 101 begins 101 to 110
});

test('a page of the musnad has one narrator at least', () => {
	assert.equal(musnadPageSize(20, 3), 6);
	assert.equal(musnadPageSize(10, 400), 1);
});
