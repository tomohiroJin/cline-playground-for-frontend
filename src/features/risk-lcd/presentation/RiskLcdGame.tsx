import React, { useRef, useEffect } from 'react';
import { useStore } from './hooks/use-store';
import { useAudio } from './hooks/use-audio';
import { useInput } from './hooks/use-input';
import { useGameEngine } from './hooks/use-game-engine';
import { decodeShareUrl } from '../infrastructure/share';
import { findNextUnlock } from '../domain/save-data/next-unlock';
import { getDailyId } from '../domain/seeded-random';
import { isValidDailyGhost } from '../infrastructure/ghost';
import DeviceFrame from './components/DeviceFrame';
import LcdScreen from './components/LcdScreen';
import ControlButtons from './components/ControlButtons';
import TitleScreen from './components/TitleScreen';
import DailyScreen from './components/DailyScreen';
import PracticeScreen from './components/PracticeScreen';
import TutorialScreen from './components/TutorialScreen';
import StyleListScreen from './components/StyleListScreen';
import UnlockShopScreen from './components/UnlockShopScreen';
import HelpScreen from './components/HelpScreen';
import GameScreen from './components/GameScreen';
import ResultScreen from './components/ResultScreen';

// 全画面を統合するメインコンポーネント（画面ルーティング）
const RiskLcdGame: React.FC = () => {
  const store = useStore();
  const audio = useAudio(store.getVolume);
  const { state: rs, dispatch, selectAndAct, getLaneInfo, hasAid, loadShareData, openPause } = useGameEngine(store, audio);
  const screenRef = useRef<HTMLDivElement>(null);

  useInput(dispatch, screenRef);

  // マウント時に URL クエリをチェック
  useEffect(() => {
    try {
      const search = window.location.search;
      if (!search) return;
      const params = decodeShareUrl(search);
      if (params) {
        loadShareData(params);
      }
    } catch {
      // パース失敗時は何もしない
    }
  }, [loadShareData]);

  return (
    <DeviceFrame controls={<ControlButtons onInput={dispatch} />}>
      <LcdScreen>
        <div ref={screenRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
          {/* タイトル画面 */}
          <TitleScreen
            active={rs.screen === 'T'}
            menuIndex={rs.menuIndex}
            pts={store.data.pts}
            best={store.data.best}
            volume={store.getVolume()}
            onMenuClick={selectAndAct}
          />

          {/* デイリー画面 */}
          <DailyScreen
            active={rs.screen === 'D'}
            dailyData={store.getDailyData()}
            hasSharedGhost={isValidDailyGhost(rs.shareData, getDailyId(new Date()))}
            onStart={() => dispatch('act')}
            onBack={() => dispatch('back')}
          />

          {/* 練習の設定画面 */}
          <PracticeScreen
            active={rs.screen === 'P'}
            selectedIndex={rs.listIndex}
            setup={rs.practice}
            bestStage={store.data.bestSt}
            onItemClick={selectAndAct}
          />

          {/* チュートリアル画面 */}
          <TutorialScreen
            active={rs.screen === 'TU'}
            step={rs.tutorialStep ?? 0}
            lane={rs.tutorialLane}
            bet={rs.tutorialBet}
            onBet={(index) => dispatch(index === 0 ? 'left' : 'right')}
            onNext={() => dispatch('act')}
            onBack={() => dispatch('back')}
          />

          {/* スタイル選択画面 */}
          <StyleListScreen
            active={rs.screen === 'Y'}
            selectedIndex={rs.listIndex}
            ownedStyles={store.data.sty}
            equippedStyles={store.data.eq}
            styleBest={store.data.styleBest}
            maxSlots={store.maxSlots()}
            onItemClick={selectAndAct}
          />

          {/* ショップ画面 */}
          <UnlockShopScreen
            active={rs.screen === 'H'}
            selectedIndex={rs.listIndex}
            pts={store.data.pts}
            ownedStyles={store.data.sty}
            ownedUnlocks={store.data.ui}
            onItemClick={selectAndAct}
          />

          {/* ヘルプ画面 */}
          <HelpScreen active={rs.screen === 'HP'} selectedIndex={rs.listIndex} />

          {/* ゲーム画面 */}
          <GameScreen
            active={rs.screen === 'G'}
            rs={rs}
            aids={{ danger: hasAid('ui_danger'), timing: hasAid('ui_timing') }}
            volume={store.getVolume()}
            onPause={openPause}
            onPauseItemClick={selectAndAct}
            getLaneInfo={getLaneInfo}
            onPerkClick={selectAndAct}
          />

          {/* リザルト画面 */}
          <ResultScreen
            active={rs.screen === 'R'}
            game={rs.game}
            hasGold={store.hasUnlock('gold')}
            nextUnlock={findNextUnlock(store.data)}
          />
        </div>
      </LcdScreen>
    </DeviceFrame>
  );
};

export default RiskLcdGame;
