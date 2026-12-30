import { track } from './events.ts';

/** El aviso de instalación de Chrome y derivados. Safari no lo tiene. */
interface InstallPrompt extends Event {
	prompt(): Promise<unknown>;
}

export const installed =
	matchMedia('(display-mode: standalone)').matches ||
	('standalone' in navigator && navigator.standalone === true);

/** En iPhone y iPad solo se puede instalar a mano. El iPad se presenta como un Mac táctil. */
export const isIos =
	/iPhone|iPad|iPod/.test(navigator.userAgent) ||
	(navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** En Firefox de escritorio no hay forma de instalarla. En Android sí, desde el menú. */
export const unsupported =
	navigator.userAgent.includes('Firefox/') && !navigator.userAgent.includes('Android');

// app.html guarda el que llegue antes de cargar esto.
let deferred = $state.raw((window as { installPrompt?: InstallPrompt }).installPrompt);

// El navegador lo lanza una vez, al cargar: hay que guardarlo para cuando se pulse el botón.
window.addEventListener('beforeinstallprompt', (event) => {
	event.preventDefault();
	deferred = event as InstallPrompt;
});
window.addEventListener('appinstalled', () => {
	deferred = undefined;
	track('app-installed');
});

export const install = {
	get available() {
		return Boolean(deferred);
	},
	/** Abre el diálogo del sistema. Cada aviso solo sirve una vez. */
	async ask() {
		const prompt = deferred;
		deferred = undefined;
		await prompt?.prompt();
	}
};

/** En el navegador de un móvil que la puede instalar: ahí merece la pena contar cómo. */
export const suggestInstall = () =>
	!installed && (isIos || (install.available && matchMedia('(pointer: coarse)').matches));
