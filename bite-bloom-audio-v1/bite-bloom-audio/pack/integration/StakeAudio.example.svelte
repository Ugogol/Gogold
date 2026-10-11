<!-- Example to adapt and typecheck in the existing Stake SDK game repository. -->
<script lang="ts">
  import { createSound } from 'utils-sound';
  import { getContextApp } from 'pixi-svelte';
  import type { SoundName } from './audio-names';
  import { createAudioDirector } from './audio-director';
  import manifest from '../metadata/audio-manifest.json';

  const { stateApp } = getContextApp();
  const sound = createSound<SoundName>();
  const audio = createAudioDirector(sound, manifest);
  sound.volumeEffect();
  sound.enableEffect();

  $effect(() => {
    if (!stateApp.loaded) return;
    const { destroy } = sound.load(stateApp.loadedAssets['sounds']);
    return () => { audio.destroy(); destroy(); };
  });

  // Call only after a player interaction unlocks audio in the existing game:
  // audio.setMode('base');
  // audio.play('spin_start'); audio.play('spin_loop');
  // audio.stop('spin_loop'); audio.land('orchid');
  // audio.onSpine('attack_peak');
  // audio.stopPresentation(); // skip/cancel/unmount
  // Use native animation events OR schedule(recipe), never both.
</script>
