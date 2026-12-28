<!-- Botón que comparte el enlace de invitación. Lo que se ve lo pone quien lo usa. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createInviteCode } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { inviteUrl } from '#lib/invite-link.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';

	let { group, class: kind, children }: { group: Group; class: string; children: Snippet } = $props();

	async function share() {
		// Sin conexión, el enlace no funcionaría hasta que este móvil enviara el código.
		if (!navigator.onLine) return toast.show('Necesitas conexión para compartir el enlace');
		try {
			const url = inviteUrl(group.id, await createInviteCode(group));
			if (navigator.share) await navigator.share({ title: 'Divydoo', text: `Entra en ${group.name}:`, url });
			else {
				await navigator.clipboard.writeText(url);
				toast.show('Enlace copiado');
			}
		} catch (cause) {
			if (!(cause instanceof Error && cause.name === 'AbortError')) toast.show('No se ha podido compartir');
		}
	}
</script>

<button type="button" class={kind} onclick={share}>{@render children()}</button>
