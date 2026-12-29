import { untrack } from 'svelte';
import { cubicOut } from 'svelte/easing';
import { prefersReducedMotion, Tween } from 'svelte/motion';

/** Lo último que se enseñó de cada importe: al volver de apuntar un gasto, la pantalla es nueva. */
const shown = new Map<string, number>();

/** Que algo recién apuntado empiece a contar desde cero. */
export const countFromZero = (...keys: string[]) => keys.forEach((key) => shown.set(key, 0));

/** Un importe que, cuando cambia, sube o baja hasta el nuevo. Sin `key` sale tal cual. */
export function countTo(key: string | undefined, value: () => number) {
	if (!key) return {
			get current() {
				return value();
			}
		};
	const count = new Tween(untrack(() => shown.get(key) ?? value()), { duration: 400, easing: cubicOut });
	$effect.pre(() => {
		const next = value();
		shown.set(key, next);
		untrack(() => {
			if (count.target === next) return;
			if (prefersReducedMotion.current) return void count.set(next, { duration: 0 });
			// De deber a que te deban no se pasa bajando: el título ya ha cambiado, así que empieza de cero.
			if (count.current * next < 0) void count.set(0, { duration: 0 });
			void count.set(next);
		});
	});
	return {
		get current() {
			return Math.round(count.current);
		}
	};
}
