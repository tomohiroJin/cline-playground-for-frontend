/**
 * 導入（3場面）。絵巻からも読み返せる。
 */
import React from 'react';
import { INTRO_SCENES } from '../domain/stories';
import StoryScreen from './StoryScreen';

type IntroScreenProps = {
  /** 絵巻から読み返しているか */
  readonly rereading: boolean;
  readonly onClose: () => void;
};

const IntroScreen: React.FC<IntroScreenProps> = ({ rereading, onClose }) => (
  <StoryScreen
    label="導入"
    scenes={INTRO_SCENES}
    closeLabel={rereading ? '絵巻へ戻る' : '絵巻をひらく'}
    onClose={onClose}
  />
);

export default IntroScreen;
