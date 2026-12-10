import type { EmitterEventBoard } from '../components/Board.svelte';
import type { EmitterEventSound } from '../components/Sound.svelte';
import type { EmitterEventPowerAnnounce } from '../components/PowerAnnounce.svelte';
import type { EmitterEventWinAmount } from '../components/WinAmount.svelte';
import type { EmitterEventWinOutline } from '../components/WinOutline.svelte';
import type { EmitterEventWinEquation } from '../components/WinEquation.svelte';
import type { EmitterEventWinTier } from '../components/WinTierOverlay.svelte';
import type { EmitterEventTierBanner } from '../components/TierBanner.svelte';
import type { EmitterEventBonusTransition } from '../components/BonusTransition.svelte';
import type { EmitterEventBonusIntro } from '../components/BonusIntro.svelte';
import type { EmitterEventBonusOutro } from '../components/BonusOutro.svelte';
import type { EmitterEventFaceAFaceBanner } from '../components/FaceAFaceBanner.svelte';
import type { EmitterEventVfx } from '../components/VfxBoard.svelte';

/**
 * Events du jeu : plateau, son, annonce des pouvoirs, présentation des gains,
 * bonus et progression (montée de palier, fumée, intro et outro),
 * bandeau du FACE-À-FACE, effets d'encre du plateau.
 */
export type EmitterEventGame =
	| EmitterEventBoard
	| EmitterEventSound
	| EmitterEventPowerAnnounce
	| EmitterEventWinAmount
	| EmitterEventWinOutline
	| EmitterEventWinEquation
	| EmitterEventWinTier
	| EmitterEventTierBanner
	| EmitterEventBonusTransition
	| EmitterEventBonusIntro
	| EmitterEventBonusOutro
	| EmitterEventFaceAFaceBanner
	| EmitterEventVfx;
