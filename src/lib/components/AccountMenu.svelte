<script lang="ts">
	import { db, syncEnabled } from '#lib/data.ts';
	import { install, installed, isIos, unsupported } from '#lib/install.svelte.ts';
	import { getMyName, setMyName } from '#lib/my-name.ts';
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
			<div class="themes">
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
		border: 1px solid var(--edge);
		border-radius: 22px;
		background: var(--surface);
		color: var(--ink);
	}
	dialog::backdrop {
		background: rgb(20 14 43 / 0.55);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.2rem;
	}
	.close {
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.6rem -0.6rem -0.6rem 0;
		font-size: 1.6rem;
	}
	.themes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.25rem;
		margin-top: 0.4rem;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--tint);
	}
	.themes label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: 11px;
		font-size: 0.9rem;
		color: var(--ink);
		cursor: pointer;
	}
	.themes input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.themes label:has(:checked) {
		background: light-dark(#ffffff, #5a49b5);
		color: light-dark(#5b36d6, #ffffff);
	}
	.themes label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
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
