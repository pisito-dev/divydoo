/** Colores de categoría: [claro, oscuro] para el fondo y el icono, y uno vivo para las barras. */
const palette = {
	orange: { label: 'Naranja', bg: ['#ffe3d3', '#6e3318'], ink: ['#a8410f', '#ffc3a3'], bar: '#f0713a' },
	amber: { label: 'Amarillo', bg: ['#ffedb8', '#66500f'], ink: ['#7d5600', '#ffdf85'], bar: '#e5a400' },
	green: { label: 'Verde', bg: ['#dff3cf', '#3a5a20'], ink: ['#3a6a12', '#c8f0a4'], bar: '#5f9e2b' },
	teal: { label: 'Turquesa', bg: ['#cdf1f1', '#125a5e'], ink: ['#0b6468', '#9aeaea'], bar: '#149aa0' },
	blue: { label: 'Azul', bg: ['#d5ebff', '#1c4a75'], ink: ['#0f5a94', '#a8d8ff'], bar: '#2d8ad6' },
	violet: { label: 'Violeta', bg: ['#e8e1fb', '#4733a3'], ink: ['#5b36d6', '#cabcff'], bar: '#7a5ae6' },
	purple: { label: 'Morado', bg: ['#f3dcfb', '#612a78'], ink: ['#852ba6', '#edbdfb'], bar: '#ab4fcd' },
	pink: { label: 'Rosa', bg: ['#ffdcec', '#742a4d'], ink: ['#a32263', '#ffb8d7'], bar: '#df4b92' },
	gray: { label: 'Gris', bg: ['#e4e4ee', '#48486a'], ink: ['#55557a', '#d2d2ea'], bar: '#8484a8' }
};

export type ColorName = keyof typeof palette;

export const colors = Object.entries(palette).map(([name, { label }]) => ({ name: name as ColorName, label }));

/** Variables CSS para usar dentro de un elemento: --cat-bg, --cat-ink y --cat-bar. */
export function colorStyle(name: ColorName): string {
	const { bg, ink, bar } = palette[name] ?? palette.violet;
	return `--cat-bg: light-dark(${bg}); --cat-ink: light-dark(${ink}); --cat-bar: ${bar}`;
}
