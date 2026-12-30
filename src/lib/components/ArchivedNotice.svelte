<script lang="ts">
	import { db, isAdmin, setArchived } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { tryTo } from '#lib/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';

	let { group, members }: { group: Group; members: Parameters<typeof isAdmin>[2] } = $props();
	const user = db.cloud.currentUser;
	const admin = $derived(isAdmin(group, $user.userId, members));
</script>

<div class="notice">
	<p>
		<strong>{m.group_archived()}</strong>
		<span class="small muted">{m.group_archived_text()}</span>
	</p>
	{#if admin}<button onclick={() => tryTo(() => setArchived(group.id, false))}>{m.group_restore()}</button>{/if}
</div>

<style>
	.notice {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 1rem;
		padding: 0.7rem 0.82rem;
		border-radius: var(--radius);
		background: var(--tint);
	}
	p {
		display: grid;
		margin: 0;
	}
	button {
		flex: none;
	}
</style>
