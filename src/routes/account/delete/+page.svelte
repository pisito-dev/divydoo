<!-- Deleting the account: what will happen to each group and, so that it isn't done by accident, typing your email first. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { deleteAccount, whatWillHappen } from '#lib/account/account.ts';
	import CategoryTile from '#lib/components/categories/CategoryTile.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import TypeToConfirm from '#lib/components/ui/TypeToConfirm.svelte';
	import { currentUser } from '#lib/data.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { toast } from '#lib/ui/toast.svelte.ts';


	/** What the server answers about each group. */
	let asked = $state.raw(whatWillHappen());

	async function remove() {
		await deleteAccount();
		await goto(resolve('/'), { replace: true });
		toast.show(m.account_deleted());
	}
</script>

<main>
	<ScreenTitle title={m.account_delete()} href={resolve('/account')} label={m.account_title()} />

	{#await asked}
		<p class="muted" role="status">{m.action_wait()}</p>
	{:then groups}
		<p>{groups.length ? m.account_delete_text_groups() : m.account_delete_text()}</p>
		{#if groups.length}
			<ul class="list">
				{#each groups as { look, name, text }, i (i)}
					<li class="row">
						<CategoryTile category={look} />
						<span class="grow"><strong>{name}</strong><span class="sub">{text}</span></span>
					</li>
				{/each}
			</ul>
		{/if}
		<TypeToConfirm
			action={m.account_delete()}
			task={remove}
			typing={{ expected: $currentUser?.email ?? '', type: 'email', label: m.account_delete_confirm(), mismatch: m.account_delete_mismatch() }}
		/>
	{:catch cause}
		<p class="error" role="alert">{reasonOf(cause)}</p>
		<button class="wide" onclick={() => (asked = whatWillHappen())}>{m.join_retry()}</button>
	{/await}
</main>

<style>
	.row {
		overflow-wrap: anywhere;
	}
	.sub {
		white-space: pre-line; /* here it has to be read in full */
	}
</style>
