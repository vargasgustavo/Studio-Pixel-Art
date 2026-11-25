import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Cpu, Loader2 } from 'lucide-react';
import { getAppConfig } from '../../config/appConfig';

export interface PixelBootScreenProps {
  isOpen: boolean;
  onComplete: () => void;
}

/**
 * Constrói a imagem estática oficial 32x32 em alta definição do emblema PixelForge Studio
 * — Opção 3: "Espírito do Pixel" (Mascote Fênix / Chama Criativa com olhos ciano
 * emergindo de uma grade isométrica de paleta de cores em Coral #F43F5E, Ouro #FBBF24 e Turquesa #06B6D4).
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

  // 1. Escudo Hexagonal Obsidiana Quente (2..29, 2..29)
  for (let y = 2; y <= 29; y++) {
    for (let x = 2; x <= 29; x++) {
      const dx = Math.max(0, Math.abs(x - 15.5) - 10.5);
      const dy = Math.max(0, Math.abs(y - 15.5) - 10.5);
      if (dx + dy <= 3.5) {
        const isBorder = x === 2 || x === 29 || y === 2 || y === 29 || dx + dy >= 2.5;
        const isInnerRim = !isBorder && (x === 3 || x === 28 || y === 3 || y === 28);
        if (isBorder) {
          setPx(x, y, 244, 63, 94); // Coral Carmesim #F43F5E
        } else if (isInnerRim) {
          setPx(x, y, 88, 60, 128); // Roxo Borda #583C80
        } else {
          const checker = ((x + y) & 1) === 0 ? 5 : 0;
          setPx(x, y, 17 + checker, 11 + checker, 26 + checker);
        }
      }
    }
  }

  // 2. Grade Isométrica de Paleta de Cores na Base (y = 22..27)
  for (let x = 9; x <= 22; x++) {
    setPx(x, 22, 6, 182, 212); // Turquesa #06B6D4
    setPx(x, 23, 14, 116, 144);
  }
  const paletteBlocks: readonly [number, number, number, number, number][] = [
    [7, 24, 251, 191, 36],
    [8, 24, 251, 191, 36],
    [9, 25, 245, 158, 11],
    [10, 25, 245, 158, 11],
    [11, 26, 244, 63, 94],
    [12, 26, 244, 63, 94],
    [13, 27, 6, 182, 212],
    [14, 27, 6, 182, 212],
    [17, 27, 56, 189, 248],
    [18, 27, 56, 189, 248],
    [19, 26, 244, 63, 94],
    [20, 26, 244, 63, 94],
    [21, 25, 251, 191, 36],
    [22, 25, 251, 191, 36],
    [23, 24, 6, 182, 212],
    [24, 24, 6, 182, 212],
  ];
  for (const [bx, by, br, bg, bb] of paletteBlocks) {
    setPx(bx, by, br, bg, bb);
  }

  // 3. Asas em Blocos de Pixel da Fênix (Espírito do Pixel)
  for (let step = 0; step < 6; step++) {
    const lx = 5 + step;
    const rx = 26 - step;
    const wy = 9 + step;
    // Penas superiores Ouro Solar (#FBBF24)
    setPx(lx, wy - 2, 254, 240, 138);
    setPx(rx, wy - 2, 254, 240, 138);
    setPx(lx, wy - 1, 251, 191, 36);
    setPx(rx, wy - 1, 251, 191, 36);
    // Penas centrais Coral Carmesim (#F43F5E)
    setPx(lx, wy, 244, 63, 94);
    setPx(rx, wy, 244, 63, 94);
    setPx(lx, wy + 1, 225, 29, 72);
    setPx(rx, wy + 1, 225, 29, 72);
    // Penas inferiores Turquesa Elétrico (#06B6D4)
    setPx(lx, wy + 2, 6, 182, 212);
    setPx(rx, wy + 2, 6, 182, 212);
  }

  // 4. Corpo, Crista de Chama e Olhos Ciano da Fênix (x = 12..19, y = 5..21)
  for (let y = 5; y <= 21; y++) {
    for (let x = 13; x <= 18; x++) {
      if (y <= 8) {
        setPx(x, y, 251, 191, 36); // Crista Ouro Solar
      } else if (y <= 15) {
        setPx(x, y, 244, 63, 94); // Corpo Coral
      } else {
        setPx(x, y, 225, 29, 72); // Cauda Carmesim
      }
    }
  }
  // Núcleo dourado do peito
  for (let y = 13; y <= 17; y++) {
    setPx(15, y, 251, 191, 36);
    setPx(16, y, 254, 240, 138);
  }
  // Olhos Ciano Luminosos (#38BDF8 / #E0F2FE)
  setPx(13, 10, 56, 189, 248);
  setPx(14, 10, 224, 242, 254);
  setPx(17, 10, 224, 242, 254);
  setPx(18, 10, 56, 189, 248);
  // Bico dourado
  setPx(15, 11, 254, 240, 138);
  setPx(16, 11, 251, 191, 36);

  // 5. Partículas de Pixels Flutuantes
  const sparks: readonly [number, number, number, number, number][] = [
    [8, 6, 251, 191, 36],
    [23, 6, 244, 63, 94],
    [6, 18, 6, 182, 212],
    [25, 18, 251, 191, 36],
    [11, 5, 244, 63, 94],
    [20, 5, 6, 182, 212],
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

        {/* Imagem Estática Oficial do Sistema — Opção 3: Espírito do Pixel */}
        <div
          className="pf-boot-logo-stage"
          style={{
            position: 'relative',
            width: '164px',
            height: '164px',
            padding: '8px',
            borderRadius: '18px',
            background: 'radial-gradient(circle, rgba(244, 63, 94, 0.22) 0%, #0c0812 75%)',
            border: '2px solid rgba(244, 63, 94, 0.65)',
            boxShadow: '0 8px 32px rgba(244, 63, 94, 0.25), 0 8px 28px rgba(0, 0, 0, 0.65)',
            overflow: 'hidden',
          }}
        >
          <canvas
            ref={canvasRef}
            width={160}
            height={160}
            data-testid="boot-logo-canvas"
            className="pf-boot-logo-canvas"
            style={{ width: '144px', height: '144px', display: 'block', borderRadius: '12px' }}
          />
          <img
            src="/identities/concept_3_spirit.jpg"
            alt="Emblema Espírito do Pixel — PixelForge Studio"
            style={{
              position: 'absolute',
              inset: '6px',
              width: 'calc(100% - 12px)',
              height: 'calc(100% - 12px)',
              objectFit: 'cover',
              borderRadius: '12px',
              pointerEvents: 'none',
            }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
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
              background: 'linear-gradient(90deg, #f43f5e 0%, #fbbf24 55%, #06b6d4 100%)',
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
