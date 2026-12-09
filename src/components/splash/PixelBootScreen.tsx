import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Loader2,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { getAppConfig } from '../../config/appConfig';
import { useEditorStore } from '../../store/editorStore';
import {
  buildLayeredEmblem32,
  buildMasterEmblem32,
  clamp01,
  DEFAULT_SPLASH_TIMING,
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
  /** Permite simular erro de inicialização em testes automatizados */
  simulateErrorInModule?: StartupModuleDefinition['id'];
  /** Permite simular timeout de inicialização em testes automatizados */
  simulateTimeout?: boolean;
  /** Permite forçar modo de redução de movimento em testes de acessibilidade */
  forceReducedMotion?: boolean;
}

/**
 * Renderiza o emblema estático completo no canvas de apoio (sem linhas vetoriais cruzadas,
 * sem scanlines e sem recortes parciais), mantendo o visual limpo e sóbrio.
 */
export function renderStoryboardEmblemToCanvas(
  canvas: HTMLCanvasElement | null,
  emblem: LayeredEmblem32,
  _normalizedProgress: number,
  _themeMode: SplashThemeMode,
  _isReducedMotion: boolean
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

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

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

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
      ctx.fillRect(
        Math.floor(gx * cellPx),
        Math.floor(gy * cellPx),
        Math.ceil(cellPx),
        Math.ceil(cellPx)
      );
    }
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

    if (simulateTimeout) {
      setMachine({
        ...initialSnap,
        state: 'TIMEOUT',
        errorDetails:
          'Tempo limite de inicialização excedido (8.000 ms). Um recurso local ou ponte IPC não respondeu a tempo.',
      });
      renderStoryboardEmblemToCanvas(canvasRef.current, layeredEmblem, 1, themeMode, true);
      return () => clearAllTimers();
    }

    let accumulatedWeight = 0;
    let failedErrorMsg: string | null = null;
    const updatedModules = initialSnap.modules.map((modDef) => {
      if (failedErrorMsg) return modDef;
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
      renderStoryboardEmblemToCanvas(canvasRef.current, layeredEmblem, 1, themeMode, true);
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

    renderStoryboardEmblemToCanvas(canvasRef.current, layeredEmblem, 1, themeMode, true);

    if (isReducedMotion) {
      exitTimerRef.current = window.setTimeout(() => {
        triggerSmoothExit(true);
      }, 160);
      return () => clearAllTimers();
    }

    watchdogTimerRef.current = window.setTimeout(() => {
      if (hasTriggeredExitRef.current) return;
      clearAllTimers();
      setMachine((prev) => ({
        ...prev,
        state: 'TIMEOUT',
        errorDetails:
          'Tempo limite de inicialização excedido (8.000 ms). Um recurso local ou ponte IPC não respondeu a tempo.',
      }));
    }, DEFAULT_SPLASH_TIMING.watchdogTimeoutMs);

    intervalRef.current = window.setInterval(() => {
      if (hasTriggeredExitRef.current) return;
      const elapsed = Date.now() - bootStartMs;
      const normalized = clamp01(elapsed / nominalDuration);
      const pct = Math.min(100, Math.round(normalized * 100));

      setVisualProgress(pct);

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
        transition: isReducedMotion
          ? 'none'
          : `opacity ${DEFAULT_SPLASH_TIMING.exitTransitionDurationMs}ms ease-out`,
      }}
    >
      <div
        className="pf-boot-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '420px',
          maxWidth: '92vw',
          padding: '26px 28px 22px',
          gap: '14px',
          background: `linear-gradient(180deg, ${palette.bgCardTop} 0%, ${palette.bgCardBottom} 100%)`,
          border: `1px solid ${
            isErrorOrTimeout ? 'rgba(239, 68, 68, 0.65)' : 'rgba(244, 63, 94, 0.35)'
          }`,
          borderRadius: '16px',
          boxShadow:
            themeMode === 'light'
              ? '0 18px 42px rgba(15, 23, 42, 0.18)'
              : '0 20px 50px rgba(0, 0, 0, 0.75)',
          color: palette.textPrimary,
        }}
      >
        {/* Cabeçalho Minimalista */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            gap: '8px',
          }}
        >
          <div className="pf-boot-res-pill" data-testid="boot-resolution-badge">
            <Cpu size={11} />
            <span>STUDIO PIXEL ART • v{appConfig.version}</span>
          </div>

          <span
            data-testid="boot-storyboard-stage-pill"
            style={{
              fontSize: '10px',
              fontFamily: "'JetBrains Mono', 'Consolas', monospace",
              color: palette.textMuted,
              fontWeight: 600,
            }}
          >
            {isErrorOrTimeout
              ? machine.state
              : isReducedMotion
                ? 'MODO ACESSÍVEL • 32×32'
                : 'ESPÍRITO DO PIXEL'}
          </span>
        </div>

        {/* Emblema Oficial "Espírito do Pixel" em Alta Definição (Intacto e Limpo) */}
        <div
          className="pf-boot-logo-stage"
          style={{
            position: 'relative',
            width: '136px',
            height: '136px',
            borderRadius: '20px',
            backgroundColor: '#0a0710',
            border: '1px solid rgba(244, 63, 94, 0.42)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
            overflow: 'hidden',
          }}
        >
          <canvas
            ref={canvasRef}
            width={128}
            height={128}
            data-testid="boot-logo-canvas"
            className="pf-boot-logo-canvas"
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
            }}
          />
          <img
            src="/favicon.png"
            alt="PixelForge Studio — Espírito do Pixel"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              pointerEvents: 'none',
            }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>

        {/* Tipografia Limpa e Sóbria */}
        <div style={{ textAlign: 'center' }}>
          <h1
            className="pf-boot-title"
            style={{
              margin: '0 0 4px 0',
              fontSize: '20px',
              fontWeight: 800,
              color: palette.textPrimary,
              textShadow: 'none',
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
            Estúdio de Pixel Art, Conversão de Imagem & Animação 2D
          </p>
        </div>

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
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <strong style={{ fontSize: '12px' }}>
                {machine.state === 'TIMEOUT'
                  ? 'Tempo Limite Excedido na Inicialização'
                  : 'Falha Detectada na Inicialização'}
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
                }}
              >
                <ShieldCheck size={12} />
                <span>Modo Seguro</span>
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
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {/* Barra de Progresso Minimalista (6px) */}
            <div
              role="progressbar"
              aria-label="Progresso de carregamento do sistema"
              aria-valuenow={combinedProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                width: '100%',
                height: '6px',
                backgroundColor: themeMode === 'light' ? '#e2e8f0' : '#1b1328',
                borderRadius: '999px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${combinedProgress}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, #f43f5e 0%, #fbbf24 100%)',
                  transition: isReducedMotion ? 'none' : 'width 80ms ease-out',
                }}
              />
            </div>

            <div className="pf-boot-telemetry" style={{ width: '100%' }}>
              <span
                className="pf-boot-stage-label"
                data-testid="boot-stage-label"
                aria-live="polite"
                style={{
                  color: palette.textMuted,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                {combinedProgress >= 100 ? (
                  <CheckCircle2 size={11} style={{ color: '#10b981', flexShrink: 0 }} />
                ) : (
                  <Loader2 size={11} style={{ color: palette.accentPrimary, flexShrink: 0 }} />
                )}
                <span>
                  {combinedProgress >= 100
                    ? 'Estúdio pronto!'
                    : 'Preparando workspace e ferramentas...'}
                </span>
              </span>
              <strong
                className="pf-boot-percent"
                style={{ color: palette.textSecondary, fontSize: '11px' }}
              >
                {combinedProgress}%
              </strong>
            </div>
          </div>
        )}

        <button
          type="button"
          className="pf-mini-btn"
          onClick={() => triggerSmoothExit(true)}
          data-testid="skip-boot-screen-btn"
          style={{
            alignSelf: 'center',
            marginTop: '2px',
            padding: '5px 14px',
            opacity: 0.85,
          }}
        >
          Entrar no Estúdio →
        </button>
      </div>
    </div>
  );
};
