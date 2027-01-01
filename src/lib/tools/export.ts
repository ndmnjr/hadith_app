import { getJson } from '../api.ts';
import { ar, escapeHtml } from '../arabic.ts';
import type { ExportRow } from '../types.ts';
import { KINDS } from './kinds.ts';

export type FileType = 'Word' | 'Excel' | 'PDF';

const TEXT = 'النص';
const TITLE = 'نتائج من دواوين السنة';

function table(rows: ExportRow[]): Row[] {
	const withNarrator = rows.some((row) => row.narrator);
	const withPage = rows.some((row) => row.page);
	return rows.map((row) => ({
		...(withNarrator && { الراوي: row.narrator ?? '' }),
		'رقم الحديث': ar(row.no),
		...(row.type && { النوع: KINDS[row.type] || 'حديث' }),
		[TEXT]: row.text,
		المجلد: row.volume,
		الكتاب: row.book,
		الباب: row.chapter,
		...(withPage && { الصفحة: row.page ? ar(row.page) : '' })
	}));
}

/** Saves every result to a file. A PDF is saved from the print window. */
export async function exportResults(url: string, type: FileType) {
	// Browsers open a window only while they handle the tap, before the results arrive.
	const page = type === 'PDF' ? window.open('', '_blank') : null;
	if (type === 'PDF' && !page) throw new Error('The window was blocked');
	try {
		const rows = await getJson<ExportRow[]>(url);
		if (type === 'Excel') await saveExcel(table(rows));
		else if (type === 'Word') saveWord(rows);
		else print(page!, rows);
	} catch (cause) {
		page?.close();
		throw cause;
	}
}

type Row = Record<string, string>;

async function saveExcel(rows: Row[]) {
	const XLSX = await import('xlsx');
	const sheet = XLSX.utils.json_to_sheet(rows);
	const book = XLSX.utils.book_new();
	book.Workbook = { Views: [{ RTL: true }] };
	XLSX.utils.book_append_sheet(book, sheet, 'النتائج');
	XLSX.writeFile(book, 'hadith-results.xlsx');
}

function saveWord(rows: ExportRow[]) {
	const blob = new Blob([toHtml(rows)], { type: 'application/msword;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = 'hadith-results.doc';
	link.click();
	URL.revokeObjectURL(url);
}

function print(page: Window, rows: ExportRow[]) {
	page.document.write(toHtml(rows));
	page.document.close();
	void page.document.fonts.ready.then(() => {
		page.focus();
		page.print();
	});
}

function toHtml(results: ExportRow[]): string {
	const rows = table(results);
	const names = Object.keys(rows[0] ?? {});
	const head = names.map((name) => `<th>${name}</th>`).join('');
	const body = rows
		.map((row, i) => {
			const cell = (name: string) =>
				(name === TEXT && results[i].html) || escapeHtml(row[name]);
			return `<tr>${names.map((name) => `<td>${cell(name)}</td>`).join('')}</tr>`;
		})
		.join('');
	const font = (file: string) => `url(${location.origin}/fonts/${file}) format('woff2')`;
	const css = `
		@font-face{font-family:Kitab;src:${font('kitab-base.woff2')};font-weight:400}
		@font-face{font-family:Kitab;src:${font('kitab-base-bold.woff2')};font-weight:700}
		@font-face{font-family:'Kitab Phrases';src:${font('kitab-phrases.woff2')}}
		body{direction:rtl;font-family:'Kitab Phrases',Kitab,'Traditional Arabic','Times New Roman',serif;line-height:1.8}
		table{width:100%;border-collapse:collapse}
		td,th{border:1px solid #bbb;padding:6px;text-align:right;vertical-align:top}
		th{background:#f1f1ee}
		.muslim{color:#00803a}
		.bukhari{color:#c80000}`;
	return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${TITLE}</title><style>${css}</style></head><body><h1>${TITLE}</h1><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
}
