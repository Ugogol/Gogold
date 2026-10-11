import { stateBet } from 'state-shared';
import {
	bookEventAmountToCurrencyString,
	bookEventAmountToNormalisedAmount,
} from 'utils-shared/amount';

/**
 * Montant d'un gain, dans la MONNAIE du joueur — pour la police de victoire.
 *
 * Le formatage est celui du SDK (`bookEventAmountToCurrencyString` : montant du
 * Book × mise jouée, devise et locale de la session). Rien n'est recalculé ici.
 *
 * Seule adaptation : la police peinte du pack n'a pas tous les symboles des
 * devises Stake. Elle couvre $ € £ ¥ et les espaces du formatage, mais pas
 * ₹ ₽ ₩ ₫ ₺ ₱… — un glyphe absent ne s'affiche pas du tout. Pour ces devises
 * on écrit le code ISO après le montant (« 1 250.00 INR »).
 */
const MISSING_GLYPHS = /[₹₽₩₫₺₱₸₴₦₪₭₮₲₵₡₾₼]/;

export const formatWinAmount = (bookEventAmount: number): string => {
	const formatted = bookEventAmountToCurrencyString(bookEventAmount);
	if (!MISSING_GLYPHS.test(formatted)) return formatted;
	return `${bookEventAmountToNormalisedAmount(bookEventAmount).toFixed(2)} ${stateBet.currency}`;
};
