/** Line icons on a 24 by 24 grid. `width` is the thickness of the line. */
export const icons = {
	index: { d: 'M20 6H9M20 12H6M20 18H11' },
	list: { d: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01' },
	menu: { d: 'M4 7h16M4 12h16M4 17h16' },
	benefits: {
		d: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'
	},
	books: { d: 'M5 4h4v16H5zM9 4h4v16H9zM14 5l4-1 3 15-4 1z' },
	read: { d: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14' },
	search: { d: 'M4.5 11a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M16 16l5 5' },
	person: { d: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-4 4-6 8-6s8 2 8 6' },
	back: { d: 'M9 5l7 7-7 7' },
	down: { d: 'M6 9l6 6 6-6' },
	forward: { d: 'M15 5l-7 7 7 7' },
	close: { d: 'M4.8 4.8l14.4 14.4M19.2 4.8L4.8 19.2', width: 2.4 },
	notes: { d: 'M4 5h16M4 10h10M4 15h3M10 15h10M4 20h3M10 20h6' },
	hide: { d: 'M3 5h18M3 12h5M12 12h2M18 12h3M3 19h9M16 19h5', width: 2 },
	focus: { d: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', width: 2 },
	download: { d: 'M12 3v12M7 10l5 5 5-5M4 20h16', width: 2 },
	link: {
		d: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7L12 17',
		width: 2
	},
	mark: {
		d: 'M17.5 6.5v12.6c0 .9-1 1.4-1.7.9l-3.2-2.3a1 1 0 0 0-1.2 0L8.2 20c-.7.5-1.7 0-1.7-.9V6.5a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3z',
		width: 1.6
	},
	image: {
		d: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M4 18l5.5-5.5 3.5 3.5 3-3 4 4',
		width: 2
	},
	rename: { d: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', width: 2 },
	remove: { d: 'M6 6l12 12M18 6L6 18', width: 2 },
	display: {
		d: 'M4 8h8.8M17.2 8H20M4 16h2.8M11.2 16H20M12.8 8a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M6.8 16a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0',
		width: 1.5
	}
} satisfies Record<string, { d: string; width?: number }>;

export type IconName = keyof typeof icons;

/** For the texts of the reader, which are written as HTML and not as components */
export function iconHtml(name: IconName, size = 20): string {
	const icon: { d: string; width?: number } = icons[name];
	return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${icon.width ?? 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon.d}"/></svg>`;
}
