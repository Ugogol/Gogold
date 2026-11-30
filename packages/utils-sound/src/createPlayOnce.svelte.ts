import type { Howl } from 'howler';

import type { PlayOptions, GetSound, GetSoundMap } from './types';

export function createPlayOnce<TSoundName extends string>(options: {
	howl: Howl;
	newSound: (value: TSoundName) => GetSound<TSoundName>;
	getSoundMap: () => GetSoundMap<TSoundName>;
	initSoundVolume: (soundName: TSoundName) => void;
}) {
	type Sound = GetSound<TSoundName>;

	const playOnce = (sound: Sound) => {
		const soundId = options.howl.play(sound.soundName);
		options.getSoundMap()[sound.soundName] = {
			...sound,
			soundId,
			soundState: 'playing',
		};

		options.initSoundVolume(sound.soundName);

		// [DIVERGENCE GOGOLD] `once(…, soundId)` au lieu de `on` : chaque son joué
		// ajoutait un écouteur `end` jamais retiré sur le Howl partagé. Ils
		// s'accumulaient sur toute la session (des milliers) et tous étaient
		// rappelés à chaque fin de son, boucles de musique comprises.
		options.howl.once(
			'end',
			() => {
				options.howl.stop(soundId);
				// Le son a pu être relancé entre-temps (`forcePlay`) : ne l'oublier
				// que s'il s'agit encore de celui-ci.
				if (options.getSoundMap()[sound.soundName]?.soundId === soundId) {
					delete options.getSoundMap()[sound.soundName];
				}
			},
			soundId,
		);
	};

	const soundPlayMap = {
		new: (sound: Sound) => playOnce(sound),
		paused: (sound: Sound) => playOnce(sound),
		playing: (sound: Sound, options: { forcePlay?: boolean }) => {
			if (options.forcePlay) playOnce(sound);
		},
	};

	const play = (playOptions: PlayOptions<TSoundName> & { forcePlay?: boolean }) => {
		const existingSound = options.getSoundMap()[playOptions.name];
		const sound = existingSound ?? options.newSound(playOptions.name);
		soundPlayMap[sound.soundState](sound, { forcePlay: playOptions.forcePlay });
	};

	return {
		play,
	};
}
