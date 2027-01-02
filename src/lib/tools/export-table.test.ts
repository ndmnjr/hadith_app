import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ExportRow } from '../types.ts';
import { musnadTable, resultsTable, spansOf } from './export-table.ts';

const row = (narrator: string, no: number, book = 'كِتَابُ الْإِيمَانِ', page = no): ExportRow => ({
	narrator,
	no,
	text: `نص ${no}`,
	volume: 'الصحيحين',
	book,
	chapter: `بَابُ ${no}`,
	page
});
const spans = ({ columns, rows }: ReturnType<typeof resultsTable>, name: string) => {
	const at = columns.findIndex((column) => column.name === name);
	return spansOf(rows).map((cells) => cells[at]);
};

test('cells that follow each other with the same content are one cell', () => {
	const table = resultsTable([row('أ', 1), row('أ', 1), row('ب', 2, 'كتاب آخر')]);
	assert.deepEqual(spans(table, 'الراوي'), [2, 0, 1]);
	assert.deepEqual(spans(table, 'الكتاب'), [2, 0, 1]);
	assert.deepEqual(spans(table, 'المجلد'), [3, 0, 0]);
	assert.deepEqual(spans(table, 'النص'), [1, 1, 1]);
});

test('a cell that goes on in the next page is written again there', () => {
	const { rows } = resultsTable([row('أ', 1), row('أ', 2), row('أ', 3)]);
	const next = rows.slice(1);
	assert.deepEqual(spansOf(next)[0][0], 2);
	assert.equal(next[0][0].text, 'أ');
});

test('each narrator of the musnad has one cell, even when two have the same name', () => {
	const rows = [row('رجل', 1), row('رجل', 2, 'كتاب الصلاة'), row('رجل', 3), row('رجل', 4)];
	const table = musnadTable(rows, 2, false);
	assert.equal(table.title, 'الرواة الذين لهم حديثان');
	assert.deepEqual(spans(table, 'الراوي'), [2, 0, 2, 0]);
	assert.deepEqual(spans(table, 'الكتاب'), [1, 1, 2, 0]);
	assert.deepEqual(
		table.rows.map(([number]) => number.text),
		['١', '١', '٢', '٢']
	);
	assert.equal(musnadTable(rows, 4, true).title, 'الرواة الذين لهم أربعة أحاديث في النطاق المحدد');
});
