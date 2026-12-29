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
	import { theme, themes } from '#lib/theme.svelte.ts';
	import { MAX_PERSON_NAME } from '#lib/limits.ts';
	import { modal } from '#lib/modal.ts';
	import Icon from './Icon.svelte';
	import Photo from './Photo.svelte';

	const user = db.cloud.currentUser;
	const email = $derived(syncEnabled && $user?.isLoggedIn ? ($user.email ?? '') : '');

	let open = $state(false);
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

	/** Qué se está haciendo para eliminar la cuenta. */
	let removing = $state<'' | 'asking' | 'deleting'>('');
	let failure = $state('');

	async function remove() {
		failure = '';
		removing = 'asking';
		try {
			const lines = await whatWillHappen();
			const yes = await confirmAction({
				title: '¿Eliminar tu cuenta?',
				text: lines.length
					? 'No se puede deshacer. En los grupos con más gente, tus gastos se quedan con tu nombre, sin tu email.'
					: 'No se puede deshacer.',
				lines,
				action: 'Eliminar cuenta'
			});
			if (!yes) return;
			removing = 'deleting';
			await deleteAccount();
			open = false;
			await goto(resolve('/'));
			toast.show('Tu cuenta se ha eliminado');
		} catch (cause) {
			failure = reasonOf(cause);
		} finally {
			removing = '';
		}
	}
</script>

<button class="account" aria-label="Tu cuenta" aria-haspopup="dialog" onclick={show}>
	{#if initial}<span aria-hidden="true">{initial}</span><Photo {email} />{:else}<Icon name="user" />{/if}
</button>

{#if open}
	<dialog aria-labelledby="account-title" {@attach modal} onclose={() => (open = false)}>
		<div class="top">
			<h2 id="account-title">Tu cuenta</h2>
			<button class="link close" aria-label="Cerrar" onclick={() => (open = false)}>×</button>
		</div>

		<div class="me">
			<span class="face" aria-hidden="true">
				{#if initial}{initial}<Photo {email} />{:else}<Icon name="user" />{/if}
			</span>
			{#if email}<p class="email small muted">{email}</p>{/if}
		</div>

		<div class="field name">
			<label for="default-name">Tu nombre en grupos nuevos</label>
			<input id="default-name" maxlength={MAX_PERSON_NAME} autocomplete="given-name" bind:value={name} oninput={() => setMyName(name)} />
		</div>

		<fieldset>
			<legend>Tema</legend>
			<div class="segmented">
				{#each themes as [value, label] (value)}
					<label><input type="radio" name="theme" {value} bind:group={theme.current} />{label}</label>
				{/each}
			</div>
		</fieldset>

		{#if !installed && !unsupported}
			<section>
				<h3>Instalar la app</h3>
				<p class="small muted">Como una app más, también sin conexión.</p>
				{#if install.available}
					<button class="primary wide" onclick={() => install.ask()}>Instalar app</button>
				{:else if isIos}
					<ol class="small">
						<li>Toca <strong>Compartir</strong>.</li>
						<li>Elige <strong>Añadir a pantalla de inicio</strong>.</li>
					</ol>
				{:else}
					<p class="small">En el menú del navegador, elige <strong>Instalar</strong> o <strong>Añadir a pantalla de inicio</strong>.</p>
				{/if}
			</section>
		{/if}

		{#if email}
			<button class="link logout" onclick={logout}>Cerrar sesión</button>
			{#if linksEnabled}
				<button class="link error logout" disabled={Boolean(removing)} onclick={remove}>
					{removing === 'asking' ? 'Un momento…' : removing ? 'Eliminando…' : 'Eliminar cuenta'}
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
</style>
