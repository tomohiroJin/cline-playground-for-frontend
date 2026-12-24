import aqsTitle from '../assets/images/aqs-title.webp';
import aqsSprintStart from '../assets/images/aqs-sprint-start.webp';
import aqsEventPlanning from '../assets/images/aqs-event-planning.webp';
import aqsEventImpl1 from '../assets/images/aqs-event-impl1.webp';
import aqsEventTest1 from '../assets/images/aqs-event-test1.webp';
import aqsEventRefinement from '../assets/images/aqs-event-refinement.webp';
import aqsEventImpl2 from '../assets/images/aqs-event-impl2.webp';
import aqsEventTest2 from '../assets/images/aqs-event-test2.webp';
import aqsEventReview from '../assets/images/aqs-event-review.webp';
import aqsEventEmergency from '../assets/images/aqs-event-emergency.webp';
import aqsRetro from '../assets/images/aqs-retro.webp';
// チームタイプ画像（Phase 3c で新画像に差し替え済み）
import aqsTypeSynergy from '../assets/images/aqs-type-synergy.webp';
import aqsTypeResilient from '../assets/images/aqs-type-resilient.webp';
import aqsTypeEvolving from '../assets/images/aqs-type-evolving.webp';
import aqsTypeAgile from '../assets/images/aqs-type-agile.webp';
import aqsTypeStruggling from '../assets/images/aqs-type-struggling.webp';
import aqsTypeForming from '../assets/images/aqs-type-forming.webp';
import aqsGradeCelebration from '../assets/images/aqs-grade-celebration.webp';
import aqsBuildSuccess from '../assets/images/aqs-build-success.webp';
import aqsCorrect from '../assets/images/aqs-correct.webp';
import aqsIncorrect from '../assets/images/aqs-incorrect.webp';
import aqsTimeup from '../assets/images/aqs-timeup.webp';
import aqsCharNeko from '../assets/images/aqs-char-neko.webp';
import aqsCharInu from '../assets/images/aqs-char-inu.webp';
import aqsCharUsagi from '../assets/images/aqs-char-usagi.webp';
import aqsCharTaka from '../assets/images/aqs-char-taka.webp';
import aqsCharPenguin from '../assets/images/aqs-char-penguin.webp';
import aqsCharTeam from '../assets/images/aqs-char-team.webp';
import aqsCharGroup from '../assets/images/aqs-char-group.webp';
// ストーリー画像（Phase 3c で追加）
import aqsStory01 from '../assets/images/aqs-story-01.webp';
import aqsStory02 from '../assets/images/aqs-story-02.webp';
import aqsStory03 from '../assets/images/aqs-story-03.webp';
import aqsStory04 from '../assets/images/aqs-story-04.webp';
import aqsStory05 from '../assets/images/aqs-story-05.webp';
import aqsStory06 from '../assets/images/aqs-story-06.webp';
import aqsStory07 from '../assets/images/aqs-story-07.webp';
import aqsStory08 from '../assets/images/aqs-story-08.webp';
// エンディング画像（Phase 3c で追加）
import aqsEndingCommon from '../assets/images/aqs-ending-common.webp';
import aqsEndingEpilogue from '../assets/images/aqs-ending-epilogue.webp';
// 背景画像（Phase 3c で追加）
import aqsBgOffice from '../assets/images/aqs-bg-office.webp';
import aqsBgPlanning from '../assets/images/aqs-bg-planning.webp';
import aqsBgDev from '../assets/images/aqs-bg-dev.webp';
import aqsBgEmergency from '../assets/images/aqs-bg-emergency.webp';
import aqsBgRetro from '../assets/images/aqs-bg-retro.webp';

export const AQS_IMAGES = {
  title: aqsTitle,
  sprintStart: aqsSprintStart,
  retro: aqsRetro,
  gradeCelebration: aqsGradeCelebration,
  buildSuccess: aqsBuildSuccess,
  events: {
    planning: aqsEventPlanning,
    daily: null, // デイリーイベントは画像なし
    impl1: aqsEventImpl1,
    test1: aqsEventTest1,
    refinement: aqsEventRefinement,
    impl2: aqsEventImpl2,
    test2: aqsEventTest2,
    review: aqsEventReview,
    emergency: aqsEventEmergency,
  },
  types: {
    synergy: aqsTypeSynergy,
    resilient: aqsTypeResilient,
    evolving: aqsTypeEvolving,
    agile: aqsTypeAgile,
    struggling: aqsTypeStruggling,
    forming: aqsTypeForming,
  },
  feedback: {
    correct: aqsCorrect,
    incorrect: aqsIncorrect,
    timeup: aqsTimeup,
  },
  characters: {
    neko: aqsCharNeko,
    inu: aqsCharInu,
    usagi: aqsCharUsagi,
    taka: aqsCharTaka,
    penguin: aqsCharPenguin,
    team: aqsCharTeam,
    group: aqsCharGroup,
  },
  stories: {
    story_01: aqsStory01,
    story_02: aqsStory02,
    story_03: aqsStory03,
    story_04: aqsStory04,
    story_05: aqsStory05,
    story_06: aqsStory06,
    story_07: aqsStory07,
    story_08: aqsStory08,
  },
  endings: {
    common: aqsEndingCommon,
    epilogue: aqsEndingEpilogue,
  },
  backgrounds: {
    office: aqsBgOffice,
    planning: aqsBgPlanning,
    dev: aqsBgDev,
    emergency: aqsBgEmergency,
    retro: aqsBgRetro,
  },
} as const;
