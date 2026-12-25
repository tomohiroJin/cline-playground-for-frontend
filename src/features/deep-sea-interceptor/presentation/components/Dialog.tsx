// ============================================================================
// Deep Sea Interceptor - 画面に重ねる窓（遊び方・ポーズ）
// ============================================================================

import React from 'react';
import { DialogActions, DialogBackdrop, DialogPanel, DialogTitle, SmallButton } from '../DeepSeaInterceptorGame.styles';

interface DialogProps {
  title: string;
  /** 主なボタン（開いた時に選ばれている） */
  primaryLabel: string;
  onPrimary: () => void;
  /** 主なボタンの隣に並べるボタン */
  extraActions?: React.ReactNode;
  children: React.ReactNode;
}

/** 題名・中身・ボタンを重ねて出す */
export default function Dialog({ title, primaryLabel, onPrimary, extraActions, children }: DialogProps) {
  return (
    <DialogBackdrop role="dialog" aria-modal="true" aria-label={title}>
      <DialogPanel>
        <DialogTitle>{title}</DialogTitle>
        <DialogActions>
          <SmallButton type="button" $primary autoFocus onClick={onPrimary}>
            {primaryLabel}
          </SmallButton>
          {extraActions}
        </DialogActions>
        {children}
      </DialogPanel>
    </DialogBackdrop>
  );
}
