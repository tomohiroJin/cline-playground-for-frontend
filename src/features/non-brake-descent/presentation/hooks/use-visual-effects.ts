import { useCallback, useState } from 'react';
import type { MutableRefObject } from 'react';
import { CONFIG } from '../../domain/config';
import {
  createJetParticle,
  createNearMissEffect,
  createParticles,
  createScorePopup,
} from '../../domain/entities/particle';
import { createDust } from '../../domain/services/dust-service';
import { backgroundGen } from '../../domain/services/generator-service';
import { geometryDomain } from '../../domain/services/geometry-service';
import { particleSys } from '../../domain/services/particle-service';
import { speedDomain } from '../../domain/services/speed-service';
import { spawnSpeedLines, updateSpeedLines } from '../../domain/services/speed-line-service';
import type { SpeedLine } from '../../domain/services/speed-line-service';
import { sampleTrail } from '../../domain/services/trail-service';
import type { TrailSample } from '../../domain/services/trail-service';
import type { NearMissEffect, Particle, Player, Ramp, ScorePopup } from '../../domain/types';

/** 残像トレイルの最大サンプル保持数 */
const MAX_TRAIL_SAMPLES = 10;

/** 着地時の土煙パーティクル数（通常着地） */
const DUST_PARTICLE_COUNT = 6;

/** 踏ん張りの火花の色と、1フレームに出す数 */
const BRACE_SPARK_COLOR = '#ffe066';
const BRACE_SPARKS_PER_FRAME = 2;

/** 演出の位置と量を決める、直前に描いた画面の状況 */
interface EffectScene {
  readonly player: Player;
  readonly ramp: Ramp | undefined;
  readonly speed: number;
  readonly camY: number;
}

/** 坂の斜面に立っている位置の、画面上の Y 座標 */
const getSlopeScreenY = (player: Player, ramp: Ramp, camY: number): number => {
  const geo = geometryDomain.getRampGeometry(ramp, CONFIG.screen.width, CONFIG.ramp.height);
  return player.ramp * CONFIG.ramp.height - camY + geometryDomain.getSlopeY(player.x, geo, ramp.type);
};

/** 見た目だけの演出（粒子・得点の表示・背景・揺れ・残像など）を持つフック。遊びの判定には使わない */
export const useVisualEffects = (
  frameRef: MutableRefObject<number>,
  motionScaleRef: MutableRefObject<number>
) => {
  const [shake, setShake] = useState(0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [jetParticles, setJetParticles] = useState<Particle[]>([]);
  const [scorePopups, setScorePopups] = useState<ScorePopup[]>([]);
  const [nearMissEffects, setNearMissEffects] = useState<NearMissEffect[]>([]);
  const [transitionEffect, setTransitionEffect] = useState(0);
  const [clouds, setClouds] = useState(backgroundGen.initClouds(Math.random));
  const [buildings] = useState(() => backgroundGen.initBuildings(Math.random));
  /** 速度線の状態 */
  const [speedLines, setSpeedLines] = useState<SpeedLine[]>([]);
  /** プレイヤー残像トレイルの状態 */
  const [playerTrail, setPlayerTrail] = useState<TrailSample[]>([]);

  const resetEffects = useCallback(() => {
    setParticles([]);
    setJetParticles([]);
    setScorePopups([]);
    setNearMissEffects([]);
    setTransitionEffect(0);
    setSpeedLines([]);
    setPlayerTrail([]);
    setClouds(backgroundGen.initClouds(Math.random));
  }, []);

  const addParticles = useCallback((x: number, y: number, color: string, count: number) => {
    setParticles(prev => [...prev, ...createParticles(Math.random, x, y, color, count)]);
  }, []);

  const addScorePopup = useCallback((x: number, y: number, text: string, color: string, vy?: number) => {
    setScorePopups(prev => [...prev, createScorePopup(x, y, text, color, vy)]);
  }, []);

  const addNearMissEffect = useCallback((x: number, y: number) => {
    setNearMissEffects(prev => [...prev, createNearMissEffect(x, y)]);
  }, []);

  /** 着地点に土煙を出す（動きを減らす設定では出さない） */
  const addLandingDust = useCallback((player: Player, ramp: Ramp, camY: number) => {
    if (motionScaleRef.current <= 0) return;
    // camY は残像などと同様に前フレーム相当だが、土煙は短命バーストのため許容範囲。
    const y = getSlopeScreenY(player, ramp, camY);
    setParticles(prev => [...prev, ...createDust(Math.random, player.x, y, DUST_PARTICLE_COUNT)]);
  }, [motionScaleRef]);

  /** 踏ん張っている足元から、進む向きの前へ火花を散らす（動きを減らす設定では出さない） */
  const addBraceSparks = useCallback((player: Player, ramp: Ramp, camY: number) => {
    if (motionScaleRef.current <= 0 || player.jumping) return;
    const x = player.x + ramp.dir * (CONFIG.player.width / 2);
    addParticles(x, getSlopeScreenY(player, ramp, camY), BRACE_SPARK_COLOR, BRACE_SPARKS_PER_FRAME);
  }, [motionScaleRef, addParticles]);

  const flashTransition = useCallback(() => setTransitionEffect(1), []);

  const decayShake = useCallback(() => {
    setShake(current => Math.max(0, current * CONFIG.animation.shakeDecay));
  }, []);

  /** 出ている演出を1フレーム進め、速さに応じた噴射・速度線・残像を足す */
  const advanceEffects = useCallback(({ player, ramp, speed, camY }: EffectScene) => {
    const isHighSpeed = speed > CONFIG.particle.jetSpeedThreshold;
    setParticles(current => particleSys.updateAndFilter(current, particleSys.updateParticle));
    setScorePopups(current => particleSys.updateAndFilter(current, particleSys.updatePopup));
    setNearMissEffects(current => particleSys.updateAndFilter(current, particleSys.updateNearMiss));
    setTransitionEffect(current => Math.max(0, current - 0.1));
    setClouds(current => particleSys.updateClouds(Math.random, current, speed));
    setJetParticles(prev => {
      const updated = particleSys.updateAndFilter(prev, particleSys.updateParticle);
      if (!ramp || !isHighSpeed || frameRef.current % 2 !== 0) return updated;
      return [...updated, createJetParticle(Math.random, player.x, getSlopeScreenY(player, ramp, camY), ramp.dir)];
    });
    // 速度線の更新・生成（HIGH ランク時のみ生成）
    setSpeedLines(prev => {
      const updated = updateSpeedLines(prev);
      return motionScaleRef.current > 0
        ? spawnSpeedLines(Math.random, updated, speedDomain.getRank(speed), CONFIG.screen.width, CONFIG.screen.height)
        : updated;
    });
    // プレイヤー残像トレイルの更新（高速時かつ reduced-motion 無効時のみサンプル追加）
    // 注: 噴射と同様、当該 tick の移動前のプレイヤー位置（前フレーム相当）でサンプリングする。残像演出としては許容範囲。
    if (ramp) {
      const trailY = getSlopeScreenY(player, ramp, camY);
      const enableTrail = motionScaleRef.current > 0 && isHighSpeed;
      setPlayerTrail(prev => sampleTrail(prev, player.x, trailY, enableTrail ? MAX_TRAIL_SAMPLES : 0));
    }
  }, [frameRef, motionScaleRef]);

  return {
    /** 画面に渡す演出の状態 */
    view: {
      shake,
      particles,
      jetParticles,
      scorePopups,
      nearMissEffects,
      transitionEffect,
      clouds,
      buildings,
      speedLines,
      playerTrail,
    },
    resetEffects,
    advanceEffects,
    addParticles,
    addScorePopup,
    addNearMissEffect,
    addLandingDust,
    addBraceSparks,
    flashTransition,
    setShake,
    decayShake,
  };
};
