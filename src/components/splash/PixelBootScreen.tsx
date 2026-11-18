import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getAppConfig } from '../../config/appConfig';

export interface PixelBootScreenProps {
  isOpen: boolean;
  onComplete: () => void;
}

/**
 * Constrói a matriz 32x32 RGBA oficial do emblema PixelForge Studio
 * (Escudo Obsidiana + Bigorna de Forja + Espada Pixel Ciano/Ouro + Faíscas).
 */
export function buildMasterEmblem32(): Uint8ClampedArray {
  const W = 32;
  const H = 32;
  const grid = new Uint8ClampedArray(W * H * 4);

  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    grid[i] = r;
    grid[i + 1] = g;
    grid[i + 2] = b;
    grid[i + 3] = a;
  };

  // 1. Escudo chanfrado (2..29, 2..29)
  for (let y = 2; y <= 29; y++) {
    for (let x = 2; x <= 29; x++) {
      const dx = Math.max(0, Math.abs(x - 15.5) - 10.5);
      const dy = Math.max(0, Math.abs(y - 15.5) - 10.5);
      if (dx + dy <= 3.5) {
        const isBorder = x === 2 || x === 29 || y === 2 || y === 29 || dx + dy >= 2.5;
        const isInnerRim = !isBorder && (x === 3 || x === 28 || y === 3 || y === 28);
        if (isBorder) {
          setPx(x, y, 245, 158, 11);
        } else if (isInnerRim) {
          setPx(x, y, 53, 64, 90);
        } else {
          const checker = ((x + y) & 1) === 0 ? 5 : 0;
          setPx(x, y, 13 + checker, 17 + checker, 27 + checker);
        }
      }
    }
  }

  // 2. Bigorna na base (y = 22..26)
  for (let x = 8; x <= 23; x++) setPx(x, 22, 148, 163, 184);
  for (let x = 6; x <= 25; x++) setPx(x, 23, 100, 116, 139);
  for (let x = 11; x <= 20; x++) setPx(x, 24, 71, 85, 105);
  for (let x = 9; x <= 22; x++) {
    setPx(x, 25, 100, 116, 139);
    setPx(x, 26, 51, 65, 85);
  }

  // 3. Lâmina da Espada (x = 13..18, y = 5..17)
  setPx(15, 5, 248, 250, 252);
  setPx(16, 5, 224, 242, 254);
  for (let y = 6; y <= 17; y++) {
    setPx(13, y, 15, 23, 42);
    setPx(14, y, 29, 78, 216);
    setPx(15, y, 56, 189, 248);
    setPx(16, y, 125, 211, 252);
    setPx(17, y, 248, 250, 252);
    setPx(18, y, 15, 23, 42);
  }

  // Guarda dourada (x = 9..22, y = 17..19)
  for (let x = 9; x <= 22; x++) {
    setPx(x, 17, 251, 191, 36);
    setPx(x, 18, 245, 158, 11);
    if (x >= 11 && x <= 20) setPx(x, 19, 180, 83, 9);
  }
  setPx(15, 18, 56, 189, 248);
  setPx(16, 18, 248, 250, 252);

  // Punho e Pomo (y = 20..22)
  for (let y = 20; y <= 21; y++) {
    setPx(15, y, 140, 110, 99);
    setPx(16, y, 109, 76, 65);
  }
  setPx(15, 22, 251, 191, 36);
  setPx(16, 22, 245, 158, 11);

  // 4. Faíscas de pixel art
  const sparks: readonly [number, number, number, number, number][] = [
    [7, 8, 245, 158, 11],
    [8, 8, 251, 191, 36],
    [7, 9, 251, 191, 36],
    [23, 7, 56, 189, 248],
    [24, 7, 248, 250, 252],
    [24, 8, 56, 189, 248],
    [6, 14, 56, 189, 248],
    [25, 13, 245, 158, 11],
    [24, 14, 251, 191, 36],
    [10, 11, 251, 191, 36],
    [21, 10, 56, 189, 248],
  ];
  for (const [sx, sy, sr, sg, sb] of sparks) {
    setPx(sx, sy, sr, sg, sb);
  }

  return grid;
}

/**
 * Renderiza o emblema em resolução progressiva (4x4 -> 8x8 -> 16x16 -> 32x32)
 * revelando os blocos de pixel conforme o progresso (0..100%).
 */
function renderProgressiveLogoToCanvas(
  canvas: HTMLCanvasElement | null,
  master32: Uint8ClampedArray,
  progressPercent: number
): { currentRes: number; stageLabel: string } {
  let currentRes = 4;
  let stageLabel = 'FASE 1/4 — Forjando Macro-Blocos (4×4 px)...';

  if (progressPercent >= 80) {
    currentRes = 32;
    stageLabel = 'FASE 4/4 — Emblema Pixel-Perfect Definido (32×32 px)!';
  } else if (progressPercent >= 50) {
    currentRes = 16;
    stageLabel = 'FASE 3/4 — Refinando Sub-Pixels, Luz & Sombra (16×16 px)...';
  } else if (progressPercent >= 22) {
    currentRes = 8;
    stageLabel = 'FASE 2/4 — Estruturando Silhueta & Bigorna (8×8 px)...';
  }

  if (!canvas) return { currentRes, stageLabel };
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return { currentRes, stageLabel };

  const size = canvas.width;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  const step = 32 / currentRes; // 8, 4, 2 ou 1
  const cellPx = size / currentRes;
  const totalCells = currentRes * currentRes;
  // Quantidade de células reveladas dentro do estágio atual
  const revealRatio = Math.min(1, (progressPercent + 15) / 95);
  const maxRevealedCells = Math.ceil(totalCells * revealRatio);

  let cellCounter = 0;
  for (let gy = 0; gy < currentRes; gy++) {
    for (let gx = 0; gx < currentRes; gx++) {
      cellCounter++;
      if (cellCounter > maxRevealedCells) continue;

      // Amostra o centro do bloco correspondente na matriz 32x32
      const sx = Math.min(31, Math.floor((gx + 0.5) * step));
      const sy = Math.min(31, Math.floor((gy + 0.5) * step));
      const idx = (sy * 32 + sx) * 4;
      const r = master32[idx] ?? 0;
      const g = master32[idx + 1] ?? 0;
      const b = master32[idx + 2] ?? 0;
      const a = master32[idx + 3] ?? 0;
      if (a === 0) continue;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
      // Em resoluções baixas (4x4, 8x8, 16x16), deixa 1px de espaçamento entre os blocos para efeito visual de construção em pixels
      const gap = currentRes < 32 ? 1.5 : 0.4;
      ctx.fillRect(
        Math.floor(gx * cellPx),
        Math.floor(gy * cellPx),
        Math.ceil(cellPx - gap),
        Math.ceil(cellPx - gap)
      );
    }
  }

  return { currentRes, stageLabel };
}

export const PixelBootScreen: React.FC<PixelBootScreenProps> = ({ isOpen, onComplete }) => {
  const appConfig = getAppConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);

  const master32 = useMemo(() => buildMasterEmblem32(), []);

  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      return;
    }

    const startTime = Date.now();
    const durationMs = 2300;

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(timer);
        window.setTimeout(() => {
          onComplete();
        }, 320);
      }
    }, 35);

    return () => window.clearInterval(timer);
  }, [isOpen, onComplete]);

  const { currentRes, stageLabel } = useMemo(() => {
    return renderProgressiveLogoToCanvas(canvasRef.current, master32, progress);
  }, [master32, progress]);

  useEffect(() => {
    renderProgressiveLogoToCanvas(canvasRef.current, master32, progress);
  }, [master32, progress, isOpen]);

  if (!isOpen) return null;

  const totalBlocks = 20;
  const filledBlocks = Math.round((progress / 100) * totalBlocks);

  return (
    <div
      className="pf-boot-screen"
      data-testid="pixel-boot-screen"
      role="region"
      aria-label="Tela de carregamento do PixelForge Studio"
      onClick={onComplete}
    >
      <div className="pf-boot-card" onClick={(e) => e.stopPropagation()}>
        <div className="pf-boot-res-pill" data-testid="boot-resolution-badge">
          <Sparkles size={12} />
          <span>
            RESOLUÇÃO DA LOGO: {currentRes}×{currentRes} PIXELS
          </span>
        </div>

        <div className="pf-boot-logo-stage">
          <canvas
            ref={canvasRef}
            width={192}
            height={192}
            data-testid="boot-logo-canvas"
            className="pf-boot-logo-canvas"
          />
        </div>

        <h1 className="pf-boot-title">{appConfig.appName}</h1>
        <p className="pf-boot-subtitle">
          Estúdio Desktop & Mobile para Criação e Animação 2D em Pixel Art • v{appConfig.version}
        </p>

        {/* Barra de Carregamento Segmentada Estilo Jogos Retrô */}
        <div className="pf-boot-progress-track" aria-label="Progresso de carregamento">
          {Array.from({ length: totalBlocks }).map((_, idx) => {
            const active = idx < filledBlocks;
            return (
              <div
                key={idx}
                className={`pf-boot-progress-cell ${active ? 'pf-boot-progress-cell--filled' : ''}`}
              />
            );
          })}
        </div>

        <div className="pf-boot-telemetry">
          <span className="pf-boot-stage-label" data-testid="boot-stage-label">
            {stageLabel}
          </span>
          <strong className="pf-boot-percent">{progress}%</strong>
        </div>

        <button
          type="button"
          className="pf-mini-btn"
          onClick={onComplete}
          data-testid="skip-boot-screen-btn"
          style={{ alignSelf: 'center', marginTop: '4px', padding: '4px 12px' }}
        >
          Entrar no Estúdio Agora →
        </button>
      </div>
    </div>
  );
};
