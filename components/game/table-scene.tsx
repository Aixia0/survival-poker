"use client";

import { PaperAsset } from "@/components/game/paper-asset";
import { paperCastBySeat } from "@/components/game/paper-looks";
import { PlayingCard } from "@/components/game/playing-card";
import type { DrawHint } from "@/lib/game/draws";
import type { PokerHand, Seat } from "@/lib/game/poker";
import { playerHandLabel } from "@/lib/game/poker";
import type { WorldId } from "@/lib/game/types";

const SEAT_LAYOUTS: Record<number, Array<{ left: string; top: string; cards: "left" | "right" }>> = {
  4: [
    { left: "16%", top: "28%", cards: "left" },
    { left: "38%", top: "16%", cards: "left" },
    { left: "62%", top: "16%", cards: "right" },
    { left: "84%", top: "28%", cards: "right" },
  ],
  5: [
    { left: "14%", top: "30%", cards: "left" },
    { left: "32%", top: "18%", cards: "left" },
    { left: "50%", top: "13%", cards: "right" },
    { left: "68%", top: "18%", cards: "right" },
    { left: "86%", top: "30%", cards: "right" },
  ],
  6: [
    { left: "13.5%", top: "25%", cards: "left" },
    { left: "30%", top: "18%", cards: "left" },
    { left: "43%", top: "12%", cards: "left" },
    { left: "57%", top: "12%", cards: "right" },
    { left: "70%", top: "18%", cards: "right" },
    { left: "86%", top: "25%", cards: "right" },
  ],
};

function seatPlace(count: number, order: number): { left: string; top: string; cards: "left" | "right" } {
  const preset = SEAT_LAYOUTS[count]?.[order];
  if (preset) return preset;
  if (count <= 1) return { left: "50%", top: "6%", cards: "right" };
  const t = order / Math.max(1, count - 1);
  const start = Math.PI * 1.18;
  const end = Math.PI * 1.82;
  const ang = start + (end - start) * t;
  const left = 50 + Math.cos(ang) * 34;
  const top = 18 + Math.sin(ang) * 14;
  const edge = order === 0 || order === count - 1;
  return {
    left: `${left}%`,
    top: `${top}%`,
    cards: edge ? (left < 50 ? "right" : "left") : left < 50 ? "right" : "left",
  };
}

export function TableScene({
  hand,
  dealing,
  revealShowdown,
  hint,
  worldId = "village",
  logs = [],
}: {
  hand: PokerHand;
  dealing: boolean;
  revealShowdown: boolean;
  hint: DrawHint | null;
  worldId?: WorldId;
  logs?: string[];
}) {
  const playerIndex = hand.seats.findIndex((seat) => seat.isPlayer);
  const player = hand.seats[playerIndex];
  const opponents = hand.seats
    .map((seat, index) => ({ seat, index }))
    .filter(({ seat }) => !seat.isPlayer);
  const playerWon = hand.handOver && hand.winners.includes(playerIndex);

  return (
    <div className="paper-table-stage" data-testid="table-scene" data-world={worldId}>
      <div className="paper-table-oval" aria-hidden={false}>
        <div className="paper-table-felt">
          <div className="paper-table-board" data-testid="board-cards">
            {Array.from({ length: 5 }).map((_, index) =>
              hand.board[index] ? (
                <PlayingCard
                  key={`${hand.board[index].rank}${hand.board[index].suit}-${index}`}
                  card={hand.board[index]}
                  small
                  animateDeal
                  dealIndex={index}
                />
              ) : (
                <div key={`slot-${index}`} className="paper-card-slot" />
              ),
            )}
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
          return (
            <PaperOpponent
              key={seat.id}
              seat={seat}
              order={order}
              acting={hand.toAct === index && !hand.handOver}
              winner={hand.handOver && hand.winners.includes(index)}
              left={place.left}
              top={place.top}
              cardsSide={place.cards}
              dealing={dealing}
              revealShowdown={revealShowdown}
            />
          );
        })}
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
        <div className="paper-table-hole">
          <PlayingCard card={player.hole[0]} animateDeal={dealing} dealIndex={0} hot={Boolean(hint?.hot)} />
          <PlayingCard card={player.hole[1]} animateDeal={dealing} dealIndex={1} hot={Boolean(hint?.hot)} />
        </div>
        <p className="paper-table-meta">
          {player.folded ? "你已弃牌" : playerHandLabel(hand)} · 注 {player.bet} · 余 {player.stack}
        </p>
        {hint ? (
          <p className="paper-draw-banner" data-testid="draw-hint">
            {hint.label}
          </p>
        ) : null}
      </div>

      {playerWon ? (
        <div className="paper-confetti" aria-hidden>
          {Array.from({ length: 14 }).map((_, index) => (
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
  acting,
  winner,
  left,
  top,
  cardsSide,
  dealing,
  revealShowdown,
}: {
  seat: Seat;
  order: number;
  acting: boolean;
  winner: boolean;
  left: string;
  top: string;
  cardsSide: "left" | "right";
  dealing: boolean;
  revealShowdown: boolean;
}) {
  const cast = paperCastBySeat(order);
  return (
    <div
      className={`paper-opp ${acting ? "is-acting" : ""} ${seat.folded ? "is-folded" : ""} ${winner ? "is-winner" : ""}`}
      style={{ left, top, ["--sway-duration" as string]: acting ? "0.7s" : `${2.4 + (order % 4) * 0.3}s` }}
      data-testid="seated-character"
    >
      {acting ? <span className="paper-think-bubble">…</span> : null}
      {seat.bet > 0 ? <span className="paper-bet-bubble">{seat.bet}</span> : null}
      <div className={`paper-opp-head cards-${cardsSide}`}>
        <div className="paper-opp-bust paper-sway">
          <PaperAsset src={cast.bust} alt={cast.name} label={cast.name} emoji={cast.emoji} width={52} height={72} />
        </div>
        <div className={`paper-opp-cards ${seat.folded ? "is-folded" : ""}`}>
          <PlayingCard
            card={seat.hole[0]}
            hidden={!revealShowdown || seat.folded}
            tiny
            animateDeal={dealing}
            dealIndex={order}
            flipReveal={revealShowdown && !seat.folded}
          />
          <PlayingCard
            card={seat.hole[1]}
            hidden={!revealShowdown || seat.folded}
            tiny
            animateDeal={dealing}
            dealIndex={order + 1}
            flipReveal={revealShowdown && !seat.folded}
          />
        </div>
      </div>
      <span className="paper-nameplate">{cast.name}</span>
      <span className="paper-opp-stack">
        <span className="paper-chip paper-chip-gold" />
        {seat.stack}
      </span>
    </div>
  );
}
