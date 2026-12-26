import { decodeHtml, escapeHtml } from '../arabic.ts';

const RED = /color:\s*(red|#c00000|#ff0000)/i;
const GREEN = /color:\s*#00b050/i;
const VOID = /^<(br|img|hr)\b/i;

interface Style {
	bold: boolean;
	colour: '' | 'bukhari' | 'muslim';
}

/**
 * The unreviewed volumes keep the colours and spaces they were pasted with.
 * This gives them the same few tags as the first volume: b, and span with bukhari or muslim.
 */
export function cleanHtml(html: string): string {
	if (!/<(p|strong|br)\b|style=/.test(html)) return html;

	const open: { name: string; style: Style }[] = [];
	const runs: (Style & { text: string })[] = [];
	for (const [piece] of html.matchAll(/<[^>]*>|[^<]+/g)) {
		const style = open.at(-1)?.style ?? { bold: false, colour: '' };
		const [, close, name] = /^<(\/?)([a-z0-9]+)/i.exec(piece) ?? [];
		if (!name) {
			const text = decodeHtml(piece).replace(/\s+/g, ' ');
			// A space between two runs of the same look belongs to them.
			const last = runs.at(-1);
			if (last && (text === ' ' || (last.bold === style.bold && last.colour === style.colour))) {
				last.text += text;
			} else runs.push({ ...style, text });
		} else if (close) {
			// The tags are sometimes closed in the wrong order.
			const at = open.findLastIndex((tag) => tag.name === name);
			if (at >= 0) open.splice(at, 1);
		} else if (!VOID.test(piece)) {
			open.push({
				name,
				style: {
					bold: style.bold || /^(b|strong)$/i.test(name) || /font-weight:\s*bold/i.test(piece),
					colour:
						GREEN.test(piece) || /class="muslim"/.test(piece)
							? 'muslim'
							: RED.test(piece) || /class="bukhari"/.test(piece)
								? 'bukhari'
								: style.colour
				}
			});
		}
	}

	// Spaces go outside the tags, and not before a closing mark or after an opening one.
	let text = '';
	let out = '';
	for (const run of runs) {
		const words = run.text.replace(/\s+/g, ' ').replace(/ (?=[.،؛:؟!)\]])/g, '').replace(/([([]) /g, '$1');
		const inner = words.trim();
		if (/^ /.test(words) && text && !/[\s([]$/.test(text)) add(' ');
		if (!inner) continue;
		if (/^[.،؛:؟!)\]]/.test(inner) && text.endsWith(' ')) {
			text = text.slice(0, -1);
			out = out.slice(0, -1);
		}
		const attribute = run.colour && ` class="${run.colour}"`;
		const tag = run.bold ? 'b' : run.colour ? 'span' : '';
		text += inner;
		out += tag ? `<${tag}${attribute}>${escapeHtml(inner)}</${tag}>` : escapeHtml(inner);
		if (/ $/.test(words) && !/[([]$/.test(inner)) add(' ');
	}
	return out.replace(/^[\s\-–]+/, '').trimEnd();

	function add(space: string) {
		text += space;
		out += space;
	}
}
