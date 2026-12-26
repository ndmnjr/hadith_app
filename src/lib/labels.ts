import type { Column, HadithType } from './types.ts';

export const COLUMN_LABELS: Partial<Record<Column, string>> = {
	hadith_id: 'معرّف الحديث',
	hadith_number: 'رقم الحديث',
	hadith_beginning: 'طرف الحديث',
	hadith_text: 'نص الحديث',
	hadith_type: 'النوع',
	rawi_id: 'معرّف الراوي',
	rawi_name: 'اسم الراوي',
	narration_count: 'عدد المرويات',
	volume_name: 'المجلد',
	book_name: 'الكتاب',
	chapter_name: 'الباب',
	narrators: 'الرواة',
	page_number: 'الصفحة',
	takhreej: 'التخريج'
};

export const TYPE_LABELS: Partial<Record<HadithType, string>> = {
	main: 'أصل',
	sub: 'تابع',
	part: 'جزء',
	h_main: 'حاشية أصل',
	h_part: 'حاشية جزء'
};
