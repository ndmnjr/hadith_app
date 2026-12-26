import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanHtml } from './clean-html.ts';

test('a text of the first volume stays as it is', () => {
	const html = 'قَالَ (<span class="muslim">وَلِمُسْلِمٍ: <b>سَلُونِي.</b></span>)<span data-p="6"></span>';
	assert.equal(cleanHtml(html), html);
});

test('colours become classes, and the spaces of the pasted lines go', () => {
	const html = `        <p dir="rtl">
            <span>قال</span>
            <span>: (</span>
            <strong>
                <span style=" color:#c00000">قال الله</span>
            </strong>
            <span>):</span>
            <span dir="ltr">
                <span dir="ltr"></span>
            </span>
            <span>
                <span dir="rtl"></span>إذا أحب</span>
            <span>(</span>
            <span style=" color:#00b050">بلفظ</span>
            <span style="font-family:Calibri; color:#00b050">:</span>
            <span>).</span>
        </p>`;
	assert.equal(
		cleanHtml(html),
		'قال: (<b class="bukhari">قال الله</b>): إذا أحب (<span class="muslim">بلفظ:</span>).'
	);
});

test('a dash left from the numbering goes', () => {
	assert.equal(
		cleanHtml('<p class="ql-direction-rtl">\r\n    - عن أنس\r\n    <strong>السيد</strong>\r\n    . قلنا</p>'),
		'عن أنس <b>السيد</b>. قلنا'
	);
});
