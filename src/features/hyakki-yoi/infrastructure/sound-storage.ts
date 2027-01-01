/**
 * 音の入・切の保存（localStorage）。保存キー hyakki-yoi:v1 の配下の sound に置く。
 * 進行（progress）とは別の項目にして、前の保存の進行に触れない。
 */
import { isObject, readRoot, writeRootEntry } from './storage-root';

/** 音を鳴らすか。保存が無ければ入（このサイトの、音のあるほかのゲームに合わせる） */
export const readSoundEnabled = (storage: Storage = window.localStorage): boolean => {
  const { sound } = readRoot(storage);
  return !(isObject(sound) && sound.enabled === false);
};

export const writeSoundEnabled = (enabled: boolean, storage: Storage = window.localStorage): void =>
  writeRootEntry(storage, 'sound', { enabled });
