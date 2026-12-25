import type { HadithDetails } from './types.ts';

export interface Matn {
	type: HadithDetails['hadith_type'];
	number: string;
	html: string;
	note: number | null;
}

export interface Note {
	number: number;
	items: { html: string | null; takhreej: string | null }[];
}

/** Splits the texts of a hadith into its matn and the numbered notes under it. */
export function groupDetails(
	rows: HadithDetails[],
	fullTakhreej: boolean
): { matn: Matn[]; notes: Note[] } {
	const matn: Matn[] = [];
	const notes: Note[] = [];

	const noteOf = (block: Matn): Note => {
		if (block.note === null) {
			block.note = notes.length + 1;
			notes.push({ number: block.note, items: [] });
		}
		return notes[block.note - 1];
	};

	for (const row of rows) {
		const html = row.hadith_text_html || row.hadith_text || '';
		if (row.hadith_type === 'main' || row.hadith_type === 'sub' || row.hadith_type === 'part') {
			const block: Matn = { type: row.hadith_type, number: row.hadith_number ?? '', html, note: null };
			matn.push(block);
			if (fullTakhreej && row.long_takhreej) {
				noteOf(block).items.push({ html: null, takhreej: row.long_takhreej });
			}
		} else {
			const block = matn.at(-1);
			if (!block) continue;
			noteOf(block).items.push({
				html,
				takhreej: fullTakhreej ? row.long_takhreej : row.short_takhreej
			});
		}
	}
	return { matn, notes };
}
