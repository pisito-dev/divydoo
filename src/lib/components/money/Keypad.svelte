<!--
	What the sum in an amount comes to and, on touch screens, the keys to write it: the phone's own number keyboard has
	no signs. The field is still a normal one, with its cursor, pasting and, on a computer, the real keyboard.
-->
<script lang="ts" module>
	const touch = matchMedia('(pointer: coarse)').matches;
	/** The `inputmode` of the fields with a keypad, so that the phone's doesn't open too. */
	export const amountKeyboard = touch ? 'none' : 'decimal';
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { on } from 'svelte/events';
	import { decimalMark } from '#lib/common/locale.svelte.ts';
	import { frequentSums } from '#lib/money/frequent-sums.ts';
	import { formatMoney, isSum, parseMoney, toInput } from '#lib/money/money.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';

	interface Props {
		/** The field's id. */
		for: string;
		/** What's been typed in it. */
		text: string;
		currency: string;
	}
	let { for: id, text, currency }: Props = $props();

	const total = $derived(isSum(text) ? parseMoney(text, currency) : null);
	const signs: Record<string, () => string> = { '÷': m.keypad_divide, '×': m.keypad_times, '−': m.keypad_minus, '+': m.keypad_plus };
	const keys = $derived(['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', decimalMark(), '0', 'delete', '+']);

	/** What's used most, as it was when opening. */
	const frequent = frequentSums();

	let open = $state(false);
	let pad = $state<HTMLElement>();
	/**
	 * The room below the form goes a bit later than the keys. Otherwise, tapping Save with the keypad open would move
	 * the button from under the finger, and nothing would be saved.
	 */
	let room = $state(false);
	$effect(() => {
		if (open) room = true;
		else {
			const later = setTimeout(() => (room = false), 400);
			return () => clearTimeout(later);
		}
	});
	const field = () => document.getElementById(id) as HTMLInputElement;

	$effect(() => {
		if (!touch) return;
		const input = field();
		const stop = [
			on(input, 'focus', show),
			// Going to a key, with a screen reader for instance, isn't leaving.
			on(input, 'blur', ({ relatedTarget }) => (open = pad?.contains(relatedTarget as Node) ?? false))
		];
		if (document.activeElement === input) void show();
		return () => stop.forEach((off) => off());
	});

	/** If it would cover the field, the screen moves up. */
	async function show() {
		open = true;
		await tick();
		if (!pad) return;
		const hidden = field().getBoundingClientRect().bottom + 48 - (innerHeight - pad.offsetHeight);
		if (hidden > 0) scrollBy({ top: hidden });
	}

	function press(key: string) {
		const input = field();
		let start = input.selectionStart ?? input.value.length;
		const end = input.selectionEnd ?? start;
		const before = input.value.slice(0, start);
		if (key === 'delete') {
			if (start === end) start = Math.max(0, start - 1);
			key = '';
		} else if (key[0] in signs) {
			if (!before) return;
			if (before.slice(-1) in signs) start--; // another sign replaces the one there was
		}
		input.setRangeText(key, start, end, 'end');
		input.dispatchEvent(new InputEvent('input', { bubbles: true }));
		if (input.selectionEnd === input.value.length) input.scrollLeft = input.scrollWidth;
	}

	/** «÷2» is half of everything: after "38+12", it's half of 50 and not of the 12. */
	function apply(operation: string) {
		const input = field();
		const all = /[×÷]/.test(operation) && /\d[+\-−]/.test(text) ? parseMoney(text, currency) : null;
		if (all !== null) input.value = toInput(all, currency);
		input.setSelectionRange(input.value.length, input.value.length);
		press(operation.replace('.', decimalMark()));
	}

	/** Holding the delete key keeps deleting. */
	let holding: ReturnType<typeof setTimeout> | undefined;
	function hold(key: string) {
		if (key !== 'delete') return;
		const again = () => {
			press(key);
			holding = setTimeout(again, 80);
		};
		holding = setTimeout(again, 450);
	}
	const release = () => clearTimeout(holding);

	/** Without this, the field would lose its cursor with each key. */
	function keepCursor(pad: HTMLElement) {
		const off = on(pad, 'mousedown', (event) => event.preventDefault());
		return () => {
			off();
			release();
		};
	}

	function done() {
		open = false;
		field().blur();
	}
</script>

<p class="sum" aria-live="polite">{#if total !== null}<span class="muted">=</span> <strong class="num">{formatMoney(total, currency)}</strong>{/if}</p>

{#if room}<span class="room" hidden></span>{/if}
{#if open}
	<div class="keypad" role="group" aria-label={m.keypad()} bind:this={pad} {@attach keepCursor}>
		<div class="bar">
			<!-- They go after a number: until there's one, they'd do nothing. -->
			{#if /\d/.test(text)}
				{#each frequent as operation (operation)}
					<button type="button" class="num" onclick={() => apply(operation)}>{operation.replace('.', decimalMark())}</button>
				{/each}
			{/if}
			<button type="button" class="done" onclick={done}>{m.keypad_done()}</button>
		</div>
		<div class="keys">
			{#each keys as key (key)}
				<button
					type="button"
					class={{ sign: key in signs || key === 'delete' }}
					aria-label={key === 'delete' ? m.keypad_delete() : signs[key]?.()}
					onclick={() => press(key)}
					onpointerdown={() => hold(key)}
					onpointerup={release}
					onpointercancel={release}
					onpointerleave={release}
				>
					{#if key === 'delete'}<Icon name="backspace" />{:else}{key}{/if}
				</button>
			{/each}
		</div>
	</div>
{/if}

<style>
	.sum {
		margin: 0.45rem 0 0;
	}
	.sum:empty {
		display: none;
	}
	/* Like the phone's own: edge to edge, flat, with keys that stand out from the background and not with a border. */
	.keypad {
		--tray: light-dark(#dcd6ec, #1b1438);
		--key: light-dark(#ffffff, #4a4080);
		--key-sign: light-dark(#c3b9df, #30276a);
		--divider: light-dark(rgb(35 22 83 / 0.3), rgb(255 255 255 / 0.25));
		--key-edge: light-dark(rgb(35 22 83 / 0.32), rgb(0 0 0 / 0.5));
		position: fixed;
		z-index: 4;
		inset: auto 0 0;
		padding-bottom: env(safe-area-inset-bottom);
		background: var(--tray);
		animation: up 0.22s var(--snap);
		touch-action: none; /* dragging over the keys doesn't move the screen */
		user-select: none;
		-webkit-user-select: none;
	}
	@keyframes up {
		from {
			translate: 0 100%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.keypad {
			animation: none;
		}
	}
	.keypad button {
		justify-content: center;
		border: 0;
		background: none;
		color: var(--ink);
		transition: none;
	}
	.bar,
	.keys {
		max-width: 32rem;
		margin: 0 auto;
	}
	.bar {
		display: flex;
		align-items: center;
		min-height: 2.9rem;
		padding: 0 0.35rem;
	}
	.bar button {
		min-height: 2.9rem;
		padding: 0 0.9rem;
		font-size: 1.1rem;
		font-weight: 600;
	}
	.bar button:active {
		opacity: 0.45;
	}
	/* A thin line between suggestions, as in the keyboards that complete words. */
	.bar button + button:not(.done) {
		background: linear-gradient(var(--divider), var(--divider)) left / 1px 1.3rem no-repeat;
	}
	.bar .done {
		margin-left: auto;
		color: var(--brand);
		font-weight: 700;
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.42rem 0.36rem;
		padding: 0 0.36rem 0.5rem;
	}
	.keys button {
		min-height: 2.95rem;
		padding: 0;
		border-radius: 0.5rem;
		background: var(--key);
		box-shadow: 0 1px 0 var(--key-edge);
		font-size: 1.55rem;
		font-weight: 450;
		line-height: 1;
	}
	.keys .sign {
		background: var(--key-sign);
	}
	/* Pressed, the two kinds of key swap colors. */
	.keys button:active {
		background: var(--key-sign);
	}
	.keys .sign:active {
		background: var(--key);
	}
	/* Room to reach what's below it. */
	:global(main:has(.room)) {
		padding-bottom: 20rem;
	}
</style>
