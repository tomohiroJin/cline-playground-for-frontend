import { createWebAudioAdapter } from './web-audio-adapter';

/** ゲーム全体で共有する音声（WebAudioAdapter に委譲する） */
export const audio = createWebAudioAdapter();
