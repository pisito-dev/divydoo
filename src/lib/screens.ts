import type { onNavigate } from '$app/navigation';

type OnNavigate = Parameters<Parameters<typeof onNavigate>[0]>[0];

const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const depth = (url: URL) => url.pathname.split('/').filter(Boolean).length + Number(url.searchParams.has('buscar'));

/** Entrada sencilla, sin cruzarse con lo de antes. */
export function enter(selector: string) {
	if (reduced()) return;
	document
		.querySelector(selector)
		?.animate({ opacity: [0.3, 1] }, { duration: 120, easing: EASING });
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
	const searchOpens = to.url.searchParams.has('buscar') && !from.url.searchParams.has('buscar');
	const searchCloses = from.url.searchParams.has('buscar') && !to.url.searchParams.has('buscar');
	const sameScreen = from.url.pathname === to.url.pathname;

	// La búsqueda se anima al abrirla, antes de llegar aquí: el teclado del iPhone no espera.
	if (sameScreen && searchOpens) return;
	if (sameScreen && !searchCloses) return () => enter('.appear');
	// Con el gesto del iPhone la pantalla ya viene deslizándose. Los navegadores que no lo dicen, por si acaso.
	if (navigation.type === 'popstate' && navigation.event.hasUAVisualTransition !== false) return;
	// En un gasto nuevo el teclado ya está saliendo, y no hay que distraerlo.
	if (!document.startViewTransition || to.route.id?.endsWith('/nuevo')) return () => enter('main');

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
