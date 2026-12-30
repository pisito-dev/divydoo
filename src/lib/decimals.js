/**
 * Van fijos: cada navegador tiene los suyos (la rupia pakistaní, 0 o 2) y el mismo importe se
 * vería 100 veces mayor en otro móvil. No se pueden cambiar en una moneda que ya se use.
 * Aparte y en JavaScript porque los usa también el servidor (api/notify.js).
 * @type {Map<string, number>}
 */
const decimals = new Map();
for (const code of 'AFN ALL BIF CLP COP DJF GNF HUF IDR IQD IRR ISK JPY KMF KPW KRW LAK LBP MGA MMK PYG RWF SOS SYP UGX VND VUV XAF XOF XPF YER'.split(' ')) decimals.set(code, 0);
for (const code of 'BHD JOD KWD LYD OMR TND'.split(' ')) decimals.set(code, 3);

/** @param {string} currency */
export const decimalsOf = (currency) => decimals.get(currency) ?? 2;
