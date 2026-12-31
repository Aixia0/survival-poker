import { RANK_MARK, SUIT_MARK, isRed } from "@/lib/game/cards";
import type { Card } from "@/lib/game/types";
import { cn } from "@/lib/utils";

export function PlayingCard({
  card,
  hidden = false,
  small = false,
  tiny = false,
  dealIndex = 0,
  animateDeal = false,
  hot = false,
  flipReveal = false,
}: {
  card?: Card;
  hidden?: boolean;
  small?: boolean;
  tiny?: boolean;
  dealIndex?: number;
  animateDeal?: boolean;
  hot?: boolean;
  flipReveal?: boolean;
}) {
  const sizeClass = tiny ? "pixel-card-tiny" : small ? "pixel-card-small" : "pixel-card";
  const delay = `${dealIndex * 70}ms`;

  if (hidden || !card) {
    return (
      <div
        className={cn("pixel-card-back", sizeClass, animateDeal && "pixel-deal")}
        style={animateDeal ? { animationDelay: delay } : undefined}
        aria-hidden={!card}
      >
        <span className="pixel-card-back-mark">牌</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "pixel-card-face",
        sizeClass,
        isRed(card.suit) ? "is-red" : "is-black",
        animateDeal && "pixel-deal",
        hot && "is-hot",
        flipReveal && "pixel-flip",
      )}
      style={animateDeal || flipReveal ? { animationDelay: delay } : undefined}
    >
      {hot ? <span className="pixel-spark pixel-spark-a" /> : null}
      {hot ? <span className="pixel-spark pixel-spark-b" /> : null}
      {hot ? <span className="pixel-spark pixel-spark-c" /> : null}
      <div className="pixel-card-rank">{RANK_MARK[card.rank]}</div>
      <div className="pixel-card-suit">{SUIT_MARK[card.suit]}</div>
      <div className="pixel-card-rank pixel-card-rank-end">{RANK_MARK[card.rank]}</div>
    </div>
  );
}
