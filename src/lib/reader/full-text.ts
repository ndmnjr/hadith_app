import { ar, escapeHtml } from '../arabic.ts';
import type { ReaderText } from '../types.ts';
import { CLOSING, endOfText, OPENING, wrapBracket } from './brackets.ts';
import { benefitsHtml, numberHtml } from './text-html.ts';

export interface FullTextOptions {
	/** Footnotes in their own place, or inside the text */
	notesApart: boolean;
	longTakhreej: boolean;
	/** Text that is shown with its benefits */
	benefitsOf?: number;
}

const LETTER = /[\u0621-\u064A]/;
const isNote = (text: ReaderText) => text.type.startsWith('h_');
const outerMuslim = (root: Element) =>
	[...root.querySelectorAll('.muslim')].filter((part) => !part.parentElement!.closest('.muslim'));

/** Whether the choices for the footnotes and for the references change anything in these texts */
export const hasNotes = (texts: ReaderText[]) =>
	texts.some((text) => isNote(text) || text.html.includes('class="muslim"'));
export const hasLongTakhreej = (texts: ReaderText[]) => texts.some((text) => text.longTakhreej);

/**
 * A hadith with its narrations, drawn at once whatever the volume. When the footnotes are apart, the
 * parts of Muslim and the texts from the footnotes of the book become numbered notes under it.
 */
export function drawFullText(texts: ReaderText[], options: FullTextOptions): HTMLElement {
	const { notesApart, longTakhreej } = options;
	const root = document.createElement('div');
	const notes: { sign: HTMLElement; lines: string[] }[] = [];
	const noteOf = new Map<Element, (typeof notes)[number]>();
	let host: HTMLElement | null = null;

	const takhreejHtml = (text: ReaderText) => {
		const words = (longTakhreej && text.longTakhreej) || text.takhreej;
		return words ? ` <small class="tk">${escapeHtml(words)}</small>` : '';
	};
	const newNote = () => {
		const note = { sign: document.createElement('sup'), lines: [] as string[] };
		notes.push(note);
		return note;
	};
	/** All the notes of a whole text share one number at its end. */
	const addToText = (article: HTMLElement, line: string) => {
		let note = noteOf.get(article);
		if (!note) {
			noteOf.set(article, (note = newNote()));
			article.querySelector('.text')!.append(note.sign);
		}
		note.lines.push(line);
	};
	const addBefore = (node: ChildNode, line: string) => {
		const note = newNote();
		node.before(note.sign);
		note.lines.push(line);
	};

	for (const text of texts) {
		if (isNote(text) && notesApart && host) {
			addToText(host, `<p data-text="${text.id}">${text.html}${takhreejHtml(text)}</p>`);
			continue;
		}
		const article = document.createElement('article');
		article.dataset.text = String(text.id);
		const number = isNote(text) ? '' : numberHtml(text.type, text.no);
		article.innerHTML = `<p class="text${isNote(text) ? ' hn' : ''}">${number}${text.html}</p>`;

		if (notesApart) {
			const parts = outerMuslim(article);
			const rest = article.cloneNode(true) as HTMLElement;
			rest.querySelectorAll('.muslim, .no').forEach((part) => part.remove());
			if (parts.length && host && !LETTER.test(rest.textContent)) {
				// A narration of Muslim alone is a note of the text before it.
				const end = endOfText(host);
				for (const part of parts) {
					addBefore(end, `<p data-text="${text.id}">${part.outerHTML}</p>`);
				}
				continue;
			}
			for (const part of parts) {
				const place = document.createComment('');
				part.before(place);
				wrapBracket(place.previousSibling, OPENING);
				wrapBracket(part.nextSibling, CLOSING);
				part.remove();
				addBefore(place, `<p>${part.outerHTML}</p>`);
			}
			article.querySelectorAll('.op').forEach((bracket) => bracket.remove());
		}
		host = article;

		const paragraph = article.querySelector('.text')!;
		if (isNote(text)) paragraph.insertAdjacentHTML('beforeend', takhreejHtml(text));
		else if (longTakhreej && text.longTakhreej) {
			if (notesApart) addToText(article, `<p>${takhreejHtml(text)}</p>`);
			else paragraph.insertAdjacentHTML('beforeend', takhreejHtml(text));
		}
		if (text.id === options.benefitsOf) {
			article.insertAdjacentHTML('beforeend', benefitsHtml(text.benefits));
			article.querySelector('details')?.setAttribute('open', '');
		}
		root.append(article);
	}

	if (!notes.length) return root;
	notes.sort((a, b) =>
		a.sign.compareDocumentPosition(b.sign) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
	);
	const list = notes.map(({ sign, lines }, i) => {
		sign.textContent = `(${ar(i + 1)})`;
		return `<div><b>(${ar(i + 1)})</b><div>${lines.join('')}</div></div>`;
	});
	root.insertAdjacentHTML(
		'beforeend',
		`<div class="notes fnote" role="group" aria-label="الحاشية">${list.join('')}</div>`
	);
	return root;
}
