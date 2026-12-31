"use client";

import { useEffect, useState } from "react";
import { CharacterPortrait, PlayerHands, TableFeltDecor, TableLamp } from "@/components/game/pixel-art";
import { PlayingCard } from "@/components/game/playing-card";
import type { DrawHint } from "@/lib/game/draws";
import type { PokerHand, Seat } from "@/lib/game/poker";
import { playerHandLabel } from "@/lib/game/poker";
import type { WorldId } from "@/lib/game/types";
import { worldById } from "@/lib/game/worlds";

type SeatZone = "left" | "across" | "right";

function zoneCounts(count: number): { left: number; across: number; right: number } {
  if (count <= 3) return { left: 1, across: Math.max(1, count - 2), right: 1 };
  if (count === 4) return { left: 1, across: 2, right: 1 };
  if (count === 5) return { left: 2, across: 1, right: 2 };
  return { left: 2, across: 2, right: 2 };
}

function zoneSlot(
  count: number,
  order: number,
): { zone: SeatZone; index: number; zoneCount: number } {
  const counts = zoneCounts(count);
  if (order < counts.left) return { zone: "left", index: order, zoneCount: counts.left };
  if (order < counts.left + counts.across) {
    return { zone: "across", index: order - counts.left, zoneCount: counts.across };
  }
  return {
    zone: "right",
    index: order - counts.left - counts.across,
    zoneCount: counts.right,
  };
}

function spread(index: number, zoneCount: number, start: number, end: number): number {
  if (zoneCount <= 1) return (start + end) / 2;
  return start + (index / (zoneCount - 1)) * (end - start);
}

function seatAround(
  count: number,
  order: number,
  compact: boolean,
): { left: string; top: string; scale: number; zone: SeatZone } {
  const slot = zoneSlot(count, order);
  if (slot.zone === "across") {
    const left = spread(slot.index, slot.zoneCount, compact ? 32 : 34, compact ? 68 : 66);
    return { left: `${left}%`, top: compact ? "16%" : "13%", scale: 1, zone: slot.zone };
  }
  const left = slot.zone === "left" ? (compact ? 7 : 8) : compact ? 93 : 92;
  const top = spread(slot.index, slot.zoneCount, compact ? 28 : 26, compact ? 56 : 52);
  return { left: `${left}%`, top: `${top}%`, scale: 1, zone: slot.zone };
}

function cardAround(count: number, order: number, compact: boolean): { left: string; top: string } {
  const slot = zoneSlot(count, order);
  if (slot.zone === "across") {
    const left = spread(slot.index, slot.zoneCount, compact ? 34 : 36, compact ? 66 : 64);
    return { left: `${left}%`, top: compact ? "12%" : "14%" };
  }
  const left = slot.zone === "left" ? (compact ? 16 : 14) : compact ? 84 : 86;
  const top = spread(slot.index, slot.zoneCount, compact ? 28 : 26, compact ? 52 : 48);
  return { left: `${left}%`, top: `${top}%` };
}

function shortName(name: string): string {
  return name.length > 3 ? name.slice(-2) : name;
}

export function TableScene({
  hand,
  dealing,
  revealShowdown,
  hint,
  worldId = "village",
}: {
  hand: PokerHand;
  dealing: boolean;
  revealShowdown: boolean;
  hint: DrawHint | null;
  worldId?: WorldId;
}) {
  const world = worldById(worldId);
  const [compact, setCompact] = useState(false);
  const playerIndex = hand.seats.findIndex((seat) => seat.isPlayer);
  const player = hand.seats[playerIndex];
  const opponents = hand.seats
    .map((seat, index) => ({ seat, index }))
    .filter(({ seat }) => !seat.isPlayer);
  const portraitScale = compact ? 2 : 4;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <div
      className={`seatview-stage ${compact ? "is-compact" : ""}`}
      data-testid="table-scene"
      data-world={worldId}
    >
      <div className="seatview-room" aria-hidden>
        <div
          className="seatview-wall"
          style={{
            background: `repeating-linear-gradient(90deg, ${world.sky} 0 18px, ${world.ground} 18px 36px)`,
          }}
        />
        <div
          className="seatview-floor"
          style={{
            background: `repeating-linear-gradient(90deg, ${world.ground} 0 22px, ${world.sky} 22px 44px)`,
          }}
        />
        <div className="seatview-beam seatview-beam-l" />
        <div className="seatview-beam seatview-beam-r" />
        <TableLamp />
        <div className="seatview-glow" />
      </div>

      <div className="seatview-cast" data-testid="table-characters">
        {opponents.map(({ seat, index }, order) => {
          const place = seatAround(opponents.length, order, compact);
          return (
            <SeatedOpponent
              key={seat.id}
              seat={seat}
              acting={hand.toAct === index && !hand.handOver}
              left={place.left}
              top={place.top}
              scale={place.scale}
              zone={place.zone}
              portraitScale={portraitScale}
              compact={compact}
            />
          );
        })}
      </div>

      <div className="seatview-table">
        <div
          className="seatview-rail"
          style={{
            background: `repeating-linear-gradient(90deg, ${world.rail} 0 10px, ${world.ground} 10px 20px)`,
          }}
        />
        <div
          className="seatview-felt"
          style={{
            background: `radial-gradient(circle at 50% 36%, ${world.felt}, ${world.ground} 80%)`,
          }}
        >
          <div className="seatview-opp-cards">
            {opponents.map(({ seat }, order) => {
              const place = cardAround(opponents.length, order, compact);
              return (
                <div
                  key={`${seat.id}-cards`}
                  className={`seatview-opp-pair ${seat.folded ? "is-folded" : ""}`}
                  style={{ left: place.left, top: place.top }}
                >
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
              );
            })}
          </div>

          <div className="seatview-center">
            <div className="seatview-board" data-testid="board-cards">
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
                  <div key={`slot-${index}`} className="pixel-card-slot" />
                ),
              )}
            </div>
            <div className="seatview-pot-row">
              <TableFeltDecor pot={hand.pot} />
              <p className="seatview-pot" data-testid="table-pot">
                底池 {hand.pot}
              </p>
            </div>
          </div>

          <div className="seatview-near" data-testid="player-hole">
            <PlayerHands />
            <div className="seatview-hole">
              <PlayingCard card={player.hole[0]} animateDeal={dealing} dealIndex={0} hot={Boolean(hint?.hot)} />
              <PlayingCard card={player.hole[1]} animateDeal={dealing} dealIndex={1} hot={Boolean(hint?.hot)} />
            </div>
            <p className="seatview-player-meta">
              {player.folded ? "你已弃牌" : playerHandLabel(hand)} · 你的注 {player.bet} · 余 {player.stack}
            </p>
            {hint ? (
              <p className="pixel-draw-banner" data-testid="draw-hint">
                {hint.label}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function SeatedOpponent({
  seat,
  acting,
  left,
  top,
  scale,
  zone,
  portraitScale,
  compact,
}: {
  seat: Seat;
  acting: boolean;
  left: string;
  top: string;
  scale: number;
  zone: "left" | "across" | "right";
  portraitScale: number;
  compact: boolean;
}) {
  return (
    <div
      className={`seatview-sitter is-${zone} ${acting ? "is-acting" : ""} ${seat.folded ? "is-folded" : ""}`}
      style={{ left, top, transform: `translateX(-50%) scale(${scale})` }}
      data-testid="seated-character"
      data-zone={zone}
    >
      <div className="seatview-chair" aria-hidden />
      <CharacterPortrait name={seat.name} opponentId={seat.opponentId} scale={portraitScale} />
      <p className="seatview-sitter-name">
        {compact ? shortName(seat.name) : seat.name}
        {seat.folded ? " · 弃" : ""}
      </p>
      <p className="seatview-sitter-stack">
        {seat.stack}/{seat.bet}
      </p>
    </div>
  );
}
