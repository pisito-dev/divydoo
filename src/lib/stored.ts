/**
 * What's remembered on this device. The browser may not let anything be stored, for instance in private mode:
 * since they're just conveniences, the app works the same without them.
 */
export const stored = {
	get(key: string): string {
		try {
			return localStorage.getItem(key) ?? '';
		} catch {
			return '';
		}
	},
	/** Empty, it forgets it. */
	set(key: string, value: string) {
		try {
			if (value) localStorage.setItem(key, value);
			else localStorage.removeItem(key);
		} catch {
			// Lasts until the app closes.
		}
	},
	list(key: string): string[] {
		try {
			return JSON.parse(stored.get(key) || '[]');
		} catch {
			return [];
		}
	},
	setList: (key: string, items: string[]) => stored.set(key, items.length ? JSON.stringify(items) : ''),
	clear() {
		try {
			localStorage.clear();
		} catch {
			// If it doesn't allow storing, there's nothing stored either.
		}
	}
};
