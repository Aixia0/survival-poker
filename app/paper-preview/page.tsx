import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PlayingCard } from "@/components/game/playing-card";

export default function PaperPreviewPage() {
  return (
    <main className="paper-preview paper-shell" data-world="village">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <p className="text-sm font-bold tracking-[0.2em]">纸艺预览 · 阶段 1</p>
        <h1 className="text-3xl">纸牌小镇</h1>
        <section className="paper-panel p-4">
          <h2 className="mb-3 text-lg">纸牌</h2>
          <div className="paper-preview-row">
            <PlayingCard card={{ rank: 14, suit: "h" }} />
            <PlayingCard card={{ rank: 13, suit: "d" }} />
            <PlayingCard card={{ rank: 12, suit: "s" }} />
            <PlayingCard card={{ rank: 11, suit: "c" }} />
            <PlayingCard hidden />
          </div>
        </section>
        <section className="paper-panel p-4">
          <h2 className="mb-3 text-lg">按钮五色</h2>
          <div className="grid grid-cols-2 gap-2">
            <Button className="paper-btn-fold">弃牌</Button>
            <Button className="paper-btn-check">过牌</Button>
            <Button className="paper-btn-call">跟注</Button>
            <Button className="paper-btn-raise">加注</Button>
            <Button className="paper-btn-allin col-span-2">全下</Button>
          </div>
        </section>
        <section className="paper-panel p-4">
          <h2 className="mb-3 text-lg">组件皮肤</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge>奶油纸</Badge>
            <Badge variant="secondary">湖蓝</Badge>
            <Badge variant="destructive">危险</Badge>
            <span className="paper-nameplate">狡狐阿狸</span>
          </div>
          <Progress value={62} />
          <div className="mt-4 paper-chip-stack">
            <span className="paper-chip paper-chip-gold" />
            <span className="paper-chip paper-chip-red" />
            <span className="paper-chip paper-chip-gold" />
          </div>
        </section>
      </div>
    </main>
  );
}
