import { createSubscriber } from 'svelte/reactivity';

const subscribe = createSubscriber((update) => {
	visualViewport?.addEventListener('resize', update);
	return () => visualViewport?.removeEventListener('resize', update);
});

/** Whether the page has been enlarged by pinching. Slightly over 1, because it doesn't always go back to exactly 1. */
export function isZoomed(): boolean {
	subscribe();
	return (visualViewport?.scale ?? 1) > 1.01;
}
