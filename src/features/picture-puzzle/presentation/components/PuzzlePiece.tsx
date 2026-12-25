import React, { useEffect, useState, useRef } from 'react';
import { PieceContainer, PieceImage } from './PuzzlePiece.styles';
import { PuzzlePiece as PuzzlePieceType } from '../../domain/types';

// プロパティの型定義
interface PuzzlePieceProps {
  piece: PuzzlePieceType;
  imageUrl: string;
  originalWidth: number;
  originalHeight: number;
  division: number;
  onClick: (pieceId: number, row: number, col: number) => void;
  completed?: boolean; // パズルが完成したかどうか
  dissolveDelay?: number; // ボーダー溶解のディレイ（秒）
}

/**
 * パズルのピースコンポーネント
 */
const PuzzlePiece: React.FC<PuzzlePieceProps> = ({
  piece,
  imageUrl,
  originalWidth,
  originalHeight,
  division,
  onClick,
  completed = false,
  dissolveDelay = 0,
}) => {
  /**
   * 正解位置に移動した瞬間を検出する
   */
  const isCorrect =
    piece.correctPosition.row === piece.currentPosition.row &&
    piece.correctPosition.col === piece.currentPosition.col;
  const prevCorrectRef = useRef(isCorrect);
  const [justBecameCorrect, setJustBecameCorrect] = useState(false);

  useEffect(() => {
    if (isCorrect && !prevCorrectRef.current) {
      setJustBecameCorrect(true);
      const timer = setTimeout(() => setJustBecameCorrect(false), 500);
      return () => clearTimeout(timer);
    }
    prevCorrectRef.current = isCorrect;
  }, [isCorrect]);

  /**
   * ピースがクリックされたときの処理
   */
  const handleClick = () => onClick(piece.id, piece.currentPosition.row, piece.currentPosition.col);

  // 位置は自分の大きさに対する割合で表す。盤面が画面に合わせて縮んでも、計算し直さずにずれない
  const { row, col } = piece.currentPosition;

  return (
    <PieceContainer
      $isEmpty={piece.isEmpty}
      $isDragging={false}
      $division={division}
      $completed={completed}
      $justBecameCorrect={justBecameCorrect}
      $dissolveDelay={dissolveDelay}
      style={{
        transform: `translate(${col * 100}%, ${row * 100}%)`,
      }}
      onClick={handleClick}
    >
      {/* 空白ピースでも、パズルが完成していれば画像を表示する */}
      {(!piece.isEmpty || completed) && (
        <PieceImage
          $imageUrl={imageUrl}
          $originalWidth={originalWidth}
          $originalHeight={originalHeight}
          $row={piece.correctPosition.row}
          $col={piece.correctPosition.col}
          $division={division}
        />
      )}
    </PieceContainer>
  );
};

export default PuzzlePiece;
