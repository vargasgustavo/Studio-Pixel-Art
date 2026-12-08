import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Download,
  Film,
  FolderOpen,
  Grid,
  ImageDown,
  ImagePlus,
  Save,
  X,
} from 'lucide-react';
import {
  computeSpritesheetLayout,
  type EngineExportPreset,
  type SpritesheetLayoutMode,
} from '../../core/io/spritesheetExporter';
import { hexToRgba } from '../../core/palettes/defaultPalettes';
import { getCurrentDocument, useEditorStore } from '../../store/editorStore';

export const PersistenceDialog: React.FC = () => {
  const isOpen = useEditorStore((s) => s.isPersistenceModalOpen);
  const projectName = useEditorStore((s) => s.projectName);
  const currentFilePath = useEditorStore((s) => s.currentFilePath);
  const recentProjects = useEditorStore((s) => s.recentProjects);
  const frames = useEditorStore((s) => s.frames);

  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const saveProjectAs = useEditorStore((s) => s.saveProjectAs);
  const openProjectFromPath = useEditorStore((s) => s.openProjectFromPath);
  const openProjectFromContent = useEditorStore((s) => s.openProjectFromContent);
  const exportActiveFramePng = useEditorStore((s) => s.exportActiveFramePng);
  const exportAnimatedGif = useEditorStore((s) => s.exportAnimatedGif);
  const exportSpritesheetBundle = useEditorStore((s) => s.exportSpritesheetBundle);
  const exportPngSequenceFiles = useEditorStore((s) => s.exportPngSequenceFiles);
  const importPngBytes = useEditorStore((s) => s.importPngBytes);
  const importPngBatch = useEditorStore((s) => s.importPngBatch);
  const importAsepriteFile = useEditorStore((s) => s.importAsepriteFile);
  const exportAsepriteFile = useEditorStore((s) => s.exportAsepriteFile);
  const lastCompatibilityWarnings = useEditorStore((s) => s.lastCompatibilityWarnings);

  const [savePath, setSavePath] = useState(
    currentFilePath ?? `${projectName}.pxforge`
  );
  const [openPath, setOpenPath] = useState('');
  const [pngScale, setPngScale] = useState(1);
  const [gifScale, setGifScale] = useState(4);
  const [useSolidBg, setUseSolidBg] = useState(false);
  const [solidBgHex, setSolidBgHex] = useState('#14101C');
  const [pngPath, setPngPath] = useState(`${projectName}.png`);
  const [importMode, setImportMode] = useState<'layer' | 'document'>('layer');
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);

  // Configurações de Spritesheet e Engines (Fase 9: RF-085..RF-092)
  const [layoutMode, setLayoutMode] = useState<SpritesheetLayoutMode>('grid');
  const [columns, setColumns] = useState(4);
  const [padding, setPadding] = useState(2);
  const [spacing, setSpacing] = useState(2);
  const [sheetScale, setSheetScale] = useState(1);
  const [enginePreset, setEnginePreset] = useState<EngineExportPreset>('godot_spriteframes');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSavePath(currentFilePath ?? `${projectName}.pxforge`);
      setPngPath(`${projectName}.png`);
      setFeedback(null);
    }
  }, [isOpen, currentFilePath, projectName]);

  const layoutPreview = useMemo(() => {
    void frames;
    return computeSpritesheetLayout(getCurrentDocument(), {
      layoutMode,
      columns,
      padding,
      spacing,
      scale: sheetScale,
      enginePreset,
    });
  }, [layoutMode, columns, padding, spacing, sheetScale, enginePreset, frames]);

  if (!isOpen) return null;

  const handleSaveAs = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveProjectAs(savePath);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Projeto salvo atomicamente em "${res.filePath}".`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao salvar.' });
    }
  };

  const handleOpenByPath = async (pathToOpen: string) => {
    const res = await openProjectFromPath(pathToOpen);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao abrir projeto.' });
    }
  };

  const handleFileInputPxForge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = openProjectFromContent(text, file.name);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error ?? 'Arquivo .pxforge inválido.' });
    }
  };

  const handleFileInputPng = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;
    if (files.length > 1) {
      const batchItems: { name: string; bytes: Uint8Array }[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i]!;
        const buf = await f.arrayBuffer();
        batchItems.push({ name: f.name, bytes: new Uint8Array(buf) });
      }
      const res = importPngBatch(batchItems, importMode === 'layer' ? 'layers' : 'frames');
      if (res.ok) {
        setFeedback({
          type: 'ok',
          text: `Lote de ${res.importedCount} arquivos PNG importado com sucesso.`,
        });
      } else {
        setFeedback({ type: 'err', text: res.error ?? 'Falha na importação em lote.' });
      }
      return;
    }

    const file = files[0]!;
    const buf = await file.arrayBuffer();
    const res = importPngBytes(new Uint8Array(buf), importMode, file.name.replace(/\.png$/i, ''));
    if (res.ok) {
      setFeedback({ type: 'ok', text: `PNG "${file.name}" importado com sucesso.` });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Falha ao decodificar PNG.' });
    }
  };

  const handleFileInputAseprite = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const buf = await file.arrayBuffer();
    const res = importAsepriteFile(new Uint8Array(buf), file.name);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text:
          res.warnings.length > 0
            ? `Aseprite "${file.name}" importado com ${res.warnings.length} aviso(s).`
            : `Aseprite "${file.name}" importado integralmente.`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Falha ao importar arquivo .aseprite.' });
    }
  };

  const handleExportAseprite = () => {
    const res = exportAsepriteFile();
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Arquivo Aseprite "${res.fileName}" gerado (${res.bytes?.byteLength ?? 0} bytes).`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao exportar .aseprite.' });
    }
  };

  const resolveExportBg = () => (useSolidBg ? hexToRgba(solidBgHex) : null);

  const handleExportPng = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await exportActiveFramePng(pngScale, pngPath, resolveExportBg());
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `PNG exportado em "${res.filePath}" (${width * pngScale}×${height * pngScale}px, ${pngScale}x).`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao exportar PNG.' });
    }
  };

  const handleExportSpritesheet = async () => {
    const res = await exportSpritesheetBundle({
      layoutMode,
      columns,
      padding,
      spacing,
      scale: sheetScale,
      enginePreset,
    });
    if (res.ok && res.bundle) {
      setFeedback({
        type: 'ok',
        text: `Spritesheet (${res.bundle.layout.sheetWidth}×${res.bundle.layout.sheetHeight}) e metadados (${enginePreset}) gerados: "${res.pngPath}" + "${res.jsonPath}".`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao gerar Spritesheet.' });
    }
  };

  const handleExportGif = async () => {
    const res = await exportAnimatedGif(`${projectName}_${gifScale}x.gif`, gifScale, resolveExportBg());
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `GIF animado exportado: "${res.filePath}" (${width * gifScale}×${height * gifScale}px, ${gifScale}x, ${res.gifBytes?.byteLength ?? 0} bytes).`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao exportar GIF.' });
    }
  };

  const handleExportPngSequence = async () => {
    const res = await exportPngSequenceFiles(pngScale, resolveExportBg());
    if (res.ok && res.items) {
      setFeedback({
        type: 'ok',
        text: `Sequência de ${res.items.length} arquivos PNG exportada (${res.items[0]?.fileName} ...).`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao exportar sequência PNG.' });
    }
  };

  return (
    <div
      className="pf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pf-persistence-title"
    >
      <div className="pf-modal" style={{ width: '600px' }}>
        <div className="pf-modal__header">
          <div className="pf-modal__title-wrap">
            <FolderOpen size={16} />
            <h2 id="pf-persistence-title" className="pf-modal__title">
              Arquivos, Persistência (.pxforge) & Exportação para Jogos
            </h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setPersistenceModalOpen(false)}
            aria-label="Fechar diálogo de arquivos"
          >
            <X size={15} />
          </button>
        </div>

        <div className="pf-modal__body">
          {/* 1. Salvar Como (.pxforge) */}
          <form onSubmit={handleSaveAs} className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <Save size={14} />
              <span>Salvar Projeto (.pxforge Atômico)</span>
            </div>
            {/* Escala GIF & Fundo Sólido para Redes Sociais / WhatsApp / Discord */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                borderRadius: '5px',
                backgroundColor: 'var(--pf-bg-panel)',
                border: '1px solid var(--pf-border)',
                fontSize: '10.5px',
              }}
            >
              <label htmlFor="pf-gif-scale" style={{ fontWeight: 600 }}>
                Escala GIF:
              </label>
              <select
                id="pf-gif-scale"
                className="pf-select"
                value={gifScale}
                onChange={(e) => setGifScale(Number(e.target.value))}
                data-testid="gif-export-scale-select"
              >
                <option value={1}>1x ({width}×{height})</option>
                <option value={2}>2x ({width * 2}×{height * 2})</option>
                <option value={4}>4x ({width * 4}×{height * 4})</option>
                <option value={8}>8x ({width * 8}×{height * 8})</option>
                <option value={16}>16x ({width * 16}×{height * 16})</option>
              </select>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={useSolidBg}
                  onChange={(e) => setUseSolidBg(e.target.checked)}
                  data-testid="export-solid-bg-checkbox"
                />
                <span>Fundo Sólido (PNG/GIF)</span>
              </label>
              {useSolidBg && (
                <input
                  type="color"
                  value={solidBgHex}
                  onChange={(e) => setSolidBgHex(e.target.value)}
                  aria-label="Cor de fundo sólida para exportação"
                  style={{ width: 26, height: 22, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              )}
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                className="pf-input"
                style={{ flex: 1 }}
                aria-label="Caminho para salvar .pxforge"
                value={savePath}
                onChange={(e) => setSavePath(e.target.value)}
              />
              <button type="submit" className="pf-btn pf-btn--primary">
                Salvar Como
              </button>
            </div>
          </form>

          {/* 2. Abrir Projeto (.pxforge) */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <FolderOpen size={14} />
              <span>Abrir Projeto (.pxforge)</span>
            </div>
            {/* Escala GIF & Fundo Sólido para Redes Sociais / WhatsApp / Discord */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                borderRadius: '5px',
                backgroundColor: 'var(--pf-bg-panel)',
                border: '1px solid var(--pf-border)',
                fontSize: '10.5px',
              }}
            >
              <label htmlFor="pf-gif-scale" style={{ fontWeight: 600 }}>
                Escala GIF:
              </label>
              <select
                id="pf-gif-scale"
                className="pf-select"
                value={gifScale}
                onChange={(e) => setGifScale(Number(e.target.value))}
                data-testid="gif-export-scale-select"
              >
                <option value={1}>1x ({width}×{height})</option>
                <option value={2}>2x ({width * 2}×{height * 2})</option>
                <option value={4}>4x ({width * 4}×{height * 4})</option>
                <option value={8}>8x ({width * 8}×{height * 8})</option>
                <option value={16}>16x ({width * 16}×{height * 16})</option>
              </select>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={useSolidBg}
                  onChange={(e) => setUseSolidBg(e.target.checked)}
                  data-testid="export-solid-bg-checkbox"
                />
                <span>Fundo Sólido (PNG/GIF)</span>
              </label>
              {useSolidBg && (
                <input
                  type="color"
                  value={solidBgHex}
                  onChange={(e) => setSolidBgHex(e.target.value)}
                  aria-label="Cor de fundo sólida para exportação"
                  style={{ width: 26, height: 22, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              )}
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                className="pf-input"
                style={{ flex: 1 }}
                placeholder="Ex: Guerreiro_Medieval_01.pxforge"
                aria-label="Caminho do arquivo .pxforge para abrir"
                value={openPath}
                onChange={(e) => setOpenPath(e.target.value)}
              />
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={() => handleOpenByPath(openPath)}
              >
                Abrir Caminho
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '2px' }}>
              <span style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
                Ou carregar arquivo local do disco:
              </span>
              <label htmlFor="pf-file-pxforge" className="pf-file-upload-btn">
                <FolderOpen size={13} />
                <span>Selecionar .pxforge...</span>
                <input
                  id="pf-file-pxforge"
                  type="file"
                  accept=".pxforge,application/json"
                  onChange={handleFileInputPxForge}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {/* 3. Spritesheet, Metadados JSON, GIF e Sequência PNG para Engines (Fase 9: RF-083..RF-092) */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <Grid size={14} />
              <span>Exportador de Spritesheet, JSON & GIF para Engines (Fase 9)</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div className="pf-form-group">
                <label htmlFor="pf-sheet-layout">Layout da Folha (RF-087)</label>
                <select
                  id="pf-sheet-layout"
                  className="pf-select"
                  value={layoutMode}
                  onChange={(e) => setLayoutMode(e.target.value as SpritesheetLayoutMode)}
                >
                  <option value="grid">Grade (Colunas × Linhas)</option>
                  <option value="horizontal">Faixa Horizontal</option>
                  <option value="vertical">Faixa Vertical</option>
                </select>
              </div>

              <div className="pf-form-group">
                <label htmlFor="pf-engine-preset">Preset de Engine (RF-092)</label>
                <select
                  id="pf-engine-preset"
                  className="pf-select"
                  value={enginePreset}
                  onChange={(e) => setEnginePreset(e.target.value as EngineExportPreset)}
                >
                  <option value="godot_spriteframes">Godot 4.x (SpriteFrames JSON)</option>
                  <option value="unity_texture_importer">Unity 2D (Texture Importer JSON)</option>
                  <option value="unreal_paper2d">Unreal Engine (Paper2D JSON)</option>
                  <option value="generic_json">JSON Padrão Universal</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
              <div className="pf-form-group">
                <label htmlFor="pf-sheet-cols">Colunas</label>
                <input
                  id="pf-sheet-cols"
                  type="number"
                  min={1}
                  max={64}
                  className="pf-input"
                  value={columns}
                  disabled={layoutMode !== 'grid'}
                  onChange={(e) => setColumns(Number(e.target.value))}
                />
              </div>

              <div className="pf-form-group">
                <label htmlFor="pf-sheet-padding">Padding (px)</label>
                <input
                  id="pf-sheet-padding"
                  type="number"
                  min={0}
                  max={32}
                  className="pf-input"
                  value={padding}
                  onChange={(e) => setPadding(Number(e.target.value))}
                />
              </div>

              <div className="pf-form-group">
                <label htmlFor="pf-sheet-spacing">Spacing (px)</label>
                <input
                  id="pf-sheet-spacing"
                  type="number"
                  min={0}
                  max={32}
                  className="pf-input"
                  value={spacing}
                  onChange={(e) => setSpacing(Number(e.target.value))}
                />
              </div>

              <div className="pf-form-group">
                <label htmlFor="pf-sheet-scale">Escala</label>
                <select
                  id="pf-sheet-scale"
                  className="pf-select"
                  value={sheetScale}
                  onChange={(e) => setSheetScale(Number(e.target.value))}
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                  <option value={4}>4x</option>
                </select>
              </div>
            </div>

            {/* Preview de Dimensões antes da Exportação (RF-089) */}
            <div
              className="pf-color-readout"
              data-testid="spritesheet-preview-summary"
              style={{
                padding: '4px 6px',
                backgroundColor: 'var(--pf-bg-panel)',
                borderRadius: '3px',
                border: '1px solid var(--pf-border)',
              }}
            >
              <span>
                Preview Folha:{' '}
                <strong>
                  {layoutPreview.sheetWidth}×{layoutPreview.sheetHeight}px
                </strong>
              </span>
              <span>
                Grade:{' '}
                <strong>
                  {layoutPreview.columns} col × {layoutPreview.rows} lin ({frames.length} frames)
                </strong>
              </span>
            </div>

            {/* Escala GIF & Fundo Sólido para Redes Sociais / WhatsApp / Discord */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                borderRadius: '5px',
                backgroundColor: 'var(--pf-bg-panel)',
                border: '1px solid var(--pf-border)',
                fontSize: '10.5px',
              }}
            >
              <label htmlFor="pf-gif-scale" style={{ fontWeight: 600 }}>
                Escala GIF:
              </label>
              <select
                id="pf-gif-scale"
                className="pf-select"
                value={gifScale}
                onChange={(e) => setGifScale(Number(e.target.value))}
                data-testid="gif-export-scale-select"
              >
                <option value={1}>1x ({width}×{height})</option>
                <option value={2}>2x ({width * 2}×{height * 2})</option>
                <option value={4}>4x ({width * 4}×{height * 4})</option>
                <option value={8}>8x ({width * 8}×{height * 8})</option>
                <option value={16}>16x ({width * 16}×{height * 16})</option>
              </select>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={useSolidBg}
                  onChange={(e) => setUseSolidBg(e.target.checked)}
                  data-testid="export-solid-bg-checkbox"
                />
                <span>Fundo Sólido (PNG/GIF)</span>
              </label>
              {useSolidBg && (
                <input
                  type="color"
                  value={solidBgHex}
                  onChange={(e) => setSolidBgHex(e.target.value)}
                  aria-label="Cor de fundo sólida para exportação"
                  style={{ width: 26, height: 22, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              )}
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--primary"
                style={{ flex: 1 }}
                onClick={handleExportSpritesheet}
                aria-label="Exportar Spritesheet e JSON"
              >
                <Download size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Spritesheet + JSON
              </button>

              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={handleExportGif}
                aria-label="Exportar GIF Animado"
              >
                <Film size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                GIF Animado
              </button>

              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={handleExportPngSequence}
                aria-label="Exportar Sequência PNG"
              >
                Sequência PNG
              </button>
            </div>
          </div>

          {/* 4. Exportar Frame Único e Importar PNG */}
          <div className="pf-form-row">
            <form
              onSubmit={handleExportPng}
              className="pf-assistant-card"
              style={{ justifyContent: 'space-between' }}
            >
              <div className="pf-assistant-card__title">
                <ImageDown size={14} />
                <span>Exportar Frame PNG (RF-082)</span>
              </div>
              <input
                type="text"
                className="pf-input"
                aria-label="Caminho de exportação PNG"
                value={pngPath}
                onChange={(e) => setPngPath(e.target.value)}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <label htmlFor="pf-png-scale" style={{ fontSize: '11px' }}>
                  Escala:
                </label>
                <select
                  id="pf-png-scale"
                  className="pf-select"
                  value={pngScale}
                  onChange={(e) => setPngScale(Number(e.target.value))}
                  data-testid="png-export-scale-select"
                >
                  <option value={1}>1x ({width}×{height})</option>
                  <option value={2}>2x ({width * 2}×{height * 2})</option>
                  <option value={4}>4x ({width * 4}×{height * 4})</option>
                  <option value={8}>8x ({width * 8}×{height * 8})</option>
                  <option value={16}>16x ({width * 16}×{height * 16})</option>
                </select>
                <button type="submit" className="pf-mini-btn" style={{ marginLeft: 'auto' }}>
                  <Download size={13} />
                  <span>Exportar</span>
                </button>
              </div>
            </form>

            <div className="pf-assistant-card" style={{ justifyContent: 'space-between' }}>
              <div className="pf-assistant-card__title">
                <ImagePlus size={14} />
                <span>Importar PNG / Lote (RF-081)</span>
              </div>
              <select
                className="pf-select"
                aria-label="Modo de importação PNG"
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'layer' | 'document')}
              >
                <option value="layer">Como Nova(s) Camada(s)</option>
                <option value="document">Como Documento / Frames</option>
              </select>
              <label className="pf-file-upload-btn" style={{ width: '100%' }}>
                <ImagePlus size={13} />
                <span>Selecionar PNG(s) do disco...</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,.png"
                  aria-label="Selecionar arquivo PNG para importar"
                  onChange={handleFileInputPng}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          {/* 5. Compatibilidade Aseprite (.ase / .aseprite) — Fase 10: RF-090, RF-091 */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <FolderOpen size={14} />
              <span>Compatibilidade Aseprite (.ase / .aseprite — RF-090 / RF-091)</span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <label className="pf-file-upload-btn" style={{ flex: 1 }}>
                <FolderOpen size={13} />
                <span>Importar .ase / .aseprite...</span>
                <input
                  type="file"
                  accept=".ase,.aseprite"
                  aria-label="Importar arquivo .ase ou .aseprite"
                  onChange={handleFileInputAseprite}
                  style={{ display: 'none' }}
                />
              </label>
              <button
                type="button"
                className="pf-mini-btn"
                style={{ padding: '5px 10px' }}
                onClick={handleExportAseprite}
                aria-label="Exportar .aseprite"
              >
                <Download size={13} />
                <span>Exportar .aseprite</span>
              </button>
            </div>
            {lastCompatibilityWarnings.length > 0 && (
              <ul
                className="pf-assistant-checklist"
                style={{ color: 'var(--pf-accent)' }}
                data-testid="aseprite-warnings-list"
              >
                {lastCompatibilityWarnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            )}
          </div>

          {/* 5. Projetos Recentes (RF-007) */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <Clock size={14} />
              <span>Projetos Recentes ({recentProjects.length})</span>
            </div>
            {recentProjects.length === 0 ? (
              <span style={{ color: 'var(--pf-text-muted)', fontSize: '11px' }}>
                Nenhum projeto salvo recentemente nesta sessão.
              </span>
            ) : (
              <ul className="pf-layer-list" aria-label="Lista de projetos recentes">
                {recentProjects.map((entry) => (
                  <li
                    key={entry.filePath}
                    className="pf-layer-item"
                    onClick={() => handleOpenByPath(entry.filePath)}
                  >
                    <span className="pf-layer-item__name">
                      {entry.name} ({entry.filePath})
                    </span>
                    <span className="pf-layer-item__meta">
                      {entry.width}×{entry.height}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {feedback && (
            <div
              className={`pf-alert ${feedback.type === 'err' ? 'pf-alert--error' : ''}`}
              role="status"
            >
              {feedback.text}
            </div>
          )}

          <div className="pf-modal__footer">
            <button
              type="button"
              className="pf-btn pf-btn--ghost"
              onClick={() => setPersistenceModalOpen(false)}
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
