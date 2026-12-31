/**
 * 彩色の絵と場面の絵。名簿の id／場面の絵の名前から、絵のファイルを引く。
 */
import type { SceneImageId } from '../domain/stories';
import biwa from '../assets/images/yokai-biwa.webp';
import hitotsume from '../assets/images/yokai-hitotsume.webp';
import karakasa from '../assets/images/yokai-karakasa.webp';
import katawaguruma from '../assets/images/yokai-katawaguruma.webp';
import kitsune from '../assets/images/yokai-kitsune.webp';
import nekomata from '../assets/images/yokai-nekomata.webp';
import nue from '../assets/images/yokai-nue.webp';
import okuriokami from '../assets/images/yokai-okuriokami.webp';
import oni from '../assets/images/yokai-oni.webp';
import onibi from '../assets/images/yokai-onibi.webp';
import rokurokubi from '../assets/images/yokai-rokurokubi.webp';
import tengu from '../assets/images/yokai-tengu.webp';
import sceneAsahi from '../assets/images/scene-asahi.webp';
import sceneHikae from '../assets/images/scene-hikae.webp';
import sceneKodomo from '../assets/images/scene-kodomo.webp';
import sceneKura from '../assets/images/scene-kura.webp';
import sceneOkibumi from '../assets/images/scene-okibumi.webp';
import sceneShi from '../assets/images/scene-shi.webp';
import sceneShihen from '../assets/images/scene-shihen.webp';
import sceneToi from '../assets/images/scene-toi.webp';
import sceneYohaku from '../assets/images/scene-yohaku.webp';

export type Painting = {
  readonly src: string;
  /** 絵の代わりの文 */
  readonly alt: string;
};

/** 彩色の絵の大きさ（縦3:4）。読み込む前に場所を取るために使う */
export const PAINTING_SIZE = { width: 720, height: 960 } as const;

/** 場面の絵の大きさ（横3:2） */
export const SCENE_SIZE = { width: 900, height: 600 } as const;

const PAINTINGS: Readonly<Record<string, Painting>> = {
  oni: { src: oni, alt: '二本の角と乱れた髪の青い鬼が、肩ごしに振り返りながら歩いている。' },
  onibi: { src: onibi, alt: '宙に浮く大きな火がひとつ。小さな火がふたつ、後を追う。持つ手は無い。' },
  karakasa: { src: karakasa, alt: '一つ目で舌を出した古い傘が、下駄をはいた一本足で跳ねている。' },
  biwa: { src: biwa, alt: '着物の体を得た古い琵琶が、自分の撥を手に歩いている。弾く者はいない。' },
  katawaguruma: { src: katawaguruma, alt: '炎をまとった車輪がひとつ、牛も人も無しに転がっていく。' },
  hitotsume: { src: hitotsume, alt: '目が一つの小僧が、帳面と筆を手に、まっすぐこちらを見ている。' },
  rokurokubi: { src: rokurokubi, alt: '座った女の首が長く伸びて曲がり、高いところから見下ろしている。' },
  kitsune: { src: kitsune, alt: '四つ足で歩く狐。尾の先に、小さな狐火がひとつ浮かぶ。' },
  nekomata: { src: nekomata, alt: '尾が二股に裂けた古い猫が、背を丸めて歩いている。' },
  okuriokami: { src: okuriokami, alt: 'やせた狼が、頭を低くして静かについて来る。' },
  tengu: { src: tengu, alt: '嘴と黒い翼を持つ山伏姿の天狗が、手に小さな石をひとつ持っている。' },
  nue: { src: nue, alt: '猿の顔、狸の胴、虎の手足、蛇の尾を持つものが、黒い雲の中にうずくまっている。' },
};

export const findPainting = (yokaiId: string): Painting | undefined => PAINTINGS[yokaiId];

export const SCENE_IMAGES: Readonly<Record<SceneImageId, string>> = {
  'scene-kura': sceneKura,
  'scene-hikae': sceneHikae,
  'scene-toi': sceneToi,
  'scene-yohaku': sceneYohaku,
  'scene-shi': sceneShi,
  'scene-kodomo': sceneKodomo,
  'scene-asahi': sceneAsahi,
  'scene-shihen': sceneShihen,
  'scene-okibumi': sceneOkibumi,
};
