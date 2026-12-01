<!-- Example to typecheck in the target Stake SDK repository, not a new game shell. -->
<script lang="ts">
  import { SpineProvider, SpineTrack } from 'pixi-svelte';
  let { x = 800, y = 700, width = 390, attacking = false } = $props<{
    x?: number; y?: number; width?: number; attacking?: boolean;
  }>();
</script>

<SpineProvider key="voraxSpine" {x} {y} {width}>
  <SpineTrack trackIndex={0} animationName={attacking ? 'vorax_attack' : 'vorax_idle'} loop={!attacking} />
</SpineProvider>

<!-- Set attacking=false on completion. Map attack_peak to the supplied target effect.
     This example does not implement arbitrary mouth targeting or payout calculations. -->
