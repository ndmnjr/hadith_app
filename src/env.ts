import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * The bucket in Cloudflare R2 that holds the audio and page images of all the volumes.
 * This address is a temporary one: Cloudflare limits its speed. Put the domain here when it is bought.
 */
const FILES = 'https://pub-63caf3d6d0c14576a2e7428997aa4f20.r2.dev';

// Read when the site starts, on the server only. The same names are set in Vercel and in .env.
export const variables = defineEnvVars({
	SUPABASE_URL: { description: 'https://<project>.supabase.co' },
	SUPABASE_ANON_KEY: { description: 'Public key: it can only read' },
	FILES_URL: {
		description: 'Another address for the audio and page images, to try them from there',
		schema: (value) => (value || FILES).replace(/\/+$/, '')
	}
});
