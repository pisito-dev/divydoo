<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Arrow from '#lib/components/Arrow.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import InstallRow from '#lib/components/InstallRow.svelte';
	import MyFace from '#lib/components/MyFace.svelte';
	import ScreenTitle from '#lib/components/ScreenTitle.svelte';
	import { db, syncEnabled } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { installed, unsupported } from '#lib/install.svelte.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import { MAX_PERSON_NAME } from '#lib/limits.ts';
	import { chooseLanguage, chosenLanguage, languages } from '#lib/locale.svelte.ts';
	import { logout } from '#lib/logout.ts';
	import { getMyName, setMyName } from '#lib/my-name.ts';
	import { CONTACT } from '#lib/contact.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { needsInstall, push, pushOffered } from '#lib/push.svelte.ts';
	import { theme, themes } from '#lib/theme.svelte.ts';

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

	async function leave() {
		if (await logout()) await goto(resolve('/'), { replace: true });
	}
</script>

<main>
	<ScreenTitle title={m.account_title()} href={resolve('/')} label={m.back_groups()} />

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
		{#if !installed && !unsupported}<li><InstallRow /></li>{/if}
	</ul>

	<ul class="list more">
		<li>
			<a class="row" href="mailto:{CONTACT}">
				<span class="tile"><Icon name="mail" /></span>
				<span class="grow">{m.account_contact()}<span class="small muted note">{m.account_contact_text({ email: CONTACT })}</span></span>
			</a>
		</li>
		<li>
			<a class="row" href={resolve('/privacy')}>
				<span class="tile"><Icon name="shield" /></span>
				<span class="grow">{m.privacy()}</span>
				<Arrow go />
			</a>
		</li>
	</ul>

	{#if email}<button class="wide logout" onclick={leave}>{m.logout()}</button>{/if}
	{#if email && linksEnabled}<a class="error delete" href={resolve('/account/delete')}>{m.account_delete()}</a>{/if}
</main>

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
	.logout {
		margin-top: 1rem;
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
	.delete {
		display: flex;
		align-items: center;
		width: fit-content;
		min-height: 2.75rem;
		margin: 1rem auto 0;
		padding: 0 0.25rem;
		text-decoration: none;
	}
	.more {
		margin-top: 1rem;
	}
</style>
