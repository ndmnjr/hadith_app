import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bareText, queryForms } from './arabic.ts';

const holds = (text: string, query: string) =>
	queryForms(query).some((form) => bareText(text).includes(form));

const TEXT = 'عَنِ ابْنِ عُمَرَ ﵄، عَنِ النَّبِيِّ ﷺ قَالَ';

test('a phrase typed in words finds its sign, and the sign finds the words', () => {
	for (const query of [
		'صلى الله عليه وسلم',
		'النبي صلى الله عليه و سلم قال',
		'ابن عمر رضي الله عنهما عن النبي صلى الله عليه وسلم',
		'ﷺ'
	]) {
		assert.ok(holds(TEXT, query), query);
	}
	assert.ok(holds('قال ابن عباس رضي الله عنهما', 'ابن عباس ﵄'));
	assert.ok(holds('أن موسى ﵇ قام', 'موسى عليه السلام'));
});

test('a phrase is not taken for another that begins like it', () => {
	assert.ok(!holds(TEXT, 'رضي الله عنه'));
	assert.ok(!holds(TEXT, 'ابن عمر رضي الله عنهم'));
});

test('a query without letters holds nothing to look for', () => {
	assert.deepEqual(queryForms('15'), []);
	assert.deepEqual(queryForms('صلاة الليل'), ['صلاه الليل']);
});
