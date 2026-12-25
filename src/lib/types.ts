export type HadithType = 'main' | 'sub' | 'part' | 'h_main' | 'h_part' | 'h_sub';

export interface FilterTree {
	volumes: { id: number; name: string }[];
	books: { id: number; name: string; volume_id: number }[];
	chapters: { id: number; name: string; book_id: number }[];
}

export interface Filters {
	volumes: number[];
	books: number[];
	chapters: number[];
}

/** A row of any results list. Each list fills only some of the fields. */
export interface ResultRow {
	hadith_id: number;
	hadith_number?: string | null;
	hadith_beginning?: string | null;
	hadith_text?: string | null;
	hadith_type?: HadithType | null;
	rawi_id?: number | null;
	rawi_name?: string | null;
	narration_count?: number | null;
	volume_name?: string | null;
	book_name?: string | null;
	chapter_name?: string | null;
	narrators?: string | null;
	page_number?: number | null;
	takhreej?: string | null;
}

export type Column = keyof ResultRow;

/** app_browse_pages, app_browse_content and app_get_hadith_context */
export interface TextRow extends ResultRow {
	text_html: string | null;
	takhreej_full: string | null;
	chapter_id: number;
	book_id: number;
	volume_id: number;
	volume_order: number;
	book_order: number;
	chapter_order: number;
	hadith_order: number;
	end_page?: number | null;
}

/** app_get_single_hadith_details */
export interface HadithDetails {
	hadith_id: number;
	hadith_number: string | null;
	hadith_text: string | null;
	hadith_text_html: string | null;
	hadith_type: HadithType;
	short_takhreej: string | null;
	long_takhreej: string | null;
	volume_id: number;
	volume_name: string;
	book_name: string;
	chapter_name: string;
}

export interface Rawi {
	rawi_id: number;
	rawi_name: string;
	matched_alias?: string | null;
}

export interface VolumeChapter {
	id: number;
	name: string;
	page: number | null;
}

export interface VolumeBook {
	id: number;
	name: string;
	page: number | null;
	chapters: VolumeChapter[];
}

/** Table of contents of a volume. Pages are null when its texts have no page numbers. */
export interface VolumeIndex {
	id: number;
	firstPage: number | null;
	lastPage: number | null;
	books: VolumeBook[];
}
