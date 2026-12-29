<script lang="ts" module>
	/** Lo que vale igual en otro grupo. Quién paga y el reparto no: la gente es otra. */
	export interface ExpenseDraft {
		title: string;
		amountText: string;
		/** Solo si hay importe: que no pase de euros a libras sin que nadie lo toque. */
		currency?: string;
		category: string;
		note: string;
		date: string;
		repeat: RepeatDraft;
	}
</script>

<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { splitByShares, splitEvenly, totalOf } from '#lib/balances.ts';
	import { currencyOf } from '#lib/currencies.ts';
	import { adoptCategory, db, isMe, watchRates, type ExpenseInput } from '#lib/data.ts';
	import { resolve } from '$app/paths';
	import type { Catalog } from '#lib/category.ts';
	import { dayLabel, theOneOf, today } from '#lib/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { repeatsEnabled } from '#lib/repeats-enabled.ts';
	import { defaultDay, firstDate, missingDates, nextOf, sameMoney, stoppedBy, type Money, type Repeat } from '#lib/repeat.js';
	import { draftOf, everyText, ruleOf, sameRule, type RepeatDraft } from '#lib/repeat-text.ts';
	import { MAX_TITLE } from '#lib/limits.ts';
	import { amountProblem, formatMoney, parseMoney, toInput } from '#lib/money.ts';
	import { convert, originalOf, rateBetween, rateOf, rateText, type Original } from '#lib/rates.ts';
	import { confirmChoice } from '#lib/confirm.svelte.ts';
	import { focusField } from '#lib/focus.ts';
	import FieldError from './FieldError.svelte';
	import CategoryPicker from './CategoryPicker.svelte';
	import CurrencyDialog from './CurrencyDialog.svelte';
	import Icon from './Icon.svelte';
	import RepeatField from './RepeatField.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** Id del gasto: decide a quién le toca el céntimo que sobra. */
		id: string;
		expense?: Expense;
		/** Lo escrito antes de cambiar de grupo. */
		from?: ExpenseDraft;
		/** El que lleva la repetición de su serie, si no es este. */
		repeating?: Expense;
		/** Las partes del último gasto repartido así: una pareja suele contar siempre como dos. */
		lastShares?: Record<string, number>;
		catalog: Catalog;
		/** `fill`: apuntar también los que faltan hasta hoy. */
		onsave: (input: ExpenseInput, fill: boolean) => Promise<unknown>;
	}
	let { group, people, id, expense, from, repeating, lastShares, catalog, onsave }: Props = $props();

	/** La del grupo: en ella se guardan las partes y se llevan los saldos. */
	const home = untrack(() => group.currency);
	// El formulario parte del gasto guardado y no se pisa si llega una sincronización mientras editas.
	const initial = untrack(() => expense);
	const lastPayer = untrack(() => localStorage.getItem(`payer:${group.id}`));
	// Quien apunta suele ser quien paga. Si no sabemos quién es, el último que pagó.
	const me = untrack(() => people.find((p) => isMe(p, db.cloud.currentUser.value.email))?.id);

	/** Uno que se repite se copia tal cual, con el cambio del primero: solo va en la moneda del grupo. */
	const fixedCurrency = untrack(() => Boolean(repeating || initial?.repeat));
	const original = initial && !fixedCurrency ? originalOf(initial, totalOf(initial.splits)) : undefined;
	const lastCurrency = untrack(() => localStorage.getItem(`currency:${group.id}`));
	/** En la que se escribe el gasto. */
	let currency = $state(untrack(() => (initial ? (original?.currency ?? home) : (from?.currency ?? lastCurrency ?? home))));
	let choosingCurrency = $state(false);
	const foreign = $derived(currency !== home);

	let title = $state(untrack(() => initial?.title ?? from?.title ?? ''));
	let amountText = $state(
		untrack(() => (initial ? toInput(original?.amount ?? totalOf(initial.splits), currency) : (from?.amountText ?? '')))
	);
	/** Cuánto es en la moneda del grupo, si se escribe a mano. */
	let totalText = $state<string>();
	/** Se ha preferido el cambio del día al que se puso a mano. */
	let forgetKept = $state(false);
	let category = $state(untrack(() => initial?.category ?? from?.category ?? ''));
	let note = $state(untrack(() => initial?.note ?? from?.note ?? ''));
	let showNote = $state(untrack(() => Boolean(note)));
	let date = $state(untrack(() => initial?.date ?? from?.date ?? today()));
	let paidBy = $state(
		untrack(() => initial?.paidBy ?? me ?? people.find((p) => p.id === lastPayer)?.id ?? people[0]?.id ?? '')
	);
	let mode = $state<Expense['splitMode']>(initial?.splitMode ?? 'equal');
	let included = $state<Record<string, boolean>>(
		untrack(() => Object.fromEntries(people.map((p) => [p.id, initial ? p.id in initial.splits : true])))
	);
	let shares = $state<Record<string, number>>(
		untrack(() => {
			const saved = initial?.splitMode === 'shares' ? initial.shares : undefined;
			return Object.fromEntries(
				people.map((p) => [p.id, saved ? (saved[p.id] ?? 0) : (lastShares?.[p.id] ?? 1)])
			);
		})
	);
	/** Lo escrito a mano en «Exacto». Quien no está aquí se lleva lo que quede. */
	let exact = $state<Record<string, string>>(
		untrack(() =>
			initial?.splitMode === 'exact'
				? Object.fromEntries(
						people.map((p) => {
							const part = (original?.splits ?? initial.splits)[p.id];
							return [p.id, part ? toInput(part, currency) : ''];
						})
					)
				: {}
		)
	);
	/** El último reparto elegido que no sea «Exacto»: de ahí parten los que no se han escrito. */
	let base = $state<'equal' | 'shares'>(initial?.splitMode === 'shares' ? 'shares' : 'equal');
	const weightOf = (personId: string) => (base === 'shares' ? shares[personId] : Number(included[personId]));
	let tried = $state(false);
	let failure = $state('');
	let saving = $state(false);
	// Lo habitual va plegado: pagas tú y a partes iguales entre todos.
	let open = $state(
		untrack(() => Boolean(initial && (initial.splitMode !== 'equal' || Object.keys(initial.splits).length < people.length)))
	);
	let amountInput: HTMLInputElement | undefined;
	onMount(() => {
		if (!initial && !from) amountInput?.focus();
	});

	const payerText = $derived(
		paidBy === me ? 'Pagas tú' : `Paga ${people.find((p) => p.id === paidBy)?.name ?? '¿?'}`
	);
	const splitText = $derived.by(() => {
		if (mode === 'exact') return 'Cada uno lo suyo';
		if (mode === 'shares') return 'Por partes';
		const inside = people.filter((p) => included[p.id]);
		if (!inside.length) return 'Falta elegir entre quién';
		if (inside.length === 1) return inside[0].id === me ? 'Solo para ti' : `Solo para ${inside[0].name}`;
		if (inside.length === people.length) return people.length === 2 ? 'A medias' : `Entre los ${people.length}`;
		if (inside.length > 3) return `Entre ${inside.length} de ${people.length}`;
		return `Entre ${new Intl.ListFormat('es').format(inside.map((p) => (p.id === me ? 'tú' : p.name)))}`;
	});

	const savedRepeat = untrack(() => expense?.repeat);
	let repeatDraft = $state(untrack(() => (from ? { ...from.repeat, on: from.repeat.on && !foreign } : draftOf(savedRepeat))));
	export const draft = (): ExpenseDraft => ({
		title,
		amountText,
		currency: amountText.trim() ? currency : undefined,
		category,
		note,
		date,
		repeat: $state.snapshot(repeatDraft)
	});
	const repeatError = $derived(
		tried && repeatDraft.on && !ruleOf(repeatDraft, 1) ? 'Escribe un número del 1 al 99.' : ''
	);
	const repeat = $derived.by((): Repeat | undefined => {
		const from = date || today();
		const rule = repeatDraft.on ? ruleOf(repeatDraft, defaultDay(from, repeatDraft.unit)) : undefined;
		if (!rule) return undefined;
		const kept = savedRepeat && sameRule(rule, savedRepeat) ? savedRepeat : undefined;
		// El día empieza cuando empieza para quien lo pone, esté donde esté.
		const zone = kept ? kept.zone : Intl.DateTimeFormat().resolvedOptions().timeZone;
		return {
			...rule,
			...(zone ? { zone } : {}),
			...(repeatDraft.then ? { then: $state.snapshot(repeatDraft.then) } : {}),
			// Si se retrasa la fecha más allá del siguiente, ese ya no toca.
			next: kept && kept.next > from ? kept.next : firstDate(rule, from, today())
		};
	});
	const gone = $derived(people.find((p) => p.id === paidBy && p.leftAt));
	const missing = $derived(repeat ? missingDates(repeat, date || today(), today()).length : 0);
	/** Solo si ha cambiado: mientras se edita, el servidor puede haber apuntado ya el siguiente. */
	const repeatChange = (then = repeat?.then) => {
		if (repeating || !repeatsEnabled) return {};
		if (!repeat) return savedRepeat ? { repeat: null } : {};
		const same = JSON.stringify(then) === JSON.stringify(savedRepeat?.then);
		if (same && sameRule(repeat, savedRepeat) && repeat.next === savedRepeat?.next) return {};
		const { then: _, ...rest } = repeat;
		return { repeat: then ? { ...rest, then } : rest, series: (savedRepeat && expense?.series) || crypto.randomUUID() };
	};
	/** Sube el alquiler, o este mes es distinto: sin preguntar, se cambiaría también lo ya cerrado. */
	async function askSince(money: Money, saved: Money) {
		const since = await confirmChoice({
			title: 'Este gasto se repite',
			text: 'Has cambiado el importe, quién paga o el reparto.',
			choice: {
				label: '¿A cuáles se lo cambiamos?',
				options: [
					{ value: 'all', label: 'Este y los siguientes' },
					{ value: 'next', label: 'Solo los siguientes' },
					{ value: 'this', label: 'Solo este' }
				]
			},
			action: 'Guardar',
			danger: false
		});
		// Si quien paga ya no está, lo elegido para los siguientes se conserva.
		const payer = gone && repeat?.then?.paidBy ? { paidBy: repeat.then.paidBy } : undefined;
		if (since === 'next') return { money: saved, then: { ...money, ...payer } };
		if (since === 'this') return { money, then: { ...saved, ...repeat?.then } };
		return since ? { money, then: payer } : undefined;
	}

	const amount = $derived(parseMoney(amountText, currency));
	/** Lo escrito, en céntimos. Null si no se entiende. */
	const written = $derived(
		Object.fromEntries(Object.entries(exact).map(([id, text]) => [id, text.trim() ? parseMoney(text, currency) : 0]))
	);
	/** Lo que queda del total, entre los que no se han escrito. */
	const rest = $derived.by(() => {
		const left = (amount ?? 0) - Object.values(written).reduce<number>((sum, part) => sum + (part ?? 0), 0);
		return splitByShares(Math.max(0, left), Object.fromEntries(people.filter((p) => !(p.id in exact)).map((p) => [p.id, weightOf(p.id)])), id);
	});
	const parts = $derived(Object.fromEntries(people.map((p) => [p.id, p.id in written ? written[p.id] : (rest[p.id] ?? 0)])));
	const equalSplits = $derived(
		splitEvenly(amount ?? 0, people.filter((p) => included[p.id]).map((p) => p.id), id)
	);
	const shareSplits = $derived(splitByShares(amount ?? 0, shares, id));
	const remaining = $derived(
		(amount ?? 0) - Object.values(parts).reduce<number>((sum, part) => sum + (part ?? 0), 0)
	);

	const splits = $derived(
		mode === 'equal'
			? equalSplits
			: mode === 'shares'
				? shareSplits
				: Object.fromEntries(
						Object.entries(parts).filter((entry): entry is [string, number] => Boolean(entry[1]))
					)
	);
	/** El cambio con el que se guardó, mientras siga siendo ese. */
	const kept = $derived(!forgetKept && original && original.currency === currency && (original.manual || date === initial?.date)
			? original : undefined);
	const day = $derived(watchRates(date || today()));
	const rate = $derived(kept?.rate ?? rateBetween($day, home, currency));
	/** Sin cambio no hay más remedio que escribirlo. */
	const typing = $derived(foreign && (totalText !== undefined || !rate));
	/** El total en la moneda del grupo. Null: falta o no se entiende. */
	const total = $derived.by(() => {
		if (!foreign || !amount) return amount;
		if (typing) return parseMoney(totalText ?? '', home);
		if (kept?.amount === amount) return kept.total;
		return rate ? convert(amount, currency, home, rate) : null;
	});
	/** Lo que saldría sin escribirlo a mano. */
	const automatic = $derived.by(() => {
		if (!foreign || !amount) return 0;
		const saved = kept?.manual ? undefined : kept;
		if (saved?.amount === amount) return saved.total;
		const auto = saved?.rate ?? rateBetween($day, home, currency);
		return auto ? convert(amount, currency, home, auto) : 0;
	});
	/** Si no es lo que sale del cambio. Escribir lo mismo que ya ponía no cuenta. */
	const manual = $derived(totalText === undefined ? Boolean(kept?.manual) : total !== automatic);
	/** El cambio que ha salido, para compararlo con el que esperabas. */
	const shownRate = $derived(totalText !== undefined && manual ? amount && total && rateOf(amount, currency, total, home) : rate);
	/** Las partes en la moneda del grupo. En «Exacto», en proporción a lo escrito. */
	const homeSplits = $derived(
		!foreign || !total
			? splits
			: mode === 'equal'
				? splitEvenly(total, Object.keys(equalSplits), id)
				: splitByShares(total, mode === 'shares' ? shares : splits, id)
	);
	const totalError = $derived(tried && amount && foreign && !total ? amountProblem(totalText ?? '', `Escribe cuánto es en ${home}, por ejemplo ${toInput(1250, home)}.`) : '');
	const rateDay = $derived.by(() => {
		if (manual || kept || !$day) return '';
		// Pasada la medianoche, el último aún puede llevar la fecha de ayer.
		if ($day.id === today() || Date.now() - $day.at < 3 * 3_600_000) return '';
		const label = dayLabel($day.id).toLowerCase();
		return `${/^\d/.test(label) ? 'del' : 'de'} ${label}`;
	});

	function chooseCurrency(code: string) {
		choosingCurrency = false;
		if (code === currency) return;
		currency = code;
		totalText = undefined;
		if (code !== home) repeatDraft.on = false;
	}
	/** Lo que se guarda, además de las partes. Uno que nunca ha sido de otra moneda no lleva nada. */
	function originalToSave(): { original?: Original | null } {
		if (!foreign || !amount || !total) return initial?.original ? { original: null } : {};
		return {
			original: {
				currency,
				amount,
				total,
				rate: shownRate || rateOf(amount, currency, total, home),
				...(manual ? { manual } : {}),
				...(mode === 'exact' ? { splits: { ...splits } } : {})
			}
		};
	}

	const amountError = $derived(tried && !amount ? amountProblem(amountText) : '');
	const dateError = $derived(tried && !date ? 'Elige una fecha.' : '');
	const badPart = $derived(mode === 'exact' ? people.find((p) => parts[p.id] === null)?.id : undefined);
	/** En qué serán distintos los siguientes: "950,00 €, paga Mati". */
	const change = $derived.by(() => {
		const now: Money = { paidBy, splitMode: mode, splits, shares };
		const next = nextOf({ ...now, repeat });
		if (!repeat?.then || sameMoney(now, next)) return '';
		const total = totalOf(next.splits);
		const said = [
			total !== totalOf(splits) && formatMoney(total, currency),
			next.paidBy !== paidBy && !gone && `paga ${people.find((p) => p.id === next.paidBy)?.name ?? '¿?'}`
		].filter(Boolean);
		if (!said.length && !gone) said.push('con otro reparto');
		return said.join(', ');
	});
	const alone = $derived(stoppedBy({ paidBy, splitMode: mode, splits, repeat }, (id) => !people.find((p) => p.id === id)?.leftAt) === 'alone');
	const splitError = $derived.by(() => {
		if (!tried || badPart) return '';
		if (mode !== 'exact') return Object.keys(splits).length ? '' : 'Elige al menos a una persona.';
		if (!amount || remaining === 0) return '';
		const difference = formatMoney(Math.abs(remaining), currency);
		return `${remaining > 0 ? 'Faltan' : 'Sobran'} ${difference}: las partes tienen que sumar el total.`;
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (!amount) return focusField('amount');
		if (totalError) return focusField('total');
		if (dateError) return focusField('date');
		if (badPart || splitError) {
			open = true;
			const first = people[0]?.id;
			return focusField(
				mode === 'exact' ? `part-${badPart ?? people.find((p) => !parts[p.id])?.id ?? first}` : `split-${first}`
			);
		}
		if (repeatError) return focusField('repeat-every');
		let money: Money = { paidBy, splitMode: mode, splits: homeSplits, ...(mode === 'shares' ? { shares: { ...shares } } : {}) };
		let then = repeat?.then;
		if (expense && savedRepeat && repeat && !repeating) {
			const saved: Money = { paidBy: expense.paidBy, splitMode: expense.splitMode, splits: expense.splits, ...(expense.splitMode === 'shares' ? { shares: expense.shares } : {}) };
			if (sameMoney(money, saved)) money = saved;
			else {
				const answer = await askSince(money, saved);
				if (!answer) return;
				({ money, then } = answer);
			}
		}
		saving = true;
		try {
			localStorage.setItem(`payer:${group.id}`, paidBy);
			if (!initial) localStorage.setItem(`currency:${group.id}`, currency);
		} catch {
			// Solo es una comodidad: si falla, no pasa nada.
		}
		try {
			await onsave({ title: title.trim(), category: await adoptCategory(group, category), note: note.trim(), date, shares: {}, ...money, ...repeatChange(then), ...originalToSave() }, Boolean(repeatsEnabled && !repeating && missing && repeatDraft.fill));
		} catch (cause) {
			failure = `No se ha guardado: ${reasonOf(cause)}`;
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<div class="field">
		<label for="amount">{fixedCurrency ? `Importe (${home})` : 'Importe'}</label>
		<div class={{ with: !fixedCurrency }}>
		<input id="amount" class="amount num" bind:this={amountInput} inputmode="decimal" autocomplete="off" placeholder={toInput(0, currency)} aria-invalid={Boolean(amountError)} aria-describedby="amount-error" bind:value={() => amountText, (text) => { amountText = text; if (rate) totalText = undefined; }} />
			{#if !fixedCurrency}
				<button type="button" class="currency" aria-haspopup="dialog" aria-label="Moneda: {currencyOf(currency).name}. Cambiar" onclick={() => (choosingCurrency = true)}>
					{currency}<Icon name="chevron-right" />
				</button>
			{/if}
		</div>
		<FieldError id="amount-error" text={amountError} />
	</div>
	{#if foreign}
		<div class="field">
			<label for="total">Importe en {home}</label>
			<input id="total" class="num" inputmode="decimal" autocomplete="off" placeholder={toInput(0, home)} aria-invalid={Boolean(totalError)} aria-describedby="total-error total-help" onfocus={(event) => event.currentTarget.select()} onblur={() => { if (automatic && !totalText?.trim()) totalText = undefined; }} bind:value={() => totalText ?? (total ? toInput(total, home) : ''), (text) => (totalText = text)} />
			<FieldError id="total-error" text={totalError} />
			<p id="total-help" class="converted small muted under">
				{#if shownRate}
					<span class="num">{rateText(shownRate, currency, home)}{rateDay ? ` · ${rateDay}` : ''}</span>
				{:else if !rate}
					<span>Aún no hay cambio para esta moneda.</span>
				{/if}
				{#if manual && automatic}
					<button
						type="button"
						class="link"
						onclick={() => {
							totalText = undefined;
							forgetKept = Boolean(kept?.manual);
						}}>Volver a {formatMoney(automatic, home)}</button
					>
				{/if}
			</p>
		</div>
	{/if}
	<div class="field">
		<label for="title">Concepto</label>
		<input id="title" maxlength={MAX_TITLE} autocomplete="off" placeholder="Cena, compra, regalo…" bind:value={title} />
	</div>
	<div class="field">
		<label for="date">Fecha</label>
		<input id="date" type="date" required aria-invalid={Boolean(dateError)} aria-describedby="date-error" bind:value={date} />
		<FieldError id="date-error" text={dateError} />
	</div>
	<CategoryPicker {group} {catalog} {title} bind:value={category} />
	<div class="field" role="group" aria-labelledby="split-caption">
		<span id="split-caption" class="caption">Pago y reparto</span>
		<details class="list" bind:open>
			<summary class="row">
				<span class="grow">{payerText}<br /><span class="small muted">{splitText}</span></span>
				<span class="arrow muted"><Icon name="chevron-right" /></span>
			</summary>
			<div class="more">
				<div class="field">
					<label for="payer">Paga</label>
					<select id="payer" bind:value={paidBy}>
						{#each people as person (person.id)}<option value={person.id}>{person.name}{person.id === me ? ' (tú)' : ''}</option>{/each}
					</select>
				</div>

				<fieldset>
					<legend>Se reparte</legend>
					<div class="modes">
						<label><input type="radio" value="equal" bind:group={mode} onchange={() => (base = 'equal')} />Iguales</label>
						<label><input type="radio" value="shares" bind:group={mode} onchange={() => (base = 'shares')} />Por partes</label>
						<label><input type="radio" value="exact" bind:group={mode} />Exacto</label>
					</div>
					<ul class="list">
						{#each people as person (person.id)}
							<li>
								{#if mode === 'equal'}
									<label class="row">
										<input id="split-{person.id}" type="checkbox" aria-describedby="split-error" bind:checked={included[person.id]} />
										<span class="grow">{person.name}</span>
										{#if amount}<span class="num muted">{formatMoney(equalSplits[person.id] ?? 0, currency)}</span>{/if}
									</label>
								{:else if mode === 'shares'}
									<div class="row">
										<span class="grow">
											{person.name}{#if amount}<br />
											<span class="num small muted">{formatMoney(shareSplits[person.id] ?? 0, currency)}</span>{/if}
										</span>
										<div class="stepper" role="group" aria-label="Partes de {person.name}">
											<button
												type="button"
												aria-label="Quitar una parte a {person.name}"
												disabled={!shares[person.id]}
												onclick={() => (shares[person.id] -= 1)}>−</button
											>
											<output class="num">{shares[person.id]}</output>
											<button
												type="button"
												id="split-{person.id}"
												aria-describedby="split-error"
												aria-label="Sumar una parte a {person.name}"
												disabled={shares[person.id] >= 99}
												onclick={() => (shares[person.id] += 1)}>+</button
											>
										</div>
									</div>
								{:else}
									<div class="row">
										<label class="grow" for="part-{person.id}">{person.name}</label>
										<input id="part-{person.id}" class="part num" inputmode="decimal" autocomplete="off" placeholder={toInput(0, currency)} aria-invalid={tried && (badPart === person.id || Boolean(splitError))} aria-describedby="split-error part-{person.id}-error" onfocus={(event) => event.currentTarget.select()} bind:value={() => exact[person.id] ?? (rest[person.id] ? toInput(rest[person.id], currency) : ''), (text) => (exact[person.id] = text)} />
									</div>
									{#if tried && badPart === person.id}
										<div class="part-error">
											<FieldError id="part-{person.id}-error" text="Este importe no se entiende. Prueba con 12,50." />
										</div>
									{/if}
								{/if}
							</li>
						{/each}
					</ul>
					{#if mode === 'shares'}
						<p class="small muted under">Si alguien viene en pareja, cuenta como 2. Con 0, no participa.</p>
					{/if}
					{#if mode === 'exact' && amount && remaining !== 0 && !splitError}
						<p class="small muted under">
							{remaining > 0 ? 'Faltan' : 'Sobran'}
							{formatMoney(Math.abs(remaining), currency)}
						</p>
					{/if}
					<div class="split-error"><FieldError id="split-error" text={splitError} /></div>
				</fieldset>
			</div>
		</details>
	</div>

	{#if repeatsEnabled}
		{#if repeating?.repeat}
			<div class="list">
				<a class="row" href="{resolve('/g/[id]/gasto/[expenseId]', { id: group.id, expenseId: repeating.id })}?ultimo">
					<span class="tile"><Icon name="repeat" /></span>
					<span class="grow">Se repite {everyText(repeating.repeat)}<span class="sub go">Ir al último, {theOneOf(repeating.date)}</span></span>
					<span class="muted"><Icon name="chevron-right" /></span>
				</a>
			</div>
		{:else if !foreign}
			<RepeatField bind:draft={repeatDraft} {date} {repeat} error={repeatError} {missing} {gone} {people} {alone} {change} />
		{/if}
	{/if}

	{#if showNote}
		<div class="field">
			<label for="note">Nota</label>
			<textarea id="note" rows="2" maxlength="500" bind:value={note}></textarea>
		</div>
	{:else}
		<button
			type="button"
			class="link note"
			onclick={async () => {
				showNote = true;
				await tick();
				document.getElementById('note')?.focus();
			}}>Añadir una nota</button
		>
	{/if}

	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<button class="primary wide" disabled={saving}>Guardar gasto</button>
</form>
{#if choosingCurrency}
	<CurrencyDialog value={currency} mine={[home, ...(lastCurrency ? [lastCurrency] : []), currency]} onchoose={chooseCurrency} onclose={() => (choosingCurrency = false)} />
{/if}

<style>
	.caption {
		font-weight: 650;
	}
	.amount {
		font-size: 1.8rem;
		font-weight: 700;
	}
	.with {
		position: relative;
	}
	.with .amount {
		padding-right: 6.2rem;
	}
	.currency {
		position: absolute;
		top: 50%;
		right: 0.5rem;
		translate: 0 -50%;
		gap: 0.15rem;
		min-height: 2.75rem;
		padding: 0.3rem 0.5rem 0.3rem 0.8rem;
		border: 0;
		border-radius: 11px;
		background: var(--tint);
	}
	.currency :global(svg) {
		width: 1rem;
		height: 1rem;
		stroke-width: 2.5;
		rotate: 90deg;
	}
	.converted {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.6rem;
		margin: 0;
	}
	/* Se puede tocar con holgura sin agrandar la línea, para que nada salte al salir. */
	.converted button {
		min-height: 0;
		margin-block: -0.7rem;
		padding: 0.7rem 0;
		font-size: inherit;
		line-height: inherit;
	}
	summary {
		padding-inline: 0.9rem; /* a la altura de lo escrito en los campos */
		font-weight: 400;
		line-height: 1.3;
	}
	.more {
		display: grid;
		gap: 1.2rem;
		padding: 0.9rem 0.9rem 1rem;
		border-top: 1px solid var(--line);
	}
	/* Las tres formas, en una fila, como el selector de tema. */
	.modes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.25rem;
		margin: 0.4rem 0 0.8rem;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--tint);
	}
	.modes label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: 11px;
		font-size: 0.9rem;
		text-align: center;
		cursor: pointer;
	}
	.modes input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.modes label:has(:checked) {
		background: light-dark(#ffffff, #5a49b5);
		color: light-dark(#5b36d6, #ffffff);
	}
	.modes label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
	li .row {
		font-weight: 500;
	}
	.go {
		color: var(--brand);
		font-weight: 650;
	}
	.note {
		justify-self: start;
		margin: -0.6rem 0;
	}
	.split-error {
		margin-top: 0.5rem;
	}
	.part-error {
		padding-bottom: 0.7rem;
		text-align: right;
	}
	.stepper {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	.stepper button {
		width: 2.75rem;
		min-height: 2.75rem;
		padding: 0;
		border-radius: 50%;
		background: var(--tint);
		border: 0;
		color: var(--brand);
		font-size: 1.3rem;
	}
	.stepper button:disabled {
		opacity: 0.4;
	}
	output {
		min-width: 1.8rem;
		text-align: center;
		font-weight: 700;
	}
	.list input.part {
		width: 7.5rem;
		text-align: right;
	}
</style>
