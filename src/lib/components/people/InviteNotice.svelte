<!-- On the home screen, an invitation to a group awaiting an answer. -->
<script lang="ts">
	import type { Invite } from 'dexie-cloud-addon';
	import { confirmAction } from '#lib/ui/confirm.svelte.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Rich, { plain } from '../ui/Rich.svelte';

	let { invite }: { invite: Invite } = $props();

	async function reject() {
		const yes = await confirmAction({
			title: m.home_reject_title({ group: invite.realm?.name ?? m.home_invite_this_group() }),
			text: m.home_reject_text(),
			action: m.home_reject()
		});
		if (yes) await tryTo(() => invite.reject());
	}
</script>

<section>
	<p><Rich text={m.home_invite({ inviter: plain(invite.invitedBy?.name ?? m.home_invite_someone()), group: plain(invite.realm?.name ?? m.home_invite_a_group()) })} /></p>
	<div class="actions end">
		<button onclick={reject}>{m.home_reject()}</button>
		<button class="primary" onclick={() => tryTo(() => invite.accept())}>{m.home_join()}</button>
	</div>
</section>

<style>
	section {
		margin: 0 0 1rem;
		padding: 0.6rem 1rem 1rem;
		background: var(--surface);
		border: 2px solid var(--brand);
		border-radius: var(--radius);
	}
</style>
