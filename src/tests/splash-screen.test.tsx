import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PixelBootScreen } from '../components/splash/PixelBootScreen';
import {
  buildLayeredEmblem32,
  clamp01,
  easeInOutCubic,
  easeOutBackControlled,
  easeOutCubic,
  easeOutQuint,
  EMBLEM_LAYER,
  getStoryboardStageInfo,
} from '../components/splash/splashConfig';
import {
  createInitialSplashSnapshot,
  transitionSplashState,
} from '../components/splash/splashStateMachine';
import { useEditorStore } from '../store/editorStore';

describe('PixelForge Studio — Splash Screen Multiplataforma (Máquina de Estados, Storyboard, IHC & Recuperação)', () => {
  it('constrói a matriz 32x32 semântica com todas as 6 camadas do Espírito do Pixel e curvas de Motion Design', () => {
    const layered = buildLayeredEmblem32();
    expect(layered.rgba.length).toBe(32 * 32 * 4);
    expect(layered.layers.length).toBe(32 * 32);

    const counts: Record<number, number> = {};
    for (const layerId of layered.layers) {
      counts[layerId] = (counts[layerId] ?? 0) + 1;
    }

    expect(counts[EMBLEM_LAYER.SHIELD_BG]).toBeGreaterThan(200);
    expect(counts[EMBLEM_LAYER.SHIELD_RIM]).toBeGreaterThan(80);
    expect(counts[EMBLEM_LAYER.PALETTE_GRID]).toBeGreaterThan(30);
    expect(counts[EMBLEM_LAYER.PHOENIX_WINGS]).toBeGreaterThan(40);
    expect(counts[EMBLEM_LAYER.PHOENIX_BODY_CREST]).toBeGreaterThan(80);
    expect(counts[EMBLEM_LAYER.PHOENIX_EYES_SPARKS]).toBeGreaterThanOrEqual(10);

    // Valida limites matemáticos das curvas de easing
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutQuint(0.5)).toBeGreaterThan(0.9);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 3);
    expect(easeOutBackControlled(0.7)).toBeGreaterThan(1.0); // Micro-overshoot controlado (< 1.07)
    expect(easeOutBackControlled(1)).toBeCloseTo(1.0, 5);
  });

  it('mapeia corretamente as 5 etapas do Storyboard e respeita as transições formais da máquina de 8 estados', () => {
    expect(getStoryboardStageInfo(0.05).stageNumber).toBe(1);
    expect(getStoryboardStageInfo(0.35).stageNumber).toBe(2);
    expect(getStoryboardStageInfo(0.75).stageNumber).toBe(3);
    expect(getStoryboardStageInfo(0.95).stageNumber).toBe(4);
    expect(getStoryboardStageInfo(1.0).stageNumber).toBe(5);

    const snap = createInitialSplashSnapshot(false, false);
    expect(snap.state).toBe('IDLE');
    expect(snap.modules).toHaveLength(4);

    // Transições válidas
    expect(transitionSplashState('IDLE', 'INITIALIZING')).toBe('INITIALIZING');
    expect(transitionSplashState('INITIALIZING', 'ANIMATING')).toBe('ANIMATING');
    expect(transitionSplashState('ANIMATING', 'READY')).toBe('READY');
    expect(transitionSplashState('READY', 'TRANSITIONING')).toBe('TRANSITIONING');
    expect(transitionSplashState('TRANSITIONING', 'COMPLETED')).toBe('COMPLETED');

    // Proteção contra condições de corrida após COMPLETED
    expect(transitionSplashState('COMPLETED', 'ERROR')).toBe('COMPLETED');
    expect(transitionSplashState('COMPLETED', 'INITIALIZING')).toBe('COMPLETED');
  });

  it('respeita acessibilidade (prefers-reduced-motion) e permite encerramento instantâneo via tecla Escape', () => {
    const onComplete = vi.fn();
    render(<PixelBootScreen isOpen={true} onComplete={onComplete} forceReducedMotion={true} />);

    expect(screen.getByTestId('pixel-boot-screen')).toBeInTheDocument();
    expect(screen.getByTestId('boot-storyboard-stage-pill').textContent).toContain(
      'MODO ACESSÍVEL • 32×32'
    );

    // Pressionar Escape encerra imediatamente sem atraso artificial
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('exibe interface de recuperação no estado ERROR e recupera via Modo Seguro (limpeza de cache)', async () => {
    const onComplete = vi.fn();
    render(
      <PixelBootScreen
        isOpen={true}
        onComplete={onComplete}
        simulateErrorInModule="storage_recovery"
      />
    );

    const panel = await screen.findByTestId('boot-error-recovery-panel');
    expect(panel).toBeInTheDocument();
    expect(screen.getByTestId('pixel-boot-screen')).toHaveAttribute('data-splash-state', 'ERROR');

    // Aciona recuperação em Modo Seguro
    fireEvent.click(screen.getByTestId('boot-safe-mode-btn'));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('exibe diagnóstico acionável no estado TIMEOUT e permite continuar em Modo Offline', () => {
    const onComplete = vi.fn();
    render(<PixelBootScreen isOpen={true} onComplete={onComplete} simulateTimeout={true} />);

    expect(screen.getByTestId('pixel-boot-screen')).toHaveAttribute(
      'data-splash-state',
      'TIMEOUT'
    );
    expect(screen.getByTestId('boot-error-recovery-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('boot-continue-offline-btn'));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('adapta a Splash Screen ao Tema Claro (Slate Clean) e Tema Escuro (Ember & Turquoise)', () => {
    act(() => {
      useEditorStore.setState({ theme: 'light' });
    });

    const onComplete = vi.fn();
    render(<PixelBootScreen isOpen={true} onComplete={onComplete} />);
    expect(screen.getByTestId('pixel-boot-screen')).toHaveAttribute('data-theme', 'light');

    act(() => {
      useEditorStore.setState({ theme: 'dark' });
    });
    expect(screen.getByTestId('pixel-boot-screen')).toHaveAttribute('data-theme', 'dark');
  });
});
