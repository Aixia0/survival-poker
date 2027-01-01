"use client";

import { useState, type CSSProperties } from "react";
import { PaperAsset } from "@/components/game/paper-asset";
import { PAPER_CAST, VILLAGE_LANDSCAPE_BG, WEAPON_ICON } from "@/components/game/paper-looks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { worldName } from "@/lib/game/combat";
import {
  buyInOptions,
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
  onEquip,
  onSelectWorld,
  onBuyWeapon,
  onBuyMaterial,
  onBuyBlueprint,
  onCraft,
  onSimUnlock,
  onSimGrant,
  onSimDemon,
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
  onEquip: (weapon: WeaponId) => void;
  onSelectWorld: (id: WorldId) => void;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyMaterial: (id: MaterialId) => void;
  onBuyBlueprint: (id: BlueprintId) => void;
  onCraft: (id: BlueprintId) => void;
  onSimUnlock: () => void;
  onSimGrant: () => void;
  onSimDemon: () => void;
}) {
  const world = worldById(game.currentWorld);
  const seated = canSit(game);
  const fightReady = canFight(game);
  const weapon = WEAPON_INFO[game.equippedWeapon];
  const stats = levelStats(game.level);
  const [mapOpen, setMapOpen] = useState(false);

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
        <span className="sr-only" data-testid="win-streak">
          连胜 {game.worldStreaks[game.currentWorld] ?? 0}
        </span>
        <span className="sr-only">
          经验 {game.xp}/{xpToNext(game.level)}
        </span>
      </header>

      <div className="hub-stage">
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

        <div className="hub-cast" aria-hidden>
          {PAPER_CAST.slice(0, 3).map((cast, index) => (
            <span key={cast.key} className={`hub-cast-figure hub-cast-${cast.key} paper-sway`} style={swayStyle(index + 5)}>
              <PaperAsset src={cast.full} alt={cast.name} label={cast.name} emoji={cast.emoji} width={72} height={96} />
            </span>
          ))}
        </div>
        <button type="button" className="hub-prop hub-table" onClick={onTable} data-testid="hub-table">
          <span className="paper-sway" style={swayStyle(0)}>
            <span className="paper-nameplate">牌桌</span>
          </span>
        </button>
        <button type="button" className="hub-prop hub-shop" onClick={onShop} data-testid="shop-button">
          <span className="paper-sway" style={swayStyle(1)}>
            <span className="paper-nameplate">商店摊</span>
          </span>
        </button>
        <button type="button" className="hub-prop hub-map" onClick={() => setMapOpen(true)} data-testid="hub-map">
          <span className="paper-sway" style={swayStyle(2)}>
            <span className="paper-nameplate">告示牌</span>
          </span>
        </button>
        <button
          type="button"
          className="hub-prop hub-path"
          onClick={onFight}
          disabled={!fightReady}
          data-testid="hub-path"
        >
          <span className="paper-sway" style={swayStyle(3)}>
            <span className="paper-nameplate">村口小径</span>
          </span>
        </button>
        <div className="hub-prop hub-rack" data-testid="weapon-rack">
          <span className="paper-sway" style={swayStyle(4)}>
            <PaperAsset
              className="hub-rack-icon"
              src={WEAPON_ICON[game.equippedWeapon]}
              alt={weapon.name}
              label={weapon.name}
              width={64}
              height={40}
            />
            <span className="paper-nameplate">武器架</span>
          </span>
        </div>
        <div className="sr-only" data-testid="village-shop">
          商店门口
        </div>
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

      <div className="hub-actions">
        <Button
          className="paper-btn-raise h-12 w-full"
          disabled={!seated}
          onClick={onTable}
          data-testid="sit-button"
        >
          {seated
            ? `${game.currentWorld === "demon" ? "特殊牌" : "入座"} · ${game.gold} 金`
            : `金币不足 ${world.minBuyIn}`}
        </Button>
        <Button
          className="paper-btn-call h-12 w-full"
          onClick={onFight}
          disabled={!fightReady}
          data-testid="fight-button"
        >
          {fightReady ? `出村 · ${world.enemyName}` : game.finaleWon ? "终局已完成" : "先赢特殊牌"}
        </Button>
      </div>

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
            <DialogDescription>开通下一处要连胜、等级，并打倒当前头目。</DialogDescription>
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
          <div className="hub-shop-grid">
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
          <div className="flex flex-wrap gap-2">
            {buyInOptions(game.gold, game.currentWorld).map((value) => (
              <Button key={value} className="paper-btn-raise" onClick={() => onSit(value)} data-testid={`buyin-${value}`}>
                带上 {value} 金
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
