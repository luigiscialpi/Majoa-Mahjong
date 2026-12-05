import type { SoundKey } from './soundAssets';
import type { HapticType, SoundService } from './soundService';

/** Un servizio audio finto per i test: registra suoni e vibrazioni invece di riprodurli. */
export function createFakeSoundService() {
  const played: SoundKey[] = [];
  const matches: number[] = [];
  const haptics: HapticType[] = [];

  const service: SoundService = {
    play: (k) => played.push(k),
    playMatch: (step) => {
      matches.push(step);
      played.push(`match_${Math.min(step, 7)}` as SoundKey);
    },
    playStar: () => {},
    playBoom: () => {},
    haptic: (h) => haptics.push(h),
    setSoundEnabled: () => {},
    setHapticsEnabled: () => {},
    isSoundEnabled: () => true,
    isHapticsEnabled: () => true,
    setVolume: () => {},
    getVolume: () => 1,
    dispose: () => {},
  };

  return { service, played, matches, haptics };
}
