"use client";

import { PaperAsset } from "@/components/game/paper-asset";
import { paperCastBySeat, TAVERN_BG } from "@/components/game/paper-looks";
import { PlayingCard } from "@/components/game/playing-card";
import type { DrawHint } from "@/lib/game/draws";
import type { PokerHand, Seat } from "@/lib/game/poker";
import { playerHandLabel } from "@/lib/game/poker";
import type { WorldId } from "@/lib/game/types";

const SEAT_LAYOUTS: Record<number, Array<{ left: string; top: string }>> = {
  4: [
    { left: "9%", top: "36%" },
    { left: "35%", top: "9%" },
    { left: "65%", top: "9%" },
    { left: "91%", top: "36%" },
  ],
  5: [
    { left: "8%", top: "38%" },
    { left: "27%", top: "14%" },
    { left: "50%", top: "7%" },
    { left: "73%", top: "14%" },
    { left: "92%", top: "38%" },
  ],
  6: [
    { left: "7.5%", top: "40%" },
    { left: "23%", top: "15%" },
    { left: "41%", top: "7%" },
    { left: "59%", top: "7%" },
    { left: "77%", top: "15%" },
    { left: "92.5%", top: "40%" },
  ],
};

function seatPlace(count: number, order: number): { left: string; top: string } {
  const preset = SEAT_LAYOUTS[count]?.[order];
  if (preset) return preset;
  if (count <= 1) return { left: "50%", top: "10%" };
  const t = order / Math.max(1, count - 1);
  const start = Math.PI * 1.18;
  const end = Math.PI * 1.82;
  const ang = start + (end - start) * t;
  const left = 50 + Math.cos(ang) * 34;
  const top = 22 + Math.sin(ang) * 14;
  return { left: `${left}%`, top: `${top}%` };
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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="paper-table-bg" src={TAVERN_BG} alt="" aria-hidden />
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
  revealShowdown,
}: {
  seat: Seat;
  order: number;
  acting: boolean;
  winner: boolean;
  left: string;
  top: string;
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
      {seat.bet > 0 && !seat.folded ? <span className="paper-bet-bubble">{seat.bet}</span> : null}
      {seat.folded ? <span className="paper-fold-mark">弃</span> : null}
      <div className="paper-opp-head">
        <div className="paper-opp-bust paper-sway">
          <PaperAsset src={cast.bust} alt={cast.name} label={cast.name} emoji={cast.emoji} width={72} height={104} />
        </div>
        {revealShowdown && !seat.folded ? (
          <div className="paper-opp-cards is-reveal">
            <PlayingCard card={seat.hole[0]} small flipReveal />
            <PlayingCard card={seat.hole[1]} small flipReveal />
          </div>
        ) : null}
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
