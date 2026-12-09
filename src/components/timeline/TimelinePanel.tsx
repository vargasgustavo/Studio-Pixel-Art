import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Layers,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { hasCelContent, type PlaybackDirection } from '../../core/animation/animationEngine';
import {
  ONION_SKIN_TINT_PRESETS,
  type OnionSkinTintPresetId,
  type PlaybackSpeedRate,
} from '../../core/raster/studioV35Engines';
import { useI18n } from '../../hooks/useI18n';
import { getCurrentDocument, useEditorStore } from '../../store/editorStore';

export const TimelinePanel: React.FC = () => {
  const { tr } = useI18n();
  const frames = useEditorStore((s) => s.frames);
  const layers = useEditorStore((s) => s.layers);
  const activeFrameId = useEditorStore((s) => s.activeFrameId);
  const activeLayerId = useEditorStore((s) => s.activeLayerId);
  const selectedFrameIds = useEditorStore((s) => s.selectedFrameIds);
  const tags = useEditorStore((s) => s.tags);
  const activeTagId = useEditorStore((s) => s.activeTagId);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const loopPlayback = useEditorStore((s) => s.loopPlayback);
  const playbackDirection = useEditorStore((s) => s.playbackDirection);
  const playbackSpeed = useEditorStore((s) => s.playbackSpeed);
  const showOnionSkin = useEditorStore((s) => s.showOnionSkin);
  const onionSkinConfig = useEditorStore((s) => s.onionSkinConfig);
  const onionSkinTintPreset = useEditorStore((s) => s.onionSkinTintPreset);
  const hasCelClipboard = useEditorStore((s) => s.hasCelClipboard);
  const canvasRevision = useEditorStore((s) => s.canvasRevision);
  const timelineVisible = useEditorStore((s) => s.timelineVisible);
  const timelineAudioName = useEditorStore((s) => s.timelineAudioName);
  const timelineAudioPeaks = useEditorStore((s) => s.timelineAudioPeaks);
  const timelineAudioDurationMs = useEditorStore((s) => s.timelineAudioDurationMs);

  const selectFrame = useEditorStore((s) => s.selectFrame);
  const selectCel = useEditorStore((s) => s.selectCel);
  const addFrame = useEditorStore((s) => s.addFrame);
  const duplicateFrame = useEditorStore((s) => s.duplicateFrame);
  const removeFrame = useEditorStore((s) => s.removeFrame);
  const moveFrameOrder = useEditorStore((s) => s.moveFrameOrder);
  const setFrameDuration = useEditorStore((s) => s.setFrameDuration);
  const setBatchFrameDuration = useEditorStore((s) => s.setBatchFrameDuration);
  const copyActiveCel = useEditorStore((s) => s.copyActiveCel);
  const pasteToActiveCel = useEditorStore((s) => s.pasteToActiveCel);
  const addAnimationTag = useEditorStore((s) => s.addAnimationTag);
  const removeAnimationTag = useEditorStore((s) => s.removeAnimationTag);
  const setActiveAnimationTag = useEditorStore((s) => s.setActiveAnimationTag);
  const setPlaybackDirection = useEditorStore((s) => s.setPlaybackDirection);
  const setPlaybackSpeed = useEditorStore((s) => s.setPlaybackSpeed);
  const setOnionSkinTintPreset = useEditorStore((s) => s.setOnionSkinTintPreset);
  const togglePlayback = useEditorStore((s) => s.togglePlayback);
  const restartPlayback = useEditorStore((s) => s.restartPlayback);
  const advancePlaybackTick = useEditorStore((s) => s.advancePlaybackTick);
  const toggleLoopPlayback = useEditorStore((s) => s.toggleLoopPlayback);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const toggleTimeline = useEditorStore((s) => s.toggleTimeline);
  const loadTimelineAudioBytes = useEditorStore((s) => s.loadTimelineAudioBytes);
  const clearTimelineAudio = useEditorStore((s) => s.clearTimelineAudio);
  const setOnionSkinConfig = useEditorStore((s) => s.setOnionSkinConfig);
  const stepFrame = useEditorStore((s) => s.stepFrame);

  const [newTagName, setNewTagName] = useState('');

  const activeFrame = frames.find((f) => f.id === activeFrameId) ?? frames[0];
  const doc = getCurrentDocument();
  void canvasRevision;

  useEffect(() => {
    if (!isPlaying || !activeFrame) return;
    const delayMs = Math.max(16, Math.round(activeFrame.durationMs / Math.max(0.25, playbackSpeed)));
    const timer = window.setTimeout(() => {
      advancePlaybackTick();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeFrame, playbackSpeed, advancePlaybackTick]);

  const handleQuickAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const indices = frames
      .map((f, idx) => (selectedFrameIds.includes(f.id) ? idx : -1))
      .filter((idx) => idx >= 0);
    const fromIdx = indices.length > 0 ? Math.min(...indices) : 0;
    const toIdx = indices.length > 0 ? Math.max(...indices) : frames.length - 1;
    addAnimationTag({
      name: newTagName.trim(),
      fromFrameIndex: fromIdx,
      toFrameIndex: toIdx,
      direction: playbackDirection,
    });
    setNewTagName('');
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const buf = await file.arrayBuffer();
    loadTimelineAudioBytes(new Uint8Array(buf), file.name);
  };

  if (!timelineVisible) {
    return (
      <section
        className="pf-timeline pf-timeline--collapsed"
        aria-label={tr('Linha do Tempo e Quadros de Animação', 'Animation Timeline & Frames')}
        data-testid="timeline-collapsed-bar"
      >
        <button
          type="button"
          className="pf-timeline-expand-btn"
          onClick={toggleTimeline}
          title={tr('Abrir Linha do Tempo para criar animações quadro a quadro (Shift+T)', 'Open Timeline to create frame-by-frame animations (Shift+T)')}
        >
          <Play size={11} />
          <span>
            {tr(
              `Linha do Tempo (${frames.length} ${frames.length === 1 ? 'quadro' : 'quadros'}) — Clique para animar`,
              `Timeline (${frames.length} ${frames.length === 1 ? 'frame' : 'frames'}) — Click to animate`
            )}
          </span>
          <kbd className="pf-kbd">Shift+T</kbd>
        </button>
      </section>
    );
  }

  return (
    <section
      className="pf-timeline"
      aria-label={tr('Linha do Tempo e Quadros de Animação', 'Animation Timeline & Frames')}
    >
      <div className="pf-timeline__controls">
        <div className="pf-timeline__transport" role="group" aria-label={tr('Controles de reprodução', 'Playback controls')}>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={restartPlayback}
            title={tr('Reiniciar no primeiro quadro (Home)', 'Restart from first frame (Home)')}
            aria-label={tr('Reiniciar Reprodução', 'Restart Playback')}
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => stepFrame('prev')}
            title={tr('Quadro Anterior (,)', 'Previous Frame (,)')}
            aria-label={tr('Quadro Anterior', 'Previous Frame')}
          >
            <ChevronLeft size={14} />
          </button>

          <button
            type="button"
            className={`pf-play-btn ${isPlaying ? 'pf-play-btn--playing' : ''}`}
            onClick={togglePlayback}
            title={isPlaying ? tr('Pausar Animação (Enter)', 'Pause Animation (Enter)') : tr('Reproduzir Animação (Enter)', 'Play Animation (Enter)')}
            aria-label={isPlaying ? tr('Pausar Animação', 'Pause Animation') : tr('Reproduzir Animação', 'Play Animation')}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? tr('Pausar', 'Pause') : tr('Reproduzir', 'Play')}</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => stepFrame('next')}
            title={tr('Próximo Quadro (.)', 'Next Frame (.)')}
            aria-label={tr('Próximo Quadro', 'Next Frame')}
          >
            <ChevronRight size={14} />
          </button>

          <button
            type="button"
            className={`pf-mini-btn ${loopPlayback ? 'pf-mini-btn--active' : ''}`}
            onClick={toggleLoopPlayback}
            aria-pressed={loopPlayback}
            title={tr('Reprodução em Repetição Contínua', 'Loop Playback')}
            aria-label={tr('Reprodução em Loop', 'Loop Playback')}
          >
            <Repeat size={13} />
          </button>

          <select
            className="pf-select"
            aria-label={tr('Direção de reprodução', 'Playback direction')}
            value={playbackDirection}
            onChange={(e) => setPlaybackDirection(e.target.value as PlaybackDirection)}
            title={tr('Direção: Avanço, Reverso ou Vai-e-Volta', 'Direction: Forward, Reverse or Ping-Pong')}
          >
            <option value="forward">{tr('Avanço →', 'Forward →')}</option>
            <option value="reverse">{tr('Reverso ←', 'Reverse ←')}</option>
            <option value="pingpong">{tr('Vai-e-Volta ↔', 'Ping-Pong ↔')}</option>
          </select>

          <select
            className="pf-select"
            aria-label={tr('Velocidade da prévia', 'Playback speed')}
            data-testid="playback-speed-select"
            value={playbackSpeed}
            onChange={(e) => setPlaybackSpeed(Number(e.target.value) as PlaybackSpeedRate)}
            title={tr('Velocidade de reprodução (0.25x a 2x)', 'Playback speed (0.25x to 2x)')}
          >
            <option value={0.25}>0.25×</option>
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={2}>2×</option>
          </select>

          <button
            type="button"
            className={`pf-mini-btn ${showOnionSkin ? 'pf-mini-btn--active' : ''}`}
            onClick={toggleOnionSkin}
            aria-pressed={showOnionSkin}
            title={tr('Alternar Casca de Cebola (K)', 'Toggle Onion Skin (K)')}
            aria-label={tr('Alternar Casca de Cebola', 'Toggle Onion Skin')}
          >
            <Layers size={13} />
          </button>

          {showOnionSkin && (
            <>
              <select
                className="pf-select"
                aria-label={tr('Alcance da Casca de Cebola', 'Onion Skin range')}
                value={`${onionSkinConfig.prevFrames}:${onionSkinConfig.nextFrames}`}
                onChange={(e) => {
                  const [p, n] = e.target.value.split(':').map(Number);
                  setOnionSkinConfig({ prevFrames: p ?? 1, nextFrames: n ?? 1 });
                }}
                title={tr('Alcance de quadros anteriores/posteriores da Casca de Cebola', 'Previous/next frames range for Onion Skin')}
              >
                <option value="1:1">-1 / +1</option>
                <option value="2:1">-2 / +1</option>
                <option value="2:2">-2 / +2</option>
                <option value="3:2">-3 / +2</option>
              </select>

              <select
                className="pf-select"
                aria-label={tr('Cores da Casca de Cebola', 'Onion Skin tint colors')}
                data-testid="onion-tint-preset-select"
                value={onionSkinTintPreset}
                onChange={(e) => setOnionSkinTintPreset(e.target.value as OnionSkinTintPresetId)}
                title={tr('Cor dos quadros anteriores/posteriores (ideal para sprites coloridos)', 'Previous/next onion skin tint colors')}
              >
                {(Object.keys(ONION_SKIN_TINT_PRESETS) as OnionSkinTintPresetId[]).map((key) => {
                  const item = ONION_SKIN_TINT_PRESETS[key];
                  return (
                    <option key={key} value={key}>
                      {tr(item.labelPt, item.labelEn)}
                    </option>
                  );
                })}
              </select>
            </>
          )}
        </div>

        <div className="pf-timeline__frame-actions">
          <button
            type="button"
            className="pf-mini-btn"
            onClick={addFrame}
            title={tr('Adicionar Novo Quadro', 'Add New Frame')}
            aria-label={tr('Adicionar Frame', 'Add Frame')}
          >
            <Plus size={14} />
            <span>{tr('Novo Quadro', 'New Frame')}</span>
          </button>

          {activeFrame && (
            <>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => duplicateFrame(activeFrame.id)}
                title={tr('Duplicar Quadro Atual', 'Duplicate Current Frame')}
                aria-label={tr('Duplicar Frame', 'Duplicate Frame')}
              >
                <Copy size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => moveFrameOrder(activeFrame.id, 'left')}
                title={tr('Mover Quadro para a Esquerda', 'Move Frame Left')}
                aria-label={tr('Mover Frame para a Esquerda', 'Move Frame Left')}
              >
                <ArrowLeft size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => moveFrameOrder(activeFrame.id, 'right')}
                title={tr('Mover Quadro para a Direita', 'Move Frame Right')}
                aria-label={tr('Mover Frame para a Direita', 'Move Frame Right')}
              >
                <ArrowRight size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={copyActiveCel}
                title={tr('Copiar Célula Ativa', 'Copy Active Cel')}
                aria-label={tr('Copiar Cel', 'Copy Cel')}
              >
                <ClipboardCopy size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={pasteToActiveCel}
                disabled={!hasCelClipboard}
                title={tr('Colar Célula no Quadro/Camada Ativa', 'Paste Cel to Active Frame/Layer')}
                aria-label={tr('Colar Cel', 'Paste Cel')}
              >
                <ClipboardPaste size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={() => removeFrame(activeFrame.id)}
                disabled={frames.length <= 1}
                title={tr('Excluir Quadro Atual', 'Delete Current Frame')}
                aria-label={tr('Excluir Frame', 'Delete Frame')}
              >
                <Trash2 size={13} />
              </button>

              <div className="pf-timeline__duration">
                <label htmlFor="pf-frame-duration">{tr('Duração:', 'Duration:')}</label>
                <input
                  id="pf-frame-duration"
                  type="number"
                  min={16}
                  max={10000}
                  step={10}
                  className="pf-input pf-input--compact"
                  value={activeFrame.durationMs}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (selectedFrameIds.length > 1) {
                      setBatchFrameDuration(val, selectedFrameIds);
                    } else {
                      setFrameDuration(activeFrame.id, val);
                    }
                  }}
                />
                <span>ms</span>
              </div>
            </>
          )}

          {/* Tags de Animação (RF-074) */}
          <div className="pf-timeline__tags" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Tag size={12} />
            <select
              className="pf-select"
              aria-label={tr('Selecionar Etiqueta de Animação', 'Select Animation Tag')}
              value={activeTagId ?? ''}
              onChange={(e) => setActiveAnimationTag(e.target.value || null)}
            >
              <option value="">{tr(`Todas (${frames.length}q)`, `All (${frames.length}f)`)}</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (#{t.fromFrameIndex + 1}-#{t.toFrameIndex + 1})
                </option>
              ))}
            </select>
            {activeTagId && (
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={() => removeAnimationTag(activeTagId)}
                title={tr('Remover etiqueta ativa', 'Remove active tag')}
                aria-label={tr('Remover Tag de Animação', 'Remove Animation Tag')}
              >
                <Trash2 size={11} />
              </button>
            )}
            <form onSubmit={handleQuickAddTag} style={{ display: 'inline-flex', gap: '3px' }}>
              <input
                type="text"
                className="pf-input"
                style={{ width: '72px' }}
                placeholder={tr('Nova etiq.', 'New tag')}
                aria-label={tr('Nome da nova tag de animação', 'New animation tag name')}
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
              />
              <button
                type="submit"
                className="pf-mini-btn"
                title={tr('Criar Etiqueta para intervalo selecionado', 'Create Tag for selected range')}
                aria-label={tr('Criar Tag', 'Create Tag')}
              >
                <Plus size={12} />
              </button>
            </form>

            <label
              className="pf-mini-btn"
              style={{ cursor: 'pointer', marginLeft: '4px' }}
              title={tr('Carregar faixa de áudio (.wav/.mp3) para sincronizar quadros (Forma de Onda)', 'Load audio track (.wav/.mp3) to sync frames (Waveform)')}
              data-testid="timeline-audio-upload-label"
            >
              <Music size={12} />
              <span>{timelineAudioName ? tr('Áudio', 'Audio') : tr('+ Áudio', '+ Audio')}</span>
              <input
                type="file"
                accept="audio/wav,audio/mpeg,.wav,.mp3"
                onChange={handleAudioUpload}
                style={{ display: 'none' }}
                aria-label={tr('Importar áudio para a linha do tempo', 'Import audio to timeline')}
                data-testid="timeline-audio-input"
              />
            </label>
            {timelineAudioName && (
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={clearTimelineAudio}
                title={tr(`Remover áudio "${timelineAudioName}"`, `Remove audio "${timelineAudioName}"`)}
                aria-label={tr('Remover áudio da timeline', 'Remove timeline audio')}
                data-testid="timeline-audio-clear-btn"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>
      </div>

      {timelineAudioPeaks.length > 0 && (
        <div
          data-testid="timeline-waveform-strip"
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '2px',
            height: '24px',
            padding: '2px 8px',
            backgroundColor: 'var(--pf-bg-surface)',
            borderBottom: '1px solid var(--pf-border)',
            overflow: 'hidden',
          }}
          title={`Áudio: ${timelineAudioName ?? 'Faixa'} (${Math.round(timelineAudioDurationMs)}ms)`}
        >
          <span
            style={{
              fontSize: '9px',
              color: 'var(--pf-cyan)',
              marginRight: '6px',
              whiteSpace: 'nowrap',
              alignSelf: 'center',
            }}
          >
            ♪ {timelineAudioName} ({(timelineAudioDurationMs / 1000).toFixed(1)}s)
          </span>
          {timelineAudioPeaks.map((peak, idx) => (
            <span
              key={idx}
              style={{
                flex: 1,
                minWidth: '2px',
                height: `${Math.max(15, Math.round(peak * 100))}%`,
                backgroundColor: 'var(--pf-cyan)',
                opacity: 0.78,
                borderRadius: '1px',
              }}
            />
          ))}
        </div>
      )}

      {/* Faixa de Frames e Matriz Camadas × Frames */}
      <div className="pf-timeline__strip" role="listbox" aria-label="Quadros da animação">
        {frames.map((frame, idx) => {
          const isSelected = frame.id === activeFrameId;
          const isInMultiSelection = selectedFrameIds.includes(frame.id);
          return (
            <div
              key={frame.id}
              role="option"
              aria-selected={isSelected}
              className={`pf-frame-card ${isSelected ? 'pf-frame-card--active' : ''} ${
                isInMultiSelection && !isSelected ? 'pf-frame-card--multi' : ''
              }`}
              onClick={(e) => selectFrame(frame.id, e.shiftKey || e.ctrlKey)}
              title={`Frame #${idx + 1} (${frame.durationMs} ms) — Shift/Ctrl+Clique para seleção múltipla`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="pf-frame-card__index">#{idx + 1}</span>
                <span className="pf-frame-card__duration">{frame.durationMs}ms</span>
              </div>

              {/* Mini-células de cada camada neste frame */}
              <div
                className="pf-frame-card__cels"
                style={{ display: 'flex', gap: '3px', marginTop: '4px' }}
              >
                {layers.map((layer) => {
                  const filled = hasCelContent(doc, layer.id, frame.id);
                  const isActiveCel = isSelected && layer.id === activeLayerId;
                  return (
                    <button
                      key={`${layer.id}::${frame.id}`}
                      type="button"
                      className={`pf-cel-dot ${filled ? 'pf-cel-dot--filled' : ''} ${
                        isActiveCel ? 'pf-cel-dot--active' : ''
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectCel(layer.id, frame.id);
                      }}
                      title={`Cel: ${layer.name} @ Frame #${idx + 1} (${filled ? 'Com pixels' : 'Vazio'})`}
                      aria-label={`Cel ${layer.name} Frame ${idx + 1}`}
                    >
                      {filled ? '●' : '○'}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
