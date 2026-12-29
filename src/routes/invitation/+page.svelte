<!--
	Donde lleva el botón del email de invitación: /invitation#realm del grupo/email de quien la recibe.
	La invitación es para ese email: con otro no se entra. Haber pulsado «Unirme» ya es aceptarla, así
	que aquí no se pregunta otra vez.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import InstallSteps from '#lib/components/InstallSteps.svelte';
	import InviteCard from '#lib/components/InviteCard.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import type { Person } from '#lib/db.ts';
	import { db, isMe, watchGroup } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { suggestInstall } from '#lib/install.svelte.ts';
	import { isGone, joining, openEmailed, type Invitation } from '#lib/invite-link.svelte.ts';
	import { emailKey, present } from '#lib/people.ts';

	const [realmId = '', email = ''] = readable(location.hash.slice(1)).split('/');
	const groupId = realmId.replace(/^rlm~/, '');
	const user = db.cloud.currentUser;
	const asking = db.cloud.userInteraction;
	const invites = db.cloud.invites;
	const found = watchGroup(groupId);

	/** Lo que se espera a que la invitación o el grupo lleguen del servidor. */
	const PATIENCE = 12_000;
	/** Lo que cuenta el servidor antes de entrar. Si no contesta, se sigue sin ello. */
	let preview = $state.raw<Invitation>();
	let gone = $state(false);
	/** Se le espera un poco, para no enseñar «un grupo» y cambiarlo enseguida por su nombre. */
	let opening = $state(Boolean(email));
	let failure = $state('');
	let late = $state(false);
	/** La que se ha aceptado aquí: quien ya estaba dentro va directo al grupo. */
	let accepted = $state('');
	/** Hasta que Dexie no pide el email no se sabe si hay sesión. */
	let signedOut = $state(false);

	const openGroup = () => goto(resolve('/groups/[id]/[[tab=tab]]', { id: groupId }), { replace: true });
	const invite = $derived(($invites ?? []).find((i) => i.realmId === realmId && i.invite && !i.accepted && !i.rejected));
	const people = $derived<Person[]>(
		$found?.group ? present($found.people) : (preview?.people ?? []).map(({ id, name }) => ({ id, name, groupId, createdAt: 0 }))
	);
	const heading = $derived(preview?.inviter ? `${preview.inviter} te invita a` : 'Te han invitado a');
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
		if (email)
			openEmailed(groupId, email)
				.then((answer) => (preview = answer))
				.catch((cause) => (gone = isGone(cause)))
				.finally(() => (opening = false));
		const enough = setTimeout(() => (opening = false), 4000);
		void db.open().catch(() => {}).then(() => (signedOut ||= !$user.isLoggedIn));
		return () => {
			clearTimeout(enough);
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
	{#if $user.isLoggedIn && $found?.group}
		<InviteCard group={$found.group} {people} heading="Ya estás en" me={people.find((p) => isMe(p, $user.email))?.id} />
		<InstallSteps group={$found.group.name} email={$user.email} onnext={openGroup} />
	{:else if gone || failure || (late && !stranger)}
		<div class="empty">
			<div class="mark"><Logo /></div>
			{#if accepted}
				<h1>Ya casi está</h1>
				<p role="alert">{failure || 'Estás dentro, pero el grupo tarda en cargar. Comprueba que tienes internet.'}</p>
			{:else}
				<h1>Esta invitación ya no vale</h1>
				<p role="alert">Puede que la hayan cancelado. Pide que te inviten otra vez.</p>
			{/if}
			<a class="button" href={resolve('/')}>{$user.isLoggedIn ? 'Ir a mis grupos' : 'Ir a Divydoo'}</a>
		</div>
	{:else if opening}
		<p class="center muted" role="status">Abriendo la invitación…</p>
	{:else}
		<InviteCard group={preview?.group ?? { name: 'un grupo' }} {people} {heading} />
		{#if signedOut}
			<h2>Entra para unirte</h2>
			{#if email}
				<div class="list">
					<div class="row">
						<span class="tile"><Icon name="mail" /></span>
						<span class="grow">{email}<span class="sub">Te enviamos un código a este email</span></span>
					</div>
				</div>
			{/if}
			<button class="primary wide" disabled={joining.sending} onclick={() => (joining.email = email)}>
				{joining.sending ? 'Enviando…' : email ? 'Enviarme el código' : 'Entrar con mi email'}
			</button>
			<p class="small muted center">
				{email ? 'Sin contraseñas ni registros.' : 'Usa el email donde te llegó la invitación.'}
			</p>
		{:else if stranger && !accepted}
			<h2>Has entrado con otra cuenta</h2>
			<ul class="list">
				<li class="row">
					<span class="tile"><Icon name="mail" /></span>
					<span class="grow">{email}<span class="sub">La invitación es para este email</span></span>
				</li>
				<li class="row">
					<span class="tile"><Icon name="user" /></span>
					<span class="grow">{$user.email}<span class="sub">Tu cuenta en este navegador</span></span>
				</li>
			</ul>
			<button class="primary wide" onclick={changeAccount}>Cambiar de cuenta</button>
			<a class="button wide" href={resolve('/')}>Seguir con la mía</a>
		{:else}
			<p class="center muted" role="status">Entrando…</p>
		{/if}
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
	.sub,
	.row .grow {
		overflow-wrap: anywhere;
	}
	.wide {
		margin-top: 0.8rem;
	}
	.center {
		margin-top: 0.9rem;
		text-align: center;
	}
</style>
