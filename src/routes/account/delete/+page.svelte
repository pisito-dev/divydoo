<!-- Eliminar la cuenta: qué pasará con cada grupo y, para no hacerlo sin querer, escribir antes su email. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { deleteAccount, whatWillHappen } from '#lib/account.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { db } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { emailKey } from '#lib/people.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const user = db.cloud.currentUser;
	const email = $derived($user?.email ?? '');

	/** Lo que contesta el servidor sobre cada grupo. */
	let asked = $state.raw(whatWillHappen());

	let typed = $state('');
	/** Ha salido del campo: hasta entonces no se le dice que no coincide. */
	let left = $state(false);
	const matches = $derived(email !== '' && emailKey(typed) === emailKey(email));

	let deleting = $state(false);
	let failure = $state('');

	async function remove(event: SubmitEvent) {
		event.preventDefault();
		if (!matches || deleting) return;
		deleting = true;
		failure = '';
		try {
			await deleteAccount();
			await goto(resolve('/'), { replace: true });
			toast.show(m.account_deleted());
		} catch (cause) {
			failure = reasonOf(cause);
		} finally {
			deleting = false;
		}
	}
</script>

<main>
	<BackLink href={resolve('/account')} label={m.account_title()} />
	<h1>{m.account_delete()}</h1>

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
		<form onsubmit={remove}>
			<TextField
				id="delete-email"
				type="email"
				label={m.account_delete_confirm()}
				placeholder={email}
				bind:value={typed}
				disabled={deleting}
				error={left && typed && !matches ? m.account_delete_mismatch() : ''}
				onblur={() => (left = true)}
			/>
			{#if failure}<p class="error" role="alert">{failure}</p>{/if}
			<button class="danger wide" disabled={!matches || deleting}>{deleting ? m.account_deleting() : m.account_delete()}</button>
		</form>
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
		white-space: pre-line; /* aquí hay que leerlo entero */
	}
	form {
		margin-top: 1.4rem;
	}
</style>
