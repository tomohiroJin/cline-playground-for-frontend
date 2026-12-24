/**
 * canvas-fonts のテスト
 * - フォント指定に DOM と統一する Inter / Noto Sans JP を含むこと
 * - 絵文字フォールバック（Segoe UI Emoji / Apple Color Emoji）を含むこと
 * - Arial ハードコードを廃止すること
 */
import { CANVAS_FONTS, FONT_STACK_BODY, FONT_STACK_HEADING } from './canvas-fonts';

describe('CANVAS_FONTS', () => {
  const allFontValues = (): string[] => {
    // debugInfo は PerfProbe 等のデバッグ用にモノスペース固定（Gemini M2-M4 レビュー反映）
    // 本文・見出しフォントとは別系統なので汎用チェックから除外
    const exclude = new Set<keyof typeof CANVAS_FONTS>(['debugInfo']);
    const values: string[] = [];
    for (const [k, v] of Object.entries(CANVAS_FONTS) as [keyof typeof CANVAS_FONTS, string][]) {
      if (exclude.has(k)) continue;
      values.push(v);
    }
    // renderer.ts がスケールに合わせて組み立てるときの元
    values.push(FONT_STACK_BODY, FONT_STACK_HEADING);
    return values;
  };

  describe('フォント仕様', () => {
    it('全フォント指定に Inter が含まれる', () => {
      for (const f of allFontValues()) {
        expect(f).toContain("'Inter'");
      }
    });

    it('全フォント指定に Noto Sans JP が含まれる（日本語フォールバック）', () => {
      for (const f of allFontValues()) {
        expect(f).toContain("'Noto Sans JP'");
      }
    });

    it('絵文字フォールバック（Segoe UI Emoji / Apple Color Emoji）を含む', () => {
      for (const f of allFontValues()) {
        expect(f).toContain("'Segoe UI Emoji'");
        expect(f).toContain("'Apple Color Emoji'");
      }
    });

    it('Arial ハードコードは存在しない', () => {
      for (const f of allFontValues()) {
        expect(f).not.toMatch(/\bArial\b/);
      }
    });
  });

  describe('要素別フォント', () => {
    it('見出しは Orbitron を先頭に置く', () => {
      expect(FONT_STACK_HEADING).toMatch(/^'Orbitron'/);
    });

    it('debugInfo はモノスペース（PerfProbe 用）', () => {
      expect(CANVAS_FONTS.debugInfo).toContain('monospace');
      expect(CANVAS_FONTS.debugInfo).toContain('JetBrains Mono');
    });
  });
});
