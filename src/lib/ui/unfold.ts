/**
 * Makes whatever unfolds inside a row open gradually. It works for all of them at once: the ones in <details> and
 * the ones of a button with aria-expanded. What grows is the element holding them.
 */
export function animateUnfold(event: MouseEvent) {
	const trigger = (event.target as Element).closest<HTMLElement>('summary, button[aria-expanded]');
	const box = trigger?.parentElement;
	if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const before = box.offsetHeight;
	// By now it has opened or closed, but it hasn't been drawn yet.
	requestAnimationFrame(() => {
		const after = box.offsetHeight;
		if (after === before) return;
		box.animate(
			{ height: [`${before}px`, `${after}px`], overflow: ['hidden', 'hidden'] },
			{ duration: 150, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
		);
	});
}
