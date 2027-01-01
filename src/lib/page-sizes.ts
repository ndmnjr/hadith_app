/** How many results the reader can have in a page */
export const PAGE_SIZES = [10, 20, 50, 100];
export const PAGE_SIZE = 20;

/** The size that was asked for, or the usual one when it is not offered */
export const knownSize = (size: unknown): number =>
	PAGE_SIZES.find((offered) => offered === size) ?? PAGE_SIZE;

/**
 * Narrators in a page of the musnad: about `size` hadiths,
 * without splitting the hadiths of a narrator over two pages
 */
export const musnadPageSize = (size: number, hadiths: number) =>
	Math.max(1, Math.floor(size / hadiths));

/** The page that has the first result of `page`, after the number of results in a page changes */
export const pageAfter = (page: number, from: number, to: number) =>
	Math.floor(((page - 1) * from) / to) + 1;
