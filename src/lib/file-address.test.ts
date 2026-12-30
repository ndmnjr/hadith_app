import assert from 'node:assert/strict';
import test from 'node:test';
import { addressIn } from './file-address.ts';

const STORAGE = 'https://x.supabase.co/storage/v1/object/public';
const COPY = 'https://files.example.org';
const PATH = 'audio/vol-3/reciter-1/book-28/001.mp3';

test('a path and a full address give the same file', () => {
	for (const file of [PATH, `${STORAGE}/${PATH}`]) {
		assert.equal(addressIn(file, STORAGE, COPY), `${COPY}/${PATH}`);
		assert.equal(addressIn(file, STORAGE, ''), `${STORAGE}/${PATH}`);
	}
});

test('an address elsewhere stays as it is', () => {
	assert.equal(addressIn('https://a.org/1.mp3', STORAGE, COPY), 'https://a.org/1.mp3');
});
