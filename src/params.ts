import { defineParams } from '@sveltejs/kit/params';

export const params = defineParams({
	/** Las pestañas de un grupo, además de la de gastos. */
	tab: (param) => (param === 'balances' || param === 'settings' ? param : undefined)
});
