import { m } from './paraglide/messages.js';

/**
 * Colores de categorías y grupos: [claro, oscuro] para el fondo y el icono, uno vivo para las
 * barras y uno para la tarjeta del grupo, con el texto en blanco. El ámbar y el lima tendrían que ser
 * marrones para que se leyera: van vivos y con el texto oscuro (`on`).
 */
interface Color {
	label: () => string;
	bg: string[];
	ink: string[];
	bar: string;
	card: string;
	on?: string;
}
const palette = {
	red: { label: m.color_red, bg: ['#ffdbd8', '#752427'], ink: ['#ab1d22', '#ffb8b3'], bar: '#e23d3d', card: '#b51f28' },
	orange: { label: m.color_orange, bg: ['#ffe3d3', '#6e3318'], ink: ['#a8410f', '#ffc3a3'], bar: '#f0713a', card: '#bd420f' },
	amber: { label: m.color_amber, bg: ['#ffedb8', '#66500f'], ink: ['#7d5600', '#ffdf85'], bar: '#e5a400', card: '#ffc43a', on: '#3b2900' },
	lime: { label: m.color_lime, bg: ['#edf4ae', '#4d5510'], ink: ['#566000', '#e2ee8a'], bar: '#a9b80f', card: '#cbd83a', on: '#2c3200' },
	green: { label: m.color_green, bg: ['#dff3cf', '#3a5a20'], ink: ['#3a6a12', '#c8f0a4'], bar: '#5f9e2b', card: '#3d7a14' },
	teal: { label: m.color_teal, bg: ['#cdf1f1', '#125a5e'], ink: ['#0b6468', '#9aeaea'], bar: '#149aa0', card: '#0b7277' },
	blue: { label: m.color_blue, bg: ['#d5ebff', '#1c4a75'], ink: ['#0f5a94', '#a8d8ff'], bar: '#2d8ad6', card: '#1767ad' },
	violet: { label: m.color_violet, bg: ['#e8e1fb', '#4733a3'], ink: ['#5b36d6', '#cabcff'], bar: '#7a5ae6', card: '#5b36d6' },
	purple: { label: m.color_purple, bg: ['#f3dcfb', '#612a78'], ink: ['#852ba6', '#edbdfb'], bar: '#ab4fcd', card: '#8a2fb0' },
	pink: { label: m.color_pink, bg: ['#ffdcec', '#742a4d'], ink: ['#a32263', '#ffb8d7'], bar: '#df4b92', card: '#b92a6e' },
	brown: { label: m.color_brown, bg: ['#eadccd', '#563b28'], ink: ['#74461f', '#e8c8aa'], bar: '#a0693c', card: '#7f4f28' },
	gray: { label: m.color_gray, bg: ['#e4e4ee', '#48486a'], ink: ['#55557a', '#d2d2ea'], bar: '#8484a8', card: '#55557a' }
} satisfies Record<string, Color>;

export type ColorName = keyof typeof palette;

export const colors = Object.entries(palette).map(([name, { label }]) => ({ name: name as ColorName, label }));

/** Variables CSS para usar dentro de un elemento: --cat-bg, --cat-ink, --cat-bar, --cat-card y --cat-on, el texto sobre la tarjeta. */
export function colorStyle(name: ColorName): string {
	const { bg, ink, bar, card, on = '#fff' }: Color = palette[name] ?? palette.violet;
	return `--cat-bg: light-dark(${bg}); --cat-ink: light-dark(${ink}); --cat-bar: ${bar}; --cat-card: ${card}; --cat-on: ${on}`;
}
