<script lang="ts">
	import type { Category } from '#lib/category.ts';

	let { name }: { name: Category | 'payment' } = $props();

	const paths: Record<Category | 'payment', string> = {
		food: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M9 3v5M17 3c-2 1-3 3.500-3 6.500S15 13 17 13zM17 13v8',
		drinks: 'M6 4h10l-1 16H7zM16 8h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2.400M6.400 9h9.200',
		groceries: 'M4 9h16l-2 11H6zM8 9l3-6M16 9l-3-6M10 13v3M14 13v3',
		transport: 'M4 16v-4l2-6h12l2 6v4zM4 12h16M6 16v3M18 16v3M7.500 14h.01M16.500 14h.01',
		home: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
		bed: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-8v6M6.500 12h.01',
		travel: 'M10.500 13.500L3 11l1.500-1.500 7.500.5 4.500-4.500c1-1 2.700-1.300 3.300-.8s.2 2.300-.8 3.300L14.500 12.500l.5 7.500L13.500 21.500zM8 13l-2.500 2.500-2-.3M11 16l-2.500 2.500.3 2',
		gift: 'M4 9h16v4H4zM5.500 13v7h13v-7M12 9v11M12 9C8 9 7 4 9.500 4S12 9 12 9s0-5 2.500-5S16 9 12 9',
		ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v2M14 11v2M14 15v2',
		screen: 'M3 5h18v12H3zM9 21h6M10.500 8.500v5l4-2.500z',
		shopping: 'M5 8h14l1 12H4zM9 11V7a3 3 0 0 1 6 0v4',
		health: 'M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z',
		pets: 'M12 12c-3 0-5.500 3-5.500 5.300 0 1.700 1.300 2.700 2.800 2.400 1.800-.4 3.600-.4 5.400 0 1.500.3 2.800-.7 2.800-2.400C17.500 15 15 12 12 12zM5 10.500v.8M9.300 5.500v1.500M14.700 5.500v1.500M19 10.500v.8',
		other: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
		payment: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4'
	};
</script>

<svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>

<style>
	svg {
		width: 1.4rem;
		height: 1.4rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
