import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TextRow, VolumeIndex } from '../types.ts';
import { bookIndexForPage, renderPage, rowsOnPage, splitPages } from './pages.ts';

const index: VolumeIndex = {
	id: 1,
	firstPage: 5,
	lastPage: 9,
	books: [
		{ id: 1, name: 'كِتَابُ الْإِيمَانِ', page: 5, chapters: [{ id: 1, name: 'بَابٌ', page: 5 }] },
		{ id: 2, name: 'كتاب بلا صفحات', page: null, chapters: [] },
		{ id: 3, name: 'كتاب الوضوء', page: 8, chapters: [] }
	]
};

const row = (id: number, page: number, html: string, more: Partial<TextRow> = {}): TextRow => ({
	hadith_id: id,
	hadith_number: String(id),
	hadith_type: 'main',
	page_number: page,
	text_html: html,
	takhreej: null,
	takhreej_full: null,
	chapter_id: 1,
	book_id: 1,
	volume_id: 1,
	volume_order: 1,
	book_order: 1,
	chapter_order: 1,
	hadith_order: id,
	...more
});

test('tags open across a page break are closed and reopened without their id', () => {
	const pages = splitPages('<div id="a"><b>one<span data-p="6"></span>two</b></div>');
	assert.deepEqual(pages, [
		{ n: null, html: '<div id="a"><b>one</b></div>' },
		{ n: 6, html: '<div><b>two</b></div>' }
	]);
});

test('a page made of several pieces shows all of them', () => {
	const text = 'متن <span class="muslim">أول<span data-p="6"></span>ثان</span><span data-p="5"></span> بقية';
	const html = renderPage([row(1, 5, text)], index, 5, false);
	assert.match(html, /أول/);
	assert.match(html, /بقية/);
	assert.doesNotMatch(html, /ثان/);
	assert.match(renderPage([row(1, 5, text)], index, 6, false), /ثان/);
});

test('rows are found on every page they cover, in book order', () => {
	const rows = [row(3, 7, 'ج'), row(2, 5, 'ب<span data-p="6"></span>ب<span data-p="7"></span>ب'), row(1, 5, 'أ')];
	assert.deepEqual(rowsOnPage(rows, 7).map((item) => item.hadith_id), [2, 3]);
	assert.deepEqual(rowsOnPage(rows, 5).map((item) => item.hadith_id), [1, 2]);
});

test('the book of a page skips books without page numbers', () => {
	assert.equal(bookIndexForPage(index, 7), 0);
	assert.equal(bookIndexForPage(index, 9), 2);
});

test('names use tashkeel and are escaped, and the number is in Arabic digits', () => {
	const named = { ...index, books: [{ ...index.books[0], name: 'أ <b>' }] };
	const html = renderPage([row(12, 5, 'نص')], named, 5, false);
	assert.match(html, /أ &lt;b&gt;/);
	assert.match(html, /١٢ -/);
});
