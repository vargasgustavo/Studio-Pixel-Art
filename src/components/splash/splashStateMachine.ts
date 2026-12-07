/**
 * Máquina de Estados Formal de Inicialização — PixelForge Studio (Seções 9, 10 e 14)
 *
 * Estados suportados:
 * - IDLE: inicialização ainda não iniciada.
 * - INITIALIZING: carregamento dos recursos essenciais.
 * - ANIMATING: execução coordenada da animação visual e tarefas reais.
 * - READY: aplicação e identidade prontas para transição.
 * - TRANSITIONING: dissolução progressiva integrada para a interface principal.
 * - COMPLETED: Splash Screen encerrada e recursos liberados.
 * - ERROR: falha impeditiva ou corrupção detectada durante a inicialização.
 * - TIMEOUT: tempo limite (watchdog) de uma operação excedido.
 */

import { getActivePixelBuffer, getCompositedPixelBuffer, useEditorStore } from '../../store/editorStore';
import { REAL_STARTUP_MODULES, StartupModuleDefinition } from './splashConfig';

export type SplashLifecycleState =
  | 'IDLE'
  | 'INITIALIZING'
  | 'ANIMATING'
  | 'READY'
  | 'TRANSITIONING'
  | 'COMPLETED'
  | 'ERROR'
  | 'TIMEOUT';

export type SplashModuleStatus = 'pending' | 'running' | 'done' | 'error';

export interface SplashModuleProgress {
  id: StartupModuleDefinition['id'];
  label: string;
  detail: string;
  weight: number;
  status: SplashModuleStatus;
  durationMs?: number;
  errorMessage?: string;
}

export interface SplashMachineSnapshot {
  state: SplashLifecycleState;
  modules: SplashModuleProgress[];
  realTasksProgress: number; // 0 a 100 baseado nos pesos reais das tarefas concluídas
  activeDetailMessage: string;
  isReducedMotion: boolean;
  isWarmStart: boolean;
  errorDetails: string | null;
  startedAtMs: number;
  completedAtMs: number | null;
}

export interface StartupPipelineOptions {
  /** Força simulação de erro em um módulo específico (para testes de recuperação e resiliência) */
  simulateErrorInModule?: StartupModuleDefinition['id'];
  /** Força simulação de timeout (para testes de watchdog) */
  simulateTimeout?: boolean;
  /** Sobrescreve o limite de timeout do watchdog (ms) */
  watchdogTimeoutMs?: number;
  /** Callback opcional de inicialização nativa */
  onInitializeNative?: () => Promise<void>;
}

const SESSION_WARM_BOOT_KEY = 'pixelforge:splash:warm_boot_v1';

/**
 * Detecta se o sistema operacional / navegador solicita redução de movimento (Acessibilidade Seção 13).
 */
export function detectReducedMotionPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Detecta se a aplicação já realizou o Cold Start nesta sessão (Warm Start / Hot Start Seção 12).
 */
export function detectWarmStartSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage?.getItem(SESSION_WARM_BOOT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markWarmStartSessionCompleted(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(SESSION_WARM_BOOT_KEY, 'true');
  } catch {
    // Ignora em ambientes restritos sem sessionStorage
  }
}

/**
 * Cria o snapshot inicial limpo da máquina de estados.
 */
export function createInitialSplashSnapshot(
  isReducedMotion = detectReducedMotionPreference(),
  isWarmStart = detectWarmStartSession()
): SplashMachineSnapshot {
  return {
    state: 'IDLE',
    modules: REAL_STARTUP_MODULES.map((m) => ({
      id: m.id,
      label: m.label,
      detail: m.detail,
      weight: m.weight,
      status: 'pending',
    })),
    realTasksProgress: 0,
    activeDetailMessage: REAL_STARTUP_MODULES[0]!.detail,
    isReducedMotion,
    isWarmStart,
    errorDetails: null,
    startedAtMs: Date.now(),
    completedAtMs: null,
  };
}

/**
 * Transição formal e determinística entre estados da Splash Screen,
 * protegendo contra condições de corrida e transições inválidas.
 */
export function transitionSplashState(
  current: SplashLifecycleState,
  target: SplashLifecycleState
): SplashLifecycleState {
  if (current === 'COMPLETED') {
    return 'COMPLETED';
  }
  const allowed: Record<SplashLifecycleState, readonly SplashLifecycleState[]> = {
    IDLE: ['INITIALIZING', 'READY', 'COMPLETED'],
    INITIALIZING: ['ANIMATING', 'READY', 'ERROR', 'TIMEOUT', 'COMPLETED'],
    ANIMATING: ['READY', 'TRANSITIONING', 'ERROR', 'TIMEOUT', 'COMPLETED'],
    READY: ['TRANSITIONING', 'COMPLETED'],
    TRANSITIONING: ['COMPLETED'],
    COMPLETED: ['COMPLETED'],
    ERROR: ['INITIALIZING', 'READY', 'COMPLETED'],
    TIMEOUT: ['INITIALIZING', 'READY', 'COMPLETED'],
  };

  if (allowed[current].includes(target)) {
    return target;
  }
  return current;
}

/**
 * Executa de forma síncrona e determinística a validação de cada subsistema real
 * do PixelForge Studio (evitando microtasks pendentes desnecessárias na thread principal),
 * disparando IPC assíncrono apenas quando o runtime Tauri estiver ativo.
 */
export function executeStartupModuleTaskSync(
  moduleId: StartupModuleDefinition['id'],
  options?: StartupPipelineOptions
): void {
  if (options?.simulateErrorInModule === moduleId) {
    throw new Error(`Falha crítica simulada ao inicializar o subsistema "${moduleId}".`);
  }

  switch (moduleId) {
    case 'theme_prefs': {
      const state = useEditorStore.getState();
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.setAttribute('data-theme', state.theme || 'dark');
      }
      break;
    }
    case 'storage_recovery': {
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawRecents = window.localStorage.getItem('pixelforge.recentProjects.v1');
        if (rawRecents) {
          const parsed = JSON.parse(rawRecents);
          if (!Array.isArray(parsed)) {
            throw new Error('Índice de projetos recentes corrompido no armazenamento local.');
          }
        }
      }
      break;
    }
    case 'raster_engine': {
      const activeBuf = getActivePixelBuffer();
      const compBuf = getCompositedPixelBuffer();
      const palettes = useEditorStore.getState().palettes;
      if (
        !activeBuf ||
        !compBuf ||
        activeBuf.width <= 0 ||
        activeBuf.height <= 0 ||
        palettes.length === 0
      ) {
        throw new Error('Buffers gráficos RGBA ou catálogo de paletas não inicializados.');
      }
      break;
    }
    case 'native_bridge': {
      if (options?.onInitializeNative) {
        void options.onInitializeNative();
      } else {
        void useEditorStore.getState().initializeNativeContext();
      }
      break;
    }
  }
}

/**
 * Limpa configurações locais potencialmente corrompidas e restaura estado seguro (Modo Seguro — Seção 14).
 */
export function resetCorruptedLocalConfigForSafeMode(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem('pixelforge.recentProjects.v1');
    window.localStorage.removeItem('pixelforge.autosave.recovery.v1');
    window.localStorage.removeItem('pixelforge_recent_projects_v1');
    window.localStorage.removeItem('pixelforge_autosave_recovery_v1');
  } catch {
    // Ignora falhas de permissão de storage
  }
}
