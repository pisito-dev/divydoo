<!-- Fila que manda las cuentas del grupo por un chat. Antes pregunta si con los gastos o sin ellos. -->
<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import type { Expense, Group, Payment } from '#lib/db.ts';
	import { groupSummary } from '#lib/group-summary.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		debts: Paid[];
		nameOf: (personId: string) => string;
	}
	let { group, expenses, payments, debts, nameOf }: Props = $props();

	let open = $state(false);

	/** En el móvil abre el menú de compartir. Donde no lo hay, copia el texto. */
	async function share(detailed: boolean) {
		open = false;
		const text = groupSummary({ group, expenses, payments, debts, nameOf, detailed });
		try {
			if (navigator.share) await navigator.share({ title: group.name, text });
			else {
				await navigator.clipboard.writeText(text);
				toast.show(m.share_copied());
			}
		} catch (cause) {
			if (!(cause instanceof Error && cause.name === 'AbortError')) toast.show(m.share_failed());
		}
	}
</script>

<button class="row" aria-expanded={open} onclick={() => (open = !open)}>
	<span class="tile"><Icon name="share" /></span>
	<span class="grow">{m.share_accounts()}</span>
	<span class={['arrow', 'muted', { open }]}><Icon name="chevron-right" /></span>
</button>

{#snippet option(title: string, text: string, detailed: boolean)}
	<li>
		<button class="row" onclick={() => share(detailed)}>
			<span class="grow">{title}<span class="sub">{text}</span></span>
			<span class="muted"><Icon name="chevron-right" /></span>
		</button>
	</li>
{/snippet}

{#if open}
	<ul class="options">
		{@render option(m.share_summary(), m.share_summary_text(), false)}
		{@render option(m.share_detailed(), m.share_detailed_text(), true)}
	</ul>
{/if}
