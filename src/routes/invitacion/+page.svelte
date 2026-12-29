<!--
	Donde lleva el botón del email de invitación: /invitacion#realm del grupo/email de quien la recibe.
	La invitación es para ese email: con otro no se entra. Haber pulsado «Unirme» ya es aceptarla, así
	que aquí no se pregunta otra vez.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import InstallSteps from '#lib/components/InstallSteps.svelte';
	import InviteCard from '#lib/components/InviteCard.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { db, isMe, watchGroup } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { suggestInstall } from '#lib/install.svelte.ts';
	import { joining } from '#lib/invite-link.svelte.ts';
	import { emailKey, present } from '#lib/people.ts';

	const [realmId = '', email = ''] = readable(location.hash.slice(1)).split('/');
	const groupId = realmId.replace(/^rlm~/, '');
	const user = db.cloud.currentUser;
	const asking = db.cloud.userInteraction;
	const invites = db.cloud.invites;
	const found = watchGroup(groupId);

	/** Lo que se espera a que la invitación o el grupo lleguen del servidor. */
	const PATIENCE = 12_000;
	let failure = $state('');
	let late = $state(false);
	/** La que se ha aceptado aquí: quien ya estaba dentro va directo al grupo. */
	let accepted = $state('');
	/** Hasta que Dexie no pide el email no se sabe si hay sesión. */
	let signedOut = $state(false);

	const openGroup = () => goto(resolve('/g/[id]', { id: groupId }), { replace: true });
	const invite = $derived(($invites ?? []).find((i) => i.realmId === realmId && i.invite && !i.accepted && !i.rejected));
	const people = $derived(present($found?.people ?? []));
	const stranger = $derived(Boolean($user.isLoggedIn && email && emailKey(email) !== emailKey($user.email)));

	function readable(text: string) {
		try {
			return decodeURIComponent(text);
		} catch {
			return text;
		}
	}

	async function changeAccount() {
		await db.cloud.logout();
		signedOut = !$user.isLoggedIn; // puede haber dicho que no, si tenía cambios sin enviar
	}

	onMount(() => {
		joining.active = true;
		void db.open().catch(() => {}).then(() => (signedOut ||= !$user.isLoggedIn));
		return () => {
			joining.active = false;
			joining.email = undefined;
		};
	});

	$effect(() => {
		if ($user.isLoggedIn) signedOut = false;
		else if ($asking?.type === 'email') signedOut = true;
	});
	$effect(() => {
		if (!invite || accepted) return;
		accepted = invite.id!;
		invite.accept().catch((cause) => (failure = reasonOf(cause)));
	});
	$effect(() => {
		if ($user.isLoggedIn && $found?.group && !(accepted && suggestInstall())) void openGroup();
	});
	$effect(() => {
		if (!$user.isLoggedIn) return;
		late = false;
		const timer = setTimeout(() => (late = true), PATIENCE);
		return () => clearTimeout(timer);
	});
</script>

<main>
	<a class="brand" href={resolve('/')}><span class="logo"><Logo /></span>Divydoo</a>
	{#if signedOut}
		<InviteCard group={{ name: 'un grupo' }} heading="Te han invitado a" />
		{#if email}
			<p>Entra como <strong class="email">{email}</strong>. Te enviaremos un código a ese email, sin contraseña.</p>
		{:else}
			<p>Entra con el email donde te llegó la invitación. Te enviaremos un código, sin contraseña.</p>
		{/if}
		<button class="primary wide send" onclick={() => (joining.email = email)}>{email ? 'Enviarme el código' : 'Entrar'}</button>
	{:else if $user.isLoggedIn && $found?.group}
		<InviteCard group={$found.group} {people} heading="Ya estás en" me={people.find((p) => isMe(p, $user.email))?.id} />
		<InstallSteps group={$found.group.name} email={$user.email} onnext={openGroup} />
	{:else if stranger && $found && !accepted}
		<div class="empty">
			<div class="mark"><Logo /></div>
			<h1>Esta invitación no es para esta cuenta</h1>
			<p>Es para <strong class="email">{email}</strong> y has entrado como <span class="email">{$user.email}</span>.</p>
			<button class="primary" onclick={changeAccount}>Cambiar de cuenta</button>
			<p><a class="small" href={resolve('/')}>Ir a mis grupos</a></p>
		</div>
	{:else if failure || late}
		<div class="empty">
			<div class="mark"><Logo /></div>
			<h1>{accepted ? 'Aún no ha llegado el grupo' : 'No encuentro la invitación'}</h1>
			{#if failure}
				<p role="alert">{failure}</p>
			{:else if accepted}
				<p role="alert">Ya estás dentro, pero está tardando en cargar. Comprueba que tienes internet.</p>
			{:else}
				<p role="alert">Puede que la hayan cancelado. Pide que te inviten otra vez a {$user.email}.</p>
			{/if}
			<a class="button" href={resolve('/')}>Ir a mis grupos</a>
		</div>
	{:else}
		<p class="center muted" role="status">Entrando en el grupo…</p>
	{/if}
</main>

<style>
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		color: inherit;
		font-size: 1.25rem;
		font-weight: 800;
		text-decoration: none;
	}
	.logo {
		width: 1.9rem;
	}
	.send {
		margin-top: 0.5rem;
	}
	.email {
		overflow-wrap: anywhere;
	}
	.center {
		margin-top: 2rem;
		text-align: center;
	}
</style>
