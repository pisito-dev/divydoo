<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { deleteAccount, whatWillHappen } from '#lib/account.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import MyFace from '#lib/components/MyFace.svelte';
	import Rich from '#lib/components/Rich.svelte';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { db, syncEnabled } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { install, installed, isIos, unsupported } from '#lib/install.svelte.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import { MAX_PERSON_NAME } from '#lib/limits.ts';
	import { chooseLanguage, chosenLanguage, languages } from '#lib/locale.svelte.ts';
	import { getMyName, setMyName } from '#lib/my-name.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { needsInstall, push, pushOffered } from '#lib/push.svelte.ts';
	import { theme, themes } from '#lib/theme.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const user = db.cloud.currentUser;
	const email = $derived(syncEnabled && $user?.isLoggedIn ? ($user.email ?? '') : '');
	let name = $state(getMyName());

	let pushFailure = $state('');
	async function togglePush(on: boolean) {
		pushFailure = '';
		try {
			await (on ? push.turnOn() : push.turnOff());
		} catch (cause) {
			pushFailure = reasonOf(cause);
		}
	}

	let showingInstall = $state(false);

	async function logout() {
		await push.forget().catch(() => {});
		await db.cloud.logout();
		// Si se arrepiente al ver que hay cambios sin enviar, sigue aquí.
		if (!db.cloud.currentUser.value.isLoggedIn) await goto(resolve('/'), { replace: true });
	}

	/** Mientras se pregunta al servidor qué pasará con cada grupo. */
	let asking = $state(false);
	let failure = $state('');

	async function remove() {
		failure = '';
		asking = true;
		try {
			const items = await whatWillHappen();
			const yes = await confirmAction({
				title: m.account_delete_title(),
				text: items.length ? m.account_delete_text_groups() : m.account_delete_text(),
				items,
				action: m.account_delete(),
				run: { label: m.account_deleting(), task: deleteAccount }
			});
			if (!yes) return;
			await goto(resolve('/'), { replace: true });
			toast.show(m.account_deleted());
		} catch (cause) {
			failure = reasonOf(cause);
		} finally {
			asking = false;
		}
	}
</script>

<main>
	<BackLink href={resolve('/')} label={m.back_groups()} />
	<h1>{m.account_title()}</h1>

	<div class="me">
		<div class="face"><MyFace {name} /></div>
		{#if email}<p class="email small muted">{email}</p>{/if}
	</div>
	<div class="field">
		<label for="default-name">{m.account_name()}</label>
		<input id="default-name" maxlength={MAX_PERSON_NAME} autocomplete="given-name" bind:value={name} oninput={() => setMyName(name)} />
	</div>

	<h2>{m.account_device()}</h2>
	<ul class="list">
		{#if email && pushOffered}
			<li>
				<label class="row">
					<span class="tile"><Icon name="bell" /></span>
					<span class="grow">{m.push_title()}<span class="small muted note">{needsInstall ? m.push_install_first() : m.push_text()}</span></span>
					{#if !needsInstall}
						<input class="switch" type="checkbox" role="switch" disabled={push.busy} bind:checked={() => push.on, (on) => void togglePush(on)} />
					{/if}
				</label>
				{#if pushFailure}<p class="error small failure" role="alert">{pushFailure}</p>{/if}
			</li>
		{/if}
		<li>
			<label class="row">
				<span class="tile"><Icon name="sun" /></span>
				<span class="grow">{m.account_theme()}</span>
				<select bind:value={theme.current}>
					{#each themes() as [value, label] (value)}<option {value}>{label}</option>{/each}
				</select>
			</label>
		</li>
		<li>
			<label class="row">
				<span class="tile"><Icon name="languages" /></span>
				<span class="grow">{m.account_language()}</span>
				<select id="language" value={chosenLanguage()} onchange={(event) => chooseLanguage(event.currentTarget.value as ReturnType<typeof chosenLanguage>)}>
					{#each languages() as [value, label] (value)}<option {value}>{label}</option>{/each}
				</select>
			</label>
		</li>
		{#if !installed && !unsupported}
			<li>
				{#if install.available}
					<button class="row" onclick={() => install.ask()}>{@render installing()}</button>
				{:else}
					<button class="row" aria-expanded={showingInstall} onclick={() => (showingInstall = !showingInstall)}>
						{@render installing()}
						<span class={['arrow', 'muted', { open: showingInstall }]}><Icon name="chevron-right" /></span>
					</button>
					{#if showingInstall}
						<div class="panel small">
							{#if isIos}
								<ol>
									<li><Rich text={m.install_ios_share()} /> <span class="muted">{m.install_ios_share_hint()}</span></li>
									<li><Rich text={m.install_ios_add()} /> <span class="muted">{m.install_ios_add_hint()}</span></li>
								</ol>
							{:else}
								<Rich text={m.install_menu()} />
							{/if}
						</div>
					{/if}
				{/if}
			</li>
		{/if}
		{#if email}
			<li>
				<button class="row" onclick={logout}>
					<span class="tile"><Icon name="log-out" /></span>
					<span class="grow">{m.logout()}</span>
				</button>
			</li>
		{/if}
	</ul>

	<ul class="list more">
		<li>
			<a class="row" href={resolve('/privacy')}>
				<span class="tile"><Icon name="shield" /></span>
				<span class="grow">{m.privacy()}</span>
				<span class="muted"><Icon name="chevron-right" /></span>
			</a>
		</li>
	</ul>

	{#if email && linksEnabled}
		<button class="link error delete" disabled={asking} onclick={remove}>{asking ? m.action_wait() : m.account_delete()}</button>
		{#if failure}<p class="error small failed" role="alert">{failure}</p>{/if}
	{/if}
</main>

{#snippet installing()}
	<span class="tile"><Icon name="download" /></span>
	<span class="grow">{m.install_title()}<span class="small muted note">{m.install_text()}</span></span>
{/snippet}

<style>
	.me {
		display: grid;
		justify-items: center;
		gap: 0.4rem;
		margin: 1.2rem 0;
	}
	.face {
		width: 4.5rem;
		font-size: 1.6rem;
	}
	.email {
		margin: 0;
		overflow-wrap: anywhere;
		text-align: center;
	}
	label.row {
		font-weight: 400;
	}
	.note {
		display: block;
	}
	/* Dentro de una fila, solo lo elegido y su flecha. */
	.row select {
		width: auto;
		margin-right: -0.4rem;
		padding-block: 0;
		padding-right: 1.9rem;
		border: 0;
		background-color: transparent;
		background-position: right 0.2rem center;
		color: var(--muted);
		text-align: right;
		text-align-last: right;
	}
	.failure {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
	}
	.panel {
		padding-top: 0;
	}
	ol {
		margin: 0;
		padding-left: 1.2rem;
	}
	.delete {
		display: flex;
		margin: 1rem auto 0;
	}
	.more {
		margin-top: 1rem;
	}
	.failed {
		text-align: center;
	}
</style>
