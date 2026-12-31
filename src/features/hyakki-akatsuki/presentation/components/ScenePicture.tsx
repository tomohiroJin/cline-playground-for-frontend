/**
 * 場面の絵（3:2）。読み込む前から場所を取り、読み込みで下の文やボタンを動かさない。
 */
import React from 'react';
import styled from 'styled-components';
import type { SceneId } from '../../domain/story';
import { COLORS } from '../colors';
import { SCENE_ART } from '../story-art';

const Frame = styled.img`
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  border-radius: 4px;
  background: ${COLORS.kuro};
  color: ${COLORS.kinari};
  font-size: 0.875rem;
`;

export const ScenePicture: React.FC<{ readonly scene: SceneId }> = ({ scene }) => (
  <Frame {...SCENE_ART[scene]} data-art={scene} width={900} height={600} loading="lazy" decoding="async" />
);
