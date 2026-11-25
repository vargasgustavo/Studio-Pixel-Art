import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getAppConfig } from '../../config/appConfig';
import { useEditorStore } from '../../store/editorStore';
import {
  buildLayeredEmblem32,
   buildMasterEmblem32,
  clamp01,
  DEFAULT_SPLASH_TIMING,
  easeInOutCubic,
  easeOutBackControlled,
  easeOutCubic,
  easeOutQuint,
  EMBLEM_LAYER,
  getStoryboardStageInfo,
  LayeredEmblem32,
  SPLASH_THEMES,
  SplashThemeMode,
  StartupModuleDefinition,
} from './splashConfig';
import {
  createInitialSplashSnapshot,
  detectReducedMotionPreference,
  detectWarmStartSession,
  executeStartupModuleTaskSync,
  markWarmStartSessionCompleted,
  resetCorruptedLocalConfigForSafeMode,
  SplashMachineSnapshot,
  transitionSplashState,
} from './splashStateMachine';

export { buildMasterEmblem32 };

export interface PixelBootScreenProps {
  isOpen: boolean;
  onComplete: () => void;
  /** Permite simular erro de inicialização em testes automatizados (Seção 14) */
  simulateErrorInModule?: StartupModuleDefinition['id'];
  /** Permite simular timeout de inicialização em testes automatizados (Seção 10 e 14) */
  simulateTimeout?: boolean;
  /** Permite forçar modo de redução de movimento em testes de acessibilidade (Seção 13) */
  forceReducedMotion?: boolean;
}

/**
 * Renderiza o frame atual do Storyboard de 5 Etapas ("Forja Vetorial & Síntese Pixel-Art")
 * diretamente no Canvas 2D com aceleração de hardware e zero alocação de buffers.
 */
export function renderStoryboardEmblemToCanvas(
  canvas: HTMLCanvasElement | null,
  emblem: LayeredEmblem32,
  normalizedProgress: number,
  themeMode: SplashThemeMode,
  isReducedMotion: boolean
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
  const cellPx = size / 32;
  const p = isReducedMotion ? 1 : clamp01(normalizedProgress);
  const palette = SPLASH_THEMES[themeMode];

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  // Frações normalizadas de cada etapa do Storyboard
  const s1Progress = easeOutCubic(p / DEFAULT_SPLASH_TIMING.stage1EntryEnd);
  const s2Raw =
    (p - DEFAULT_SPLASH_TIMING.stage1EntryEnd) /
    (DEFAULT_SPLASH_TIMING.stage2VectorEnd - DEFAULT_SPLASH_TIMING.stage1EntryEnd);
  const s2Progress = easeInOutCubic(s2Raw);
  const s3Raw =
    (p - DEFAULT_SPLASH_TIMING.stage2VectorEnd) /
    (DEFAULT_SPLASH_TIMING.stage3SynthesisEnd - DEFAULT_SPLASH_TIMING.stage2VectorEnd);
  const s3Progress = easeOutQuint(s3Raw);
  const s4Raw =
    (p - DEFAULT_SPLASH_TIMING.stage3SynthesisEnd) /
    (1 - DEFAULT_SPLASH_TIMING.stage3SynthesisEnd);
  const s4Progress = easeOutBackControlled(s4Raw);

  // Linha de varredura de quantização (sobe de y = 28 até y = 2 durante a Etapa 3)
  const scanlineY = p >= DEFAULT_SPLASH_TIMING.stage3SynthesisEnd ? -1 : 28 - s3Progress * 27;

  // 1. Grade técnica de fundo e eixos de simetria (Etapas 1 e 2)
  if (p < 0.96) {
    const guideAlpha = (1 - clamp01((p - 0.72) / 0.24)) * 0.32 * s1Progress;
    if (guideAlpha > 0.01) {
      ctx.fillStyle = `rgba(6, 182, 212, ${guideAlpha.toFixed(3)})`;
      // Eixo vertical de simetria X = 16
      ctx.fillRect(Math.floor(size * 0.5), Math.floor(size * 0.08), 1, Math.floor(size * 0.84));
      // Eixo horizontal Y = 14
      ctx.fillRect(Math.floor(size * 0.08), Math.floor(size * 0.44), Math.floor(size * 0.84), 1);
    }
  }

  // 2. Eco Vetorial & Onion-Skin das Asas (Etapa 2: 180ms–620ms, antes da linha de varredura cristalizar os pixels)
  if (p >= DEFAULT_SPLASH_TIMING.stage1EntryEnd && p < 0.92 && typeof ctx.beginPath === 'function') {
    const vectorFade =
      clamp01(s2Progress) * (1 - clamp01((p - DEFAULT_SPLASH_TIMING.stage2VectorEnd) / 0.32));
    if (vectorFade > 0.02) {
      const onionSpread = (1 - easeOutCubic(s3Progress)) * cellPx * 1.4;

      const drawPhoenixWireframe = (offsetX: number, strokeColor: string, lineWidth: number) => {
        if (!ctx || typeof ctx.beginPath !== 'function') return;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        // Asa esquerda geométrica
        ctx.moveTo(15.5 * cellPx + offsetX, 13 * cellPx);
        ctx.lineTo(5.5 * cellPx + offsetX, 8.5 * cellPx);
        ctx.lineTo(9.5 * cellPx + offsetX, 16.5 * cellPx);
        ctx.closePath();
        // Asa direita geométrica
        ctx.moveTo(16.5 * cellPx + offsetX, 13 * cellPx);
        ctx.lineTo(26.5 * cellPx + offsetX, 8.5 * cellPx);
        ctx.lineTo(22.5 * cellPx + offsetX, 16.5 * cellPx);
        ctx.closePath();
        // Crista e corpo central
        ctx.moveTo(16 * cellPx + offsetX, 5 * cellPx);
        ctx.lineTo(19 * cellPx + offsetX, 11 * cellPx);
        ctx.lineTo(16 * cellPx + offsetX, 21 * cellPx);
        ctx.lineTo(13 * cellPx + offsetX, 11 * cellPx);
        ctx.closePath();
        ctx.stroke();
      };

      // Fantasma Onion-Skin Anterior (Ciano #06B6D4)
      drawPhoenixWireframe(
        -onionSpread,
        `rgba(6, 182, 212, ${(vectorFade * 0.45).toFixed(3)})`,
        1.25
      );
      // Fantasma Onion-Skin Posterior (Coral Rubi #F43F5E)
      drawPhoenixWireframe(
        onionSpread,
        `rgba(244, 63, 94, ${(vectorFade * 0.45).toFixed(3)})`,
        1.25
      );
      // Traço Vetorial Mestre Central (Ouro Solar #FBBF24)
      drawPhoenixWireframe(0, `rgba(251, 191, 36, ${(vectorFade * 0.85).toFixed(3)})`, 1.5);
    }
  }

  // 3. Pintura Celular 32x32 Camada por Camada conforme o Storyboard
  for (let gy = 0; gy < 32; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      const idx = gy * 32 + gx;
      const layer = emblem.layers[idx] ?? EMBLEM_LAYER.EMPTY;
      if (layer === EMBLEM_LAYER.EMPTY) continue;

      const i = idx * 4;
      const r = emblem.rgba[i] ?? 0;
      const g = emblem.rgba[i + 1] ?? 0;
      const b = emblem.rgba[i + 2] ?? 0;
      const a = emblem.rgba[i + 3] ?? 0;
      if (a === 0) continue;

      let cellAlpha = 0;
      let cellScale = 1;

      if (layer === EMBLEM_LAYER.SHIELD_BG || layer === EMBLEM_LAYER.SHIELD_RIM) {
        // Etapa 1: Escudo emerge do centro para as bordas
        const distFromCenter = Math.hypot(gx - 15.5, gy - 15.5) / 18;
        cellAlpha = clamp01((s1Progress * 1.35 - distFromCenter * 0.35) * (a / 255));
      } else if (layer === EMBLEM_LAYER.PALETTE_GRID) {
        // Etapa 2: Cascata harmônica dos 16 blocos de paleta do centro (colDist=0) para as pontas (colDist=9)
        const colDist = (emblem.paletteColumnOrder[idx] ?? 0) / 9;
        const blockProgress = clamp01((s2Progress * 1.35 - colDist * 0.45) * 1.4);
        cellAlpha = blockProgress * (a / 255);
        cellScale = 0.65 + 0.35 * blockProgress;
      } else if (
        layer === EMBLEM_LAYER.PHOENIX_WINGS ||
        layer === EMBLEM_LAYER.PHOENIX_BODY_CREST
      ) {
        // Etapa 3: Cristalização por Onda Scanline (de baixo y=27 para cima y=5)
        if (gy >= scanlineY) {
          const distBelowScan = clamp01((gy - scanlineY) / 3.5);
          cellAlpha = (0.35 + 0.65 * distBelowScan) * (a / 255);
          cellScale = 0.8 + 0.2 * distBelowScan;
        }
      } else if (layer === EMBLEM_LAYER.PHOENIX_EYES_SPARKS) {
        // Etapa 4: Olhos Ciano e Fagulhas de Pixel com micro-spring controlada (Follow-through)
        if (p >= DEFAULT_SPLASH_TIMING.stage3SynthesisEnd * 0.92) {
          const eyeProgress = clamp01(
            (p - DEFAULT_SPLASH_TIMING.stage3SynthesisEnd * 0.92) / 0.14
          );
          cellAlpha = eyeProgress * (a / 255);
          cellScale = Math.min(1.12, 0.75 + 0.25 * s4Progress);
        }
      }

      if (cellAlpha <= 0.01) continue;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${cellAlpha.toFixed(3)})`;
      const drawW = Math.ceil(cellPx * cellScale);
      const drawH = Math.ceil(cellPx * cellScale);
      const offsetX = (cellPx - drawW) * 0.5;
      const offsetY = (cellPx - drawH) * 0.5;

      ctx.fillRect(
        Math.floor(gx * cellPx + offsetX),
        Math.floor(gy * cellPx + offsetY),
        drawW,
        drawH
      );
    }
  }

  // 4. Feixe Luminoso da Linha de Varredura (Quantization Scanline Beam) durante a Etapa 3
  if (
    !isReducedMotion &&
    p >= DEFAULT_SPLASH_TIMING.stage2VectorEnd &&
    p < DEFAULT_SPLASH_TIMING.stage3SynthesisEnd &&
    scanlineY >= 2 &&
    scanlineY <= 28
  ) {
    const beamY = scanlineY * cellPx;
    if (typeof ctx.createLinearGradient === 'function') {
      const grad = ctx.createLinearGradient(size * 0.1, beamY, size * 0.9, beamY);
      grad.addColorStop(0, 'rgba(6, 182, 212, 0)');
      grad.addColorStop(0.25, palette.accentCyan);
      grad.addColorStop(0.5, palette.accentGold);
      grad.addColorStop(0.75, palette.accentPrimary);
      grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = palette.accentGold;
    }
    ctx.fillRect(Math.floor(3 * cellPx), Math.floor(beamY - 1.5), Math.ceil(26 * cellPx), 3);
  }
}

export const PixelBootScreen: React.FC<PixelBootScreenProps> = ({
  isOpen,
  onComplete,
  simulateErrorInModule,
  simulateTimeout,
  forceReducedMotion,
}) => {
  const appConfig = getAppConfig();
  const theme = useEditorStore((s) => s.theme);
  const themeMode: SplashThemeMode = theme === 'light' ? 'light' : 'dark';
  const palette = SPLASH_THEMES[themeMode];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intervalRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const hasTriggeredExitRef = useRef<boolean>(false);

  const isReducedMotion = useMemo(
    () => Boolean(forceReducedMotion) || detectReducedMotionPreference(),
    [forceReducedMotion]
  );
  const isWarmStart = useMemo(() => detectWarmStartSession(), []);
  const layeredEmblem = useMemo(() => buildLayeredEmblem32(), []);

  const [machine, setMachine] = useState<SplashMachineSnapshot>(() =>
    createInitialSplashSnapshot(isReducedMotion, isWarmStart)
  );
  const [visualProgress, setVisualProgress] = useState<number>(isReducedMotion ? 100 : 0);
  const [runAttempt, setRunAttempt] = useState<number>(0);

  const clearAllTimers = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  /**
   * Inicia a transição suave de saída (Etapa 5: TRANSITIONING -> COMPLETED)
   * ou conclui imediatamente caso prefers-reduced-motion esteja ativo ou o usuário clique em Pular.
   */
  const triggerSmoothExit = useCallback(
    (immediate = false) => {
      if (hasTriggeredExitRef.current) return;
      hasTriggeredExitRef.current = true;
      clearAllTimers();
      markWarmStartSessionCompleted();

      if (immediate || isReducedMotion) {
        setMachine((prev) => ({
          ...prev,
          state: 'COMPLETED',
          completedAtMs: Date.now(),
        }));
        onComplete();
        return;
      }

      setMachine((prev) => ({
        ...prev,
        state: transitionSplashState(prev.state, 'TRANSITIONING'),
      }));

      exitTimerRef.current = window.setTimeout(() => {
        setMachine((prev) => ({
          ...prev,
          state: 'COMPLETED',
          completedAtMs: Date.now(),
        }));
        onComplete();
      }, DEFAULT_SPLASH_TIMING.exitTransitionDurationMs);
    },
    [clearAllTimers, isReducedMotion, onComplete]
  );

  // Atalho de teclado (Escape) para acessibilidade e controle do usuário (Heurística #3 de Nielsen)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (machine.state !== 'ERROR' && machine.state !== 'TIMEOUT') {
          e.preventDefault();
          triggerSmoothExit(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, machine.state, triggerSmoothExit]);

  // Pipeline Real de Inicialização + Loop Coordenado de Animação
  useEffect(() => {
    if (!isOpen) {
      clearAllTimers();
      hasTriggeredExitRef.current = false;
      return;
    }

    hasTriggeredExitRef.current = false;
    const bootStartMs = Date.now();
    const nominalDuration = isWarmStart
      ? DEFAULT_SPLASH_TIMING.warmStartNominalDurationMs
      : DEFAULT_SPLASH_TIMING.coldStartNominalDurationMs;

    const initialSnap = createInitialSplashSnapshot(isReducedMotion, isWarmStart);

    // 1. Simulação ou Watchdog de Timeout (Seção 10 e 14)
    if (simulateTimeout) {
      setMachine({
        ...initialSnap,
        state: 'TIMEOUT',
        errorDetails:
          'Tempo limite de inicialização excedido (8.000 ms). Um recurso local ou ponte IPC não respondeu a tempo.',
      });
      renderStoryboardEmblemToCanvas(canvasRef.current, layeredEmblem, 0.5, themeMode, true);
      return () => clearAllTimers();
    }

    // 2. Execução Determinística dos 4 Módulos Reais de Inicialização
    let accumulatedWeight = 0;
    let failedErrorMsg: string | null = null;
    const updatedModules = initialSnap.modules.map((modDef) => {
      if (failedErrorMsg) {
        return modDef;
      }
      const modStart = Date.now();
      try {
        executeStartupModuleTaskSync(modDef.id, { simulateErrorInModule });
        accumulatedWeight += modDef.weight;
        return {
          ...modDef,
          status: 'done' as const,
          durationMs: Date.now() - modStart,
        };
      } catch (err) {
        failedErrorMsg =
          err instanceof Error
            ? err.message
            : 'Erro inesperado durante a validação dos recursos iniciais.';
        return {
          ...modDef,
          status: 'error' as const,
          errorMessage: failedErrorMsg,
        };
      }
    });

    if (failedErrorMsg) {
      setMachine({
        ...initialSnap,
        state: 'ERROR',
        modules: updatedModules,
        realTasksProgress: accumulatedWeight,
        errorDetails: failedErrorMsg,
        activeDetailMessage: failedErrorMsg,
      });
      renderStoryboardEmblemToCanvas(canvasRef.current, layeredEmblem, 0.5, themeMode, true);
      return () => clearAllTimers();
    }

    setVisualProgress(isReducedMotion ? 100 : 0);
    setMachine({
      ...initialSnap,
      state: isReducedMotion ? 'READY' : 'ANIMATING',
      modules: updatedModules,
      realTasksProgress: 100,
      startedAtMs: bootStartMs,
    });

    renderStoryboardEmblemToCanvas(
      canvasRef.current,
      layeredEmblem,
      isReducedMotion ? 1 : 0.04,
      themeMode,
      isReducedMotion
    );

    if (isReducedMotion) {
      return () => clearAllTimers();
    }

    // 3. Loop Visual Coordenado (32ms tick ~ 30-60 FPS estável em Browser/WebView e jsdom)
    intervalRef.current = window.setInterval(() => {
      if (hasTriggeredExitRef.current) return;
      const elapsed = Date.now() - bootStartMs;
      const normalized = clamp01(elapsed / nominalDuration);
      const pct = Math.min(100, Math.round(normalized * 100));

      setVisualProgress(pct);
      renderStoryboardEmblemToCanvas(
        canvasRef.current,
        layeredEmblem,
        normalized,
        themeMode,
        false
      );

      if (normalized >= 1) {
        clearAllTimers();
        setMachine((prev) => ({
          ...prev,
          state: transitionSplashState(prev.state, 'READY'),
          realTasksProgress: 100,
        }));
        triggerSmoothExit(false);
      }
    }, 32);

    return () => {
      clearAllTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    runAttempt,
    simulateErrorInModule,
    simulateTimeout,
    isReducedMotion,
    layeredEmblem,
    themeMode,
  ]);

  // Re-renderiza o canvas caso o tema mude enquanto a splash está aberta
  useEffect(() => {
    if (!isOpen) return;
    renderStoryboardEmblemToCanvas(
      canvasRef.current,
      layeredEmblem,
      visualProgress / 100,
      themeMode,
      isReducedMotion
    );
  }, [isOpen, layeredEmblem, visualProgress, themeMode, isReducedMotion]);

  if (!isOpen) return null;

  const combinedProgress = isReducedMotion ? 100 : visualProgress;
  const stageInfo = getStoryboardStageInfo(combinedProgress / 100);
  const isErrorOrTimeout = machine.state === 'ERROR' || machine.state === 'TIMEOUT';
  const isTransitioning = machine.state === 'TRANSITIONING';

  const handleRetry = () => {
    setRunAttempt((n) => n + 1);
  };

  const handleSafeModeRecovery = () => {
    resetCorruptedLocalConfigForSafeMode();
    triggerSmoothExit(true);
  };

  return (
    <div
      className={`pf-boot-screen ${isTransitioning ? 'pf-boot-screen--exiting' : ''}`}
      data-testid="pixel-boot-screen"
      data-splash-state={machine.state}
      data-splash-stage={stageInfo.stageNumber}
      data-theme={themeMode}
      role="region"
      aria-label="Tela de carregamento do PixelForge Studio"
      onClick={() => {
        if (!isErrorOrTimeout) {
          triggerSmoothExit(true);
        }
      }}
      style={{
        backgroundColor: palette.bgBackdrop,
        opacity: isTransitioning ? 0 : 1,
        transform: isTransitioning ? 'scale(1.022)' : 'scale(1)',
        transition: isReducedMotion
          ? 'none'
          : `opacity ${DEFAULT_SPLASH_TIMING.exitTransitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${DEFAULT_SPLASH_TIMING.exitTransitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      <div
        className="pf-boot-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '496px',
          maxWidth: '94vw',
          padding: '22px 26px',
          gap: '13px',
          background: `linear-gradient(180deg, ${palette.bgCardTop} 0%, ${palette.bgCardBottom} 100%)`,
          borderColor: isErrorOrTimeout ? '#ef4444' : palette.borderPrimary,
          color: palette.textPrimary,
        }}
      >
        {/* Cabeçalho de Telemetria da Engine & Etapa do Storyboard */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div className="pf-boot-res-pill" data-testid="boot-resolution-badge">
            <Cpu size={12} />
            <span>PIXELFORGE ENGINE • v{appConfig.version}</span>
          </div>

          <div
            data-testid="boot-storyboard-stage-pill"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 9px',
              borderRadius: '999px',
              fontSize: '9.5px',
              fontFamily: "'JetBrains Mono', 'Consolas', monospace",
              fontWeight: 700,
              backgroundColor: isErrorOrTimeout
                ? 'rgba(239, 68, 68, 0.16)'
                : 'rgba(244, 63, 94, 0.14)',
              border: `1px solid ${
                isErrorOrTimeout ? 'rgba(239, 68, 68, 0.5)' : 'rgba(244, 63, 94, 0.45)'
              }`,
              color: isErrorOrTimeout ? '#fca5a5' : palette.accentGold,
            }}
          >
            <Sparkles size={11} />
            <span>
              {isErrorOrTimeout
                ? `ESTADO: ${machine.state}`
                : isReducedMotion
                  ? 'MODO ACESSÍVEL • 32×32'
                  : stageInfo.badgeText}
            </span>
          </div>
        </div>

        {/* Palco Central: Animação Vetorial + Scanline Quantization + Matriz 32x32 "Espírito do Pixel" */}
        <div
          className="pf-boot-logo-stage"
          style={{
            position: 'relative',
            width: '168px',
            height: '168px',
            padding: '10px',
            borderRadius: '18px',
            background: `radial-gradient(circle at 50% 45%, rgba(244, 63, 94, 0.22) 0%, ${palette.stageBg} 76%)`,
            border: `2px solid ${
              isErrorOrTimeout ? 'rgba(239, 68, 68, 0.7)' : 'rgba(244, 63, 94, 0.65)'
            }`,
            boxShadow:
              '0 10px 34px rgba(244, 63, 94, 0.22), inset 0 0 22px rgba(6, 182, 212, 0.12)',
            overflow: 'hidden',
          }}
        >
          {/* Moldura Vetorial SVG Acelerada por Hardware (Cantoneiras de Precisão CAD/Recorte) */}
          <svg
            viewBox="0 0 168 168"
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            <path
              d="M 12 28 L 12 12 L 28 12 M 140 12 L 156 12 L 156 28 M 156 140 L 156 156 L 140 156 M 28 156 L 12 156 L 12 140"
              fill="none"
              stroke={palette.accentCyan}
              strokeWidth="2"
              strokeLinecap="square"
              opacity={0.75}
            />
          </svg>

          <canvas
            ref={canvasRef}
            width={160}
            height={160}
            data-testid="boot-logo-canvas"
            className="pf-boot-logo-canvas"
            style={{
              width: '146px',
              height: '146px',
              display: 'block',
              borderRadius: '12px',
            }}
          />
        </div>

        {/* Hierarquia Tipográfica Principal */}
        <div style={{ textAlign: 'center' }}>
          <h1
            className="pf-boot-title"
            style={{
              margin: '0 0 4px 0',
              fontSize: '21px',
              color: palette.textPrimary,
            }}
          >
            {appConfig.appName}
          </h1>
          <p
            className="pf-boot-subtitle"
            style={{
              margin: 0,
              color: palette.textSecondary,
              fontSize: '11.5px',
            }}
          >
            Espírito do Pixel • Pixel Art, Conversão Proporcional & Animação 2D
          </p>
        </div>

        {/* Painel de Recuperação de Falhas ou Timeout (Seção 14) */}
        {isErrorOrTimeout ? (
          <div
            data-testid="boot-error-recovery-panel"
            role="alert"
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: '10px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fca5a5' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <strong style={{ fontSize: '12px' }}>
                {machine.state === 'TIMEOUT'
                  ? 'Tempo Limite Excedido na Inicialização'
                  : 'Falha Detectada durante a Inicialização'}
              </strong>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '11px',
                color: palette.textSecondary,
                lineHeight: 1.4,
              }}
            >
              {machine.errorDetails}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="boot-retry-btn"
                onClick={handleRetry}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 11px',
                  borderColor: palette.accentPrimary,
                }}
              >
                <RotateCcw size={12} />
                <span>Tentar Novamente</span>
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="boot-safe-mode-btn"
                onClick={handleSafeModeRecovery}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 11px',
                  borderColor: palette.accentCyan,
                }}
              >
                <ShieldCheck size={12} />
                <span>Modo Seguro (Limpar Cache)</span>
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="boot-continue-offline-btn"
                onClick={() => triggerSmoothExit(true)}
                style={{ padding: '6px 11px' }}
              >
                Continuar Offline →
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Checklist dos 4 Subsistemas Reais Inicializados */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                width: '100%',
              }}
            >
              {machine.modules.map((mod, index) => {
                const threshold = (index + 1) * 22;
                const isDone = mod.status === 'done' && combinedProgress >= threshold;
                return (
                  <div
                    key={mod.id}
                    data-testid={`boot-module-${mod.id}`}
                    data-module-status={isDone ? 'done' : mod.status}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 8px',
                      borderRadius: '7px',
                      backgroundColor: isDone
                        ? 'rgba(16, 185, 129, 0.11)'
                        : 'rgba(255, 255, 255, 0.03)',
                      border: `1px solid ${
                        isDone ? 'rgba(16, 185, 129, 0.38)' : palette.borderSubtle
                      }`,
                      fontSize: '10.5px',
                      color: isDone ? palette.textPrimary : palette.textSecondary,
                      transition: 'background-color 140ms ease, border-color 140ms ease',
                    }}
                  >
                    {isDone ? (
                      <CheckCircle2 size={12} style={{ color: '#10b981', flexShrink: 0 }} />
                    ) : (
                      <Loader2
                        size={12}
                        style={{ color: palette.accentPrimary, flexShrink: 0 }}
                      />
                    )}
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {mod.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Barra de Progresso Real Integrada */}
            <div
              role="progressbar"
              aria-label="Progresso de carregamento do sistema"
              aria-valuenow={combinedProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                width: '100%',
                height: '11px',
                backgroundColor: themeMode === 'light' ? '#e2e8f0' : '#120c1c',
                borderRadius: '999px',
                border: `1px solid ${palette.borderSubtle}`,
                overflow: 'hidden',
                padding: '2px',
              }}
            >
              <div
                style={{
                  width: `${combinedProgress}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, #f43f5e 0%, #fbbf24 52%, #06b6d4 100%)',
                  transition: isReducedMotion ? 'none' : 'width 65ms linear',
                }}
              />
            </div>

            <div className="pf-boot-telemetry" style={{ width: '100%' }}>
              <span
                className="pf-boot-stage-label"
                data-testid="boot-stage-label"
                aria-live="polite"
                style={{ color: palette.textSecondary }}
              >
                {stageInfo.stageSummary}
              </span>
              <strong className="pf-boot-percent" style={{ color: palette.accentPrimary }}>
                {combinedProgress}%
              </strong>
            </div>
          </>
        )}

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => triggerSmoothExit(true)}
          data-testid="skip-boot-screen-btn"
          style={{
            alignSelf: 'center',
            marginTop: '2px',
            padding: '5px 15px',
          }}
        >
          Entrar no Estúdio Agora →
        </button>
      </div>
    </div>
  );
};
