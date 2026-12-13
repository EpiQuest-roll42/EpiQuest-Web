const DICE_ANIMATION_KEY = 'lanterne.animationDes';

export interface DiceAnimationStorage {
  read(): boolean;
  write(enabled: boolean): void;
}

export function createDiceAnimationStorage(getStorage: () => Storage): DiceAnimationStorage {
  return {
    read() {
      try {
        return getStorage().getItem(DICE_ANIMATION_KEY) !== 'non';
      } catch {
        return true;
      }
    },
    write(enabled: boolean) {
      try {
        getStorage().setItem(DICE_ANIMATION_KEY, enabled ? 'oui' : 'non');
      } catch {
        // Storage is optional;
      }
    },
  };
}
