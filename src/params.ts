import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
	id: (value) => (/^[1-9]\d{0,14}$/.test(value) ? Number(value) : undefined)
});
