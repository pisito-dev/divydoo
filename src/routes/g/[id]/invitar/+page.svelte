<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import FieldError from '#lib/components/FieldError.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ShareLink from '#lib/components/ShareLink.svelte';
	import ShowQr from '#lib/components/ShowQr.svelte';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { cancelInviteCode, db, inviteAll, isAdmin, watchGroup } from '#lib/data.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import { emailErrors, notInvited } from '#lib/people.ts';
	import { closeReminder } from '#lib/reminder.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const back = $derived(resolve('/g/[id]', { id }));
	const people = $derived($data?.people ?? []);
	const missing = $derived(notInvited(people));

	/** Por id de persona. */
	let emails = $state<Record<string, string>>({});
	let tried = $state(false);
	let sending = $state(false);
	let failure = $state('');

	const filled = $derived(missing.filter((p) => emails[p.id]?.trim()));
	const errors = $derived(tried ? emailErrors(emails, people) : {});

	async function cancelLink() {
		const yes = await confirmAction({
			title: '¿Anular el enlace?',
			text: 'Nadie más podrá entrar con él. Quien ya está dentro se queda. Al compartirlo otra vez se crea uno nuevo.',
			action: 'Anular enlace'
		});
		if (yes) await cancelInviteCode(id);
	}

	async function send(event: SubmitEvent) {
		event.preventDefault();
		const group = $data?.group;
		if (!group || sending) return;
		failure = '';
		tried = true;
		if (!filled.length) {
			failure = 'Escribe al menos un email.';
			return focusField(`email-${missing[0].id}`);
		}
		const wrong = filled.find((p) => errors[p.id]);
		if (wrong) return focusField(`email-${wrong.id}`);
		sending = true;
		const count = filled.length;
		const rest = missing.filter((p) => !filled.includes(p)).map((p) => p.id);
		try {
			await inviteAll(group, filled.map((person) => ({ person, email: emails[person.id] })));
			// A quien se ha dejado vacío no hay que recordarlo.
			closeReminder(id, rest);
			await goto(back, { replace: true });
			toast.show(count === 1 ? 'Invitación enviada' : `${count} invitaciones enviadas`);
		} catch (cause) {
			failure = `No se ha podido invitar: ${reasonOf(cause)}.`;
		} finally {
			sending = false;
		}
	}
</script>

<main>
	<BackLink href={back} group={$data?.group} />
	<h1>Invita a tu gente</h1>
	{#if $data?.group?.archivedAt}
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && !isAdmin($data.group, $user.userId, $data.members)}
		<p>Solo puede invitar un admin del grupo.</p>
	{:else if $data?.group}
		{#if linksEnabled}
			<p class="muted">Con el enlace, cada uno elige su nombre y entra.</p>
			<div class="link-button">
				<ShareLink group={$data.group} class="way"><Icon name="link" />Enlace</ShareLink>
				<ShowQr group={$data.group} class="way"><Icon name="qr" />QR</ShowQr>
			</div>
			{#if missing.length}<h2>O por email</h2>{/if}
		{/if}
		{#if missing.length}
			<p class="muted">Les llegará un email y entrarán ya con su nombre.</p>
			<form novalidate onsubmit={send}>
				<ul class="list">
					{#each missing as person (person.id)}
						<li class="person">
							<Avatar {person} {people} />
							<div class="field">
								<label for="email-{person.id}">{person.name}</label>
								<input
									id="email-{person.id}"
									type="email"
									autocomplete="off"
									placeholder="Email"
									aria-invalid={Boolean(errors[person.id])}
									aria-describedby="email-{person.id}-error"
									bind:value={() => emails[person.id] ?? '', (value) => { emails[person.id] = value; failure = ''; }}
								/>
								<FieldError id="email-{person.id}-error" text={errors[person.id] ?? ''} />
							</div>
						</li>
					{/each}
				</ul>
				{#if failure}<p class="error" role="alert">{failure}</p>{/if}
				<button class="primary wide" disabled={sending}>{filled.length > 1 ? `Enviar ${filled.length} invitaciones` : 'Enviar invitación'}</button>
			</form>
		{:else}
			<p>Ya has invitado por email a todo el grupo.</p>
		{/if}
		{#if linksEnabled && $data.group.inviteCode}
			<button class="link error cancel" onclick={cancelLink}>Anular enlace</button>
		{/if}
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.3rem;
	}
	.link-button {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.8rem;
	}
	.link-button :global(.way) {
		flex: 1;
		flex-direction: column;
		gap: 0.25rem;
		min-height: 4.4rem;
	}
	.cancel {
		display: flex;
		margin: 1rem auto 0;
	}
	.person {
		display: flex;
		gap: 0.75rem;
		padding: 0.7rem 0.82rem;
	}
	.person .field {
		flex: 1;
		min-width: 0;
	}
	.person :global(.field input) {
		width: 100%;
	}
	p.error {
		margin: 0;
	}
</style>
