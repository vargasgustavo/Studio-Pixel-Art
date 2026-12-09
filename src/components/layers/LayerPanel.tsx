import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  CornerDownRight,
  Droplet,
  Edit3,
  Eye,
  EyeOff,
  Folder,
  GitMerge,
  Link2,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { blendModeLabel } from '../../core/i18n/translations';
import { useI18n } from '../../hooks/useI18n';
import { useEditorStore } from '../../store/editorStore';

export const LayerPanel: React.FC = () => {
  const { locale, tr } = useI18n();
  const layers = useEditorStore((s) => s.layers);
  const activeLayerId = useEditorStore((s) => s.activeLayerId);

  const selectLayer = useEditorStore((s) => s.selectLayer);
  const addLayer = useEditorStore((s) => s.addLayer);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const removeLayer = useEditorStore((s) => s.removeLayer);
  const mergeLayerDown = useEditorStore((s) => s.mergeLayerDown);
  const toggleLayerVisibility = useEditorStore((s) => s.toggleLayerVisibility);
  const toggleLayerLock = useEditorStore((s) => s.toggleLayerLock);
  const toggleLayerAlphaLock = useEditorStore((s) => s.toggleLayerAlphaLock);
  const toggleLayerClippingMask = useEditorStore((s) => s.toggleLayerClippingMask);
  const setLayerGroup = useEditorStore((s) => s.setLayerGroup);
  const toggleGroupVisibility = useEditorStore((s) => s.toggleGroupVisibility);
  const toggleLayerLinked = useEditorStore((s) => s.toggleLayerLinked);
  const setLayerOpacity = useEditorStore((s) => s.setLayerOpacity);
  const setLayerBlendMode = useEditorStore((s) => s.setLayerBlendMode);
  const setLayerPivot = useEditorStore((s) => s.setLayerPivot);
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const renameLayer = useEditorStore((s) => s.renameLayer);
  const moveLayerOrder = useEditorStore((s) => s.moveLayerOrder);

  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const activeLayer = layers.find((l) => l.id === activeLayerId);

  const startRename = (layerId: string, currentName: string) => {
    setEditingLayerId(layerId);
    setDraftName(currentName);
  };

  const commitRename = (layerId: string) => {
    if (draftName.trim()) {
      renameLayer(layerId, draftName.trim());
    }
    setEditingLayerId(null);
  };

  return (
    <div className="pf-panel" aria-label={tr('Painel de Camadas', 'Layers Panel')}>
      <div className="pf-panel__header">
        <span className="pf-panel__title">{tr('Camadas', 'Layers')} ({layers.length})</span>
        <div className="pf-panel__actions">
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => addLayer()}
            title="Nova Camada (RF-043)"
            aria-label="Nova Camada"
          >
            <Plus size={14} />
          </button>
          {activeLayer && (
            <>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => startRename(activeLayer.id, activeLayer.name)}
                title="Renomear Camada Ativa (RF-044)"
                aria-label="Renomear Camada"
              >
                <Edit3 size={13} />
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => duplicateLayer(activeLayer.id)}
                title="Duplicar Camada Ativa (RF-050)"
                aria-label="Duplicar Camada"
              >
                <Copy size={13} />
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => mergeLayerDown(activeLayer.id)}
                disabled={layers.length <= 1}
                title="Mesclar Camada com a Inferior (Merge Down — RF-051)"
                aria-label="Mesclar Camada Abaixo"
              >
                <GitMerge size={13} />
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => moveLayerOrder(activeLayer.id, 'up')}
                title="Mover Camada para Cima (RF-046)"
                aria-label="Mover Camada para Cima"
              >
                <ArrowUp size={13} />
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={() => moveLayerOrder(activeLayer.id, 'down')}
                title="Mover Camada para Baixo (RF-046)"
                aria-label="Mover Camada para Baixo"
              >
                <ArrowDown size={13} />
              </button>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--danger"
                onClick={() => removeLayer(activeLayer.id)}
                disabled={layers.length <= 1}
                title="Excluir Camada Ativa (RF-045)"
                aria-label="Excluir Camada"
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      </div>

      {activeLayer && (
        <div className="pf-layer-opacity-bar" style={{ gap: '6px', flexWrap: 'wrap' }}>
          <label htmlFor="pf-layer-opacity" className="pf-layer-opacity-bar__label">
            {tr('Opacidade', 'Opacity')}: <strong>{activeLayer.opacity}%</strong>
          </label>
          <input
            id="pf-layer-opacity"
            type="range"
            min={0}
            max={100}
            value={activeLayer.opacity}
            onChange={(e) => setLayerOpacity(activeLayer.id, Number(e.target.value))}
            className="pf-slider"
            style={{ flex: 1, minWidth: '64px' }}
          />
          <select
            className="pf-select"
            aria-label={tr('Modo de mesclagem da camada', 'Layer blend mode')}
            title={tr('Modo de mesclagem', 'Blend Mode')}
            value={activeLayer.blendMode}
            onChange={(e) =>
              setLayerBlendMode(
                activeLayer.id,
                e.target.value as 'normal' | 'multiply' | 'add' | 'overlay'
              )
            }
          >
            <option value="normal">{blendModeLabel(locale, 'normal')}</option>
            <option value="multiply">{blendModeLabel(locale, 'multiply')}</option>
            <option value="add">{blendModeLabel(locale, 'add')}</option>
            <option value="overlay">{blendModeLabel(locale, 'overlay')}</option>
          </select>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              width: '100%',
              marginTop: '2px',
              fontSize: '10.5px',
            }}
          >
            <span style={{ color: 'var(--pf-text-secondary)', fontWeight: 600 }}>
              {tr('Pivô', 'Pivot')}:
            </span>
            <input
              type="number"
              className="pf-input"
              aria-label={tr('Pivô X da camada', 'Layer pivot X')}
              data-testid="layer-pivot-x-input"
              min={0}
              max={Math.max(0, width - 1)}
              value={activeLayer.pivotX ?? Math.floor(width / 2)}
              onChange={(e) =>
                setLayerPivot(
                  activeLayer.id,
                  Number(e.target.value),
                  activeLayer.pivotY ?? Math.floor(height / 2)
                )
              }
              style={{ width: '48px', padding: '2px 4px', fontSize: '10.5px' }}
            />
            <input
              type="number"
              className="pf-input"
              aria-label={tr('Pivô Y da camada', 'Layer pivot Y')}
              data-testid="layer-pivot-y-input"
              min={0}
              max={Math.max(0, height - 1)}
              value={activeLayer.pivotY ?? Math.floor(height / 2)}
              onChange={(e) =>
                setLayerPivot(
                  activeLayer.id,
                  activeLayer.pivotX ?? Math.floor(width / 2),
                  Number(e.target.value)
                )
              }
              style={{ width: '48px', padding: '2px 4px', fontSize: '10.5px' }}
            />
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => setLayerPivot(activeLayer.id, null, null)}
              data-testid="layer-pivot-reset-btn"
              title={tr('Centralizar pivô da camada', 'Reset layer pivot to center')}
              style={{ fontSize: '10px', padding: '2px 6px' }}
            >
              {tr('Centro', 'Center')}
            </button>
          </div>
        </div>
      )}

      {(() => {
        const groups = Array.from(
          new Set(layers.map((l) => l.groupId).filter((g): g is string => Boolean(g)))
        );
        if (groups.length === 0) return null;
        return (
          <div
            style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '4px' }}
            aria-label="Pastas de camadas"
          >
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                className="pf-mini-btn"
                onClick={() => toggleGroupVisibility(g)}
                title={`Alternar visibilidade da pasta "${g}"`}
                data-testid={`layer-group-toggle-${g}`}
                style={{ fontSize: '10px', padding: '1px 6px' }}
              >
                <Folder size={11} />
                <span>{g}</span>
              </button>
            ))}
          </div>
        );
      })()}

      <ul className="pf-layer-list" role="listbox" aria-label="Lista de camadas do documento">
        {layers.map((layer) => {
          const isSelected = layer.id === activeLayerId;
          const isEditing = editingLayerId === layer.id;

          return (
            <li
              key={layer.id}
              role="option"
              aria-selected={isSelected}
              className={`pf-layer-item ${isSelected ? 'pf-layer-item--active' : ''}`}
              onClick={() => selectLayer(layer.id)}
              onDoubleClick={() => startRename(layer.id, layer.name)}
            >
              <button
                type="button"
                className="pf-layer-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerVisibility(layer.id);
                }}
                aria-label={layer.visible ? `Ocultar ${layer.name}` : `Exibir ${layer.name}`}
                title={layer.visible ? 'Visível (clique para ocultar)' : 'Oculta (clique para exibir)'}
              >
                {layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>

              <button
                type="button"
                className="pf-layer-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerLock(layer.id);
                }}
                aria-label={layer.locked ? `Desbloquear ${layer.name}` : `Bloquear ${layer.name}`}
                title={layer.locked ? 'Bloqueada' : 'Desbloqueada'}
              >
                {layer.locked ? <Lock size={13} /> : <Unlock size={13} />}
              </button>

              <button
                type="button"
                className="pf-layer-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerAlphaLock(layer.id);
                }}
                aria-pressed={Boolean(layer.alphaLocked)}
                aria-label={
                  layer.alphaLocked
                    ? `Desativar Alpha Lock de ${layer.name}`
                    : `Ativar Alpha Lock de ${layer.name}`
                }
                title={
                  layer.alphaLocked
                    ? 'Alpha Lock ATIVO: pinta somente sobre pixels existentes (não borra fora)'
                    : 'Ativar Alpha Lock (Trava de Transparência)'
                }
                data-testid={`layer-alphalock-btn-${layer.id}`}
                style={{
                  color: layer.alphaLocked ? 'var(--pf-cyan)' : undefined,
                  opacity: layer.alphaLocked ? 1 : 0.55,
                }}
              >
                <Droplet size={12} />
              </button>

              <button
                type="button"
                className="pf-layer-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerClippingMask(layer.id);
                }}
                aria-pressed={Boolean(layer.clippingMask)}
                aria-label={
                  layer.clippingMask
                    ? `Desativar Clipping Mask de ${layer.name}`
                    : `Ativar Clipping Mask em ${layer.name}`
                }
                title={
                  layer.clippingMask
                    ? 'Clipping Mask ATIVO: recorta pela camada imediatamente abaixo'
                    : 'Ativar Clipping Mask (Máscara de Recorte não-destrutiva)'
                }
                data-testid={`layer-clipmask-btn-${layer.id}`}
                style={{
                  color: layer.clippingMask ? 'var(--pf-amber, #f59e0b)' : undefined,
                  opacity: layer.clippingMask ? 1 : 0.55,
                }}
              >
                <CornerDownRight size={12} />
              </button>

              <button
                type="button"
                className="pf-layer-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextGroup =
                    !layer.groupId
                      ? 'Personagem'
                      : layer.groupId === 'Personagem'
                        ? 'FX'
                        : null;
                  setLayerGroup(layer.id, nextGroup);
                }}
                aria-label={`Pasta da camada ${layer.name}`}
                title={
                  layer.groupId
                    ? `Pasta: ${layer.groupId} (clique para alternar ou remover)`
                    : 'Agrupar camada em Pasta (Personagem / FX)'
                }
                data-testid={`layer-group-btn-${layer.id}`}
                style={{
                  color: layer.groupId ? 'var(--pf-cyan)' : undefined,
                  opacity: layer.groupId ? 1 : 0.5,
                }}
              >
                <Folder size={12} />
              </button>

              <button
                type="button"
                className="pf-layer-toggle"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleLayerLinked(layer.id);
                }}
                aria-pressed={Boolean(layer.linkedAcrossFrames)}
                aria-label={
                  layer.linkedAcrossFrames
                    ? `Desvincular células de ${layer.name}`
                    : `Vincular células de ${layer.name} entre frames`
                }
                title={
                  layer.linkedAcrossFrames
                    ? 'Células Vinculadas (Linked Cels ATIVO): edições sincronizam em todos os frames'
                    : 'Vincular Células entre todos os frames (ideal para cenários/fundos fixos)'
                }
                data-testid={`layer-link-btn-${layer.id}`}
                style={{
                  color: layer.linkedAcrossFrames ? 'var(--pf-accent)' : undefined,
                  opacity: layer.linkedAcrossFrames ? 1 : 0.55,
                }}
              >
                <Link2 size={13} />
              </button>

              {isEditing ? (
                <div
                  className="pf-layer-rename-wrap"
                  onClick={(e) => e.stopPropagation()}
                  style={{ display: 'flex', flex: 1, gap: '4px' }}
                >
                  <input
                    type="text"
                    className="pf-input"
                    aria-label="Novo nome da camada"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => commitRename(layer.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(layer.id);
                      if (e.key === 'Escape') setEditingLayerId(null);
                    }}
                    autoFocus
                    style={{ flex: 1, padding: '1px 4px' }}
                  />
                  <button
                    type="button"
                    className="pf-mini-btn"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => commitRename(layer.id)}
                    aria-label="Confirmar nome da camada"
                  >
                    <Check size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <span className="pf-layer-item__name">
                    {layer.clippingMask ? '↳ ' : ''}
                    {layer.name}
                    {layer.groupId ? ` [${layer.groupId}]` : ''}
                  </span>
                  <span className="pf-layer-item__meta">
                    {layer.blendMode !== 'normal'
                      ? `${blendModeLabel(locale, layer.blendMode).slice(0, 4)} · `
                      : ''}
                    {layer.opacity}%
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
