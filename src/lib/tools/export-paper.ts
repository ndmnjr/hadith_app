import { escapeHtml } from '../arabic.ts';
import type { Colours } from './export-excel.ts';
import { spansOf, type Heading, type Table } from './export-table.ts';

// A cell over two pages would show its words on one of them only. So the pages are divided here, and the
// cells are joined inside each page: what goes on in the next page is written again there.

export interface Section {
	/** Names above the table. Without them the title of the table is in its head. */
	headings?: string[];
	table: Table;
}
export interface Face {
	name: string;
	weight: number;
	url: string;
}
type Paper = 'Word' | 'PDF';

/** An A4 page, in millimetres */
const PAGE = { width: 210, height: 297, across: 10, down: 12 };
/** The width of a table in pixels, 96 to an inch */
const TABLE = Math.floor(((PAGE.width - 2 * PAGE.across) / 25.4) * 96);
/**
 * The part of a page that is filled. Word breaks the lines in its own way, so some is left for it.
 */
const FILLED = { PDF: 0.99, Word: 0.82 };

/** Word reads one class of an element, so the bold words get a tag of their own */
const boldTags = (html: string) =>
	html.replace(/<span class="(\w+ )?said">([^<]*)<\/span>/g, (_, colour, words) =>
		colour ? `<span class="${colour.trim()}"><b>${words}</b></span>` : `<b>${words}</b>`
	);

function tableHtml({ headings, table }: Section, from: number, to: number, colours: Colours) {
	const { title, columns } = table;
	const all = columns.reduce((sum, { share }) => sum + share, 0);
	// Word reads the colour and the width of a cell only from its attributes.
	const head = ` bgcolor="#${colours.head}"`;
	const looks = { head, long: ' class="long"' };
	// In pixels, because not every word processor reads percentages.
	const widths = columns.map(({ share }) => ` width="${Math.round((share / all) * TABLE)}"`);
	const names = columns.map(
		({ name }, column) => `<th${widths[column]}${headings ? '' : head}>${name}</th>`
	);
	const rows = table.rows.slice(from, to);
	const spans = spansOf(rows);
	const body = rows.map((cells, i) => {
		const written = cells.map(({ text, html }, column) => {
			const span = spans[i][column];
			const { look } = columns[column];
			if (!span) return '';
			return `<td${widths[column]}${span > 1 ? ` rowspan="${span}"` : ''}${look ? looks[look] : ''}>${html ? boldTags(html) : escapeHtml(text)}</td>`;
		});
		return `<tr>${written.join('')}</tr>`;
	});
	const above = headings
		? ''
		: `<tr><th class="title" bgcolor="#${colours.title}" colspan="${columns.length}">${escapeHtml(title)}</th></tr>`;
	const cols = widths.map((width) => `<col${width}>`);
	return `<table${headings ? '' : ' class="results"'} border="1" width="${TABLE}"><colgroup>${cols.join('')}</colgroup><thead>${above}<tr>${names.join('')}</tr></thead><tbody>${body.join('')}</tbody></table>`;
}

const headingsHtml = ({ headings = [] }: Section) =>
	headings
		.map((name, i) => {
			const tag = i === headings.length - 1 ? 'h2' : 'h1';
			return `<${tag}>${escapeHtml(name)}</${tag}>`;
		})
		.join('');

/** Writes the pages in the body of a document that documentHtml made, whose fonts are ready */
export function writePages(
	{ body }: Document,
	paper: Paper,
	{ title, scope }: Heading,
	sections: Section[],
	colours: Colours
): void {
	const sheet = body.ownerDocument.createElement('div');
	sheet.style.cssText = `display:flow-root;width:${PAGE.width - 2 * PAGE.across}mm`;
	body.append(sheet);
	const ruler = body.ownerDocument.createElement('div');
	ruler.style.height = `${(PAGE.height - 2 * PAGE.down) * FILLED[paper]}mm`;
	body.append(ruler);
	const most = ruler.getBoundingClientRect().height;
	const fits = (html: string) => {
		sheet.innerHTML = html;
		return sheet.getBoundingClientRect().height <= most;
	};

	const pages: string[] = [];
	const lines = scope.map((line) => `<p class="scope">${escapeHtml(line)}</p>`).join('');
	const first = `<h1 class="name">${escapeHtml(title)}</h1>${lines}`;
	let page = first;
	const turn = () => {
		pages.push(page);
		page = '';
	};
	/** A text longer than the page is written a little smaller, or goes on in the next page */
	const squeeze = (html: string) => {
		const sizes = paper === 'PDF' ? [11.5, 11, 10.5, 10] : [];
		const smaller = sizes.map((size) => `<div style="font-size:${size}pt">${html}</div>`);
		return smaller.find(fits) ?? `<div class="long-text">${html}</div>`;
	};
	for (const section of sections) {
		const { length } = section.table.rows;
		let usual = 12;
		for (let at = 0; at < length;) {
			const upTo = (rows: number) =>
				page + (at ? '' : headingsHtml(section)) + tableHtml(section, at, at + rows, colours);
			const left = length - at;
			let count = Math.min(usual, left);
			if (fits(upTo(count))) while (count < left && fits(upTo(count + 1))) count += 1;
			else
				do count -= 1;
				while (count && !fits(upTo(count)));
			if (!count && page && page !== first) {
				turn();
				continue;
			}
			const long = !count;
			count ||= 1;
			page = long ? squeeze(upTo(count)) : upTo(count);
			at += count;
			if (at < length || long) {
				usual = count;
				turn();
			}
		}
	}
	if (page) turn();
	body.innerHTML =
		paper === 'Word'
			? pages.join('<p class="next" style="page-break-before:always">&nbsp;</p>')
			: pages.map((html) => `<div class="page">${html}</div>`).join('');
}

export function documentHtml(
	paper: Paper,
	title: string,
	colours: Colours,
	body = '',
	faces: Face[] = []
): string {
	const fonts = faces.map(
		({ name, url, weight }) =>
			`@font-face{font-family:'${name}';src:url(${url}) format('woff2');font-weight:${weight}}`
	);
	const size = `size:${PAGE.width}mm ${PAGE.height}mm`;
	const margin = `${PAGE.down}mm ${PAGE.across}mm`;
	// The print window of a browser may be set to no margins, so a PDF has them inside its pages.
	const pages =
		paper === 'Word'
			? `@page{${size};margin:${margin}}@page Section1{${size};margin:${margin}}.Section1{page:Section1}.next{margin:0;font-size:1pt;line-height:1pt}`
			: `@page{${size};margin:0}.page{padding:${margin};-webkit-box-decoration-break:clone;box-decoration-break:clone}.page+.page{break-before:page}`;
	const css = `
		${fonts.join('')}
		${pages}
		body{margin:0;direction:rtl;font-family:'Kitab Phrases',Kitab,'Traditional Arabic','Times New Roman',serif;font-size:12pt;line-height:1.7}
		table{width:100%;border-collapse:collapse;table-layout:fixed}
		td,th{border:1px solid #000;padding:3px 5px;text-align:center;vertical-align:middle;overflow-wrap:break-word}
		tr{break-inside:avoid}
		.long-text tr{break-inside:auto}
		.long-text thead{display:table-row-group}
		.results{print-color-adjust:exact}
		.results .long{text-align:right}
		.results .title{color:#fff;font-size:15pt}
		h1,h2{text-align:center;margin:10px 0}
		h1{font-size:22pt}
		h1.name{font-size:24pt;line-height:1.3;margin:0 0 8px}
		.scope{text-align:center;margin:0 0 6px;line-height:1.5}
		h2{font-size:17pt}
		.muslim{color:#${colours.muslim}}
		.bukhari{color:#${colours.bukhari}}
		${paper === 'Word' ? 'td,th{line-height:21pt;mso-line-height-rule:exactly}.results .title{line-height:28pt}' : ''}`;
	const word =
		paper === 'Word'
			? '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->'
			: '';
	const spaces =
		paper === 'Word'
			? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"'
			: '';
	return `<!doctype html><html lang="ar" dir="rtl"${spaces}><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>${word}<style>${css}</style></head><body>${paper === 'Word' && body ? `<div class="Section1" dir="rtl">${body}</div>` : body}</body></html>`;
}
