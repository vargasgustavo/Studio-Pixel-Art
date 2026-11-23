import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Cpu, Loader2 } from 'lucide-react';
import { getAppConfig } from '../../config/appConfig';

export interface PixelBootScreenProps {
  isOpen: boolean;
  onComplete: () => void;
}

/**
 * Constrói a imagem estática oficial 32x32 em alta definição do emblema PixelForge Studio
 * (Escudo Obsidiana + Bigorna de Forja + Espada Pixel Ciano/Ouro + Brilhos).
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

  // 4. Estrelas / Faíscas estáticas da arte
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
 * Renderiza a imagem estática em resolução máxima 32x32 diretamente no canvas,
 * sem alterar ou animar os pixels da imagem durante o carregamento.
 */
function renderStaticEmblemToCanvas(
  canvas: HTMLCanvasElement | null,
  master32: Uint8ClampedArray
): void {
  if (!canvas) return;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return;

  const size = canvas.width;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  const cellPx = size / 32;
  for (let gy = 0; gy < 32; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      const idx = (gy * 32 + gx) * 4;
      const r = master32[idx] ?? 0;
      const g = master32[idx + 1] ?? 0;
      const b = master32[idx + 2] ?? 0;
      const a = master32[idx + 3] ?? 0;
      if (a === 0) continue;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
      ctx.fillRect(
        Math.floor(gx * cellPx),
        Math.floor(gy * cellPx),
        Math.ceil(cellPx),
        Math.ceil(cellPx)
      );
    }
  }
}

function getLoadingStageMessage(progressPercent: number): string {
  if (progressPercent >= 100) {
    return 'Sistema carregado com sucesso (100%) — Estúdio pronto!';
  }
  if (progressPercent >= 75) {
    return 'Sincronizando Linha do Tempo, Onion Skin e Central de Ajuda...';
  }
  if (progressPercent >= 50) {
    return 'Ativando Conversor Imagem Real → Pixel Art & Recorte Proporcional...';
  }
  if (progressPercent >= 25) {
    return 'Carregando ferramentas raster, camadas e paletas de cores...';
  }
  return 'Inicializando motor gráfico 2D e buffers RGBA...';
}

const LOADING_MODULES = [
  { id: 'engine', label: 'Motor Gráfico 2D & Grades HD', threshold: 20 },
  { id: 'tools', label: 'Ferramentas, Camadas & Paletas', threshold: 45 },
  { id: 'img2px', label: 'Imagem Real → Pixel Art & Recorte', threshold: 70 },
  { id: 'anim', label: 'Timeline 2D, Exportação & Ajuda', threshold: 92 },
] as const;

export const PixelBootScreen: React.FC<PixelBootScreenProps> = ({ isOpen, onComplete }) => {
  const appConfig = getAppConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);

  const master32 = useMemo(() => buildMasterEmblem32(), []);

  // Renderiza a imagem estática uma única vez ao abrir a splash screen
  useEffect(() => {
    if (!isOpen) return;
    renderStaticEmblemToCanvas(canvasRef.current, master32);
  }, [isOpen, master32]);

  useEffect(() => {
    if (!isOpen) {
      setProgress(0);
      return;
    }

    const startTime = Date.now();
    const durationMs = 2100;

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(timer);
        window.setTimeout(() => {
          onComplete();
        }, 280);
      }
    }, 35);

    return () => window.clearInterval(timer);
  }, [isOpen, onComplete]);

  if (!isOpen) return null;

  const stageLabel = getLoadingStageMessage(progress);

  return (
    <div
      className="pf-boot-screen"
      data-testid="pixel-boot-screen"
      role="region"
      aria-label="Tela de carregamento do PixelForge Studio"
      onClick={onComplete}
    >
      <div
        className="pf-boot-card"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '480px', maxWidth: '94vw', padding: '24px 26px', gap: '14px' }}
      >
        <div className="pf-boot-res-pill" data-testid="boot-resolution-badge">
          <Cpu size={12} />
          <span>PIXELFORGE STUDIO ENGINE • v{appConfig.version}</span>
        </div>

        {/* Imagem Estática Oficial do Sistema */}
        <div
          className="pf-boot-logo-stage"
          style={{
            width: '156px',
            height: '156px',
            padding: '12px',
            borderRadius: '16px',
            background: 'radial-gradient(circle, rgba(56, 189, 248, 0.14) 0%, #090b10 75%)',
            border: '1px solid rgba(245, 158, 11, 0.45)',
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.55)',
          }}
        >
          <canvas
            ref={canvasRef}
            width={160}
            height={160}
            data-testid="boot-logo-canvas"
            className="pf-boot-logo-canvas"
            style={{ width: '132px', height: '132px', display: 'block' }}
          />
        </div>

        <div style={{ textAlign: 'center' }}>
          <h1 className="pf-boot-title" style={{ margin: '0 0 4px 0', fontSize: '21px' }}>
            {appConfig.appName}
          </h1>
          <p className="pf-boot-subtitle" style={{ margin: 0 }}>
            Criação de Pixel Art, Conversão de Imagens Reais & Animação 2D
          </p>
        </div>

        {/* Checklist de Sub-sistemas Carregados */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            width: '100%',
          }}
        >
          {LOADING_MODULES.map((mod) => {
            const loaded = progress >= mod.threshold;
            return (
              <div
                key={mod.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  backgroundColor: loaded
                    ? 'rgba(16, 185, 129, 0.10)'
                    : 'rgba(255, 255, 255, 0.03)',
                  border: `1px solid ${
                    loaded ? 'rgba(16, 185, 129, 0.35)' : 'var(--pf-border)'
                  }`,
                  fontSize: '10.5px',
                  color: loaded ? 'var(--pf-text-primary)' : 'var(--pf-text-secondary)',
                }}
              >
                {loaded ? (
                  <CheckCircle2 size={12} style={{ color: '#10b981', flexShrink: 0 }} />
                ) : (
                  <Loader2 size={12} style={{ color: 'var(--pf-accent)', flexShrink: 0 }} />
                )}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {mod.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Barra Contínua de Progresso de Carregamento do Sistema */}
        <div
          aria-label="Progresso de carregamento do sistema"
          style={{
            width: '100%',
            height: '12px',
            backgroundColor: '#141926',
            borderRadius: '999px',
            border: '1px solid var(--pf-border-strong)',
            overflow: 'hidden',
            padding: '2px',
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              borderRadius: '999px',
              background: 'linear-gradient(90deg, #f59e0b 0%, #38bdf8 100%)',
              transition: 'width 60ms linear',
            }}
          />
        </div>

        <div className="pf-boot-telemetry" style={{ width: '100%' }}>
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
          style={{ alignSelf: 'center', marginTop: '2px', padding: '5px 14px' }}
        >
          Entrar no Estúdio Agora →
        </button>
      </div>
    </div>
  );
};
