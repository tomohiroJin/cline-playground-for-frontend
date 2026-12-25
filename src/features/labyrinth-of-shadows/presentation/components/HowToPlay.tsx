import React, { useEffect } from 'react';
import { CONTENT } from '../../domain/content';
import { DemoTitle, HelpButton, HowToPlayBody, HowToPlayPanel, Overlay } from '../styles/game.styles';

interface HowToPlayProps {
  onClose: () => void;
}

/** 遊び方。全操作の一覧と、目的・アイテム・敵の説明をまとめて読める */
export const HowToPlay: React.FC<HowToPlayProps> = ({ onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Overlay role="dialog" aria-modal="true" aria-label="遊び方">
      <HowToPlayPanel>
        <DemoTitle style={{ margin: 0 }}>📖 遊び方</DemoTitle>
        <HowToPlayBody tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>操作</th>
                <th>キーボード・マウス</th>
                <th>タッチ</th>
              </tr>
            </thead>
            <tbody>
              {CONTENT.controls.map(({ action, keyboard, touch }) => (
                <tr key={action}>
                  <td>{action}</td>
                  <td>{keyboard}</td>
                  <td>{touch}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {CONTENT.demo.map(({ title, items }) => (
            <section key={title}>
              <h3>{title}</h3>
              <ul>
                {items.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </HowToPlayBody>
        <HelpButton autoFocus onClick={onClose}>
          閉じる
        </HelpButton>
      </HowToPlayPanel>
    </Overlay>
  );
};
