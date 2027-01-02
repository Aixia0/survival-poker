"use client";

import { useState, type CSSProperties } from "react";
import { PaperAsset } from "@/components/game/paper-asset";
import {
  BATTLE_EMBLEM,
  HUB_BAKED,
  HUB_BUNNY,
  HUB_CAT,
  HUB_FOX,
  HUB_FROG,
  HUB_OWL,
  HUB_RACCOON,
  VILLAGE_LANDSCAPE_BG,
  WEAPON_ICON,
} from "@/components/game/paper-looks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { worldName } from "@/lib/game/combat";
import { BOSS_ANIMALS, type BossAnimalId } from "@/lib/game/boss-duel";
import { PaperScene } from "@/components/game/paper-scene";
import {
  buyInOptions,
  defaultBuyIn,
  canFight,
  canSit,
  combatPower,
  unlockStatus,
  worldBuyIn,
} from "@/lib/game/survival";
import type { BlueprintId, GameState, MaterialId, WeaponId, WorldId } from "@/lib/game/types";
import {
  BLUEPRINT_IDS,
  BLUEPRINT_INFO,
  canCraft,
  MATERIAL_IDS,
  MATERIAL_INFO,
  SHOP_WEAPON_IDS,
  WEAPON_IDS,
  WEAPON_INFO,
} from "@/lib/game/weapons";
import { levelStats, WORLD_ORDER, worldById, xpToNext } from "@/lib/game/worlds";

function swayStyle(index: number): CSSProperties {
  return {
    ["--sway-duration" as string]: `${2.4 + (index % 5) * 0.24}s`,
    ["--sway-delay" as string]: `${(index % 4) * 0.28}s`,
  };
}

export function HubScene({
  game,
  panic,
  debug,
  overlay,
  onTable,
  onShop,
  onFight,
  onCloseOverlay,
  onSit,
  onDuel,
  onEquip,
  onSelectWorld,
  onBuyWeapon,
  onBuyMaterial,
  onBuyBlueprint,
  onCraft,
  onSimUnlock,
  onSimGrant,
  onSimDemon,
  onSceneMode,
}: {
  game: GameState;
  panic: string[];
  debug: boolean;
  overlay: "shop" | "buyin" | null;
  onTable: () => void;
  onShop: () => void;
  onFight: () => void;
  onCloseOverlay: () => void;
  onSit: (buyIn: number) => void;
  onDuel: (animal: BossAnimalId, buyInBb: number, elite: boolean) => void;
  onEquip: (weapon: WeaponId) => void;
  onSelectWorld: (id: WorldId) => void;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyMaterial: (id: MaterialId) => void;
  onBuyBlueprint: (id: BlueprintId) => void;
  onCraft: (id: BlueprintId) => void;
  onSimUnlock: () => void;
  onSimGrant: () => void;
  onSimDemon: () => void;
  onSceneMode: (mode: "baked" | "paper" | "image") => void;
}) {
  const world = worldById(game.currentWorld);
  const seated = canSit(game);
  const fightReady = canFight(game);
  const weapon = WEAPON_INFO[game.equippedWeapon];
  const stats = levelStats(game.level);
  const [mapOpen, setMapOpen] = useState(false);
  const buyIns = buyInOptions(game.gold, game.currentWorld);
  const [pickedBuyIn, setPickedBuyIn] = useState<number | null>(null);
  const [duelAnimal, setDuelAnimal] = useState<BossAnimalId>("ali");
  const [duelElite, setDuelElite] = useState(false);
  const sceneMode = game.hubSceneMode ?? "baked";
  const [shopTab, setShopTab] = useState<"weapons" | "items">("weapons");
  const selectedBuyIn = pickedBuyIn != null && buyIns.includes(pickedBuyIn) ? pickedBuyIn : defaultBuyIn(game.gold, game.currentWorld);

  return (
    <div className="hub-shell" data-testid="village-screen" data-world={game.currentWorld}>
      <header className="hub-hud">
        <span className={`paper-pill ${game.gold < worldBuyIn(game.currentWorld) ? "is-warn" : ""}`}>金 {game.gold}</span>
        <span className="paper-pill" data-testid="player-level">
          Lv {game.level}
        </span>
        <span className="paper-pill hub-hud-weapon" data-testid="equipped-weapon">
          <PaperAsset src={WEAPON_ICON[game.equippedWeapon]} alt={weapon.name} label={weapon.name} width={22} height={22} />
          {weapon.name}
        </span>
        <span className="paper-pill">{worldName(game.currentWorld)}</span>
        <span className="sr-only" data-testid="combat-power">
          战力 {combatPower(game)}
        </span>
        <span className="sr-only" data-testid="level-stats">
          伤+{stats.damage} 弹+{stats.extraPellets}
        </span>
        <span className="paper-pill" data-testid="reputation">
          ⭐ 声望 {game.reputation ?? 0}
        </span>
        <span className="sr-only" data-testid="win-streak">
          累计胜场 {game.worldWins?.[game.currentWorld] ?? 0}
        </span>
        <span className="sr-only">
          经验 {game.xp}/{xpToNext(game.level)}
        </span>
        <button type="button" className="paper-pill hub-scene-toggle" data-testid="scene-toggle"
          onClick={() => onSceneMode(sceneMode === "baked" ? "paper" : sceneMode === "paper" ? "image" : "baked")} title="切换主界面：烘焙整图 / 纸艺SVG / 旧背景图">
          {sceneMode === "baked" ? "🖼 整图" : sceneMode === "paper" ? "🎨 纸艺" : "🏞 旧图"}
        </button>
      </header>

      <div className="hub-stage">
        {sceneMode === "baked" ? (<div className="hub-baked-frame">
          <PaperAsset className="hub-bg" src={HUB_BAKED} alt={`${world.name}小镇整图`} label={world.name} emoji="🏞️" width={2048} height={1152} />
          <button type="button" className="hub-hotzone is-shop" onClick={onShop} data-testid="shop-button" aria-label="杂货铺（商店与武器）">
            <span className="paper-nameplate">杂货铺 · 武器</span>
          </button>
          <button type="button" className="hub-hotzone is-table" onClick={onTable} data-testid="hub-table" aria-label="牌桌入座">
            <span className="hub-sit-sign" data-testid="sit-button">{seated ? `🪑 ${game.currentWorld === "demon" ? "特殊牌" : "入座"}` : `金币不足 ${world.minBuyIn}`}</span>
          </button>
          <button type="button" className="hub-hotzone is-map" onClick={() => setMapOpen(true)} data-testid="hub-map" aria-label="告示牌地图">
            <span className="paper-nameplate">告示牌</span>
          </button>
          <button type="button" className="hub-hotzone is-path" onClick={onFight} disabled={!fightReady} data-testid="hub-path" aria-label="村口小径出村战斗">
            <span className="hub-battle-emblem" aria-hidden>
              <PaperAsset src={BATTLE_EMBLEM} alt="" label="出村" emoji="⚔️" width={1447} height={1461} />
            </span>
            <span className="hub-path-sign" data-testid="fight-button">{fightReady ? `出村 · ${world.enemyName}` : game.finaleWon ? "终局已完成" : "先赢特殊牌"}</span>
          </button>
        </div>) : sceneMode === "paper" ? (
          <PaperScene
            seated={seated}
            fightReady={fightReady}
            enemyName={world.enemyName}
            minBuyIn={world.minBuyIn}
            isDemon={game.currentWorld === "demon"}
            onShop={onShop}
            onTable={onTable}
            onMap={() => setMapOpen(true)}
            onFight={onFight}
          />
        ) : (<>
        <PaperAsset
          className="hub-bg"
          src={VILLAGE_LANDSCAPE_BG}
          alt={`${world.name}纸景`}
          label={world.name}
          emoji="🏞️"
          width={1920}
          height={1080}
        />
        <div className="hub-sky-block" aria-hidden />
        <div className="hub-ground-block" aria-hidden />

        <button type="button" className="hub-entrance hub-entrance-shop" onClick={onShop} data-testid="shop-button" aria-label="商店摊">
          <span className="paper-nameplate">商店摊</span>
          <span className="hub-entrance-figure paper-sway" style={swayStyle(1)}>
            <PaperAsset src={HUB_FOX} alt="摊铺老板狐狸阿狸" label="阿狸" emoji="🦊" width={616} height={1102} />
          </span>
        </button>
        <button
          type="button"
          className="hub-entrance hub-entrance-table"
          onClick={onTable}
          data-testid="hub-table"
          aria-label="牌桌入座"
        >
          <span className="hub-table-figure is-raccoon paper-sway" style={swayStyle(3)} aria-hidden>
            <PaperAsset src={HUB_RACCOON} alt="" label="阿浣" emoji="🦝" width={616} height={916} />
          </span>
          <span className="hub-table-figure is-cat paper-sway" style={swayStyle(4)} aria-hidden>
            <PaperAsset src={HUB_CAT} alt="" label="夜瞳" emoji="🐱" width={568} height={935} />
          </span>
          <span className="hub-table-figure is-frog paper-sway" style={swayStyle(2)} aria-hidden>
            <PaperAsset src={HUB_FROG} alt="" label="呱仔" emoji="🐸" width={636} height={1015} />
          </span>
          <span className="hub-table-figure is-bunny paper-sway" style={swayStyle(0)} aria-hidden>
            <PaperAsset src={HUB_BUNNY} alt="" label="团团" emoji="🐰" width={636} height={1049} />
          </span>
          <span className="hub-sit-sign" data-testid="sit-button">
            {seated ? `🪑 ${game.currentWorld === "demon" ? "特殊牌" : "入座"}` : `金币不足 ${world.minBuyIn}`}
          </span>
        </button>
        <button type="button" className="hub-entrance hub-entrance-map" onClick={() => setMapOpen(true)} data-testid="hub-map" aria-label="告示牌地图">
          <span className="paper-nameplate">告示牌</span>
        </button>
        <span className="hub-path-owl paper-sway" style={swayStyle(2)} aria-hidden>
          <PaperAsset src={HUB_OWL} alt="" label="老枭" emoji="🦉" width={594} height={959} />
        </span>
        <button
          type="button"
          className="hub-entrance hub-entrance-path"
          onClick={onFight}
          disabled={!fightReady}
          data-testid="hub-path"
          aria-label="村口小径出村战斗"
        >
          <span className="hub-battle-emblem" aria-hidden>
            <PaperAsset src={BATTLE_EMBLEM} alt="" label="出村" emoji="⚔️" width={1447} height={1461} />
          </span>
          <span className="hub-path-sign" data-testid="fight-button">
            {fightReady ? `出村 · ${world.enemyName}` : game.finaleWon ? "终局已完成" : "先赢特殊牌"}
          </span>
        </button>
        <div className="sr-only" data-testid="village-shop">
          商店门口
        </div>
        </>)}
        <div className="sr-only" data-testid="combat-panel">
          {world.name}割草
        </div>
      </div>

      {game.grantNotice ? (
        <p className="hub-note" data-testid="grant-notice">
          {game.grantNotice}
        </p>
      ) : null}
      {game.finaleWon ? (
        <p className="hub-note" data-testid="finale-won">
          魔王已倒。异界牌徒的终局打完了。
        </p>
      ) : null}
      {panic.length > 0 ? <p className="hub-note is-warn">{panic.join(" ")}</p> : null}

      {debug ? (
        <div className="hub-debug paper-panel" data-testid="debug-panel">
          <Button className="w-full" onClick={onSimUnlock} data-testid="sim-unlock">
            模拟开通下一处
          </Button>
          <Button className="w-full" onClick={onSimGrant} data-testid="sim-grant">
            模拟金币清零并领补助
          </Button>
          <Button className="w-full" onClick={onSimDemon} data-testid="sim-demon">
            模拟魔王城特殊牌胜利
          </Button>
        </div>
      ) : null}

      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="hub-dialog" data-testid="world-map">
          <DialogHeader>
            <DialogTitle>异界地图</DialogTitle>
            <DialogDescription>开通下一处要声望、累计胜场、等级，并打倒当前头目。</DialogDescription>
          </DialogHeader>
          <div className="hub-card-list">
            {WORLD_ORDER.map((id) => {
              const info = worldById(id);
              const status = unlockStatus(game, id);
              const current = game.currentWorld === id;
              return (
                <Button
                  key={id}
                  variant="outline"
                  className="h-auto min-h-11 w-full justify-start whitespace-normal py-2 text-left"
                  disabled={!status.unlocked}
                  onClick={() => {
                    onSelectWorld(id);
                    setMapOpen(false);
                  }}
                  data-testid={`world-${id}`}
                  data-locked={status.unlocked ? "0" : "1"}
                >
                  {info.name}
                  {current ? " · 当前" : ""}
                  {status.unlocked ? ` · 带入 ${info.minBuyIn}` : ` · ${status.reason}`}
                </Button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={overlay === "shop"} onOpenChange={(open) => !open && onCloseOverlay()}>
        <DialogContent className="hub-dialog hub-dialog-wide" data-testid="shop-screen">
          <DialogHeader>
            <DialogTitle>武器、材料和图纸</DialogTitle>
            <DialogDescription>现货随时能买。图纸加材料可以自己打。</DialogDescription>
          </DialogHeader>
          <p className="hub-shop-gold">
            <span className="paper-chip paper-chip-gold" aria-hidden />
            你有 {game.gold} 金
          </p>
          <div className="hub-shop-tabs" role="tablist" aria-label="商店页签">
            <button type="button" role="tab" aria-selected={shopTab === "weapons"} className={shopTab === "weapons" ? "is-active" : ""} onClick={() => setShopTab("weapons")} data-testid="shop-tab-weapons">🔫 武器</button>
            <button type="button" role="tab" aria-selected={shopTab === "items"} className={shopTab === "items" ? "is-active" : ""} onClick={() => setShopTab("items")} data-testid="shop-tab-items">🧺 道具材料</button>
          </div>
          <div className="hub-shop-grid">
            {shopTab === "weapons" ? (<>
            <section>
              <h3 className="hub-shop-title"><span>武器</span></h3>
              {SHOP_WEAPON_IDS.map((id) => {
                const item = WEAPON_INFO[id];
                const owned = game.weapons.includes(id);
                const equipped = game.equippedWeapon === id;
                const afford = game.gold >= item.price;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`hub-trade-card ${owned ? "is-owned" : ""} ${!owned && !afford ? "is-poor" : ""}`}
                    disabled={owned ? equipped : !afford}
                    onClick={() => (owned ? onEquip(id) : onBuyWeapon(id))}
                    data-testid={`buy-weapon-${id}`}
                  >
                    <span className="hub-trade-icon">
                      <PaperAsset src={WEAPON_ICON[id]} alt={item.name} label={item.name} emoji="🔫" width={64} height={44} />
                    </span>
                    <span className="hub-trade-main">
                      <span className="hub-trade-name">{item.name}</span>
                      <span className="hub-trade-detail">{item.detail}</span>
                    </span>
                    {equipped ? (
                      <span className="hub-trade-badge is-equipped">已装备</span>
                    ) : owned ? (
                      <span className="hub-trade-badge">已有 · 换上</span>
                    ) : (
                      <span className="hub-trade-price">
                        <span className="paper-chip paper-chip-gold" aria-hidden />
                        {item.price} 金
                      </span>
                    )}
                  </button>
                );
              })}
            </section>
            <section>
              <h3 className="hub-shop-title"><span>已有武器</span></h3>
              {WEAPON_IDS.filter((id) => game.weapons.includes(id)).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`hub-trade-card is-owned ${game.equippedWeapon === id ? "is-equipped-card" : ""}`}
                  disabled={game.equippedWeapon === id}
                  onClick={() => onEquip(id)}
                  data-testid={`equip-${id}`}
                >
                  <span className="hub-trade-icon">
                    <PaperAsset src={WEAPON_ICON[id]} alt={WEAPON_INFO[id].name} label={WEAPON_INFO[id].name} width={64} height={44} />
                  </span>
                  <span className="hub-trade-main">
                    <span className="hub-trade-name">{WEAPON_INFO[id].name}</span>
                    <span className="hub-trade-detail">{WEAPON_INFO[id].detail}</span>
                  </span>
                  <span className={`hub-trade-badge ${game.equippedWeapon === id ? "is-equipped" : ""}`}>
                    {game.equippedWeapon === id ? "已装备 · 手上" : "换上"}
                  </span>
                </button>
              ))}
            </section>
            </>) : (<>
            <section>
              <h3 className="hub-shop-title"><span>材料</span></h3>
              {MATERIAL_IDS.map((id) => {
                const afford = game.gold >= MATERIAL_INFO[id].price;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`hub-trade-card ${afford ? "" : "is-poor"}`}
                    disabled={!afford}
                    onClick={() => onBuyMaterial(id)}
                    data-testid={`buy-material-${id}`}
                  >
                    <span className="hub-trade-icon hub-trade-emoji" aria-hidden>
                      {id === "scrap" ? "🧱" : id === "powder" ? "🧨" : "💎"}
                    </span>
                    <span className="hub-trade-main">
                      <span className="hub-trade-name">
                        {MATERIAL_INFO[id].name}
                        <span className="hub-trade-count">现有 {game.materials[id]}</span>
                      </span>
                      <span className="hub-trade-detail">{MATERIAL_INFO[id].detail}</span>
                    </span>
                    <span className="hub-trade-price">
                      <span className="paper-chip paper-chip-gold" aria-hidden />
                      {MATERIAL_INFO[id].price} 金
                    </span>
                  </button>
                );
              })}
            </section>
            <section>
              <h3 className="hub-shop-title"><span>图纸与锻造</span></h3>
              {BLUEPRINT_IDS.map((id) => {
                const print = BLUEPRINT_INFO[id];
                const ownedPrint = game.blueprints[id];
                const crafted = game.weapons.includes(print.weaponId);
                const afford = game.gold >= print.price;
                const craftable = canCraft(game.blueprints, game.materials, game.weapons, id);
                return (
                  <div key={id} className="hub-print-block">
                    <button
                      type="button"
                      className={`hub-trade-card ${ownedPrint ? "is-owned" : ""} ${!ownedPrint && !afford ? "is-poor" : ""}`}
                      disabled={ownedPrint || !afford}
                      onClick={() => onBuyBlueprint(id)}
                      data-testid={`buy-print-${id}`}
                    >
                      <span className="hub-trade-icon hub-trade-emoji" aria-hidden>📜</span>
                      <span className="hub-trade-main">
                        <span className="hub-trade-name">{print.name}</span>
                        <span className="hub-trade-detail">{print.detail}</span>
                      </span>
                      {ownedPrint ? (
                        <span className="hub-trade-badge">已有</span>
                      ) : (
                        <span className="hub-trade-price">
                          <span className="paper-chip paper-chip-gold" aria-hidden />
                          {print.price} 金
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className={`hub-trade-card is-craft ${crafted ? "is-owned" : ""} ${!crafted && !craftable ? "is-poor" : ""}`}
                      disabled={!craftable}
                      onClick={() => onCraft(id)}
                      data-testid={`craft-${id}`}
                    >
                      <span className="hub-trade-icon">
                        <PaperAsset src={WEAPON_ICON[print.weaponId]} alt={WEAPON_INFO[print.weaponId].name} label={WEAPON_INFO[print.weaponId].name} width={64} height={44} />
                      </span>
                      <span className="hub-trade-main">
                        <span className="hub-trade-name">
                          {crafted ? WEAPON_INFO[print.weaponId].name : `按图打造 ${WEAPON_INFO[print.weaponId].name}`}
                        </span>
                        <span className="hub-trade-detail">
                          需废铁 {print.cost.scrap} · 火药 {print.cost.powder} · 晶核 {print.cost.core}
                        </span>
                      </span>
                      {crafted ? <span className="hub-trade-badge">已打出</span> : null}
                    </button>
                  </div>
                );
              })}
            </section>
            </>)}
          </div>
          <Button variant="ghost" onClick={onCloseOverlay} data-testid="shop-back">
            回村里
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={overlay === "buyin"} onOpenChange={(open) => !open && onCloseOverlay()}>
        <DialogContent className="hub-dialog" data-testid="buyin-screen">
          <DialogHeader>
            <DialogTitle>{game.currentWorld === "demon" ? "魔王城特殊牌" : `${world.name}牌桌`}</DialogTitle>
            <DialogDescription>
              桌上五到七人。盲注 {world.smallBlind}/{world.bigBlind}。你现在有 {game.gold} 金。
            </DialogDescription>
          </DialogHeader>
          {buyIns.length > 0 && selectedBuyIn != null ? (
            <>
              <div className="hub-buyin-chips" role="radiogroup" aria-label="选择带入金币">
                {buyIns.map((value, index) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={value === selectedBuyIn}
                    className={`hub-buyin-chip chip-${index % 4} ${value === selectedBuyIn ? "is-selected" : ""}`}
                    onClick={() => setPickedBuyIn(value)}
                    data-testid={`buyin-${value}`}
                  >
                    <span className="hub-buyin-chip-value">{Math.round(value / world.bigBlind)}BB</span>
                    <span className="hub-buyin-chip-unit">{value} 金</span>
                  </button>
                ))}
              </div>
              <p className="hub-buyin-summary">
                盲注 {world.smallBlind}/{world.bigBlind} · 带入 {Math.round(selectedBuyIn / world.bigBlind)}BB（{selectedBuyIn} 金）· 带入后剩余 {game.gold - selectedBuyIn} 金
              </p>
              <Button
                className="paper-btn-raise hub-buyin-confirm"
                onClick={() => onSit(selectedBuyIn)}
                data-testid="buyin-confirm"
              >
                🪑 入座开局
              </Button>
              <div className="hub-duel-box" data-testid="duel-box">
                <p className="hub-duel-title">⚔️ 或选对手 Boss 单挑（买入即生命池，净赢BB打血）</p>
                <div className="hub-duel-animals">
                  {(Object.keys(BOSS_ANIMALS) as BossAnimalId[]).map((id) => (
                    <button key={id} type="button"
                      className={`hub-duel-animal ${duelAnimal === id ? "is-selected" : ""}`}
                      onClick={() => setDuelAnimal(id)} data-testid={`duel-${id}`}
                      title={BOSS_ANIMALS[id].mechanic}>
                      {BOSS_ANIMALS[id].emoji} {BOSS_ANIMALS[id].name}
                    </button>
                  ))}
                </div>
                <p className="hub-buyin-summary">
                  {BOSS_ANIMALS[duelAnimal].mechanic} · 带入 {Math.round(selectedBuyIn / world.bigBlind)}BB
                  · 奖励倍率 ×{Math.min(1.5, 60 / Math.round(selectedBuyIn / world.bigBlind)).toFixed(2)}
                  <label className="hub-duel-elite">
                    <input type="checkbox" checked={duelElite} onChange={(e) => setDuelElite(e.target.checked)} /> 精英（血×1.3）
                  </label>
                </p>
                <Button className="paper-btn-allin hub-buyin-confirm"
                  onClick={() => onDuel(duelAnimal, Math.round(selectedBuyIn / world.bigBlind), duelElite)}
                  data-testid="duel-confirm">
                  ⚔️ 单挑 {BOSS_ANIMALS[duelAnimal].name}
                </Button>
              </div>
            </>
          ) : (
            <p className="hub-buyin-summary">金币不够带入，先去出村割草赚一点，或等今日补助。</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
