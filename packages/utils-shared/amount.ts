import { stateI18n } from 'state-shared';

import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';
import { stateBet } from 'state-shared';

const NO_LOCALISATION_CURRENCY_MAP: Record<string, string> = {
	XGC: 'GC',
	XSC: 'SC',
};

// bookEventAmount: is the amount or win numbers in the events of books, e.g. the amount in setTotalWin bookEvent
// {
// 	"index": 3,
// 	"type": "setTotalWin",
// 	"amount": 100
// },
// if betting on $1,   100 bookEventAmount equals to $1.    betAmountMultiplier is (100 / BOOK_AMOUNT_MULTIPLIER =) 1
// if betting on $1,    50 bookEventAmount equals to $0.5.  betAmountMultiplier is ( 50 / BOOK_AMOUNT_MULTIPLIER =) 0.5
// if betting on $0.5, 100 bookEventAmount equals to $0.5.  betAmountMultiplier is (100 / BOOK_AMOUNT_MULTIPLIER =) 1
// if betting on $0.5,  50 bookEventAmount equals to $0.25. betAmountMultiplier is ( 50 / BOOK_AMOUNT_MULTIPLIER =) 0.5

export const bookEventAmountToBetAmountMultiplier = (bookEventAmount: number) =>
	bookEventAmount / BOOK_AMOUNT_MULTIPLIER;

export const bookEventAmountToNormalisedAmount = (bookEventAmount: number) => {
	const betAmountMultiplier = bookEventAmountToBetAmountMultiplier(bookEventAmount);
	return stateBet.wageredBetAmount * betAmountMultiplier;
};

export const numberToFloat = (value: number) => Number.parseFloat(`${value}`);

// [DIVERGENCE GOGOLD] Format des montants conforme aux règles Engine :
// - décimales PROPRES à chaque devise (#219) : le yen n'en a aucune (« ¥10 »),
//   elles étaient forcées à 2 ;
// - un montant non nul plus petit que l'unité de la devise (#273) garde assez de
//   décimales pour ne pas s'afficher 0.00 ni 0.01 ;
// - monnaies sociales (#78) : « 10.00 SC », code APRÈS le montant ;
// - une devise inconnue d'`Intl` ne fait plus planter l'affichage.
const currencyDigits = (currency: string) => {
	try {
		return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
	} catch {
		return 2;
	}
};

const fractionDigitsFor = (value: number, digits: number) => {
	const absolute = Math.abs(value);
	if (absolute === 0 || absolute >= 10 ** -digits) return digits;
	// Assez de décimales pour 2 chiffres significatifs, plafonné à 8.
	return Math.min(8, Math.ceil(-Math.log10(absolute)) + 1);
};

export const numberToCurrencyString = (value: number) => {
	const amount = numberToFloat(value);

	if (stateBet.currency in NO_LOCALISATION_CURRENCY_MAP) {
		const digits = fractionDigitsFor(amount, 2);
		return `${amount.toFixed(digits)} ${NO_LOCALISATION_CURRENCY_MAP[stateBet.currency]}`;
	}

	const digits = currencyDigits(stateBet.currency);
	try {
		return stateI18n.i18n.number(amount, {
			minimumFractionDigits: digits,
			maximumFractionDigits: fractionDigitsFor(amount, digits),
			style: 'currency',
			currency: stateBet.currency,
		});
	} catch {
		return `${amount.toFixed(digits)} ${stateBet.currency}`;
	}
};

export const bookEventAmountToCurrencyString = (bookEventAmount: number) => {
	const normalisedAmount = bookEventAmountToNormalisedAmount(bookEventAmount);
	return numberToCurrencyString(normalisedAmount);
};
