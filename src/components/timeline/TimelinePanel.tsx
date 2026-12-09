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
import { getCurrentDocument, useEditorStore } from '../../store/editorStore';

export const TimelinePanel: React.FC = () => {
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
  const showOnionSkin = useEditorStore((s) => s.showOnionSkin);
  const onionSkinConfig = useEditorStore((s) => s.onionSkinConfig);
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
    const timer = window.setTimeout(() => {
      advancePlaybackTick();
    }, activeFrame.durationMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeFrame, advancePlaybackTick]);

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
        aria-label="Linha do Tempo e Quadros de Animação"
        data-testid="timeline-collapsed-bar"
      >
        <button
          type="button"
          className="pf-timeline-expand-btn"
          onClick={toggleTimeline}
          title="Abrir Linha do Tempo para criar animações frame a frame (Shift+T)"
        >
          <Play size={11} />
          <span>
            Linha do Tempo ({frames.length} {frames.length === 1 ? 'frame' : 'frames'}) — Clique para animar
          </span>
          <kbd className="pf-kbd">Shift+T</kbd>
        </button>
      </section>
    );
  }

  return (
    <section
      className="pf-timeline"
      aria-label="Linha do Tempo e Quadros de Animação"
    >
      <div className="pf-timeline__controls">
        <div className="pf-timeline__transport" role="group" aria-label="Controles de reprodução">
          <button
            type="button"
            className="pf-mini-btn"
            onClick={restartPlayback}
            title="Reiniciar no primeiro frame (Home) — RF-070"
            aria-label="Reiniciar Reprodução"
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => stepFrame('prev')}
            title="Frame Anterior (,)"
            aria-label="Frame Anterior"
          >
            <ChevronLeft size={14} />
          </button>

          <button
            type="button"
            className={`pf-play-btn ${isPlaying ? 'pf-play-btn--playing' : ''}`}
            onClick={togglePlayback}
            title={isPlaying ? 'Pausar Animação (Enter)' : 'Reproduzir Animação (Enter)'}
            aria-label={isPlaying ? 'Pausar Animação' : 'Reproduzir Animação'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? 'Pausar' : 'Play'}</span>
          </button>

          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => stepFrame('next')}
            title="Próximo Frame (.)"
            aria-label="Próximo Frame"
          >
            <ChevronRight size={14} />
          </button>

          <button
            type="button"
            className={`pf-mini-btn ${loopPlayback ? 'pf-mini-btn--active' : ''}`}
            onClick={toggleLoopPlayback}
            aria-pressed={loopPlayback}
            title="Reprodução em Loop (RF-071)"
            aria-label="Reprodução em Loop"
          >
            <Repeat size={13} />
          </button>

          <select
            className="pf-select"
            aria-label="Direção de reprodução"
            value={playbackDirection}
            onChange={(e) => setPlaybackDirection(e.target.value as PlaybackDirection)}
            title="Modo de direção: Forward, Reverse ou Ping-Pong (RF-075)"
          >
            <option value="forward">Forward →</option>
            <option value="reverse">Reverse ←</option>
            <option value="pingpong">Ping-Pong ↔</option>
          </select>

          <button
            type="button"
            className={`pf-mini-btn ${showOnionSkin ? 'pf-mini-btn--active' : ''}`}
            onClick={toggleOnionSkin}
            aria-pressed={showOnionSkin}
            title="Alternar Onion Skinning (K)"
            aria-label="Alternar Onion Skinning"
          >
            <Layers size={13} />
          </button>

          {showOnionSkin && (
            <select
              className="pf-select"
              aria-label="Alcance do Onion Skin"
              value={`${onionSkinConfig.prevFrames}:${onionSkinConfig.nextFrames}`}
              onChange={(e) => {
                const [p, n] = e.target.value.split(':').map(Number);
                setOnionSkinConfig({ prevFrames: p ?? 1, nextFrames: n ?? 1 });
              }}
              title="Alcance de frames anteriores/posteriores do Onion Skin (RF-073)"
            >
              <option value="1:1">-1 / +1</option>
              <option value="2:1">-2 / +1</option>
              <option value="2:2">-2 / +2</option>
              <option value="3:2">-3 / +2</option>
            </select>
          )}
        </div>

        <div className="pf-timeline__frame-actions">
          <button
            type="button"
            className="pf-mini-btn"
            onClick={addFrame}
            title="Adicionar Novo Frame (RF-064)"
            aria-label="Adicionar Frame"
          >
            <Plus size={14} />
            <span>Novo Frame</span>
          </button>

          {activeFrame && (
            <>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => duplicateFrame(activeFrame.id)}
                title="Duplicar Frame Atual (RF-065)"
                aria-label="Duplicar Frame"
              >
                <Copy size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => moveFrameOrder(activeFrame.id, 'left')}
                title="Mover Frame para a Esquerda (RF-067)"
                aria-label="Mover Frame para a Esquerda"
              >
                <ArrowLeft size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => moveFrameOrder(activeFrame.id, 'right')}
                title="Mover Frame para a Direita (RF-067)"
                aria-label="Mover Frame para a Direita"
              >
                <ArrowRight size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={copyActiveCel}
                title="Copiar Cel Ativo (RF-077)"
                aria-label="Copiar Cel"
              >
                <ClipboardCopy size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn"
                onClick={pasteToActiveCel}
                disabled={!hasCelClipboard}
                title="Colar Cel no Quadro/Camada Ativa (RF-077)"
                aria-label="Colar Cel"
              >
                <ClipboardPaste size={13} />
              </button>

              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={() => removeFrame(activeFrame.id)}
                disabled={frames.length <= 1}
                title="Excluir Frame Atual (RF-066)"
                aria-label="Excluir Frame"
              >
                <Trash2 size={13} />
              </button>

              <div className="pf-timeline__duration">
                <label htmlFor="pf-frame-duration">Duração:</label>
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
              aria-label="Selecionar Tag de Animação"
              value={activeTagId ?? ''}
              onChange={(e) => setActiveAnimationTag(e.target.value || null)}
            >
              <option value="">Todas ({frames.length}f)</option>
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
                title="Remover Tag de Animação ativa"
                aria-label="Remover Tag de Animação"
              >
                <Trash2 size={11} />
              </button>
            )}
            <form onSubmit={handleQuickAddTag} style={{ display: 'inline-flex', gap: '3px' }}>
              <input
                type="text"
                className="pf-input"
                style={{ width: '72px' }}
                placeholder="Nova tag"
                aria-label="Nome da nova tag de animação"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
              />
              <button
                type="submit"
                className="pf-mini-btn"
                title="Criar Tag para intervalo selecionado"
                aria-label="Criar Tag"
              >
                <Plus size={12} />
              </button>
            </form>

            <label
              className="pf-mini-btn"
              style={{ cursor: 'pointer', marginLeft: '4px' }}
              title="Carregar faixa de áudio (.wav/.mp3) para sincronizar frames (Waveform)"
              data-testid="timeline-audio-upload-label"
            >
              <Music size={12} />
              <span>{timelineAudioName ? 'Áudio' : '+ Áudio'}</span>
              <input
                type="file"
                accept="audio/wav,audio/mpeg,.wav,.mp3"
                onChange={handleAudioUpload}
                style={{ display: 'none' }}
                aria-label="Importar áudio para a linha do tempo"
                data-testid="timeline-audio-input"
              />
            </label>
            {timelineAudioName && (
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={clearTimelineAudio}
                title={`Remover áudio "${timelineAudioName}"`}
                aria-label="Remover áudio da timeline"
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
