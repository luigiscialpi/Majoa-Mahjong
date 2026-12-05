import type { SoundKey } from './soundAssets';
import type { HapticType, SoundService } from './soundService';

/** Un servizio audio finto per i test: registra suoni e vibrazioni invece di riprodurli e ricorda se sono accesi (all'inizio sì). */
export function createFakeSoundService() {
  const played: SoundKey[] = [];
  const matches: number[] = [];
  const haptics: HapticType[] = [];
  let soundEnabled = true;
  let hapticsEnabled = true;

  const service: SoundService = {
    play: (k) => played.push(k),
    playMatch: (step) => {
      matches.push(step);
      played.push(`match_${Math.min(step, 7)}` as SoundKey);
    },
    playStar: () => {},
    playBoom: () => {},
    haptic: (h) => haptics.push(h),
    setSoundEnabled: (enabled) => {
      soundEnabled = enabled;
    },
    setHapticsEnabled: (enabled) => {
      hapticsEnabled = enabled;
    },
    isSoundEnabled: () => soundEnabled,
    isHapticsEnabled: () => hapticsEnabled,
    setVolume: () => {},
    getVolume: () => 1,
    dispose: () => {},
  };

  return { service, played, matches, haptics };
}
