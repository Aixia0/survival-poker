"use client";

import { useEffect, useRef, useState } from "react";
import { PlayingCard } from "@/components/game/playing-card";
import { BOSS_ARENA, HUB_FULL_BY_KEY, PAPER_CAST } from "@/components/game/paper-looks";
import { PaperAsset } from "@/components/game/paper-asset";
import {
  BOSS_ANIMALS, blindLevel, createDuel, duelBossAction, duelPhase, duelRefundGold,
  duelPlayerAction, playerLegalActions, spendFocus, startDuelHand,
  type BossAnimalId, type DuelState,
} from "@/lib/game/boss-duel";
import { maxRaiseTo, minRaiseTo, toCall } from "@/lib/game/poker";
import type { PlayerAction, WorldId } from "@/lib/game/types";

function HpBar({ label, hp, max, boss }: { label: string; hp: number; max: number; boss?: boolean }) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, max)));
  return (
    <div className="duel-hp">
      <div className="duel-hp-label"><span>{label}</span><span>{hp}/{max} BB</span></div>
      <div className="duel-hp-track">
        <div className={`duel-hp-fill ${boss ? "is-boss" : ""} ${ratio < 0.25 ? "is-low" : ""}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

export function BossDuelScene({
  animal, worldId, buyInBb, elite, buyInGold, initialState, onFinish, onClose, onLeave, onStateChange,
}: {
  animal: BossAnimalId;
  worldId: WorldId;
  buyInBb: number;
  elite: boolean;
  buyInGold: number;
  initialState?: DuelState | null;
  onFinish: (won: boolean, rewardMult: number) => void;
  onClose?: () => void;
  onLeave: (refundGold: number) => void;
  onStateChange?: (state: DuelState) => void;
}) {
  const [duel, setDuel] = useState<DuelState>(() => initialState ?? startDuelHand(createDuel(animal, worldId, buyInBb, elite)));
  const [confirmLeave, setConfirmLeave] = useState(false);
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => { onStateChangeRef.current = onStateChange; }, [onStateChange]);
  useEffect(() => { onStateChangeRef.current?.(duel); }, [duel]);
  const [raiseTo, setRaiseTo] = useState(30);
  const finishedRef = useRef(false);
  const cast = PAPER_CAST.find((c) => c.key === animal) ?? PAPER_CAST[0];
  const hand = duel.hand;
  const phase = duelPhase(duel);

  useEffect(() => {
    if (!hand || hand.handOver || hand.toAct !== 1) return;
    const timer = window.setTimeout(() => setDuel((d) => duelBossAction(d)), 750);
    return () => window.clearTimeout(timer);
  }, [hand]);

  useEffect(() => {
    if (duel.status !== "fighting" && !finishedRef.current) {
      finishedRef.current = true;
      onFinish(duel.status === "won", duel.rewardMult); // 立即结算落盘
      const timer = window.setTimeout(() => onClose?.(), 1600); // 只延时关界面展示结果
      return () => window.clearTimeout(timer);
    }
  }, [duel.status, duel.rewardMult, onFinish, onClose]);

  if (!hand) return null;
  const legal = playerLegalActions(duel);
  const call = toCall(hand, 0);
  const minRaise = minRaiseTo(hand, 0);
  const maxRaise = maxRaiseTo(hand, 0);
  const effRaise = Math.min(Math.max(raiseTo, minRaise), Math.max(minRaise, maxRaise));
  const myTurn = !hand.handOver && hand.toAct === 0;
  const showBoss = hand.handOver && hand.board.length >= 5 && !hand.seats[1].folded;
  const act = (action: PlayerAction) => setDuel((d) => duelPlayerAction(d, action));

  const bossHit = hand.handOver && (duel.lastDamage?.toBoss ?? 0) > 0;
  const playerHit = hand.handOver && (duel.lastDamage?.toPlayer ?? 0) > 0;
  return (
    <section className={`duel-shell duel-arena ${playerHit ? "is-player-hit" : ""}`} data-testid="boss-duel">
      <PaperAsset className="duel-arena-bg" src={BOSS_ARENA} alt="酒馆竞技场" label="竞技场" emoji="🏟️" width={2048} height={1152} />
      <div className="duel-hud">
        <button type="button" className="paper-back-btn" onClick={() => setConfirmLeave(true)} data-testid="duel-leave">← 认输回村</button>
        <span className="paper-pill">⚔️ Boss 单挑 · 第 {duel.handNo} 手 · 盲注 Lv{blindLevel(duel.handNo)}</span>
        <span className="paper-pill duel-mechanic">🪧 {elite ? "精英 · " : ""}{BOSS_ANIMALS[animal].mechanic}</span>
      </div>

      <div key={`boss-${duel.handNo}-${bossHit}`} className={`duel-boss-figure phase-${phase} ${bossHit ? "is-hit" : ""}`}>
        <PaperAsset src={HUB_FULL_BY_KEY[animal] ?? cast.full} alt={cast.name} label={cast.emoji} width={616} height={1102} />
      </div>
      <div className="duel-boss-plate">
        <span className="duel-boss-name">{cast.emoji} {cast.name}{phase === 3 ? " · 狂暴" : phase === 2 ? " · 二阶段" : ""}</span>
        <HpBar label="血池" hp={duel.bossHpBb} max={duel.bossMaxHpBb} boss />
      </div>
      <div className="duel-boss-cards">
        {hand.seats[1].hole.map((card, i) => (
          <span key={i} className="duel-fan-card" style={{ transform: `rotate(${(i - 0.5) * 10}deg)` }}>
            <PlayingCard card={card} hidden={!showBoss} small flipReveal={showBoss} />
          </span>
        ))}
      </div>

      <div className="duel-table">
        <div className="duel-pot"><span className="duel-chip-stack" aria-hidden>🪙🪙🪙</span> 底池 {(hand.pot / 10).toFixed(1)} BB · {hand.street}</div>
        <div className="duel-board">
          {[0, 1, 2, 3, 4].map((i) => {
            const card = hand.board[i];
            const hidden = duel.hiddenBoardIndex === i && !hand.handOver && !duel.mechanicCancelled;
            return card
              ? <span key={i} className="duel-board-card" style={{ transform: `rotate(${(i - 2) * 2.4}deg) translateY(${Math.abs(i - 2) * 0.5}cqh)` }}><PlayingCard card={card} hidden={hidden} flipReveal /></span>
              : <div key={i} className="duel-board-slot" />;
          })}
        </div>
        {duel.intel ? <p className="duel-intel">{duel.intel}</p> : null}
        {duel.silenced && !duel.mechanicCancelled ? <p className="duel-intel">🦉 老枭沉默：本手转牌后不能加注</p> : null}
        {duel.bossNoRaise ? <p className="duel-intel">🔥 压力拉满：Boss 本手不能加注</p> : null}
      </div>

      {duel.lastDamage && hand.handOver ? (
        <div key={`dmg-${duel.handNo}`} className="duel-damage-pop" data-testid="duel-damage">
          <p className="duel-damage-num">
            {duel.lastDamage.toBoss > 0 ? `💥 -${duel.lastDamage.toBoss} BB` : duel.lastDamage.toPlayer > 0 ? `🩸 -${duel.lastDamage.toPlayer} BB` : "打平"}
          </p>
          <p className="duel-damage-label">{duel.lastDamage.toBoss > 0 ? `打掉 ${cast.name}` : duel.lastDamage.toPlayer > 0 ? "你被打掉" : ""} · {duel.lastDamage.label}</p>
        </div>
      ) : null}

      <div className="duel-player-plate">
        <HpBar label="你的生命池" hp={duel.playerHpBb} max={duel.playerMaxHpBb} />
        <div className="duel-meters">
          <span title="弃牌攒专注，抵消 Boss 机制">专注 {[0,1,2].map((i) => <i key={i} className={`duel-dot is-focus ${i < duel.focus ? "is-on" : ""}`} />)}</span>
          <span title="加注攒压力，满3 Boss 下手不能加注">压力 {[0,1,2].map((i) => <i key={i} className={`duel-dot is-pressure ${i < duel.pressure ? "is-on" : ""}`} />)}</span>
          <button type="button" className="paper-btn-call" disabled={duel.focus <= 0 || duel.mechanicCancelled || hand.handOver}
            onClick={() => setDuel((d) => spendFocus(d))} data-testid="duel-focus">用专注抵消</button>
        </div>
        <div className="duel-log">{duel.log[0]}</div>
      </div>

      <div className="duel-my-cards">
        {hand.seats[0].hole.map((card, i) => (
          <span key={i} className="duel-fan-card is-mine" style={{ transform: `rotate(${(i - 0.5) * 12}deg)` }}><PlayingCard card={card} /></span>
        ))}
      </div>

      {duel.status !== "fighting" ? (
        <div className="duel-end" data-testid="duel-end">
          {duel.status === "won" ? `🏆 击败 ${cast.name}！奖励倍率 ×${duel.rewardMult.toFixed(2)}` : `💀 被 ${cast.name} 打穿了生命池`}
        </div>
      ) : hand.handOver ? (
        <div className="duel-actions-bar">
          <button type="button" className="paper-btn-raise paper-showdown-continue"
            onClick={() => setDuel((d) => startDuelHand(d))} data-testid="duel-next">下一手 →</button>
        </div>
      ) : (
        <div className="duel-actions-bar">
          <label className="paper-raise-label duel-raise">
            加注到 {(effRaise / 10).toFixed(1)}BB
            <input type="range" min={minRaise} max={Math.max(minRaise, maxRaise)} step={5}
              value={effRaise} disabled={!myTurn || !legal.includes("raise")}
              onChange={(e) => setRaiseTo(Number(e.target.value))} />
          </label>
          <button type="button" className="paper-btn-fold" disabled={!myTurn || !legal.includes("fold")} onClick={() => act({ type: "fold" })}>弃牌+专注</button>
          {legal.includes("check")
            ? <button type="button" className="paper-btn-check" disabled={!myTurn} onClick={() => act({ type: "check" })}>让牌·情报</button>
            : <button type="button" className="paper-btn-call" disabled={!myTurn || !legal.includes("call")} onClick={() => act({ type: "call" })}>跟注 {(call / 10).toFixed(1)}BB</button>}
          <button type="button" className="paper-btn-raise" disabled={!myTurn || !legal.includes("raise")} onClick={() => act({ type: "raise", to: effRaise })}>加注</button>
          <button type="button" className="paper-btn-allin" disabled={!myTurn || !legal.includes("allin")} onClick={() => act({ type: "allin" })}>全下</button>
        </div>
      )}
      {confirmLeave ? (
        <div className="duel-confirm" data-testid="duel-leave-confirm" role="alertdialog" aria-label="确认认输">
          <p>认输回村？按剩余生命池 {duel.playerHpBb}/{duel.playerMaxHpBb} BB 比例退还 {duelRefundGold(duel, buyInGold)} 金（买入 {buyInGold} 金），本场进度作废。</p>
          <div className="paper-control-row">
            <button type="button" className="paper-btn-check" onClick={() => setConfirmLeave(false)}>继续打</button>
            <button type="button" className="paper-btn-fold" data-testid="duel-leave-yes" onClick={() => onLeave(duelRefundGold(duel, buyInGold))}>认输退 {duelRefundGold(duel, buyInGold)} 金</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
