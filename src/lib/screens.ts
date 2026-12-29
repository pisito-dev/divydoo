import { tick } from 'svelte';
import type { onNavigate } from '$app/navigation';

type OnNavigate = Parameters<Parameters<typeof onNavigate>[0]>[0];

const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Las pestañas de un grupo son la misma pantalla. */
const withoutTab = ({ pathname }: URL) => pathname.replace(/^(\/groups\/[^/]+)\/(balances|settings)$/, '$1');
const depth = (url: URL) => withoutTab(url).split('/').filter(Boolean).length + Number(url.searchParams.has('search'));

/** Lo que cambia sin salir de la pantalla: solo un fundido. */
function fadeIn(selector: string) {
	document.querySelector(selector)?.animate({ opacity: [0.3, 1] }, { duration: 120, easing: EASING });
}
/** Para navegadores que no saben cruzar pantallas: al menos, la nueva entra igual. */
function slideIn(selector: string) {
	const screen = document.querySelector(selector);
	if (!screen) return;
	screen.animate({ opacity: [0, 1] }, { duration: 180 });
	screen.animate({ transform: ['translateX(2.5rem)', 'none'] }, { duration: 250, easing: EASING });
}

/** Los datos llegan un instante después que la pantalla: se espera a que deje de cambiar, sin pasarse. */
const settled = () =>
	new Promise<void>((resolve) => {
		const finish = () => {
			observer.disconnect();
			clearTimeout(quiet);
			clearTimeout(limit);
			resolve();
		};
		let quiet = setTimeout(finish, 20);
		const limit = setTimeout(finish, 100);
		const observer = new MutationObserver(() => {
			clearTimeout(quiet);
			quiet = setTimeout(finish, 20);
		});
		observer.observe(document.body, { childList: true, subtree: true });
	});

/** Cómo se pasa de una pantalla a otra. Para `onNavigate`. */
export function changeScreen(navigation: OnNavigate) {
	const { from, to } = navigation;
	if (!from || !to || reduced()) return;
	// La búsqueda va en la misma dirección, pero es otra pantalla. Las pestañas no.
	const screenOf = (url: URL) => withoutTab(url) + url.searchParams.has('search');
	if (screenOf(from.url) === screenOf(to.url)) return () => fadeIn('.appear');
	// Con el gesto del móvil la pantalla ya viene deslizándose. Si el navegador no lo dice, se supone que sí en los táctiles.
	if (navigation.type === 'popstate') {
		const swiped = navigation.event.hasUAVisualTransition ?? matchMedia('(pointer: coarse)').matches;
		if (swiped) return;
	}
	if (!document.startViewTransition) return () => slideIn('main');

	document.documentElement.classList.toggle('back', depth(to.url) < depth(from.url));
	return new Promise<void>((resolve) => {
		const transition = document.startViewTransition(async () => {
			resolve();
			await navigation.complete;
			await settled();
		});
		// Se corta si se cambia de pantalla otra vez antes de acabar: no es un fallo.
		transition.ready.catch(() => {});
	});
}

/** El logo de app.html se funde con la app, que ya está debajo. */
export function reveal() {
	const cover = document.getElementById('starting');
	if (!cover || cover.hidden || cover.getAnimations().length) return;
	if (reduced()) return void (cover.hidden = true);
	// Con `forwards` se queda invisible hasta esconderlo: si no, volvería a verse un instante.
	const leaving = cover.animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease-out', fill: 'forwards' });
	leaving.onfinish = () => {
		cover.hidden = true;
		leaving.cancel();
	};
}

/** Recarga la app con el logo a la vista de principio a fin: sale aquí y la página nueva ya empieza con él. */
export async function reload() {
	const cover = document.getElementById('starting');
	if (cover) {
		// El logo aparece a la vez que el fondo, no con su propia animación: a la recarga tiene que llegar entero.
		document.documentElement.toggleAttribute('data-reloading', true);
		cover.hidden = false;
		// Por encima también de las ventanas abiertas, que van en una capa aparte.
		cover.popover = 'manual';
		cover.showPopover?.();
		if (!reduced()) await cover.animate({ opacity: [0, 1] }, { duration: 250, easing: 'ease-out' }).finished;
	}
	try {
		sessionStorage.setItem('reloading', '1');
	} catch {
		// Sin esto, el logo vuelve a aparecer poco a poco.
	}
	location.reload();
}

/** Cambia todo lo que se ve sin moverse de pantalla, con un fundido. */
export async function crossFade(change: () => void) {
	const { classList } = document.documentElement;
	const update = async () => {
		change();
		await tick();
		await settled(); // los grupos y los gastos se leen otra vez
	};
	classList.remove('back'); // el de la última pantalla: la haría deslizarse
	classList.add('switching');
	try {
		if (document.startViewTransition && !reduced()) await document.startViewTransition(update).finished;
		else await update();
	} finally {
		classList.remove('switching');
	}
}
