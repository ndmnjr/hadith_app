import { ar, escapeHtml } from '../arabic.ts';
import { iconHtml } from '../icons.ts';
import type { Benefit, ReaderText, TextType } from '../types.ts';

// The texts of the reader are HTML strings: a book has up to 16 thousand words, each in its own
// element, and the reader moves these elements between the text and the footnotes.

/** Whether a text comes from the footnotes of the book */
export const isNote = (type: TextType) => type.startsWith('h_');

/** All the sources of a text or, when short, the first one of a text from the footnotes and none of others */
export const sourcesOf = ({ type, takhreej, longTakhreej }: ReaderText, full: boolean) =>
	(full ? longTakhreej || takhreej : isNote(type) && (takhreej || longTakhreej)) || '';

/** The words of a text, apart from the sources after them, whose lines are closer */
export const wordsHtml = (text: ReaderText, html: string) =>
	sourcesOf(text, true) ? `<span class="said">${html}</span>` : html;

/** Whether some texts have sources that can be shown short or full */
export const hasShortSources = (texts: ReaderText[]) =>
	texts.some((text) => sourcesOf(text, false) !== sourcesOf(text, true));

/** Hadith number, or the dot of a narration that follows it */
export const numberHtml = (type: TextType, no: number) =>
	type === 'main'
		? `<b class="no">${ar(no)} -</b> `
		: type === 'sub'
			? '<i class="no">●</i> '
			: '';

export const benefitsHtml = (benefits: Benefit[], title = `الفوائد (${ar(benefits.length)})`) =>
	benefits.length
		? `<details class="fc"><summary>${title}</summary>${benefits
				.map(
					({ quote, text }) =>
						`<div class="it">${quote && `<b>${escapeHtml(quote)}</b>`}<p>${escapeHtml(text)}</p></div>`
				)
				.join('')}</details>`
		: '';

/** Buttons after a text: its benefits, and what can be done with the hadith */
export function buttonsHtml({ id, type, benefits }: ReaderText): string {
	const icon = (action: string, label: string, svg: string) =>
		`<button class="fw ib" data-${action}="${id}" aria-label="${label}" title="${label}">${svg}</button>`;
	return [
		benefits.length
			? ` <button class="fw" data-fw="${id}">الفوائد (${ar(benefits.length)})</button>`
			: '',
		type === 'main'
			? ` <span class="tl"><button class="fw cp" data-copy="${id}">نسخ</button> ${icon('share', 'شارك الحديث كصورة', iconHtml('image'))} ${icon('link', 'انسخ رابط الحديث', iconHtml('link'))} ${icon('mark', 'احفظ في علاماتي', iconHtml('mark'))}</span>`
			: ''
	].join('');
}

const speaker = (lines: string) =>
	`<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v6h4l6 5V5L8 10z${lines}"/></svg>`;

export const listenHtml = (id: number, isRead: boolean) =>
	isRead
		? `<button class="ear" data-play="${id}" aria-label="استمع لهذا النص" title="استمع لهذا النص">${speaker('M18 9.5a5 5 0 0 1 0 7M20.5 6a10 10 0 0 1 0 14')}</button>`
		: `<span class="ear" role="img" aria-label="غير مقروء في التسجيل" title="غير مقروء في التسجيل">${speaker('M18 10.5l5 5M23 10.5l-5 5')}</span>`;
