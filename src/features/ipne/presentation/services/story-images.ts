/**
 * 物語の絵の登録
 */
import { StoryImageEntry } from '../../domain/types/audio';
import imgCrew from '../../assets/images/ipne_story_crew.webp';
import imgRadio from '../../assets/images/ipne_story_radio.webp';
import imgSign from '../../assets/images/ipne_story_sign.webp';
import imgInside from '../../assets/images/ipne_story_inside.webp';
import imgCarve from '../../assets/images/ipne_story_carve.webp';
import imgMarks from '../../assets/images/ipne_story_marks.webp';
import imgVoice from '../../assets/images/ipne_story_voice.webp';
import imgVoices from '../../assets/images/ipne_story_voices.webp';
import imgDivide from '../../assets/images/ipne_story_divide.webp';
import imgKnock from '../../assets/images/ipne_story_knock.webp';
import imgHeart from '../../assets/images/ipne_story_heart.webp';
import imgReplica from '../../assets/images/ipne_story_replica.webp';
import imgCore from '../../assets/images/ipne_story_core.webp';
import imgEndSign from '../../assets/images/ipne_story_end_sign.webp';
import imgEndLights from '../../assets/images/ipne_story_end_lights.webp';
import imgEndRead from '../../assets/images/ipne_story_end_read.webp';
import imgEndOpen from '../../assets/images/ipne_story_end_open.webp';
import imgEndDawn from '../../assets/images/ipne_story_end_dawn.webp';

const STORY_IMAGES: Record<string, StoryImageEntry> = {
  crew: { src: imgCrew, alt: '出発の朝の三人と、空いた席' },
  radio: { src: imgRadio, alt: '途切れた声の波形が光る無線機' },
  sign: { src: imgSign, alt: '「調査中につき脱出不能」の札が掛かる迷宮の入口' },
  inside: { src: imgInside, alt: '閉じていく入口から差す、一筋の光' },
  carve: { src: imgCarve, alt: '壁に記録を刻む久世と、見張る三雲と早見' },
  marks: { src: imgMarks, alt: '壁に並ぶ四本の線' },
  voice: { src: imgVoice, alt: '曲がり角から片手を上げる、早見の形をした石' },
  voices: { src: imgVoices, alt: '壁に浮かぶ三人の横顔' },
  divide: { src: imgDivide, alt: '閉じていく壁に隔てられる久世と三雲' },
  knock: { src: imgKnock, alt: '叩いた壁に広がる光の輪' },
  heart: { src: imgHeart, alt: '光の筋が集まる巨大な縦穴' },
  replica: { src: imgReplica, alt: '石で作られた車と四つの席' },
  core: { src: imgCore, alt: '瞳のように浮かぶ核' },
  end_sign: { src: imgEndSign, alt: '静まった入口で札に手を伸ばす調査員' },
  end_lights: { src: imgEndLights, alt: '閉じる壁の奥に見える三つの灯り' },
  end_read: { src: imgEndRead, alt: '核に手帳を読み聞かせる調査員' },
  end_open: { src: imgEndOpen, alt: '開いた壁の先に立つ三人' },
  end_dawn: { src: imgEndDawn, alt: '朝の荷台に並ぶ四人' },
};

export const getStoryImage = (key: string): StoryImageEntry | undefined => STORY_IMAGES[key];
