import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ExportRow } from '../types.ts';
import { musnadTable, resultsTable } from './export-table.ts';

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
	return rows.map((cells) => cells[at].span);
};

test('cells that follow each other with the same content are one cell', () => {
	const table = resultsTable([row('أ', 1), row('أ', 1), row('ب', 2, 'كتاب آخر')], 'paper');
	assert.deepEqual(spans(table, 'الراوي'), [2, 0, 1]);
	assert.deepEqual(spans(table, 'الكتاب'), [2, 0, 1]);
	assert.deepEqual(spans(table, 'المجلد'), [3, 0, 0]);
	assert.deepEqual(table.blocks, [3]);
	assert.deepEqual(spans(table, 'النص'), [1, 1, 1]);
});

test('a long run is written again after some rows', () => {
	const rows = Array.from({ length: 6 }, (_, i) => row('أ', i + 1));
	assert.deepEqual(spans(resultsTable(rows, 'paper'), 'المجلد'), [3, 0, 0, 3, 0, 0]);
	const many = musnadTable([...rows, ...rows], 12, false, 'paper');
	assert.deepEqual(many.blocks, [4, 4, 4]);
	assert.deepEqual(spans(many, 'الراوي').filter(Boolean), [4, 4, 4]);
});

test('each narrator of the musnad has one cell, even when two have the same name', () => {
	const rows = [row('رجل', 1), row('رجل', 2, 'كتاب الصلاة'), row('رجل', 3), row('رجل', 4)];
	const table = musnadTable(rows, 2, false, 'paper');
	assert.equal(table.title, 'الرواة الذين ليس لهم إلا حديثان');
	assert.deepEqual(spans(table, 'الراوي'), [2, 0, 2, 0]);
	assert.deepEqual(spans(table, 'الكتاب'), [1, 1, 2, 0]);
	assert.deepEqual(table.rows.map(([number]) => number.text), ['١', '', '٢', '']);
	assert.equal(musnadTable(rows, 4, true, 'paper').title, 'الرواة الذين ليس لهم إلا أربعة أحاديث في النطاق المحدد');
});
