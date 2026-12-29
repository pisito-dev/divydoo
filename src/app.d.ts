// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	interface Window {
		/** Definida en app.html. */
		applyTheme(theme: 'auto' | 'light' | 'dark'): void;
	}
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** El buscador se abrió desde el grupo: al cancelar, se vuelve atrás. */
			searching?: boolean;
		}
		// interface Platform {}
	}
}

export {};
