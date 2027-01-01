import { locale, perLanguage } from '../common/locale.svelte';
import { m } from '../paraglide/messages.js';
import { partsOf } from '../expenses/search';

/** Legal tender currencies and the countries where they are, according to CLDR 49. */
const regions: Record<string, string> = {
	AED: 'AE',
	AFN: 'AF',
	ALL: 'AL',
	AMD: 'AM',
	AOA: 'AO',
	ARS: 'AR',
	AUD: 'AU CC CX HM KI NF NR TV',
	AWG: 'AW',
	AZN: 'AZ',
	BAM: 'BA',
	BBD: 'BB',
	BDT: 'BD',
	BHD: 'BH',
	BIF: 'BI',
	BMD: 'BM',
	BND: 'BN',
	BOB: 'BO',
	BRL: 'BR',
	BSD: 'BS',
	BTN: 'BT',
	BWP: 'BW',
	BYN: 'BY',
	BZD: 'BZ',
	CAD: 'CA',
	CDF: 'CD',
	CHF: 'CH LI',
	CLP: 'CL',
	CNY: 'CN',
	COP: 'CO',
	CRC: 'CR',
	CUP: 'CU',
	CVE: 'CV',
	CZK: 'CZ',
	DJF: 'DJ',
	DKK: 'DK FO GL',
	DOP: 'DO',
	DZD: 'DZ',
	EGP: 'EG',
	ERN: 'ER',
	ETB: 'ET',
	EUR: 'AD AT AX BE BG BL CY DE EA EE ES EU FI FR GF GP GR HR IC IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM TF VA XK YT',
	FJD: 'FJ',
	FKP: 'FK',
	GBP: 'GB GG GS IM JE TA',
	GEL: 'GE',
	GHS: 'GH',
	GIP: 'GI',
	GMD: 'GM',
	GNF: 'GN',
	GTQ: 'GT',
	GYD: 'GY',
	HKD: 'HK',
	HNL: 'HN',
	HTG: 'HT',
	HUF: 'HU',
	IDR: 'ID',
	ILS: 'IL PS',
	INR: 'BT IN',
	IQD: 'IQ',
	IRR: 'IR',
	ISK: 'IS',
	JMD: 'JM',
	JOD: 'JO PS',
	JPY: 'JP',
	KES: 'KE',
	KGS: 'KG',
	KHR: 'KH',
	KMF: 'KM',
	KPW: 'KP',
	KRW: 'KR',
	KWD: 'KW',
	KYD: 'KY',
	KZT: 'KZ',
	LAK: 'LA',
	LBP: 'LB',
	LKR: 'LK',
	LRD: 'LR',
	LSL: 'LS',
	LYD: 'LY',
	MAD: 'EH MA',
	MDL: 'MD',
	MGA: 'MG',
	MKD: 'MK',
	MMK: 'MM',
	MNT: 'MN',
	MOP: 'MO',
	MRU: 'MR',
	MUR: 'MU',
	MVR: 'MV',
	MWK: 'MW',
	MXN: 'MX',
	MYR: 'MY',
	MZN: 'MZ',
	NAD: 'NA',
	NGN: 'NG',
	NIO: 'NI',
	NOK: 'BV NO SJ',
	NPR: 'NP',
	NZD: 'CK NU NZ PN TK',
	OMR: 'OM',
	PAB: 'PA',
	PEN: 'PE',
	PGK: 'PG',
	PHP: 'PH',
	PKR: 'PK',
	PLN: 'PL',
	PYG: 'PY',
	QAR: 'QA',
	RON: 'RO',
	RSD: 'RS',
	RUB: 'RU',
	RWF: 'RW',
	SAR: 'SA',
	SBD: 'SB',
	SCR: 'SC',
	SDG: 'SD',
	SEK: 'SE',
	SGD: 'SG',
	SHP: 'AC SH',
	SLE: 'SL',
	SOS: 'SO',
	SRD: 'SR',
	SSP: 'SS',
	STN: 'ST',
	SYP: 'SY',
	SZL: 'SZ',
	THB: 'TH',
	TJS: 'TJ',
	TMT: 'TM',
	TND: 'TN',
	TOP: 'TO',
	TRY: 'TR',
	TTD: 'TT',
	TWD: 'TW',
	TZS: 'TZ',
	UAH: 'UA',
	UGX: 'UG',
	USD: 'AS BQ DG EC FM GU HT IO MH MP PA PR PW SV TC TL UM US VG VI ZW',
	UYU: 'UY',
	UZS: 'UZ',
	VES: 'VE',
	VND: 'VN',
	VUV: 'VU',
	WST: 'WS',
	XAF: 'CF CG CM GA GQ TD',
	XCD: 'AG AI DM GD KN LC MS VC',
	XCG: 'CW SX',
	XOF: 'BF BJ CI GW ML NE SN TG',
	XPF: 'NC PF WF',
	YER: 'YE',
	ZAR: 'LS NA ZA',
	ZMW: 'ZM',
	ZWG: 'ZW'
};

/** What people search them by that isn't in the official name. */
const aliases: Record<string, () => string> = {
	EUR: m.currency_alias_eur,
	GBP: m.currency_alias_gbp,
	USD: m.currency_alias_usd
};

const currencyNames = perLanguage(() => new Intl.DisplayNames(locale(), { type: 'currency' }));
const regionNames = perLanguage(() => new Intl.DisplayNames(locale(), { type: 'region' }));

export interface Currency {
	code: string;
	/** "Egyptian pound" */
	name: string;
	/** "€", or the code if it has no short one. */
	symbol: string;
	countries: string[];
}

export function currencyOf(code: string): Currency {
	const name = currencyNames().of(code) ?? code;
	const symbol = new Intl.NumberFormat(locale(), { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
		.formatToParts(0)
		.find((part) => part.type === 'currency')?.value;
	return {
		code,
		name: name[0].toUpperCase() + name.slice(1),
		symbol: symbol ?? code,
		countries: (regions[code] ?? '')
			.split(' ')
			.filter(Boolean)
			.map((region) => regionNames().of(region) ?? region)
	};
}

export const commonCurrencies = ['EUR', 'USD', 'GBP'];
const common = new Set(commonCurrencies);

/** Alphabetically. Prepared the first time it's needed. */
export const allCurrencies = perLanguage(() => Object.keys(regions).map(currencyOf).sort((a, b) => a.name.localeCompare(b.name, locale())));

/** By name, code or country. If the country matches, it says which. */
export function findCurrencies(query: string): { currency: Currency; country?: string }[] {
	const typed = partsOf(query);
	const starts = (text: string) => partsOf(text).join(' ').startsWith(typed.join(' '));
	const has = (text: string) => {
		const parts = partsOf(text);
		return typed.every((word) => parts.some((part) => part.startsWith(word)));
	};
	return (
		allCurrencies()
			.flatMap((currency) => {
				const own = has(`${currency.name} ${currency.code}`);
				const country = own ? undefined : (currency.countries.find(starts) ?? currency.countries.find(has));
				if (!own && !country && !has(aliases[currency.code]?.() ?? '')) return [];
				return [{ currency, country, first: [currency.name, currency.code, country ?? ''].some(starts), common: common.has(currency.code) }];
			})
			// With "india", India goes before the Indian Ocean; with "dollar", the US one first.
			.sort((a, b) => Number(b.first) - Number(a.first) || Number(b.common) - Number(a.common))
			.map(({ currency, country }) => ({ currency, country }))
	);
}
