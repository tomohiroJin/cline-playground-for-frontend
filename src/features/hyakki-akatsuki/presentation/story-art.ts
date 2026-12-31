/**
 * 物語の絵（assets/images/）と、その代わりの文（alt）。
 * 場面の絵は 3:2、妖怪の影の絵は正方形。代わりの文でも、妖怪の姿や名は確定させない（図鑑文と同じ）。
 */
import type { SceneId } from '../domain/story';
import type { YokaiId } from '../domain/yokai';
import caught from '../assets/images/caught.webp';
import edokoro12 from '../assets/images/edokoro-12.webp';
import edokoro3 from '../assets/images/edokoro-3.webp';
import edokoro6 from '../assets/images/edokoro-6.webp';
import edokoro9 from '../assets/images/edokoro-9.webp';
import endingFew from '../assets/images/ending-few.webp';
import endingMany from '../assets/images/ending-many.webp';
import endingSome from '../assets/images/ending-some.webp';
import hourBoar from '../assets/images/hour-boar.webp';
import hourOx from '../assets/images/hour-ox.webp';
import hourRat from '../assets/images/hour-rat.webp';
import hourTiger from '../assets/images/hour-tiger.webp';
import introByobu from '../assets/images/intro-byobu.webp';
import introEri from '../assets/images/intro-eri.webp';
import shapeBiwa from '../assets/images/shape-biwa.webp';
import shapeHi from '../assets/images/shape-hi.webp';
import shapeKasa from '../assets/images/shape-kasa.webp';
import shapeKitsune from '../assets/images/shape-kitsune.webp';
import shapeKubi from '../assets/images/shape-kubi.webp';
import shapeMe from '../assets/images/shape-me.webp';
import shapeNeko from '../assets/images/shape-neko.webp';
import shapeNue from '../assets/images/shape-nue.webp';
import shapeOkami from '../assets/images/shape-okami.webp';
import shapeOni from '../assets/images/shape-oni.webp';
import shapeTen from '../assets/images/shape-ten.webp';
import shapeWa from '../assets/images/shape-wa.webp';

export type Art = {
  readonly src: string;
  readonly alt: string;
};

/** 縦長の扇に入れるとき、正方形の絵のどこを見せるか（0 が左端、100 が右端。横だけを切る） */
export type ShapeArt = Art & { readonly focusX: number };

export const SCENE_ART: Readonly<Record<SceneId, Art>> = {
  'intro-byobu': { src: introByobu, alt: '灯のともった絵所。白いままの屏風の前で、絵師が童を見ている。' },
  'intro-eri': { src: introEri, alt: '小さな灯のそばで、ばあさまが童の襟に何かを縫い込み、耳打ちしている。' },
  'intro-soroi': { src: edokoro12, alt: '灯のともった絵所。影の絵で埋まった屏風の前で、童がひとり、巻物を手もとに寄せている。' },
  'hour-boar': { src: hourBoar, alt: '夜の大きな門。柱のかげに童がかくれている。遠くから、宙に浮く火の下を、角のあるものや輪の形のものが並んで近づいて来る。' },
  'hour-rat': { src: hourRat, alt: '格子戸のならぶ細い通り。細くあいた戸から手だけがのぞき、童が、口をひねった朱の紙包みを胸に抱えている。' },
  'hour-ox': { src: hourOx, alt: '暗い川にかかる小さな橋。胸をおさえて渡る童のうしろに、低くうずくまる影がある。' },
  'hour-tiger': { src: hourTiger, alt: '黒い松の原を走る小さな童。すぐうしろに、形の分からない長い雲がせまる。' },
  caught: { src: caught, alt: 'だれもいない夜の道に、口をひねった朱の紙包みがひとつ落ちている。まわりから影が寄って来る。' },
  'edokoro-3': { src: edokoro3, alt: '紙にまるをひとつ描いた絵師の前で、童が目をとじ、両手で形をつくっている。' },
  'edokoro-6': { src: edokoro6, alt: '童の襟を縫いなおしたばあさまが、糸をかみ切る。うしろの屏風は、左の三つに影の形があり、右の三つは白いまま。' },
  'edokoro-9': { src: edokoro9, alt: '童が筆をにぎり、曲がった線を紙に書く。絵師はだまって見ている。' },
  'edokoro-12': { src: edokoro12, alt: '影の絵で埋まった屏風の前で、童が巻物を巻き、軸に小さな紙を入れている。' },
  'ending-few': { src: endingFew, alt: '夜明けの絵所。筆をおいた絵師が、白いままの屏風を見ている。朱の包みをはさんで、童がうつむいている。' },
  'ending-some': { src: endingSome, alt: '夜明けの絵所。童が指さして話し、絵師が空きをのこしながら屏風に描いている。' },
  'ending-many': { src: endingMany, alt: '夜明けの絵所。童が話し、絵師が屏風のいちばん右に、青い鬼のうしろ姿を描いている。' },
};

export const SHAPE_ART: Readonly<Record<YokaiId, ShapeArt>> = {
  oni: { focusX: 50, src: shapeOni, alt: '見上げるほど大きな、青い背中。角のあるうしろ姿。' },
  hi: { focusX: 48, src: shapeHi, alt: '辻に浮かぶ小さな火と、消えかけたもうひとつの火。そばにはだれもいない。' },
  kasa: { focusX: 28, src: shapeKasa, alt: '辻の角で半分ひらいた影。下のほうは暗くて見えない。' },
  biwa: { focusX: 65, src: shapeBiwa, alt: '四つの糸を張った丸い胴が、水の輪のような音の波にとけていく。' },
  wa: { focusX: 80, src: shapeWa, alt: '指のすきまから見えた、転がっていく輪。' },
  me: { focusX: 45, src: shapeMe, alt: '柱のかげからのぞく、頭巾の小さな姿。目がひとつだけ光り、両手で帳面をかかえている。' },
  kubi: { focusX: 96, src: shapeKubi, alt: '長い塀の上を、細い線の先の白く丸いものが渡っていく。' },
  kitsune: { focusX: 50, src: shapeKitsune, alt: '装束をつけたうしろ姿と、四つのすみの小さな火。' },
  neko: { focusX: 30, src: shapeNeko, alt: '跳んだ影。尾がふたつに、ぶれて見える。' },
  okami: { focusX: 47, src: shapeOkami, alt: '夜の道に立つ、大きな獣の影。顔は暗く、ふたつの目だけが光っている。手前に足あとがある。' },
  ten: { focusX: 52, src: shapeTen, alt: '松の上にうずくまる暗い影。小石が降っている。' },
  nue: { focusX: 5, src: shapeNue, alt: '黒い雲の中の、つながらない形。縞のある足と、尾の曲がり。' },
};
