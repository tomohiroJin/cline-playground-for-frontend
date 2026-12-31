import React, { useState } from 'react';
import type { SfxType, CivType } from '../../domain/types/common';
import type { GameAction } from '../hooks/actions';
import { EVOS, SYNERGY_BONUSES, SYNERGY_TAG_INFO } from '../../domain/constants/evolution';
import { DIFFS } from '../../domain/constants/difficulty';
import { TOTEMS } from '../../domain/constants/totem';
import { KEYSTONES, DRAFT_KEYSTONE_RATE } from '../../domain/constants/keystone';
import { CHALLENGES } from '../../domain/constants/achievement';
import { BOSS_ARMOR_RATIO, BOSS_HIT_CAP, ELITE_MUL, SPEED_OPTS, TRAITS } from '../../domain/constants/battle';
import { LOOP_SCALE_FACTOR } from '../../domain/constants/scaling';
import type { PowerCurve } from '../../domain/types/totem';
import { Screen, SubTitle, Divider, GameButton, GamePanel, TabBtn } from '../styles';

/** 文明タイプの表示情報 */
const CIV_LABELS: Record<CivType, { label: string; color: string }> = {
  tech: { label: '技術', color: '#f08050' },
  life: { label: '生活', color: '#50e090' },
  rit: { label: '儀式', color: '#d060ff' },
};

/** フィルタ選択肢 */
const FILTER_OPTIONS: readonly (CivType | 'all')[] = ['all', 'tech', 'life', 'rit'] as const;
const FILTER_LABELS: Record<string, string> = {
  all: '全て', tech: '技術', life: '生活', rit: '儀式',
};

/** 予兆のある難易度 */
const OMEN_DIFFS = DIFFS.filter(d => d.omen);

interface Props {
  dispatch: React.Dispatch<GameAction>;
  playSfx: (t: SfxType) => void;
}

/** 基本ルールタブ */
const RulesTab: React.FC = () => (
  <GamePanel style={{ fontSize: 13, lineHeight: 1.9, padding: '10px 12px' }}>
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🌍 基本ルール</p>
    <p>3バイオーム踏破→最終ボス。進化選択→自動戦闘。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>⚡ 三大文明</p>
    <p><span style={{ color: '#f08050' }}>■技術</span> 攻撃特化 氷河有利</p>
    <p><span style={{ color: '#50e090' }}>■生活</span> 回復安定 草原有利</p>
    <p><span style={{ color: '#d060ff' }}>■儀式</span> 自傷高火力 火山有利</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>✦ バイオーム相性</p>
    <p>最も高い文明がバイオームと合致すると<span style={{ color: '#50e090' }}>ATK×1.2〜1.3</span>のボーナス！進化・バイオーム選択画面で確認できます。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🔥 覚醒システム</p>
    <p>文明Lv4で<span style={{ color: '#f0c040' }}>小覚醒</span>（各文明固有バフ）</p>
    <p>文明Lv5で<span style={{ color: '#f0c040' }}>大覚醒</span>（最終進化形態）</p>
    <p>全文明Lv3以上で<span style={{ color: '#e0c060' }}>調和・小覚醒</span></p>
    <p>全文明Lv4以上で<span style={{ color: '#e0c060' }}>調和・大覚醒</span></p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>✦ アクティブスキル</p>
    <p>文明Lv3以上でスキルが解放されます。</p>
    <p><span style={{ color: '#f08050' }}>🔥炎の爆発</span>（技術Lv3）敵に固定ダメージ</p>
    <p><span style={{ color: '#50e090' }}>🌿自然の癒し</span>（生活Lv3）HP回復+仲間回復</p>
    <p><span style={{ color: '#d060ff' }}>💀血の狂乱</span>（儀式Lv3）ATK×2（HP消費）</p>
    <p><span style={{ color: '#e0c060' }}>🛡️盾の壁</span>（調和Lv4）被ダメ半減</p>
    <p>バトル中に画面下部のボタンで発動。クールダウンあり。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>⏩ 戦闘速度</p>
    <p>速度ボタン（{SPEED_OPTS.map(([label]) => label).join('/')}）で自動戦闘のスピードを変更。</p>
    <p>⏸ボタンで一時停止。速度設定はセッション中のラン間で保持されます。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🧬 シナジーシステム</p>
    <p>進化カードには<span style={{ color: '#f0c040' }}>シナジータグ</span>（🔥火、🧊氷、♻️再生、🛡️盾、🏹狩り、👻霊、🏕️部族、🐾野生）があります。</p>
    <p>同じタグの進化を<span style={{ color: '#50e090' }}>2つ</span>集めるとTier1ボーナスが発動！</p>
    <p><span style={{ color: '#f0c040' }}>3つ</span>以上でさらに強力なTier2ボーナスに進化。</p>
    <p>進化選択画面でタグの取得状況を確認できます。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>⌨️ 戦闘中のキー操作</p>
    <p>1〜4: スキル（ボタンの番号） ／ ←→: 速度 ／ P: 一時停止と再開</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🐾 敵の個性</p>
    <p>敵の並びは毎回変わり、2戦目から4戦目に精鋭⭐（体力×{ELITE_MUL.hp}・攻撃×{ELITE_MUL.atk}・骨×{ELITE_MUL.bone}）が1体混ざります。次の敵は進化の選択画面に出ます。</p>
    {Object.values(TRAITS).map(t => <p key={t.nm}>{t.ic}{t.nm}: {t.desc}</p>)}
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>👑 ボスの装甲</p>
    <p>ボスは最大HPの{BOSS_ARMOR_RATIO * 100}%の装甲をまとい、割るまでHPは減りません。1ターンに通るダメージは最大HPの{BOSS_HIT_CAP * 100}%まで。長く戦える守りや回復も備えましょう。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🌑 予兆（{OMEN_DIFFS.map(d => d.n).join('・')}）</p>
    <p>ランの始めに、最終ボスが恐れるシナジータグが1つ告げられます。</p>
    {OMEN_DIFFS.slice(0, 1).map(d => (
      <p key={d.n}>そのタグの進化を<span style={{ color: '#50e090' }}>{d.omen?.need}枚</span>取ってから最終ボスに挑みましょう。足りないと最終ボスが怒り、1枚の不足につき、受けるダメージが毎ターン最大HPの{Math.round((d.omen?.step ?? 0) * 100)}%ずつ増えます。DEFや盾役では防げません（盾の壁なら半減）。</p>
    ))}
    <p>進化の候補では、予兆のタグに🌑が付きます。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🗺️ ランダムイベント</p>
    <p>バトル後に一定確率でランダムイベントが発生します。</p>
    <p>骨の商人、古代の祠、毒沼など全8種。選択肢によって異なる効果が得られます。</p>
    <p>バイオームごとに出現しやすいイベントがあります。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🏆 実績・チャレンジ</p>
    <p>タイトル画面から<span style={{ color: '#f0c040' }}>実績</span>（15個）と<span style={{ color: '#f0c040' }}>チャレンジ</span>（{CHALLENGES.length}種）を確認できます。</p>
    <p>実績: 初クリア、全難易度制覇、シナジーマスターなどの達成目標。</p>
    <p>チャレンジ: HP半減、進化制限、タイムアタック、エンドレスの特殊ルール。</p>
    <p>エンドレス: 3バイオームを踏破するたびに、続けるか、骨を持ち帰って終えるかを選びます。続けるほど敵が強くなります。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🔁 周回</p>
    <p>神話世界をクリアすると次の周回が開きます。1周ごとに敵のHPとATKが+{LOOP_SCALE_FACTOR * 100}%。周回はステージ選択で切り替えられます。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>⚔ 戦闘のコツ</p>
    <p>降伏すると骨が半減。復活ツリーで死亡時に復活可能。</p>
    <p>仲間は文明Lv2/4/6で加入。盾役はダメージを吸収。</p>
    <p>倒れた仲間はバイオーム踏破時に骨を使って復活可能。</p>
    <p>レア進化「魂呼びの儀」「再誕の祈り」でも蘇生。</p>
    <br />
    <p style={{ color: '#f0c040', fontSize: 12, marginBottom: 2 }}>🦴 骨と文明ツリー</p>
    <p>死亡/クリアで骨獲得。永続強化。<br />難易度クリアで上位ティアが解放！</p>
  </GamePanel>
);

/** 進化図鑑タブ */
const EvoDexTab: React.FC = () => {
  const [filter, setFilter] = useState<CivType | 'all'>('all');
  const filtered = filter === 'all' ? EVOS : EVOS.filter(ev => ev.t === filter);

  return (
    <div>
      {/* フィルタボタン */}
      <div style={{ display: 'flex', gap: 4, justifyContent: 'center', marginBottom: 6 }}>
        {FILTER_OPTIONS.map(f => (
          <TabBtn key={f} $active={filter === f} onClick={() => setFilter(f)}>
            {FILTER_LABELS[f]}
          </TabBtn>
        ))}
      </div>
      {/* 進化カード一覧 */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
        {filtered.map((ev, i) => {
          const civInfo = CIV_LABELS[ev.t];
          return (
            <GamePanel key={i} style={{ width: '45%', padding: '6px 8px', fontSize: 11 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                <span style={{ color: civInfo.color, fontWeight: 'bold', fontSize: 13 }}>{ev.n}</span>
                <span style={{ fontSize: 7, color: civInfo.color, border: `1px solid ${civInfo.color}40`, padding: '0 3px', borderRadius: 2 }}>
                  {civInfo.label}
                </span>
              </div>
              <div style={{ color: '#808068', marginBottom: 2 }}>{ev.d}</div>
              {ev.tags && ev.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                  {ev.tags.map(tag => {
                    const info = SYNERGY_TAG_INFO[tag];
                    return info ? (
                      <span key={tag} style={{ fontSize: 7, color: info.cl }}>
                        {info.ic}{info.nm}
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </GamePanel>
          );
        })}
      </div>
    </div>
  );
};

/** シナジータブ */
const SynergyTab: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
    {SYNERGY_BONUSES.map(sb => {
      const info = SYNERGY_TAG_INFO[sb.tag];
      return (
        <GamePanel key={sb.tag} style={{ padding: '6px 8px', fontSize: 11 }}>
          <div style={{ color: info?.cl || '#f0c040', fontSize: 12, marginBottom: 3 }}>
            {info?.ic} {info?.nm}
          </div>
          <div style={{ marginBottom: 2 }}>
            <span style={{ color: '#50e090', fontSize: 11 }}>Tier1（2個）</span>{' '}
            <span style={{ color: '#f0c040' }}>{sb.tier1.name}</span>
            <div style={{ color: '#808068', marginLeft: 8 }}>{sb.tier1.description}</div>
          </div>
          <div>
            <span style={{ color: '#f0c040', fontSize: 11 }}>Tier2（3個+）</span>{' '}
            <span style={{ color: '#f0c040' }}>{sb.tier2.name}</span>
            <div style={{ color: '#808068', marginLeft: 8 }}>{sb.tier2.description}</div>
          </div>
        </GamePanel>
      );
    })}
  </div>
);

/** カーブの表示ラベル（いつ強いか） */
const CURVE_LABEL: Readonly<Record<PowerCurve, string>> = {
  front: '⚡即効', scaling: '🌱晩成', combo: '🔗コンボ', wild: '🃏ワイルド',
};

/** トーテムとキーストーンに共通の1件分の表示 */
const RuleCard: React.FC<{ title: string; curve: PowerCurve; desc: string; note?: string }> = ({ title, curve, desc, note }) => (
  <GamePanel style={{ padding: '6px 8px', fontSize: 11 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ color: '#f0c040', fontSize: 12 }}>{title}</span>
      <span style={{ color: '#988070' }}>{CURVE_LABEL[curve]}</span>
    </div>
    <div style={{ color: '#a09878' }}>{desc}</div>
    {note && <div style={{ color: '#988070' }}>{note}</div>}
  </GamePanel>
);

/** 祖と要石タブ（始祖トーテムとキーストーン） */
const TotemTab: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
    <GamePanel style={{ fontSize: 12, lineHeight: 1.7, padding: '8px 12px' }}>
      <p style={{ color: '#f0c040' }}>🗿 始祖トーテム</p>
      <p>ラン開始時に1つ選ぶ、戦い方の軸です。効果はランの最後まで続きます。</p>
    </GamePanel>
    {TOTEMS.map(t => (
      <RuleCard key={t.id} title={`${t.ic} ${t.nm}`} curve={t.curve} desc={t.desc}
        note={t.unlock > 0 ? `クリア${t.unlock}回で解放` : undefined} />
    ))}
    <GamePanel style={{ fontSize: 12, lineHeight: 1.7, padding: '8px 12px' }}>
      <p style={{ color: '#f0c040' }}>💠 キーストーン</p>
      <p>戦いのルールを変える力です。1つ目と2つ目のバイオームを踏破したとき、3つの中から1つ選びます。</p>
      <p>進化の候補にも{Math.round(DRAFT_KEYSTONE_RATE * 100)}%の確率で混ざります。その場合は進化の代わりに取ります。</p>
      <p>踏破時の候補には、トーテムとカーブやタグが合うものほど出やすくなります（最大3倍）。</p>
    </GamePanel>
    {KEYSTONES.map(k => (
      <RuleCard key={k.id} title={`${k.ic} ${k.nm}`} curve={k.curve} desc={k.desc} />
    ))}
  </div>
);

/** タブ定義（表示順） */
const TABS: readonly { label: string; Content: React.FC }[] = [
  { label: '基本ルール', Content: RulesTab },
  { label: '進化図鑑', Content: EvoDexTab },
  { label: 'シナジー', Content: SynergyTab },
  { label: '祖と要石', Content: TotemTab },
];

export const HowToPlayScreen: React.FC<Props> = ({ dispatch, playSfx }) => {
  const [activeTab, setActiveTab] = useState(0);
  const { Content } = TABS[activeTab];

  const handleTabChange = (tab: number) => {
    playSfx('click');
    setActiveTab(tab);
  };

  return (
    <Screen>
      <div style={{ fontSize: 22, marginTop: 8 }}>📜</div>
      <SubTitle>あそびかた</SubTitle>
      <Divider />

      {/* タブ切替 */}
      <div style={{ display: 'flex', gap: 4, justifyContent: 'center', margin: '4px 0 6px' }}>
        {TABS.map(({ label }, i) => (
          <TabBtn key={label} $active={activeTab === i} onClick={() => handleTabChange(i)}>
            {label}
          </TabBtn>
        ))}
      </div>

      {/* タブコンテンツ */}
      <Content />

      <GameButton style={{ marginTop: 4 }} onClick={() => { playSfx('click'); dispatch({ type: 'RETURN_TO_TITLE' }); }}>
        ◀ もどる
      </GameButton>
    </Screen>
  );
};
