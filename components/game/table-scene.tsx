"use client";

import type { CSSProperties } from "react";
import { PaperAsset } from "@/components/game/paper-asset";
import { paperCastBySeat, TAVERN_BG } from "@/components/game/paper-looks";
import { PlayingCard } from "@/components/game/playing-card";
import { RANK_MARK } from "@/lib/game/cards";
import type { DrawHint } from "@/lib/game/draws";
import { madeStrength } from "@/lib/game/evaluate";
import type { PokerHand, Seat } from "@/lib/game/poker";
import { playerHandLabel, seatHandLabel } from "@/lib/game/poker";
import type { ActionRecord, WorldId } from "@/lib/game/types";

/** 座位沿椭圆桌沿分布（left/top 为舞台百分比，头像中心点） */
const SEAT_LAYOUTS: Record<number, Array<{ left: number; top: number }>> = {
  4: [
    { left: 10, top: 42 },
    { left: 36, top: 13 },
    { left: 64, top: 13 },
    { left: 90, top: 42 },
  ],
  5: [
    { left: 9, top: 46 },
    { left: 26, top: 17 },
    { left: 50, top: 10 },
    { left: 74, top: 17 },
    { left: 91, top: 46 },
  ],
  6: [
    { left: 8, top: 48 },
    { left: 21, top: 20 },
    { left: 39, top: 10 },
    { left: 61, top: 10 },
    { left: 79, top: 20 },
    { left: 92, top: 48 },
  ],
};

const TABLE_CENTER = { left: 50, top: 54 };

function seatPlace(count: number, order: number): { left: number; top: number } {
  const preset = SEAT_LAYOUTS[count]?.[order];
  if (preset) return preset;
  if (count <= 1) return { left: 50, top: 12 };
  const t = order / Math.max(1, count - 1);
  const ang = Math.PI * (1.08 + 0.84 * t);
  return { left: 50 + Math.cos(ang) * 41, top: 46 + Math.sin(ang) * 34 };
}

/** 下注筹码堆位置：座位朝桌心方向探出一段，落在桌面上 */
function betPilePlace(place: { left: number; top: number }) {
  return {
    left: place.left + (TABLE_CENTER.left - place.left) * 0.3,
    top: place.top + (TABLE_CENTER.top - place.top) * 0.38 + 5,
  };
}

const ACTION_LABEL: Record<ActionRecord["action"], string> = {
  fold: "弃牌",
  check: "过牌",
  call: "跟注",
  raise: "加注",
  allin: "全下",
  blind: "盲注",
};

/** 本轮（当前街）每位牌手最近一次行动，用于头像旁状态标签 */
function lastActionThisStreet(hand: PokerHand, seatIndex: number): ActionRecord | null {
  for (let i = hand.history.length - 1; i >= 0; i -= 1) {
    const record = hand.history[i];
    if (record.seat === seatIndex && record.street === hand.street) return record;
  }
  return null;
}

function strengthTier(strength: number): { label: string; className: string } {
  if (strength < 0.35) return { label: "弱", className: "is-weak" };
  if (strength < 0.55) return { label: "中", className: "is-mid" };
  if (strength < 0.75) return { label: "强", className: "is-strong" };
  return { label: "超强", className: "is-monster" };
}

/** 头像外圈环形倒计时：duration 与实际思考时长对齐，key 变化即重走一圈 */
function ThinkRing({ durationMs, ringKey }: { durationMs: number; ringKey: string }) {
  return (
    <svg
      key={ringKey}
      className="paper-think-ring"
      viewBox="0 0 100 100"
      aria-hidden
      style={{ ["--think-ms" as string]: `${Math.max(300, durationMs)}ms` } as CSSProperties}
    >
      <circle className="paper-think-ring-track" cx="50" cy="50" r="46" />
      <circle className="paper-think-ring-bar" cx="50" cy="50" r="46" />
    </svg>
  );
}

function ChipPile({ amount, className = "" }: { amount: number; className?: string }) {
  return (
    <span className={`paper-bet-pile ${className}`} aria-hidden>
      <span className="paper-chip-stack">
        <span className="paper-chip paper-chip-gold" />
        <span className="paper-chip paper-chip-red" />
        <span className="paper-chip paper-chip-gold" />
      </span>
      <span className="paper-bet-amount">{amount}</span>
    </span>
  );
}

type FlyingChips = {
  key: number;
  from: { left: number; top: number };
  to: { left: number; top: number };
  amount: number;
};

export function TableScene({
  hand,
  dealing,
  revealShowdown,
  hint,
  worldId = "village",
  logs = [],
  thinkMs = null,
}: {
  hand: PokerHand;
  dealing: boolean;
  revealShowdown: boolean;
  hint: DrawHint | null;
  worldId?: WorldId;
  logs?: string[];
  /** 当前 AI 行动者的实际思考时长（ms），倒计时环按此时长走完一圈 */
  thinkMs?: number | null;
}) {
  const playerIndex = hand.seats.findIndex((seat) => seat.isPlayer);
  const player = hand.seats[playerIndex];
  const opponents = hand.seats
    .map((seat, index) => ({ seat, index }))
    .filter(({ seat }) => !seat.isPlayer);
  const playerWon = hand.handOver && hand.winners.includes(playerIndex);
  const playerActing = hand.toAct === playerIndex && !hand.handOver && !dealing;

  const placeOfSeat = (seatIndex: number) => {
    if (seatIndex === playerIndex) return { left: 50, top: 88 };
    const order = opponents.findIndex(({ index }) => index === seatIndex);
    return seatPlace(opponents.length, Math.max(0, order));
  };

  // 下注筹码飞入底池：由最后一条行动记录派生，key 随记录数变化重播动画，纯视觉不阻塞逻辑
  const lastRecord = hand.history[hand.history.length - 1];
  const flying: FlyingChips | null =
    lastRecord && lastRecord.amount && lastRecord.action !== "blind"
      ? {
          key: hand.history.length,
          from: betPilePlace(placeOfSeat(lastRecord.seat)),
          to: TABLE_CENTER,
          amount: lastRecord.amount,
        }
      : null;

  const strength = player.folded ? 0 : madeStrength(player.hole, hand.board);
  const tier = strengthTier(strength);
  const preflopLabel =
    player.hole[0].rank === player.hole[1].rank
      ? `口袋${RANK_MARK[player.hole[0].rank]}对`
      : player.hole[0].suit === player.hole[1].suit
        ? "同花底牌"
        : "高牌底牌";
  const handLabel = player.folded ? "你已弃牌" : hand.board.length >= 3 ? playerHandLabel(hand) : preflopLabel;

  return (
    <div className="paper-table-stage" data-testid="table-scene" data-world={worldId}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="paper-table-bg" src={TAVERN_BG} alt="" aria-hidden />
      <div className="paper-table-oval">
        <div className="paper-table-felt">
          <div className="paper-table-board" data-testid="board-cards">
            {Array.from({ length: 5 }).map((_, index) => (
              <span
                key={`board-${index}`}
                className="paper-board-card"
                style={{ ["--board-tilt" as string]: `${(index - 2) * 1.6}deg` } as CSSProperties}
              >
                {hand.board[index] ? (
                  <PlayingCard
                    card={hand.board[index]}
                    small
                    flipReveal
                    delayMs={index < 3 ? index * 160 : 0}
                  />
                ) : (
                  <span className="paper-card-slot" />
                )}
              </span>
            ))}
          </div>
          <div className="paper-table-pot">
            <span className="paper-chip-stack" aria-hidden>
              <span className="paper-chip paper-chip-gold" />
              <span className="paper-chip paper-chip-red" />
              <span className="paper-chip paper-chip-gold" />
            </span>
            <p data-testid="table-pot">底池 {hand.pot}</p>
          </div>
        </div>
      </div>

      <div className="paper-table-cast" data-testid="table-characters">
        {opponents.map(({ seat, index }, order) => {
          const place = seatPlace(opponents.length, order);
          const acting = hand.toAct === index && !hand.handOver && !dealing;
          return (
            <PaperOpponent
              key={seat.id}
              seat={seat}
              order={order}
              place={place}
              acting={acting}
              thinkMs={acting ? thinkMs : null}
              ringKey={`${hand.history.length}-${index}`}
              isButton={hand.button === index}
              lastAction={lastActionThisStreet(hand, index)}
              winner={hand.handOver && hand.winners.includes(index)}
              dimmed={hand.handOver && !hand.winners.includes(index)}
              revealShowdown={revealShowdown}
              dealing={dealing}
            />
          );
        })}

        {/* 各座位前方桌面上的下注筹码堆 */}
        {opponents.map(({ seat, index }, order) => {
          if (seat.bet <= 0 || seat.folded) return null;
          const pile = betPilePlace(seatPlace(opponents.length, order));
          return (
            <span
              key={`pile-${seat.id}`}
              className="paper-bet-pile-wrap"
              style={{ left: `${pile.left}%`, top: `${pile.top}%` }}
              data-seat={index}
            >
              <ChipPile amount={seat.bet} />
            </span>
          );
        })}
        {player.bet > 0 && !player.folded ? (
          <span className="paper-bet-pile-wrap is-player-pile" style={{ left: "41%", top: "76%" }}>
            <ChipPile amount={player.bet} />
          </span>
        ) : null}

        {/* 下注筹码飞入底池 */}
        {flying ? (
          <span
            key={flying.key}
            className="paper-flying-chips"
            style={
              {
                left: `${flying.from.left}%`,
                top: `${flying.from.top}%`,
                ["--fly-x" as string]: `${flying.to.left - flying.from.left}cqw`,
                ["--fly-y" as string]: `${flying.to.top - flying.from.top}cqh`,
              } as CSSProperties
            }
            aria-hidden
          >
            <ChipPile amount={flying.amount} />
          </span>
        ) : null}

        {/* 赢家筹码从底池飞向赢家 */}
        {hand.handOver
          ? hand.winners.map((winnerIndex) => {
              const target = betPilePlace(placeOfSeat(winnerIndex));
              return (
                <span
                  key={`win-${winnerIndex}`}
                  className="paper-flying-chips is-winner-flight"
                  style={
                    {
                      left: `${TABLE_CENTER.left}%`,
                      top: `${TABLE_CENTER.top}%`,
                      ["--fly-x" as string]: `${target.left - TABLE_CENTER.left}cqw`,
                      ["--fly-y" as string]: `${target.top - TABLE_CENTER.top}cqh`,
                    } as CSSProperties
                  }
                  aria-hidden
                >
                  <ChipPile amount={hand.pot} />
                </span>
              );
            })
          : null}
      </div>

      {logs.length > 0 ? (
        <div className="paper-table-logs" aria-live="polite">
          {logs.map((line) => (
            <p key={line} className="paper-table-log">
              {line}
            </p>
          ))}
        </div>
      ) : null}

      <div className="paper-table-player" data-testid="player-hole">
        <div className={`paper-player-avatar ${playerActing ? "is-acting" : ""} ${player.folded ? "is-folded" : ""} ${playerWon ? "is-winner" : ""} ${hand.handOver && !playerWon ? "is-dimmed" : ""}`}>
          {playerActing ? <ThinkRing durationMs={10000} ringKey={`player-${hand.history.length}`} /> : null}
          <span className="paper-avatar-circle">
            <PaperAsset
              src="/assets/paper/cut/opp_tuantuan_bust.webp"
              alt="你"
              label="你"
              emoji="🐰"
              width={72}
              height={72}
            />
          </span>
          {hand.button === playerIndex ? <span className="paper-dealer-btn">D</span> : null}
          <span className="paper-player-nameplate">你 · {player.stack}</span>
        </div>

        <div className="paper-table-hole" title="手牌">
          <span className="paper-hole-card is-left">
            <PlayingCard card={player.hole[0]} animateDeal={dealing} dealIndex={0} hot={Boolean(hint?.hot)} />
          </span>
          <span className="paper-hole-card is-right">
            <PlayingCard card={player.hole[1]} animateDeal={dealing} dealIndex={1} hot={Boolean(hint?.hot)} />
          </span>
        </div>

        <div className="paper-strength" data-testid="hand-strength">
          <p className="paper-strength-label">
            牌力 <strong className={tier.className}>{player.folded ? "—" : tier.label}</strong>
            <span className="paper-strength-hand">{handLabel}</span>
          </p>
          <div className="paper-strength-track" role="meter" aria-valuenow={Math.round(strength * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div
              className={`paper-strength-fill ${tier.className}`}
              style={{ width: `${Math.round(strength * 100)}%` }}
            />
          </div>
          <p className="paper-table-meta">
            注 {player.bet} · 余 {player.stack}
          </p>
          {hint ? (
            <p className="paper-draw-banner" data-testid="draw-hint">
              {hint.label}
            </p>
          ) : null}
        </div>
      </div>

      {hand.handOver && hand.winners.length > 0 ? (
        <div className="paper-showdown-banner" data-testid="showdown-banner" role="status">
          {hand.winners.map((winnerIndex) => {
            const seat = hand.seats[winnerIndex];
            const order = opponents.findIndex(({ index }) => index === winnerIndex);
            const name = seat.isPlayer ? "你" : paperCastBySeat(Math.max(0, order)).name;
            const label =
              hand.board.length >= 5 || hand.street === "showdown"
                ? seatHandLabel(hand, winnerIndex)
                : "对手弃牌";
            const share = Math.floor(hand.pot / hand.winners.length);
            return (
              <div key={winnerIndex} className="paper-showdown-winner">
                <span className="paper-showdown-stars" aria-hidden>✨🏆✨</span>
                <p className="paper-showdown-title">
                  {name} 赢下底池
                </p>
                <span className="paper-showdown-cards" aria-hidden>
                  <span className="paper-showdown-card is-left">
                    <PlayingCard card={seat.hole[0]} flipReveal />
                  </span>
                  <span className="paper-showdown-card is-right">
                    <PlayingCard card={seat.hole[1]} flipReveal delayMs={160} />
                  </span>
                </span>
                <p className="paper-showdown-label">{label}</p>
                <p className="paper-showdown-amount">+{share} 金</p>
              </div>
            );
          })}
        </div>
      ) : null}

      {hand.handOver ? (
        <div className="paper-confetti" aria-hidden>
          {Array.from({ length: 28 }).map((_, index) => (
            <span key={index} className={`paper-confetti-bit bit-${index % 5}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PaperOpponent({
  seat,
  order,
  place,
  acting,
  thinkMs,
  ringKey,
  isButton,
  lastAction,
  winner,
  dimmed,
  revealShowdown,
  dealing,
}: {
  seat: Seat;
  order: number;
  place: { left: number; top: number };
  acting: boolean;
  thinkMs: number | null;
  ringKey: string;
  isButton: boolean;
  lastAction: ActionRecord | null;
  winner: boolean;
  dimmed: boolean;
  revealShowdown: boolean;
  dealing: boolean;
}) {
  const cast = paperCastBySeat(order);
  const side = place.left < 50 ? "is-left-side" : place.left > 50 ? "is-right-side" : "is-top-seat";
  const showAction = lastAction && !acting;
  return (
    <div
      className={`paper-opp ${side} ${acting ? "is-acting" : ""} ${seat.folded ? "is-folded" : ""} ${winner ? "is-winner" : ""} ${dimmed ? "is-dimmed" : ""}`}
      style={{ left: `${place.left}%`, top: `${place.top}%` }}
      data-testid="seated-character"
    >
      <div className="paper-opp-head">
        {acting ? <ThinkRing durationMs={thinkMs ?? 1200} ringKey={ringKey} /> : null}
        <span className="paper-avatar-circle paper-sway">
          <PaperAsset src={cast.bust} alt={cast.name} label={cast.name} emoji={cast.emoji} width={72} height={72} />
        </span>
        {isButton ? <span className="paper-dealer-btn">D</span> : null}
        {seat.folded ? <span className="paper-fold-mark">弃</span> : null}
        {showAction ? (
          <span className={`paper-action-tag is-${lastAction.action}`}>
            {ACTION_LABEL[lastAction.action]}
            {lastAction.amount ? ` ${lastAction.amount}` : ""}
          </span>
        ) : null}

        {/* 手牌：牌背叠放交叉贴在头像朝桌心一侧，摊牌时翻开 */}
        <span
          className="paper-opp-cards"
          style={
            {
              ["--deal-x" as string]: `${(TABLE_CENTER.left - place.left) * 0.9}cqw`,
              ["--deal-y" as string]: `${(TABLE_CENTER.top - place.top) * 0.9}cqh`,
            } as CSSProperties
          }
        >
          <span className="paper-opp-card is-left">
            {revealShowdown && !seat.folded ? (
              <PlayingCard card={seat.hole[0]} tiny flipReveal />
            ) : (
              <PlayingCard hidden tiny animateDeal={dealing} delayMs={order * 80} />
            )}
          </span>
          <span className="paper-opp-card is-right">
            {revealShowdown && !seat.folded ? (
              <PlayingCard card={seat.hole[1]} tiny flipReveal delayMs={140} />
            ) : (
              <PlayingCard hidden tiny animateDeal={dealing} delayMs={order * 80 + 40} />
            )}
          </span>
        </span>
      </div>
      <span className="paper-seat-plate">
        <span className="paper-nameplate">{cast.name}</span>
        <span className="paper-opp-stack">
          <span className="paper-chip paper-chip-gold" />
          {seat.stack}
        </span>
      </span>
    </div>
  );
}
