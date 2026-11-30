import type { EmitterEventBoard } from '../components/Board.svelte';
import type { EmitterEventTumbleBoard } from '../components/TumbleBoard.svelte';
import type { EmitterEventWildFlight } from '../components/WildFlight.svelte';
import type { EmitterEventMultiplierGrid } from '../components/MultiplierGrid.svelte';
import type { EmitterEventFreeSpinCounter } from '../components/FreeSpinCounter.svelte';
import type { EmitterEventFreeSpinBanner } from '../components/FreeSpinBanner.svelte';
import type { EmitterEventFeatureFx } from '../components/FeatureFx.svelte';
import type { EmitterEventWinFrames } from '../components/WinFrames.svelte';
import type { EmitterEventWinPanel } from '../components/WinPanel.svelte';
import type { EmitterEventSound } from '../components/Sound.svelte';
import type { EmitterEventWildTension } from '../components/WildTension.svelte';
import type { EmitterEventBonusTransition } from '../components/BonusTransition.svelte';
import type { EmitterEventConnectionWinText } from '../components/ConnectionWinText.svelte';
import type { EmitterEventChargeMeter } from '../components/ChargeMeter.svelte';

export type EmitterEventGame =
	| EmitterEventBoard
	| EmitterEventTumbleBoard
	| EmitterEventWildFlight
	| EmitterEventMultiplierGrid
	| EmitterEventFreeSpinCounter
	| EmitterEventFreeSpinBanner
	| EmitterEventFeatureFx
	| EmitterEventWinFrames
	| EmitterEventWinPanel
	| EmitterEventSound
	| EmitterEventWildTension
	| EmitterEventBonusTransition
	| EmitterEventConnectionWinText
	| EmitterEventChargeMeter
;
