// Optional bridge to the audio-v1 director, after the host unlocks audio.
// Native Spine events are the clock; do not also schedule the attack recipe.
export function createMotionAudio(audio){
  const plant={attack_start:'vorax_inhale',attack_peak:'vorax_bite',gulp:'vorax_gulp',return_to_idle:'vorax_settle'};
  function onPlantEvent(event){if(plant[event])audio.play(plant[event]);}
  function onSymbolEvent(id,event){if(event==='contact')audio.land(id);}
  function onWinEvent(event){
    if(event==='win_count_stop'){audio.stop('win_count_loop');return;}
    if(event==='stop_presentation'){audio.stopPresentation();return;}
    if(event==='win_count_finish')audio.stop('win_count_loop');
    if(['win_count_loop','win_count_finish','bonus_entry','win_small','win_medium','win_big','win_epic','win_max'].includes(event))audio.play(event);
  }
  return {onPlantEvent,onSymbolEvent,onWinEvent};
}
