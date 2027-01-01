/**
 * They're fixed: each browser has its own (the Pakistani rupee, 0 or 2) and the same amount would look 100 times
 * bigger on another phone. They can't be changed for a currency already in use. Apart and in JavaScript because
 * the server uses them too (api/notify.js).
 * @type {Map<string, number>}
 */
const decimals = new Map();
for (const code of 'AFN ALL BIF CLP COP DJF GNF HUF IDR IQD IRR ISK JPY KMF KPW KRW LAK LBP MGA MMK PYG RWF SOS SYP UGX VND VUV XAF XOF XPF YER'.split(' ')) decimals.set(code, 0);
for (const code of 'BHD JOD KWD LYD OMR TND'.split(' ')) decimals.set(code, 3);

/** @param {string} currency */
export const decimalsOf = (currency) => decimals.get(currency) ?? 2;
