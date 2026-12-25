import { audioService } from './audio-service';
import { setupAudioContextMock } from '../test-helpers/audio-mock';

// AudioContext のモック（共通ヘルパー使用）
beforeAll(() => {
  setupAudioContextMock();
});

beforeEach(() => {
  // 各テストの前にAudioServiceの状態をリセット
  audioService.ctx = null;
  audioService.bgmOsc = null;
  audioService.bgmGain = null;
  audioService.bgmOsc2 = null;
  audioService.bgmGain2 = null;
  audioService.bgmLfo = null;
  audioService.bgmRunning = false;
});

describe('labyrinth-of-shadows/audio', () => {
  describe('play', () => {
    test('効果音を再生する', () => {
      audioService.play('footstep', 0.3);
      expect(audioService.ctx).not.toBeNull();
    });

    test('異なる効果音タイプで再生できる', () => {
      audioService.play('key', 0.45);
      audioService.play('hurt', 0.5);
      audioService.play('heal', 0.4);
      expect(audioService.ctx).not.toBeNull();
    });
  });

  describe('playSpatial', () => {
    test('空間音響付きで再生する', () => {
      audioService.playSpatial('enemy', 0.3, -0.5);
      expect(audioService.ctx).not.toBeNull();
    });
  });

  describe('一覧へ戻ってから入り直した時', () => {
    /** 一覧へ戻ると、共通側が全ゲームの音を suspend する */
    const suspend = () => {
      const resume = jest.fn(() => Promise.resolve());
      audioService.ctx = Object.assign(audioService.ensureCtx(), { state: 'suspended', resume });
      return resume;
    };

    test.each([
      ['効果音', () => audioService.play('key')],
      ['空間音響の効果音', () => audioService.playSpatial('enemy', 0.3, 0.5)],
      ['BGM', () => audioService.startBGM()],
    ])('%sを鳴らすと、止まっていた音が再開する', (_, sound) => {
      const resume = suspend();
      sound();
      expect(resume).toHaveBeenCalled();
    });

    test('動いている間は再開を呼ばない', () => {
      const resume = suspend();
      Object.assign(audioService.ensureCtx(), { state: 'running' });
      resume.mockClear();
      audioService.play('key');
      expect(resume).not.toHaveBeenCalled();
    });
  });

  describe('BGM', () => {
    test('BGMを開始できる', () => {
      audioService.startBGM();
      expect(audioService.bgmRunning).toBe(true);
    });

    test('BGMを停止できる', () => {
      audioService.startBGM();
      audioService.stopBGM();
      expect(audioService.bgmRunning).toBe(false);
      expect(audioService.bgmOsc).toBeNull();
    });

    test('二重開始を防止する', () => {
      audioService.startBGM();
      const osc = audioService.bgmOsc;
      audioService.startBGM();
      expect(audioService.bgmOsc).toBe(osc);
    });

    test('BGMが鳴っていないときに危険度を更新しても何も始まらない', () => {
      audioService.updateBGM(0.5);
      expect(audioService.bgmRunning).toBe(false);
      expect(audioService.bgmOsc).toBeNull();
    });

    test('BGMの危険度を更新できる', () => {
      audioService.startBGM();
      // エラーなく実行されることを確認
      audioService.updateBGM(0.5);
      audioService.updateBGM(0);
      audioService.updateBGM(1);
      expect(audioService.bgmRunning).toBe(true);
    });
  });
});
