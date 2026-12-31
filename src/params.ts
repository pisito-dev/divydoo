import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
	/** A group's tabs, besides the expenses one. */
	tab: (param) => (param === 'balances' || param === 'settings' ? param : undefined)
});
