import { untrack } from 'svelte';
import { cubicOut } from 'svelte/easing';
import { prefersReducedMotion, Tween } from 'svelte/motion';

/** The last thing shown for each amount: coming back from adding an expense, the screen is new. */
const shown = new Map<string, number>();

/** Makes something just added start counting from zero. */
export const countFromZero = (...keys: string[]) => keys.forEach((key) => shown.set(key, 0));

/** An amount that, when it changes, rises or falls to the new one. Without `key` it shows as is. */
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
			// Going from owing to being owed isn't a countdown: the title has already changed, so it starts from zero.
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
