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
  best = false,
  delayMs,
}: {
  card?: Card;
  hidden?: boolean;
  small?: boolean;
  tiny?: boolean;
  dealIndex?: number;
  animateDeal?: boolean;
  hot?: boolean;
  flipReveal?: boolean;
  /** 摊牌时属于赢家最佳五张，金框高亮 */
  best?: boolean;
  delayMs?: number;
}) {
  const sizeClass = tiny ? "paper-card-tiny" : small ? "paper-card-small" : "paper-card";
  const delay = `${delayMs ?? dealIndex * 70}ms`;

  if (hidden || !card) {
    return (
      <div
        className={cn("paper-card-back", sizeClass, animateDeal && "paper-deal")}
        style={animateDeal ? { animationDelay: delay } : undefined}
        aria-hidden={!card}
      >
        {tiny ? null : <span className="paper-card-back-mark">纸</span>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "paper-card-face",
        sizeClass,
        isRed(card.suit) ? "is-red" : "is-black",
        animateDeal && "paper-deal",
        hot && "is-hot",
        best && "is-best",
        flipReveal && "paper-flip",
      )}
      style={animateDeal || flipReveal ? { animationDelay: delay } : undefined}
    >
      {hot ? <span className="paper-spark paper-spark-a" /> : null}
      {hot ? <span className="paper-spark paper-spark-b" /> : null}
      {hot ? <span className="paper-spark paper-spark-c" /> : null}
      <div className="paper-card-rank">{RANK_MARK[card.rank]}</div>
      <div className="paper-card-suit">{SUIT_MARK[card.suit]}</div>
      <div className="paper-card-rank paper-card-rank-end">{RANK_MARK[card.rank]}</div>
    </div>
  );
}
