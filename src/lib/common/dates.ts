import { createSubscriber } from 'svelte/reactivity';
import { capitalize, locale } from './locale.svelte';
import { m } from '../paraglide/messages.js';

function readClock(): string {
	const now = new Date();
	return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
/** The installed app can stay open for days: without this, yesterday's expenses would still say "Today". */
const watchDay = createSubscriber((update) => {
	let day = readClock();
	const check = () => {
		if (day === readClock()) return;
		day = readClock();
		update();
	};
	const timer = setInterval(check, 60_000);
	document.addEventListener('visibilitychange', check);
	return () => {
		clearInterval(timer);
		document.removeEventListener('visibilitychange', check);
	};
});

/** The local one, not London's: YYYY-MM-DD. What's shown with it changes on its own with the day. */
export function today(): string {
	watchDay();
	return readClock();
}

const shift = (date: string, days: number) => {
	const d = new Date(`${date}T12:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
};

/** "Today", "Yesterday", "26 Dec" or, if it's from another year, "26 Dec 2025". With `short`, never the year. */
export function dayLabel(date: string, short = false): string {
	const now = today();
	if (date === now) return m.day_today();
	if (date === shift(now, -1)) return m.day_yesterday();
	const sameYear = date.slice(0, 4) === now.slice(0, 4);
	return new Date(`${date}T12:00`).toLocaleDateString(locale(), {
		day: 'numeric',
		month: 'short',
		...(sameYear || short ? {} : { year: 'numeric' })
	});
}

/** Whether `dayLabel` calls it by name: today or yesterday. */
export const isNamedDay = (date: string) => date === today() || date === shift(today(), -1);

/** "today's", "the one from 26 Dec" */
export const theOneOf = (date: string) => {
	const label = dayLabel(date);
	return isNamedDay(date) ? m.the_one_of_day({ day: label.toLowerCase() }) : m.the_one_of_date({ date: label });
};

/** "December" or, if it's from another year, "December 2025". `year` says whether it shows. */
export function monthLabel(month: string, year = month.slice(0, 4) !== today().slice(0, 4)): string {
	const text = new Date(`${month}-15T12:00`).toLocaleDateString(locale(), {
		month: 'long',
		...(year ? { year: 'numeric' } : {})
	});
	return capitalize(text);
}
