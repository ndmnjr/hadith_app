import { COLUMN_LABELS } from './labels.ts';
import { escapeHtml, toArabicDigits } from './text.ts';
import type { Column, ResultRow } from './types.ts';

const HIDDEN: Column[] = ['hadith_id', 'hadith_type'];

export function exportRows(rows: ResultRow[], columns: Column[]): Record<string, string>[] {
	const visible = columns.filter((column) => !HIDDEN.includes(column));
	return rows.map((row) =>
		Object.fromEntries(
			visible.map((column) => {
				const value = String(row[column] ?? '');
				return [
					COLUMN_LABELS[column] ?? column,
					column === 'hadith_number' ? toArabicDigits(value) : value
				];
			})
		)
	);
}

export async function exportExcel(rows: ResultRow[], columns: Column[]) {
	const XLSX = await import('xlsx');
	const sheet = XLSX.utils.json_to_sheet(exportRows(rows, columns));
	const book = XLSX.utils.book_new();
	book.Workbook = { Views: [{ RTL: true }] };
	XLSX.utils.book_append_sheet(book, sheet, 'النتائج');
	XLSX.writeFile(book, 'hadith-results.xlsx');
}

export function exportWord(rows: ResultRow[], columns: Column[]) {
	const blob = new Blob([exportHtml(rows, columns)], { type: 'application/msword;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = 'hadith-results.doc';
	link.click();
	URL.revokeObjectURL(url);
}

/** Opens a printable copy, from which the reader saves a PDF. */
export function exportPdf(rows: ResultRow[], columns: Column[]) {
	const win = window.open('', '_blank');
	if (!win) return;
	win.document.write(exportHtml(rows, columns));
	win.document.close();
	win.focus();
	setTimeout(() => win.print(), 300);
}

function exportHtml(rows: ResultRow[], columns: Column[]): string {
	const mapped = exportRows(rows, columns);
	const keys = Object.keys(mapped[0] ?? {});
	const head = keys.map((key) => `<th>${escapeHtml(key)}</th>`).join('');
	const body = mapped
		.map((row) => `<tr>${keys.map((key) => `<td>${escapeHtml(row[key])}</td>`).join('')}</tr>`)
		.join('');
	const font = (file: string) => `url(${location.origin}/fonts/${file}) format('woff2')`;
	const css = `
		@font-face{font-family:Kitab;src:${font('kitab-base.woff2')};font-weight:400}
		@font-face{font-family:Kitab;src:${font('kitab-base-bold.woff2')};font-weight:700}
		@font-face{font-family:'Kitab Phrases';src:${font('kitab-phrases.woff2')}}
		body{direction:rtl;font-family:'Kitab Phrases',Kitab,'Noto Naskh Arabic','Geeza Pro','Traditional Arabic','Times New Roman',serif;line-height:1.8}
		table{width:100%;border-collapse:collapse}
		td,th{border:1px solid #bbb;padding:6px;text-align:right;vertical-align:top}
		th{background:#f1f1ee}`;
	return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تصدير النتائج</title><style>${css}</style></head><body><h1>تصدير النتائج</h1><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
}
