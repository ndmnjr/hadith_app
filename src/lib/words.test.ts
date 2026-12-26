import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { numberWords, wordsOf } from './words.ts';

const { splitWords } = createRequire(import.meta.url)('../../scripts/lib/words.js');

const html =
	'عَنْ أَبِي هُرَيْرَةَ ﵁: قَالَ (<span class="muslim">وَ<b>لِمُسْلِمٍ</b></span>) &quot;نَعَمْ&quot; - ١٢<span data-p="6"></span> *';

test('words are split as they were for the database', () => {
	assert.deepEqual(
		wordsOf(html),
		splitWords(html).map((word: { text: string }) => word.text)
	);
});

test('every word gets its number and nothing else changes', () => {
	const numbered = numberWords(html, 10);
	assert.equal(numbered.replace(/<span data-w="\d+">([^<]*)<\/span>/g, '$1'), html);
	assert.match(numbered, /<span data-w="10">عَنْ<\/span> <span data-w="11">أَبِي<\/span>/);
	assert.match(numbered, /<span data-w="15">وَ<\/span><b><span data-w="15">لِمُسْلِمٍ<\/span><\/b>/);
	assert.match(numbered, /<span data-w="16">نَعَمْ<\/span>/);
});
