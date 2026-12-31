// ============================================================================
// Deep Sea Interceptor - ページラッパー
// ============================================================================

import DeepSeaInterceptorGame from './DeepSeaInterceptorGame';
import { GameGlobalStyles } from './DeepSeaInterceptorGame.styles';

/** 動きの定義は、画面が切り替わっても効き続けるように、ここに1つだけ置く */
export default function DeepSeaInterceptorPage() {
  return (
    <>
      <GameGlobalStyles />
      <DeepSeaInterceptorGame />
    </>
  );
}
