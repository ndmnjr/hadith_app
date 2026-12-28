/** The brackets around a text of Muslim are hidden while it is at the bottom of the page. */
export function wrapBracket(node: Node | null, pattern: RegExp) {
	const inner =
		node?.nodeType === Node.TEXT_NODE
			? node
			: pattern.source.endsWith('$')
				? node?.lastChild
				: node?.firstChild;
	if (inner?.nodeType !== Node.TEXT_NODE) return;
	const text = inner as Text;
	const match = pattern.exec(text.data);
	if (!match) return;
	const piece = match.index ? text.splitText(match.index) : text;
	if (piece.length > match[0].length) piece.splitText(match[0].length);
	const span = document.createElement('span');
	span.className = 'op';
	piece.replaceWith(span);
	span.append(piece);
}
export const OPENING = /\s*\($/;
export const CLOSING = /^\)/;

/** Where the number of a footnote goes when it follows a whole text: before the last punctuation mark */
export function endOfText(article: Element): Text {
	const walker = document.createTreeWalker(article.querySelector('.text')!, NodeFilter.SHOW_TEXT);
	let last: Text | null = null;
	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		if (node.data.trim() && !node.parentElement!.closest('.ear, .fw, .tk, .muslim')) last = node;
	}
	const text = last!;
	const at = text.data.search(/[.،؛:؟!\s]*$/);
	if (at === text.length) {
		const empty = document.createTextNode('');
		text.after(empty);
		return empty;
	}
	return at ? text.splitText(at) : text;
}
