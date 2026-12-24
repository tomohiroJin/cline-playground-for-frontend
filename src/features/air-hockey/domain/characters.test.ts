/**
 * Phase 2: キャラクター基盤のテスト
 * US-2.1（CPUキャラクター）、US-2.7（キャラクターアイコン）に対応
 */
import {
  PLAYER_CHARACTER,
  FREE_BATTLE_CHARACTERS,
  STORY_CHARACTERS,
  getCharacterByDifficulty,
  findCharacterById,
  getAllCharacters,
  getBattleCharacters,
} from './characters';
import type { Character, CharacterReaction } from './types';
import { BACKGROUND_MAP } from './characters';
import type { Difficulty } from './types';
import * as fs from 'fs';
import * as path from 'path';

// アセットディレクトリのルートパス
const ASSETS_DIR = path.resolve(__dirname, '../../../../public/assets');

// 全キャラクターを配列化
const ALL_CHARACTERS = [
  PLAYER_CHARACTER,
  ...Object.values(FREE_BATTLE_CHARACTERS),
  ...Object.values(STORY_CHARACTERS),
];

// 期待するキャラクター ID 一覧（8名）
const EXPECTED_CHARACTER_IDS = [
  'player', 'rookie', 'regular', 'ace',
  'hiro', 'misaki', 'takuma', 'yuu',
];

// キャラ名一覧（ファイル名用）
const CHARACTER_NAMES = [
  'akira', 'hiro', 'misaki', 'takuma',
  'yuu', 'rookie', 'regular', 'ace',
];

describe('キャラクター基盤', () => {
  // ── P2-01: キャラクター型定義 ──────────────────────
  describe('Character 型定義', () => {
    it('Character 型が必要なフィールドを持つ', () => {
      const character: Character = {
        id: 'test',
        name: 'テスト',
        icon: '/assets/characters/test.png',
        color: '#ff0000',
        reactions: {
          onScore: ['得点！'],
          onConcede: ['失点…'],
          onWin: ['勝利！'],
          onLose: ['敗北…'],
        },
      };
      expect(character.id).toBe('test');
      expect(character.name).toBe('テスト');
      expect(character.icon).toBe('/assets/characters/test.png');
      expect(character.color).toBe('#ff0000');
      expect(character.reactions.onScore).toHaveLength(1);
    });

    it('CharacterReaction 型が4種類のリアクションを持つ', () => {
      const reactions: CharacterReaction = {
        onScore: ['a', 'b'],
        onConcede: ['c'],
        onWin: ['d'],
        onLose: ['e'],
      };
      expect(reactions.onScore).toHaveLength(2);
      expect(reactions.onConcede).toHaveLength(1);
      expect(reactions.onWin).toHaveLength(1);
      expect(reactions.onLose).toHaveLength(1);
    });
  });

  // ── P2-02: キャラクターデータ定義 ─────────────────
  describe('キャラクターデータ定義', () => {
    describe('主人公キャラクター', () => {
      it('PLAYER_CHARACTER が定義されている', () => {
        expect(PLAYER_CHARACTER).toBeDefined();
        expect(PLAYER_CHARACTER.id).toBe('player');
        expect(PLAYER_CHARACTER.name).toBe('アキラ');
      });

      it('主人公のリアクションに空配列がない', () => {
        const { reactions } = PLAYER_CHARACTER;
        expect(reactions.onScore.length).toBeGreaterThan(0);
        expect(reactions.onConcede.length).toBeGreaterThan(0);
        expect(reactions.onWin.length).toBeGreaterThan(0);
        expect(reactions.onLose.length).toBeGreaterThan(0);
      });
    });

    describe('フリー対戦用キャラクター', () => {
      it('easy, normal, hard の3キャラが定義されている', () => {
        expect(FREE_BATTLE_CHARACTERS.easy).toBeDefined();
        expect(FREE_BATTLE_CHARACTERS.normal).toBeDefined();
        expect(FREE_BATTLE_CHARACTERS.hard).toBeDefined();
      });

      it.each(['easy', 'normal', 'hard'] as const)(
        '%s キャラのリアクションに空配列がない',
        (difficulty) => {
          const char = FREE_BATTLE_CHARACTERS[difficulty];
          expect(char.reactions.onScore.length).toBeGreaterThan(0);
          expect(char.reactions.onConcede.length).toBeGreaterThan(0);
          expect(char.reactions.onWin.length).toBeGreaterThan(0);
          expect(char.reactions.onLose.length).toBeGreaterThan(0);
        }
      );

      it('各キャラに一意の ID がある', () => {
        const ids = Object.values(FREE_BATTLE_CHARACTERS).map(c => c.id);
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
      });

      it('各キャラに名前とアイコンパスがある', () => {
        Object.values(FREE_BATTLE_CHARACTERS).forEach(char => {
          expect(char.name).toBeTruthy();
          expect(char.icon).toMatch(/^\/assets\/characters\/.+\.png$/);
          expect(char.color).toMatch(/^#[0-9a-fA-F]{6}$/);
        });
      });
    });

    describe('ストーリー用キャラクター', () => {
      it('hiro, misaki, takuma の3キャラが定義されている', () => {
        expect(STORY_CHARACTERS.hiro).toBeDefined();
        expect(STORY_CHARACTERS.misaki).toBeDefined();
        expect(STORY_CHARACTERS.takuma).toBeDefined();
      });

      it.each(['hiro', 'misaki', 'takuma'] as const)(
        '%s キャラのリアクションに空配列がない',
        (charId) => {
          const char = STORY_CHARACTERS[charId];
          expect(char.reactions.onScore.length).toBeGreaterThan(0);
          expect(char.reactions.onConcede.length).toBeGreaterThan(0);
          expect(char.reactions.onWin.length).toBeGreaterThan(0);
          expect(char.reactions.onLose.length).toBeGreaterThan(0);
        }
      );

      it('各キャラに一意の ID がある', () => {
        const ids = Object.values(STORY_CHARACTERS).map(c => c.id);
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
      });
    });
  });

  // ── キャラクター取得ヘルパー ──────────────────────
  describe('getCharacterByDifficulty', () => {
    it('easy で ソウタ を返す', () => {
      const char = getCharacterByDifficulty('easy');
      expect(char.name).toBe('ソウタ');
    });

    it('normal で ケンジ を返す', () => {
      const char = getCharacterByDifficulty('normal');
      expect(char.name).toBe('ケンジ');
    });

    it('hard で レン を返す', () => {
      const char = getCharacterByDifficulty('hard');
      expect(char.name).toBe('レン');
    });
  });

  // ── キャラクター検索 ───────────────────────────────
  describe('findCharacterById', () => {
    it('主人公を ID で検索できる', () => {
      const char = findCharacterById('player');
      expect(char?.name).toBe('アキラ');
    });

    it('ストーリーキャラを ID で検索できる', () => {
      expect(findCharacterById('hiro')?.name).toBe('ヒロ');
      expect(findCharacterById('misaki')?.name).toBe('ミサキ');
      expect(findCharacterById('takuma')?.name).toBe('タクマ');
    });

    it('フリー対戦キャラを ID で検索できる', () => {
      expect(findCharacterById('rookie')?.name).toBe('ソウタ');
    });

    it('存在しない ID は undefined を返す', () => {
      expect(findCharacterById('nonexistent')).toBeUndefined();
    });
  });

  // ── 全キャラの ID 一意性 ──────────────────────────
  describe('全キャラクターの整合性', () => {
    it('全キャラの ID がグローバルに一意である', () => {
      const allCharacters: Character[] = [
        PLAYER_CHARACTER,
        ...Object.values(FREE_BATTLE_CHARACTERS),
        ...Object.values(STORY_CHARACTERS),
      ];
      const ids = allCharacters.map(c => c.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });
  });

  describe('getAllCharacters', () => {
    it('全キャラクター（主人公 + ストーリー + フリー対戦）を返す', () => {
      const all = getAllCharacters();

      // 主人公 1 + ストーリー 7 + フリー対戦 3 = 11
      expect(all.length).toBe(11);
    });

    it('主人公（アキラ）が含まれる', () => {
      const all = getAllCharacters();
      expect(all.find(c => c.id === 'player')).toBeDefined();
    });

    it('ストーリーキャラクターが含まれる', () => {
      const all = getAllCharacters();
      expect(all.find(c => c.id === 'hiro')).toBeDefined();
      expect(all.find(c => c.id === 'misaki')).toBeDefined();
      expect(all.find(c => c.id === 'takuma')).toBeDefined();
      expect(all.find(c => c.id === 'yuu')).toBeDefined();
    });

    it('フリー対戦キャラクターが含まれる', () => {
      const all = getAllCharacters();
      expect(all.find(c => c.id === 'rookie')).toBeDefined();
      expect(all.find(c => c.id === 'regular')).toBeDefined();
      expect(all.find(c => c.id === 'ace')).toBeDefined();
    });

    it('重複がない', () => {
      const all = getAllCharacters();
      const ids = all.map(c => c.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('getBattleCharacters', () => {
    it('主人公 + フリー対戦キャラ（4名）を返す', () => {
      const chars = getBattleCharacters();
      expect(chars.length).toBe(4);
    });

    it('主人公（アキラ）が含まれる', () => {
      const chars = getBattleCharacters();
      expect(chars[0].id).toBe('player');
    });

    it('フリー対戦キャラ（ソウタ/ケンジ/レン）が含まれる', () => {
      const chars = getBattleCharacters();
      const ids = chars.map(c => c.id);
      expect(ids).toContain('rookie');
      expect(ids).toContain('regular');
      expect(ids).toContain('ace');
    });

    it('ストーリーキャラクターは含まれない', () => {
      const chars = getBattleCharacters();
      const ids = chars.map(c => c.id);
      expect(ids).not.toContain('hiro');
      expect(ids).not.toContain('misaki');
      expect(ids).not.toContain('takuma');
      expect(ids).not.toContain('yuu');
    });
  });
});

describe('PortraitSet 型', () => {
  it('Character に portrait フィールドが存在する', () => {
    // portrait はオプショナルなので、定義されているキャラで確認
    const akira = PLAYER_CHARACTER;
    expect(akira.portrait).toBeDefined();
    expect(akira.portrait?.normal).toMatch(/\.png$/);
    expect(akira.portrait?.happy).toMatch(/\.png$/);
  });
});

describe('キャラクターデータ更新', () => {
  describe('フリー対戦キャラのカラー更新', () => {
    it('rookie（ソウタ）のカラーが #27ae60 である', () => {
      expect(FREE_BATTLE_CHARACTERS.easy.color).toBe('#27ae60');
    });

    it('regular（ケンジ）のカラーが #5d8aa8 である', () => {
      expect(FREE_BATTLE_CHARACTERS.normal.color).toBe('#5d8aa8');
    });

    it('ace（レン）のカラーが #7eb8da である', () => {
      expect(FREE_BATTLE_CHARACTERS.hard.color).toBe('#7eb8da');
    });
  });

  describe('全キャラクターに portrait が設定されている', () => {
    it('主人公（アキラ）に portrait がある', () => {
      expect(PLAYER_CHARACTER.portrait).toBeDefined();
      expect(PLAYER_CHARACTER.portrait?.normal).toBe('/assets/portraits/akira-normal.png');
      expect(PLAYER_CHARACTER.portrait?.happy).toBe('/assets/portraits/akira-happy.png');
    });

    it.each(['easy', 'normal', 'hard'] as const)(
      'フリー対戦 %s キャラに portrait がある',
      (difficulty) => {
        const char = FREE_BATTLE_CHARACTERS[difficulty];
        expect(char.portrait).toBeDefined();
        expect(char.portrait?.normal).toMatch(/^\/assets\/portraits\/.+-normal\.png$/);
        expect(char.portrait?.happy).toMatch(/^\/assets\/portraits\/.+-happy\.png$/);
      }
    );

    it.each(['hiro', 'misaki', 'takuma', 'yuu', 'kanata', 'riku', 'shion'] as const)(
      'ストーリーキャラ %s に portrait がある',
      (charId) => {
        const char = STORY_CHARACTERS[charId];
        expect(char.portrait).toBeDefined();
        expect(char.portrait?.normal).toMatch(/^\/assets\/portraits\/.+-normal\.png$/);
        expect(char.portrait?.happy).toMatch(/^\/assets\/portraits\/.+-happy\.png$/);
      }
    );
  });

  describe('ユウ（yuu）の追加', () => {
    it('STORY_CHARACTERS にユウが存在する', () => {
      expect(STORY_CHARACTERS.yuu).toBeDefined();
    });

    it('ユウの基本情報が正しい', () => {
      const yuu = STORY_CHARACTERS.yuu;
      expect(yuu.id).toBe('yuu');
      expect(yuu.name).toBe('ユウ');
      expect(yuu.icon).toBe('/assets/characters/yuu.png');
      expect(yuu.color).toBe('#2ecc71');
    });

    it('ユウのリアクションに空配列がない', () => {
      const { reactions } = STORY_CHARACTERS.yuu;
      expect(reactions.onScore.length).toBeGreaterThan(0);
      expect(reactions.onConcede.length).toBeGreaterThan(0);
      expect(reactions.onWin.length).toBeGreaterThan(0);
      expect(reactions.onLose.length).toBeGreaterThan(0);
    });

    it('ユウの portrait が正しいパスを持つ', () => {
      const yuu = STORY_CHARACTERS.yuu;
      expect(yuu.portrait?.normal).toBe('/assets/portraits/yuu-normal.png');
      expect(yuu.portrait?.happy).toBe('/assets/portraits/yuu-happy.png');
    });

    it('findCharacterById でユウを検索できる', () => {
      const char = findCharacterById('yuu');
      expect(char?.name).toBe('ユウ');
    });
  });

  describe('BACKGROUND_MAP', () => {
    it('BACKGROUND_MAP が定義されている', () => {
      expect(BACKGROUND_MAP).toBeDefined();
    });

    it('4つの背景がマッピングされている', () => {
      expect(Object.keys(BACKGROUND_MAP)).toHaveLength(4);
    });

    it('各背景IDが正しいパスにマッピングされている', () => {
      expect(BACKGROUND_MAP['bg-clubroom']).toBe('/assets/backgrounds/bg-clubroom.webp');
      expect(BACKGROUND_MAP['bg-gym']).toBe('/assets/backgrounds/bg-gym.webp');
      expect(BACKGROUND_MAP['bg-school-gate']).toBe('/assets/backgrounds/bg-school-gate.webp');
      expect(BACKGROUND_MAP['bg-tournament']).toBe('/assets/backgrounds/bg-tournament.webp');
    });
  });

  describe('全キャラの ID 一意性（yuu追加後）', () => {
    it('全キャラの ID がグローバルに一意である', () => {
      const allCharacters: Character[] = [
        PLAYER_CHARACTER,
        ...Object.values(FREE_BATTLE_CHARACTERS),
        ...Object.values(STORY_CHARACTERS),
      ];
      const ids = allCharacters.map(c => c.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });
  });
});

describe('キャラクターリアクション', () => {
  it('全キャラクターに空でない得点時リアクションがある', () => {
    const allChars = [
      PLAYER_CHARACTER,
      ...Object.values(STORY_CHARACTERS),
      ...Object.values(FREE_BATTLE_CHARACTERS),
    ];

    for (const char of allChars) {
      expect(char.reactions.onScore.length).toBeGreaterThan(0);
      for (const reaction of char.reactions.onScore) {
        expect(reaction.length).toBeGreaterThan(0);
      }
    }
  });

  it('プレイヤーキャラが findCharacterById で見つかる', () => {
    const found = findCharacterById('player');
    expect(found).toBeDefined();
    expect(found?.name).toBe('アキラ');
  });

  it('全ストーリーキャラが findCharacterById で見つかる', () => {
    for (const char of Object.values(STORY_CHARACTERS)) {
      const found = findCharacterById(char.id);
      expect(found).toBeDefined();
      expect(found?.name).toBe(char.name);
    }
  });
});

describe('難易度別のキャラクター', () => {
  it('各難易度のキャラクターが取得できる', () => {
    const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];

    for (const diff of difficulties) {
      const char = getCharacterByDifficulty(diff);
      expect(char).toBeDefined();
      expect(char.name).toBeTruthy();
    }
  });
});

describe('画像アセット準備', () => {
  // ── アイコン（128x128）──────────────────────────────
  describe('アイコン画像（characters/*.png）', () => {
    it.each(CHARACTER_NAMES)(
      'アイコン %s.png が存在する',
      (name) => {
        const filePath = path.join(ASSETS_DIR, 'characters', `${name}.png`);
        expect(fs.existsSync(filePath)).toBe(true);
      }
    );

    it.each(ALL_CHARACTERS.map(c => [c.id, c.icon]))(
      'キャラ %s の icon パスが正しい形式を持つ',
      (_id, icon) => {
        expect(icon).toMatch(/^\/assets\/characters\/.+\.png$/);
      }
    );
  });

  // ── 立ち絵（512x1024）──────────────────────────────
  describe('立ち絵（portraits/*.png）', () => {
    const portraitFiles = CHARACTER_NAMES.flatMap(name =>
      ['normal', 'happy'].map(expr => `${name}-${expr}.png`)
    );

    it.each(portraitFiles)(
      '立ち絵 %s が存在する',
      (file) => {
        const filePath = path.join(ASSETS_DIR, 'portraits', file);
        expect(fs.existsSync(filePath)).toBe(true);
      }
    );

    it.each(ALL_CHARACTERS.map(c => [c.id, c]))(
      'キャラ %s の portrait パスが正しい形式を持つ',
      (_id, char) => {
        expect(char.portrait).toBeDefined();
        expect(char.portrait?.normal).toMatch(/^\/assets\/portraits\/.+-normal\.png$/);
        expect(char.portrait?.happy).toMatch(/^\/assets\/portraits\/.+-happy\.png$/);
      }
    );
  });

  // ── VS 画像（256x512）──────────────────────────────
  describe('VS 画像（vs/*.png）', () => {
    it.each(CHARACTER_NAMES)(
      'VS 画像 %s-vs.png が存在する',
      (name) => {
        const filePath = path.join(ASSETS_DIR, 'vs', `${name}-vs.png`);
        expect(fs.existsSync(filePath)).toBe(true);
      }
    );

    it.each(ALL_CHARACTERS.map(c => [c.id, c.vsImage]))(
      'キャラ %s の vsImage パスが正しい形式を持つ',
      (_id, vsImage) => {
        expect(vsImage).toBeDefined();
        expect(vsImage).toMatch(/^\/assets\/vs\/.+-vs\.png$/);
      }
    );

    it('ユウの VS 画像が設定されている', () => {
      const yuu = findCharacterById('yuu');
      expect(yuu).toBeDefined();
      expect(yuu?.vsImage).toBe('/assets/vs/yuu-vs.png');
    });
  });

  // ── 背景画像 ───────────────────────────────────────
  describe('背景画像（backgrounds/*.webp）', () => {
    it.each(['bg-clubroom.webp', 'bg-gym.webp', 'bg-school-gate.webp'])(
      '背景 %s が存在する',
      (file) => {
        const filePath = path.join(ASSETS_DIR, 'backgrounds', file);
        expect(fs.existsSync(filePath)).toBe(true);
      }
    );
  });

  // ── 全キャラクターの完全性 ──────────────────────────
  describe('全キャラクターアセットの完全性', () => {
    it.each(EXPECTED_CHARACTER_IDS)(
      'キャラ %s が定義されている',
      (id) => {
        expect(findCharacterById(id)).toBeDefined();
      }
    );

    it.each(EXPECTED_CHARACTER_IDS)(
      'キャラ %s に icon, portrait, vsImage が揃っている',
      (id) => {
        const char = findCharacterById(id);
        expect(char).toBeDefined();
        expect(char?.icon).toBeTruthy();
        expect(char?.portrait).toBeDefined();
        expect(char?.portrait?.normal).toBeTruthy();
        expect(char?.portrait?.happy).toBeTruthy();
        expect(char?.vsImage).toBeTruthy();
      }
    );
  });
});
