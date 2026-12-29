import { confirmChoice } from './confirm.svelte.ts';
import type { Money, Repeat } from './repeat.js';

/**
 * Sube el alquiler, o este mes es distinto: sin preguntar, se cambiaría también lo ya cerrado.
 * Devuelve cómo queda este gasto y en qué cambian los siguientes, o undefined si se cancela.
 */
export async function askSince(money: Money, saved: Money, repeat: Repeat, payerLeft: boolean) {
	const since = await confirmChoice({
		title: 'Este gasto se repite',
		text: 'Has cambiado el importe, quién paga o el reparto.',
		choice: {
			label: '¿A cuáles se lo cambiamos?',
			options: [
				{ value: 'all', label: 'Este y los siguientes' },
				{ value: 'next', label: 'Solo los siguientes' },
				{ value: 'this', label: 'Solo este' }
			]
		},
		action: 'Guardar',
		danger: false
	});
	// Si quien paga ya no está, lo elegido para los siguientes se conserva.
	const payer = payerLeft && repeat.then?.paidBy ? { paidBy: repeat.then.paidBy } : undefined;
	if (since === 'next') return { money: saved, then: { ...money, ...payer } };
	if (since === 'this') return { money, then: { ...saved, ...repeat.then } };
	return since ? { money, then: payer } : undefined;
}
