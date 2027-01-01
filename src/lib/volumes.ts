/** Names of the 21 rows of the volumes table: in full, and short for lists. The index is the volume id. */
const NAMES: [full: string, short: string][] = [
	['', ''],
	['الجمع بين الصحيحين ١', 'الصحيحين ١'],
	['الجمع بين الصحيحين ٢', 'الصحيحين ٢'],
	['الجمع بين الصحيحين ٣', 'الصحيحين ٣'],
	['الجمع بين الصحيحين ٤', 'الصحيحين ٤'],
	['مفردات البخاري', 'مفردات البخاري'],
	['مفردات مسلم', 'مفردات مسلم'],
	['زوائد سنن أبي داود ١', 'سنن أبي داود ١'],
	['زوائد سنن أبي داود ٢', 'سنن أبي داود ٢'],
	['زوائد سنن الترمذي', 'سنن الترمذي'],
	['زوائد سنن النسائي', 'سنن النسائي'],
	['زوائد سنن ابن ماجه', 'سنن ابن ماجه'],
	['زوائد سنن الدارمي', 'سنن الدارمي'],
	['زوائد مسند أحمد', 'مسند أحمد'],
	['زوائد مسند ابن أبي شيبة', 'مسند ابن أبي شيبة'],
	['زوائد مسند إسحاق بن راهويه', 'مسند إسحاق بن راهويه'],
	['زوائد مسند البزار', 'مسند البزار'],
	['زوائد مسند أبي يعلى', 'مسند أبي يعلى'],
	['زوائد صحيح ابن خزيمة', 'صحيح ابن خزيمة'],
	['زوائد صحيح ابن حبان', 'صحيح ابن حبان'],
	['زوائد مستدرك الحاكم', 'مستدرك الحاكم'],
	['زوائد معاجم الطبراني', 'معاجم الطبراني']
];

/** No meanings of words were written for the volumes from 8 to 17. */
export const hasMeanings = (id: number) => id < 8 || id > 17;

export const volumeIds = NAMES.map((_, id) => id).slice(1);
export const volumeName = (id: number) => NAMES[id]?.[0] ?? '';
export const shortVolumeName = (id: number) => NAMES[id]?.[1] ?? '';

/** One of the twelve printed books. Some of them hold several rows of the volumes table. */
export interface PrintedBook {
	/** On its spine */
	spine: string;
	name: string;
	volumes: number[];
	/** Colour and ornament of its series */
	series: 0 | 1 | 2 | 3 | 4;
}

export const printedBooks: PrintedBook[] = [
	{ spine: 'الصحيحين ١', name: volumeName(1), volumes: [1], series: 0 },
	{ spine: 'الصحيحين ٢', name: volumeName(2), volumes: [2], series: 0 },
	{ spine: 'الصحيحين ٣', name: volumeName(3), volumes: [3], series: 0 },
	{ spine: 'الصحيحين ٤', name: volumeName(4), volumes: [4], series: 0 },
	{ spine: 'مفردات البخاري', name: volumeName(5), volumes: [5], series: 1 },
	{ spine: 'مفردات مسلم', name: volumeName(6), volumes: [6], series: 1 },
	{ spine: 'أبو داود ١', name: volumeName(7), volumes: [7], series: 2 },
	{ spine: 'أبو داود ٢', name: volumeName(8), volumes: [8], series: 2 },
	{ spine: 'الترمذي', name: volumeName(9), volumes: [9], series: 2 },
	{
		spine: 'النسائي وابن ماجه والدارمي',
		name: 'زوائد النسائي وابن ماجه والدارمي',
		volumes: [10, 11, 12],
		series: 2
	},
	{
		spine: 'المسانيد الخمسة',
		name: 'زوائد المسانيد الخمسة',
		volumes: [13, 14, 15, 16, 17],
		series: 3
	},
	{
		spine: 'الصحاح الثلاثة والمعاجم',
		name: 'زوائد الصحاح الثلاثة والمعاجم',
		volumes: [18, 19, 20, 21],
		series: 4
	}
];
