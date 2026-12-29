<script lang="ts" module>
	/** Al cambiar de idioma se pinta todo otra vez: la ventana sigue abierta. */
	let reopen = false;
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { deleteAccount, whatWillHappen } from '#lib/account.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { db, syncEnabled } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { install, installed, isIos, unsupported } from '#lib/install.svelte.ts';
	import { getMyName, setMyName } from '#lib/my-name.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { crossFade } from '#lib/screens.ts';
	import { theme, themes } from '#lib/theme.svelte.ts';
	import { MAX_PERSON_NAME } from '#lib/limits.ts';
	import { chooseLanguage, chosenLanguage, languages } from '#lib/locale.ts';
	import { modal } from '#lib/modal.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';
	import Photo from './Photo.svelte';
	import Rich from './Rich.svelte';

	const user = db.cloud.currentUser;
	const email = $derived(syncEnabled && $user?.isLoggedIn ? ($user.email ?? '') : '');

	let open = $state(reopen);
	reopen = false;
	let name = $state(getMyName());
	const initial = $derived((name.trim() || email)[0]?.toUpperCase());

	function show() {
		name = getMyName(); // puede haberse guardado al crear un grupo
		open = true;
	}

	function logout() {
		open = false;
		void db.cloud.logout();
	}

	function changeLanguage(chosen: ReturnType<typeof chosenLanguage>) {
		reopen = true;
		crossFade(() => chooseLanguage(chosen));
	}

	/** Mientras se pregunta al servidor qué pasará con cada grupo. */
	let asking = $state(false);
	let failure = $state('');

	async function remove() {
		failure = '';
		asking = true;
		try {
			const items = await whatWillHappen();
			open = false; // una sola ventana: esta vuelve si se cancela
			const yes = await confirmAction({
				title: m.account_delete_title(),
				text: items.length ? m.account_delete_text_groups() : m.account_delete_text(),
				items,
				action: m.account_delete(),
				run: { label: m.account_deleting(), task: deleteAccount }
			});
			if (!yes) return show();
			await goto(resolve('/'));
			toast.show(m.account_deleted());
		} catch (cause) {
			failure = reasonOf(cause);
		} finally {
			asking = false;
		}
	}
</script>

<button class="account" aria-label={m.account_title()} aria-haspopup="dialog" onclick={show}>
	{#if initial}<span aria-hidden="true">{initial}</span><Photo {email} />{:else}<Icon name="user" />{/if}
</button>

{#if open}
	<dialog aria-labelledby="account-title" {@attach modal} onclose={() => (open = false)}>
		<div class="top">
			<h2 id="account-title">{m.account_title()}</h2>
			<button class="link close" aria-label={m.action_close()} onclick={() => (open = false)}>×</button>
		</div>

		<div class="me">
			<span class="face" aria-hidden="true">
				{#if initial}{initial}<Photo {email} />{:else}<Icon name="user" />{/if}
			</span>
			{#if email}<p class="email small muted">{email}</p>{/if}
		</div>

		<div class="field name">
			<label for="default-name">{m.account_name()}</label>
			<input id="default-name" maxlength={MAX_PERSON_NAME} autocomplete="given-name" bind:value={name} oninput={() => setMyName(name)} />
		</div>

		<fieldset>
			<legend>{m.account_theme()}</legend>
			<div class="segmented">
				{#each themes() as [value, label] (value)}
					<label><input type="radio" name="theme" {value} bind:group={theme.current} />{label}</label>
				{/each}
			</div>
		</fieldset>

		<div class="field language">
			<label for="language">{m.account_language()}</label>
			<select id="language" value={chosenLanguage()} onchange={(event) => changeLanguage(event.currentTarget.value as ReturnType<typeof chosenLanguage>)}>
				{#each languages() as [value, label] (value)}<option {value}>{label}</option>{/each}
			</select>
		</div>

		{#if !installed && !unsupported}
			<section>
				<h3>{m.install_title()}</h3>
				<p class="small muted">{m.install_text()}</p>
				{#if install.available}
					<button class="primary wide" onclick={() => install.ask()}>{m.install_action()}</button>
				{:else if isIos}
					<ol class="small">
						<li><Rich text={m.install_ios_share()} /></li>
						<li><Rich text={m.install_ios_add()} /></li>
					</ol>
				{:else}
					<p class="small"><Rich text={m.install_menu()} /></p>
				{/if}
			</section>
		{/if}

		{#if email}
			<button class="link logout" onclick={logout}>{m.logout()}</button>
			{#if linksEnabled}
				<button class="link error logout" disabled={asking} onclick={remove}>
					{asking ? m.action_wait() : m.account_delete()}
				</button>
				{#if failure}<p class="error small" role="alert">{failure}</p>{/if}
			{/if}
		{/if}
	</dialog>
{/if}

<style>
	.account {
		position: relative;
		overflow: hidden;
		flex: none;
		width: 2.75rem;
		min-height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: var(--tint);
		color: var(--brand);
		font-weight: 800;
	}
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		padding: 1rem 1.1rem 1.1rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 1rem;
	}
	h2 {
		font-size: 1.2rem;
	}
	.close {
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
		font-size: 1.6rem;
	}
	.segmented {
		margin-top: 0.4rem;
	}
	section {
		margin-top: 1.2rem;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	ol {
		margin: 0;
		padding-left: 1.2rem;
	}
	.me {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
		margin-bottom: 0.8rem;
	}
	.face {
		position: relative;
		overflow: hidden;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		border-radius: 50%;
		background: var(--tint);
		color: var(--brand);
		font-size: 1.6rem;
		font-weight: 800;
	}
	.email {
		margin: 0;
		overflow-wrap: anywhere;
		text-align: center;
	}
	.name {
		margin-bottom: 1rem;
	}
	.logout {
		display: flex;
		margin: 1rem auto -0.4rem;
	}
	.language {
		margin-top: 1.2rem;
	}
</style>
