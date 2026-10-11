from pathlib import Path
import json, csv, io, shutil, os

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / 'pack'
def write(path, data):
    data = data.encode() if isinstance(data, str) else data
    with open(path, 'wb') as f:
        f.write(data); f.flush(); os.fsync(f.fileno())
def dump(path, data):
    write(path, json.dumps(data, ensure_ascii=False, indent=2) + '\n')

m = json.loads((PACK/'metadata/audio-manifest.json').read_text())
# Three voices let inhale/lunge/bite and power layers overlap naturally.
for cue in m['cues'].values():
    if cue['bus'] in ['character','power']:cue['maxVoices']=3
m['symbolLanding'] = {
    'diamond':'land_premium', 'club':'land_seed', 'heart':'land_petal', 'spade':'land_seed',
    'seed':'land_seed', 'drop':'land_sap', 'berry':'land_sap', 'shell':'land_premium',
    'orchid':'land_petal', 'moth':'land_insect', 'combius':'land_combius',
    'beetle':'land_insect', 'pod':'land_seed', 'cocoon':'land_seed',
    'bloom':'land_petal', 'firefly':'land_insect', 'wild':'wild_appear'
}
# Only character-global events belong here. Symbol contact needs its own skin ID.
m['spineEvents'] = {'attack_peak':'vorax_bite', 'return_to_idle':'vorax_settle'}
def steps(*values):
    return [{'atMs':at, 'cue':cue} for at,cue in values]
m['recipes'] = {
    'cluster':steps((160,'cluster_win')),
    'cascade':steps((0,'symbol_clear'),(300,'cascade_swoosh'),(900,'cascade_settle')),
    'charge':steps((0,'bud_open')),
    'split':steps((0,'split_start'),(300,'split_pop'),(450,'wild_appear'),(750,'split_end')),
    'root':steps((0,'root_grow'),(600,'root_convert'),(1000,'root_end')),
    'rage':steps((0,'rage_start'),(100,'rage_voice'),(420,'rage_impact')),
    'bite':steps((0,'vorax_inhale'),(300,'vorax_lunge'),(720,'vorax_bite'),(950,'vorax_gulp'),(1550,'vorax_settle')),
    'bonus':steps((0,'bonus_entry')),
    'bonus-entry':steps((0,'bonus_entry')),
    'retrigger':steps((0,'bonus_retrigger')),
    'bonus-total':steps((0,'bonus_total')),
    'big-win':steps((0,'win_big')),
    'max-win':steps((0,'win_max')),
    'confirm':steps((0,'ui_open'))
}
m['timingModes']={'normal':1,'turbo':0.45,'instant':0}
m['sprite']['monoUpmix']='Same amplitude on left/right, preserving individual-file playback levels.'
dump(PACK/'metadata/audio-manifest.json',m)

triggers={
    'ui_hover':'Entrée du pointeur sur un bouton ; facultatif sur mobile.',
    'ui_click':'Validation du clic sur un contrôle standard.',
    'ui_toggle':'Changement de réglage, son ou vitesse.',
    'ui_open':'Ouverture aide, règles, mise, paramètres ou confirmation.',
    'ui_close':'Fermeture du panneau.',
    'ui_confirm':'Action confirmée après validation par le jeu.',
    'ui_cancel':'Annulation ou retour.',
    'ui_error':'Action indisponible ou erreur ; une seule fois par retour affiché.',
    'ui_bet_step':'Changement de mise confirmé.',
    'ui_autoplay':'Départ autoplay confirmé.',
    'ui_replay':'Départ replay.',
    'spin_start':'Départ du spin ; variante par spin.',
    'spin_loop':'Démarrage du mouvement de grille ; arrêter à la pose finale et au skip.',
    'spin_stop':'Début de la phase de décélération.',
    'spin_finish':'Grille entièrement posée, une fois.',
    'no_win':'Fin de résultat sans gain, facultatif ; ne pas superposer un jingle de gain.',
    'symbol_fall':'Une vague de symboles entre en chute ; éviter un son par cellule.',
    'land_seed':'Contact des symboles de matière graine, selon symbolLanding.',
    'land_petal':'Contact des symboles de matière pétale, selon symbolLanding.',
    'land_sap':'Contact des symboles de matière sève, selon symbolLanding.',
    'land_insect':'Contact des symboles insectes, selon symbolLanding.',
    'land_premium':'Contact de coquille ou gemme, selon symbolLanding.',
    'land_combius':'Contact du symbole Combius.',
    'cluster_win':'Pic visuel du cluster ; grouper les cellules en une vague.',
    'symbol_clear':'Début de la disparition des symboles ; une fois par vague.',
    'cascade_swoosh':'Début du mouvement de la cascade.',
    'cascade_settle':'Fin de la cascade ; une fois par vague.',
    'wild_appear':'Apparition d’un Wild fourni par le résultat ; grouper les créations simultanées.',
    'wild_hop':'Départ du déplacement d’un Wild.',
    'multiplier_place':'Placement d’un multiplicateur fourni par le jeu.',
    'multiplier_up':'Actualisation à la hausse d’un multiplicateur fourni par le jeu.',
    'multiplier_reset':'Réinitialisation visuelle du multiplicateur.',
    'bud_open':'Ouverture d’un bourgeon.',
    'charge_1':'Nouveau palier visuel de charge 1 fourni par le jeu.',
    'charge_2':'Nouveau palier visuel de charge 2 fourni par le jeu.',
    'charge_3':'Nouveau palier visuel de charge 3 fourni par le jeu.',
    'charge_4':'Nouveau palier visuel de charge 4 fourni par le jeu.',
    'charge_reset':'Remise à zéro visuelle de la charge.',
    'bloom_ready':'Annonce du bonus prêt.',
    'bonus_entry':'Ouverture du bonus ; puis setMode("bonus").',
    'bonus_spin':'Annonce d’un spin bonus ; éviter de doubler spin_start au même instant.',
    'bonus_retrigger':'Annonce de spins ajoutés au bonus, nombre fourni par le jeu.',
    'bonus_exit':'Sortie du bonus ; puis setMode("base").',
    'bonus_total':'Présentation du total bonus.',
    'win_small':'Gain palier petit fourni par le jeu ; jingle exclusif.',
    'win_medium':'Gain palier moyen fourni par le jeu ; jingle exclusif.',
    'win_big':'Gain palier grand fourni par le jeu ; jingle exclusif.',
    'win_epic':'Gain palier épique fourni par le jeu ; jingle exclusif.',
    'win_max':'Gain maximum confirmé par le jeu ; jingle exclusif.',
    'win_count_loop':'Début du compteur de gain ; arrêter à la fin ou au skip.',
    'win_count_finish':'Arrivée du compteur à sa valeur finale.',
    'rage_start':'Début de la préparation Rage.',
    'rage_voice':'Vocalisation Rage pendant la préparation.',
    'rage_impact':'Impact / secousse visuelle Rage.',
    'root_grow':'Départ de la traînée Racine.',
    'root_convert':'Conversion des cellules fournies, groupée par vague.',
    'root_end':'Fin de la présentation Racine.',
    'split_start':'Début de la préparation Split.',
    'split_pop':'Division / séparation visuelle.',
    'split_end':'Fin de la présentation Split.',
    'combius_idle':'Vocalisation idle facultative, espacée ; pas chaque boucle Spine.',
    'vorax_idle':'Vocalisation idle facultative, espacée ; pas chaque boucle Spine.',
    'vorax_wake':'Réveil visuel de Vorax.',
    'vorax_inhale':'Préparation / inspiration de Vorax.',
    'vorax_lunge':'Départ de l’attaque.',
    'vorax_bite':'Événement Spine attack_peak à 720 ms de vorax_attack en vitesse normale.',
    'vorax_gulp':'Déglutition après l’impact ; optionnelle selon la présentation.',
    'vorax_settle':'Événement Spine return_to_idle à 1550 ms en vitesse normale.',
    'vorax_multiplier':'Actualisation du multiplicateur de Vorax fourni par le jeu.',
    'music_base':'Mode base, après déverrouillage audio utilisateur.',
    'music_bonus':'Mode bonus, après transition visuelle.',
    'music_anticipation':'Mode anticipation, uniquement si le jeu prévoit cette présentation.',
    'ambience_base':'Ambiance du jardin en base / anticipation.',
    'ambience_bonus':'Ambiance du jardin pendant le bonus.'
}
assert set(triggers)==set(m['cues'])
events={
    'schema':'bite-bloom.audio-events/v1',
    'ownership':'Le jeu fournit événements, cellules, valeurs, paliers et modes. Aucun calcul de gain ici.',
    'triggers':triggers,
    'symbolContact':{'event':'contact','callback':'director.land(currentSkinId)', 'mapping':m['symbolLanding']},
    'symbolWin':{'event':'win_peak','timeNormalMs':160,'callback':'director.play("cluster_win")', 'scope':'Une fois par vague de cluster, pas par skeleton.'},
    'symbolClear':{'callback':'director.play("symbol_clear")','scope':'Au début de la disparition groupée ; cleared (300 ms) indique sa fin.'},
    'voraxSpine':m['spineEvents'],
    'recipes':m['recipes'],
    'charge':{'callback':'director.play("charge_" + suppliedStage)', 'allowedStages':[1,2,3,4], 'note':'La recette charge ne choisit aucun palier ; jouer une seule note finale si plusieurs paliers sont sautés.'},
    'winTier':{'allowedCues':['win_small','win_medium','win_big','win_epic','win_max'], 'note':'Seuils et sélection exclusivement fournis par la mécanique.'},
    'stopRules':{'spin_loop':'À la pose finale ou au skip.', 'win_count_loop':'À la fin du compteur ou au skip.', 'pendingPresentation':'stopPresentation() lors de remplacement, cancel ou skip.'},
    'timing':{'normal':1,'turbo':0.45,'instant':0,'music':'Conserver le BPM.', 'nativeEvents':'Préférer les événements natifs ; ne pas ajouter une recette programmée en parallèle.'},
    'coverage':{'cueFamilies':len(m['cues']),'physicalClips':len(m['files']),'symbolSkins':len(m['symbolLanding']),'allCueFamiliesDocumented':True},
    'limitations':['Les événements du backend final restent à brancher.', 'Les recettes audio sont des repères de présentation ; le compteur réel pilote ses boucles.', 'Le mix final et les codecs doivent être écoutés dans le vrai jeu sur les appareils cibles.']
}
dump(PACK/'metadata/events.json',events)
buf=io.StringIO(newline='');writer=csv.writer(buf)
writer.writerow(['id','family','label','group','duration_ms','channels','loop','gain','bus','trigger','wav','ogg','mp3'])
for cue,c in m['cues'].items():
    for name in c['variants']:
        f=m['files'][name]
        writer.writerow([name,cue,c['label'],c['group'],round(f['durationMs'],3),f['channels'],f['loop'],c['gain'],c['bus'],triggers[cue],f['paths']['wav'],f['paths']['ogg'],f['paths']['mp3']])
write(PACK/'metadata/audio-catalog.csv',buf.getvalue())
write(PACK/'listen/apercu.mp3',(ROOT.parent/'deliverables/bite-bloom-apercu-audio.mp3').read_bytes())

template='''<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bite Bloom — Écoute du pack audio</title>
<style>
:root{color-scheme:light;--ink:#233d39;--paper:#fff8f0;--mint:#d2e4d5;--coral:#ecad92;--line:#cad5c8}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:1180px;margin:auto;padding:28px}h1{font-size:clamp(30px,5vw,52px);line-height:1.1;margin:10px 0}h2{font-size:21px}
p{max-width:820px}.badge{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:4px 12px;font-size:13px;background:white}
.toolbar{background:var(--mint);border:1px solid var(--line);border-radius:18px;padding:18px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:22px 0}
label{display:grid;gap:5px}button,select,input{font:inherit;color:inherit}button,select,input[type=search]{border:1px solid #779487;border-radius:9px;padding:8px 12px;background:#fffdf8}
button{cursor:pointer}button:hover{background:#fbe0ce}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #6e8c73;outline-offset:2px}
.primary{background:var(--coral);font-weight:650}input[type=search]{min-width:230px;flex:1}.filters{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:18px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:14px}.card{background:white;border:1px solid var(--line);border-radius:16px;padding:18px}
.card h3{margin:8px 0 2px;font-size:19px}.meta{font-size:13px;color:#576b62}.id{font:12px/1.4 ui-monospace,monospace;word-break:break-word}
.actions{display:flex;align-items:center;gap:8px;margin:14px 0 5px;flex-wrap:wrap}.actions select{max-width:150px}.trigger{font-size:13px;min-height:40px;margin-top:10px}
#status{min-height:25px}audio{max-width:100%;width:560px}.note{font-size:14px}footer{margin-top:30px;padding-top:15px;border-top:1px solid var(--line);font-size:14px}
</style></head><body><main>
<span class="badge">BITE BLOOM · AUDIO V1</span><h1>Un jardin qui s’entend.</h1>
<p>Graines, pétales pincés, bulles de sève et créatures malicieuses. <strong>129 clips originaux</strong> : 122 effets et jingles, 3 musiques, 2 ambiances et 2 boucles d’action.</p>
<p class="note">Composition et synthèse procédurales originales. Cette page lit les exports MP3 locaux, sans installation. Les niveaux proposés sont des points de départ pour le mix dans le jeu.</p>
<h2>Aperçu composé · 36 secondes</h2><audio id="demo" controls preload="none" src="apercu.mp3"></audio>
<div class="toolbar">
<label>Volume d’écoute <input id="volume" type="range" min="0" max="1" step=".01" value=".7"></label>
<label><span>Niveaux</span><select id="mix"><option value="game">Gains conseillés du jeu</option><option value="raw">Exports sans atténuation</option></select></label>
<button id="stopall">Tout arrêter</button><span id="status" role="status" aria-live="polite">Prêt à écouter</span>
</div>
<div class="filters"><input id="search" type="search" placeholder="Rechercher un son, une action…" aria-label="Rechercher un son"><select id="group" aria-label="Catégorie"><option value="">Toutes les catégories</option></select></div>
<p id="count" class="meta"></p><section id="grid" class="grid" aria-label="Catalogue audio"></section>
<footer>Les boucles peuvent accompagner les effets : une musique, une ambiance et un effet à la fois sur cette page. Le jeu conserve ses contrôles de volume et ses limites de voix. WAV 48 kHz, OGG et MP3 sont déjà exportés. Consulter <a href="../README-CLAUDE.md">README-CLAUDE.md</a> et <a href="../metadata/events.json">events.json</a> pour l’intégration et la synchronisation.</footer>
</main><script>
const manifest=__MANIFEST__,triggers=__TRIGGERS__;
const grid=document.getElementById('grid'),group=document.getElementById('group'),search=document.getElementById('search'),status=document.getElementById('status'),volume=document.getElementById('volume'),mix=document.getElementById('mix'),demo=document.getElementById('demo');
const playing=new Map();
function setLevel(a,c){a.volume=Number(volume.value)*(mix.value==='game'?c.gain:1)}
function stopAll(){for(const {audio}of playing.values()){audio.pause();audio.currentTime=0}playing.clear();demo.pause();status.textContent='Lecture arrêtée';render()}
function slot(c){return c.player==='music'?'music':c.bus==='ambience'?'ambience':'effect'}
async function play(cue,id){
 const c=manifest.cues[cue],key=slot(c),previous=playing.get(key);
 if(previous){previous.audio.pause();playing.delete(key);if(previous.id===id&&c.player!=='once'){render();status.textContent='Boucle arrêtée';return}}
 demo.pause();const a=new Audio('../'+manifest.files[id].paths.mp3);a.loop=manifest.files[id].loop;setLevel(a,c);playing.set(key,{audio:a,cue,id});
 a.onended=()=>{if(playing.get(key)?.audio===a){playing.delete(key);render()}};
 a.onerror=()=>{if(playing.get(key)?.audio===a)playing.delete(key);status.textContent='Fichier indisponible : conserver les dossiers du pack ensemble.';render()};
 try{await a.play();if(playing.get(key)?.audio===a){status.textContent='Lecture : '+c.label;render()}}catch(e){playing.delete(key);status.textContent='Lecture bloquée. Cliquer de nouveau sur Écouter.';render()}
}
const groups=[...new Set(Object.values(manifest.cues).map(c=>c.group))];for(const g of groups){const o=document.createElement('option');o.value=g;o.textContent=g;group.append(o)}
const selected=new Map();function render(){grid.replaceChildren();let n=0;const q=search.value.toLocaleLowerCase('fr');
 for(const [cue,c]of Object.entries(manifest.cues)){
 if(group.value&&c.group!==group.value)continue;if(q&&!(cue+' '+c.label+' '+triggers[cue]).toLocaleLowerCase('fr').includes(q))continue;n++;
 const card=document.createElement('article');card.className='card';
 const badge=document.createElement('span');badge.className='meta';badge.textContent=c.group;card.append(badge);
 const title=document.createElement('h3');title.textContent=c.label;card.append(title);
 const code=document.createElement('div');code.className='id';code.textContent=cue;card.append(code);
 const actions=document.createElement('div');actions.className='actions';let id=selected.get(cue)||c.variants[0];
 if(c.variants.length>1){const select=document.createElement('select');select.setAttribute('aria-label','Variante de '+c.label);c.variants.forEach((v,i)=>{const o=document.createElement('option');o.value=v;o.textContent='Variante '+(i+1);select.append(o)});select.value=id;select.onchange=()=>{selected.set(cue,select.value);render()};actions.append(select)}
 const button=document.createElement('button');button.className='primary';const p=playing.get(slot(c));button.textContent=p?.id===id&&c.player!=='once'?'Arrêter la boucle':'Écouter';button.onclick=()=>play(cue,id);actions.append(button);card.append(actions);
 const info=document.createElement('div');info.className='meta';const f=manifest.files[id];info.textContent=(f.durationMs/1000).toFixed(2)+' s · '+(f.channels===2?'stéréo':'mono')+(f.loop?' · boucle':'')+(f.bpm?' · '+f.bpm+' BPM':'');card.append(info);
 const trigger=document.createElement('p');trigger.className='trigger';trigger.textContent=triggers[cue];card.append(trigger);grid.append(card);
 }document.getElementById('count').textContent=n+' familles affichées · '+Object.keys(manifest.files).length+' fichiers dans le pack';
}
group.onchange=render;search.oninput=render;document.getElementById('stopall').onclick=stopAll;
function levels(){for(const {audio,cue}of playing.values())setLevel(audio,manifest.cues[cue]);demo.volume=Number(volume.value)}volume.oninput=levels;mix.onchange=levels;
demo.onplay=()=>{for(const {audio}of playing.values())audio.pause();playing.clear();render();status.textContent='Lecture : aperçu composé'};
window.addEventListener('pagehide',()=>{for(const {audio}of playing.values())audio.pause();demo.pause()});levels();render();
</script></body></html>'''
html=template.replace('__MANIFEST__',json.dumps(m,ensure_ascii=False).replace('</','<\\/')).replace('__TRIGGERS__',json.dumps(triggers,ensure_ascii=False).replace('</','<\\/'))
write(PACK/'listen/index.html',html)
print(json.dumps({'families':len(m['cues']),'files':len(m['files']),'skins':len(m['symbolLanding']),'recipes':len(m['recipes']),'listenHtmlBytes':len(html.encode())}))
