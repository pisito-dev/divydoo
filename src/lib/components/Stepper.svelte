<!-- A small number that goes up and down with two buttons. -->
<script lang="ts">
	interface Props {
		/** The plus button's, to be able to go to it. */
		id: string;
		value: number;
		label: string;
		less: string;
		more: string;
		describedby: string;
		onstep: (by: 1 | -1) => void;
	}
	let { id, value, label, less, more, describedby, onstep }: Props = $props();
</script>

<div role="group" aria-label={label}>
	<button type="button" aria-label={less} disabled={!value} onclick={() => onstep(-1)}>−</button>
	<output class="num">{value}</output>
	<button type="button" {id} aria-describedby={describedby} aria-label={more} disabled={value >= 99} onclick={() => onstep(1)}>+</button>
</div>

<style>
	div {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	button {
		width: 2.75rem;
		min-height: 2.75rem;
		padding: 0;
		border-radius: 50%;
		background: var(--tint);
		border: 0;
		color: var(--brand);
		font-size: 1.3rem;
	}
	button:disabled {
		opacity: 0.4;
	}
	output {
		min-width: 1.8rem;
		text-align: center;
		font-weight: 700;
	}
</style>
