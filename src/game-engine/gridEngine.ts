import { BUILD_CATALOG } from "./buildCatalog";
import { BuildItemId, PlacedTile, Resources } from "@/core-family/types";

export interface GridEngineCallbacks {
  onSelectCell: (gx: number, gy: number) => void;
  onPlaceTile: (tile: PlacedTile, nextInventory: Resources, nextEnergy: number) => void;
  onFeedback: (message: string) => void;
}

export interface EngineStateInput {
  gridSize: number;
  selectedItemId: BuildItemId | null;
  inventory: Resources;
  energyBalance: number;
  playMinutesBalance: number;
  tiles: PlacedTile[];
  readOnly?: boolean;
}

export class GridCampEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GridEngineCallbacks;
  private state: EngineStateInput;

  private rafId: number | null = null;
  private hoveredCell: { x: number; y: number } | null = null;
  private selectedCell: { x: number; y: number } = { x: 7, y: 7 };
  private playerPos: { x: number; y: number } = { x: 4, y: 4 };

  private readonly tileSize = 44;
  private readonly padding = 24;

  constructor(canvas: HTMLCanvasElement, initialState: EngineStateInput, callbacks: GridEngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo inicializar el contexto 2D del canvas");
    this.ctx = ctx;
    this.state = initialState;
    this.callbacks = callbacks;

    this.handleResize = this.handleResize.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.loop = this.loop.bind(this);

    this.attachEvents();
    this.handleResize();
    this.start();
  }

  public updateState(next: Partial<EngineStateInput>) {
    this.state = { ...this.state, ...next };
  }

  public tryPlaceAt(gx: number, gy: number) {
    if (gx < 0 || gy < 0 || gx >= this.state.gridSize || gy >= this.state.gridSize) return;

    this.selectedCell = { x: gx, y: gy };
    this.callbacks.onSelectCell(gx, gy);

    const itemId = this.state.selectedItemId;
    if (!itemId || this.state.readOnly) {
      this.playerPos = { x: gx, y: gy };
      return;
    }

    if (this.state.playMinutesBalance <= 0) {
      this.callbacks.onFeedback("Modo descanso: completá misiones para sumar minutos.");
      return;
    }

    if (this.state.tiles.some((t) => t.x === gx && t.y === gy)) {
      this.callbacks.onFeedback("Esa celda ya está ocupada.");
      return;
    }

    const item = BUILD_CATALOG[itemId];
    if (this.state.energyBalance < item.energyCost) {
      this.callbacks.onFeedback(`Necesitás ${item.energyCost} de energía para construir.`);
      return;
    }

    const nextInventory: Resources = {
      wood: this.state.inventory.wood - (item.cost.wood ?? 0),
      stone: this.state.inventory.stone - (item.cost.stone ?? 0),
      fiber: this.state.inventory.fiber - (item.cost.fiber ?? 0),
    };

    if (nextInventory.wood < 0 || nextInventory.stone < 0 || nextInventory.fiber < 0) {
      this.callbacks.onFeedback(`No alcanzan materiales para ${item.label}.`);
      return;
    }

    const newTile: PlacedTile = { x: gx, y: gy, itemId, placedAt: new Date().toISOString() };
    this.callbacks.onPlaceTile(newTile, nextInventory, this.state.energyBalance - item.energyCost);
  }

  private getOffsetX(): number {
    const width = this.canvas.clientWidth;
    const totalGridPx = this.state.gridSize * this.tileSize;
    return Math.max(this.padding, Math.floor((width - totalGridPx) / 2));
  }

  private screenToGrid(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.getOffsetX();
    const y = clientY - rect.top - this.padding;
    const gx = Math.floor(x / this.tileSize);
    const gy = Math.floor(y / this.tileSize);

    if (gx < 0 || gy < 0 || gx >= this.state.gridSize || gy >= this.state.gridSize) return null;
    return { x: gx, y: gy };
  }

  private handlePointerMove(e: PointerEvent) {
    this.hoveredCell = this.screenToGrid(e.clientX, e.clientY);
  }

  private handlePointerDown(e: PointerEvent) {
    const cell = this.screenToGrid(e.clientX, e.clientY);
    if (cell) this.tryPlaceAt(cell.x, cell.y);
  }

  private handleKeyDown(e: KeyboardEvent) {
    let dx = 0;
    let dy = 0;
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") dy = -1;
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") dy = 1;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") dx = -1;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") dx = 1;

    if (dx !== 0 || dy !== 0) {
      e.preventDefault();
      this.playerPos = {
        x: Math.max(0, Math.min(this.state.gridSize - 1, this.playerPos.x + dx)),
        y: Math.max(0, Math.min(this.state.gridSize - 1, this.playerPos.y + dy)),
      };
      this.selectedCell = { ...this.playerPos };
      this.callbacks.onSelectCell(this.selectedCell.x, this.selectedCell.y);
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.tryPlaceAt(this.selectedCell.x, this.selectedCell.y);
    }
  }

  private handleResize() {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : 640;
    const boardPx = this.state.gridSize * this.tileSize + this.padding * 2;
    const height = Math.max(360, Math.min(boardPx, window.innerHeight * 0.58));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private attachEvents() {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.handleKeyDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.handleKeyDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
  }

  private start() {
    this.rafId = requestAnimationFrame(this.loop);
  }

  private loop() {
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private render() {
    const { ctx, tileSize, padding } = this;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#1f2e24";
    ctx.fillRect(0, 0, width, height);

    const totalGridPx = this.state.gridSize * tileSize;
    const offsetX = this.getOffsetX();
    const offsetY = padding;

    for (let gy = 0; gy < this.state.gridSize; gy++) {
      for (let gx = 0; gx < this.state.gridSize; gx++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? "#2d4735" : "#284030";
        ctx.fillRect(offsetX + gx * tileSize, offsetY + gy * tileSize, tileSize - 2, tileSize - 2);
      }
    }

    for (const tile of this.state.tiles) {
      const def = BUILD_CATALOG[tile.itemId];
      if (!def) continue;
      const px = offsetX + tile.x * tileSize;
      const py = offsetY + tile.y * tileSize;
      ctx.fillStyle = def.color;
      ctx.fillRect(px + 5, py + 5, tileSize - 12, tileSize - 12);
      ctx.strokeStyle = def.accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 5, tileSize - 12, tileSize - 12);
    }

    const activeCell = this.hoveredCell ?? this.selectedCell;
    if (activeCell) {
      const px = offsetX + activeCell.x * tileSize;
      const py = offsetY + activeCell.y * tileSize;
      ctx.strokeStyle = !this.state.readOnly && this.state.selectedItemId ? "#fbbf24" : "#93c5fd";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 1, py + 1, tileSize - 4, tileSize - 4);
    }

    const plX = offsetX + this.playerPos.x * tileSize + tileSize / 2 - 1;
    const plY = offsetY + this.playerPos.y * tileSize + tileSize / 2 - 1;
    ctx.beginPath();
    ctx.arc(plX, plY, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    if (!this.state.readOnly && this.state.playMinutesBalance <= 0) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      ctx.fillRect(offsetX, offsetY, totalGridPx, totalGridPx);
    }
  }
}
