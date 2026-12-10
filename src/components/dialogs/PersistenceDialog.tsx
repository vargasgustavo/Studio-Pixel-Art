import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Download,
  Film,
  FolderOpen,
  Grid,
  ImageDown,
  ImagePlus,
  LayoutGrid,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeSpritesheetLayout,
  type EngineExportPreset,
  type SpritesheetLayoutMode,
} from '../../core/io/spritesheetExporter';
import { hexToRgba } from '../../core/palettes/defaultPalettes';
import type { SpriteCodeFormat } from '../../core/raster/studioV35Engines';
import { useI18n } from '../../hooks/useI18n';
import { getCurrentDocument, useEditorStore } from '../../store/editorStore';

export const PersistenceDialog: React.FC = () => {
  const { tr } = useI18n();
  const isOpen = useEditorStore((s) => s.isPersistenceModalOpen);
  const projectName = useEditorStore((s) => s.projectName);
  const currentFilePath = useEditorStore((s) => s.currentFilePath);
  const recentProjects = useEditorStore((s) => s.recentProjects);
  const galleryProjects = useEditorStore((s) => s.galleryProjects);
  const frames = useEditorStore((s) => s.frames);

  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const saveProjectAs = useEditorStore((s) => s.saveProjectAs);
  const openProjectFromPath = useEditorStore((s) => s.openProjectFromPath);
  const openProjectFromContent = useEditorStore((s) => s.openProjectFromContent);
  const exportActiveFramePng = useEditorStore((s) => s.exportActiveFramePng);
  const exportAnimatedGif = useEditorStore((s) => s.exportAnimatedGif);
  const exportTimelapseGif = useEditorStore((s) => s.exportTimelapseGif);
  const exportSpritesheetBundle = useEditorStore((s) => s.exportSpritesheetBundle);
  const exportPngSequenceFiles = useEditorStore((s) => s.exportPngSequenceFiles);
  const importPngBytes = useEditorStore((s) => s.importPngBytes);
  const importPngBatch = useEditorStore((s) => s.importPngBatch);
  const importAnimatedGifBytes = useEditorStore((s) => s.importAnimatedGifBytes);
  const importSpritesheetPngBytes = useEditorStore((s) => s.importSpritesheetPngBytes);
  const saveCurrentToGallery = useEditorStore((s) => s.saveCurrentToGallery);
  const openProjectFromGallery = useEditorStore((s) => s.openProjectFromGallery);
  const duplicateGalleryEntry = useEditorStore((s) => s.duplicateGalleryEntry);
  const deleteGalleryEntry = useEditorStore((s) => s.deleteGalleryEntry);
  const importAsepriteFile = useEditorStore((s) => s.importAsepriteFile);
  const exportAsepriteFile = useEditorStore((s) => s.exportAsepriteFile);
  const exportNormalMapPng = useEditorStore((s) => s.exportNormalMapPng);
  const exportGameDevBundle = useEditorStore((s) => s.exportGameDevBundle);
  const exportStudioBackupJson = useEditorStore((s) => s.exportStudioBackupJson);
  const importStudioBackupJson = useEditorStore((s) => s.importStudioBackupJson);
  const exportWindowsIco = useEditorStore((s) => s.exportWindowsIco);
  const exportEmotesKit = useEditorStore((s) => s.exportEmotesKit);
  const exportSpriteSvg = useEditorStore((s) => s.exportSpriteSvg);
  const exportSpriteCss = useEditorStore((s) => s.exportSpriteCss);
  const exportSpriteCode = useEditorStore((s) => s.exportSpriteCode);
  const exportShowcaseCardPng = useEditorStore((s) => s.exportShowcaseCardPng);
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
  const [sliceCols, setSliceCols] = useState(4);
  const [sliceRows, setSliceRows] = useState(1);
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);

  // Configurações de Spritesheet e Engines (Fase 9: RF-085..RF-092)
  const [layoutMode, setLayoutMode] = useState<SpritesheetLayoutMode>('grid');
  const [columns, setColumns] = useState(4);
  const [padding, setPadding] = useState(2);
  const [spacing, setSpacing] = useState(2);
  const [sheetScale, setSheetScale] = useState(1);
  const [trimTransparent, setTrimTransparent] = useState(false);
  const [enginePreset, setEnginePreset] = useState<EngineExportPreset>('godot_spriteframes');
  const [codeFormat, setCodeFormat] = useState<SpriteCodeFormat>('c_array');
  const [codePreview, setCodePreview] = useState<string>('');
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
      trimTransparent,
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

  const handleExportTimelapse = async () => {
    const res = await exportTimelapseGif(gifScale, resolveExportBg());
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Timelapse GIF exportado (${res.frameCount ?? 1} etapas, ${res.gifBytes?.byteLength ?? 0} bytes) em "${res.filePath}".`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao exportar Timelapse GIF.' });
    }
  };

  const handleFileInputGif = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const buf = await file.arrayBuffer();
    const res = importAnimatedGifBytes(new Uint8Array(buf), file.name.replace(/\.gif$/i, ''));
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `GIF "${file.name}" importado com ${res.frameCount ?? 1} frames editáveis!`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao importar GIF.' });
    }
  };

  const handleFileInputSpritesheetSlice = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const buf = await file.arrayBuffer();
    const res = importSpritesheetPngBytes(
      new Uint8Array(buf),
      sliceCols,
      sliceRows,
      file.name.replace(/\.png$/i, '')
    );
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Spritesheet "${file.name}" fatiado em ${res.frameCount ?? 1} frames (${sliceCols}×${sliceRows})!`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao fatiar Spritesheet PNG.' });
    }
  };

  const handleExportNormalMap = async () => {
    const res = await exportNormalMapPng();
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Normal Map 2D gerado em "${res.filePath}" (${res.pngBytes?.byteLength ?? 0} bytes)!`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao gerar Normal Map.' });
    }
  };

  const handleExportGameDevBundle = async () => {
    const res = await exportGameDevBundle(enginePreset);
    if (res.ok && res.bundle) {
      setFeedback({
        type: 'ok',
        text: `Pacote Game Dev (${enginePreset}) exportado: Spritesheet Trimmed + JSON + Normal Map + GIF 4× + Manifesto!`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Erro ao gerar Pacote Game Dev.' });
    }
  };

  const handleExportBackup = () => {
    const raw = exportStudioBackupJson();
    try {
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Studio_Pixel_Art_Backup.pxbackup`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ambiente JSDOM sem Blob URL
    }
    setFeedback({
      type: 'ok',
      text: `Backup portátil .pxbackup exportado (${raw.length} chars) — compatível entre PC e Celular!`,
    });
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const raw = await file.text();
    const res = importStudioBackupJson(raw);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Backup "${file.name}" importado: ${res.projectsImported} projeto(s) e ${res.palettesImported} paleta(s)!`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Arquivo .pxbackup inválido.' });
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
              {tr('Arquivos, Galeria (.pxforge) & Exportação para Jogos', 'Files, Gallery (.pxforge) & Game Export')}
            </h2>
          </div>
          <button
            type="button"
            className="pf-mini-btn"
            onClick={() => setPersistenceModalOpen(false)}
            aria-label={tr('Fechar diálogo de arquivos', 'Close files dialog')}
          >
            <X size={15} />
          </button>
        </div>

        <div className="pf-modal__body">
          {/* 0. Galeria Visual de Projetos (Meus Projetos com Miniaturas) */}
          <div className="pf-assistant-card" data-testid="visual-project-gallery">
            <div
              className="pf-assistant-card__title"
              style={{ justifyContent: 'space-between', width: '100%' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <LayoutGrid size={14} />
                <span>{tr(`Galeria Visual — Meus Projetos (${galleryProjects.length})`, `Visual Gallery — My Projects (${galleryProjects.length})`)}</span>
              </span>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                onClick={() => {
                  const saved = saveCurrentToGallery();
                  setFeedback({
                    type: 'ok',
                    text: tr(`Projeto "${saved.name}" salvo na Galeria Visual com miniatura!`, `Project "${saved.name}" saved to Visual Gallery with thumbnail!`),
                  });
                }}
                data-testid="save-to-gallery-btn"
              >
                <Save size={12} />
                <span>{tr('Salvar na Galeria', 'Save to Gallery')}</span>
              </button>
            </div>
            {galleryProjects.length === 0 ? (
              <span style={{ color: 'var(--pf-text-muted)', fontSize: '11px' }}>
                {tr(
                  'Salve seu projeto atual na galeria para vê-lo com miniatura pixel art, duplicar ou reabrir em 1 clique.',
                  'Save your current project to the gallery to view its pixel art thumbnail, duplicate, or reopen in 1 click.'
                )}
              </span>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))',
                  gap: '8px',
                  maxHeight: '190px',
                  overflowY: 'auto',
                }}
              >
                {galleryProjects.map((entry) => (
                  <div
                    key={entry.id}
                    data-testid={`gallery-card-${entry.id}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      padding: '6px',
                      borderRadius: '7px',
                      backgroundColor: 'var(--pf-bg-panel)',
                      border: '1px solid var(--pf-border-strong)',
                    }}
                  >
                    <div
                      onClick={() => {
                        const res = openProjectFromGallery(entry.id);
                        if (!res.ok) {
                          setFeedback({ type: 'err', text: res.error ?? 'Erro ao abrir da galeria.' });
                        }
                      }}
                      title={`Abrir "${entry.name}" (${entry.width}×${entry.height}px)`}
                      style={{
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '68px',
                        borderRadius: '5px',
                        backgroundColor: 'var(--pf-bg-canvas)',
                        border: '1px solid var(--pf-border)',
                        overflow: 'hidden',
                      }}
                    >
                      {entry.thumbnailDataUrl ? (
                        <img
                          src={entry.thumbnailDataUrl}
                          alt={entry.name}
                          style={{
                            maxWidth: '100%',
                            maxHeight: '100%',
                            imageRendering: 'pixelated',
                          }}
                        />
                      ) : (
                        <span style={{ fontSize: '10px', color: 'var(--pf-text-muted)' }}>
                          {entry.width}×{entry.height}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {entry.name}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '9.5px',
                        color: 'var(--pf-text-muted)',
                      }}
                    >
                      <span>
                        {entry.width}×{entry.height} · {entry.frameCount}f
                      </span>
                      <span style={{ display: 'inline-flex', gap: '3px' }}>
                        <button
                          type="button"
                          className="pf-mini-btn"
                          onClick={() => duplicateGalleryEntry(entry.id)}
                          title="Duplicar projeto na galeria"
                          aria-label={`Duplicar ${entry.name}`}
                          style={{ padding: '2px 4px' }}
                        >
                          <Copy size={11} />
                        </button>
                        <button
                          type="button"
                          className="pf-mini-btn pf-mini-btn--danger"
                          onClick={() => deleteGalleryEntry(entry.id)}
                          title="Excluir projeto da galeria"
                          aria-label={`Excluir ${entry.name}`}
                          style={{ padding: '2px 4px' }}
                        >
                          <Trash2 size={11} />
                        </button>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 1. Salvar Como (.pxforge) */}
          <form onSubmit={handleSaveAs} className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <Save size={14} />
              <span>{tr('Salvar Projeto (.pxforge Atômico)', 'Save Project (.pxforge Atomic)')}</span>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                className="pf-input"
                style={{ flex: 1 }}
                aria-label={tr('Caminho para salvar .pxforge', 'Path to save .pxforge')}
                value={savePath}
                onChange={(e) => setSavePath(e.target.value)}
              />
              <button type="submit" className="pf-btn pf-btn--primary">
                {tr('Salvar Como', 'Save As')}
              </button>
            </div>
          </form>

          {/* 2. Abrir Projeto (.pxforge) */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <FolderOpen size={14} />
              <span>{tr('Abrir Projeto (.pxforge)', 'Open Project (.pxforge)')}</span>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                className="pf-input"
                style={{ flex: 1 }}
                placeholder="Ex: Guerreiro_Medieval_01.pxforge"
                aria-label={tr('Caminho do arquivo .pxforge para abrir', 'Path to .pxforge file to open')}
                value={openPath}
                onChange={(e) => setOpenPath(e.target.value)}
              />
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                onClick={() => handleOpenByPath(openPath)}
              >
                {tr('Abrir Caminho', 'Open Path')}
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '2px' }}>
              <span style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
                {tr('Ou carregar arquivo local do disco:', 'Or load a local file from disk:')}
              </span>
              <label htmlFor="pf-file-pxforge" className="pf-file-upload-btn">
                <FolderOpen size={13} />
                <span>{tr('Selecionar .pxforge...', 'Browse .pxforge...')}</span>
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
              <span>{tr('Exportador de Folha de Sprites, JSON & GIF para Engines', 'Spritesheet, JSON & GIF Exporter for Game Engines')}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div className="pf-form-group">
                <label htmlFor="pf-sheet-layout">{tr('Disposição da Folha', 'Sheet Layout')}</label>
                <select
                  id="pf-sheet-layout"
                  className="pf-select"
                  value={layoutMode}
                  onChange={(e) => setLayoutMode(e.target.value as SpritesheetLayoutMode)}
                >
                  <option value="grid">{tr('Grade (Colunas × Linhas)', 'Grid (Columns × Rows)')}</option>
                  <option value="horizontal">{tr('Faixa Horizontal', 'Horizontal Strip')}</option>
                  <option value="vertical">{tr('Faixa Vertical', 'Vertical Strip')}</option>
                </select>
              </div>

              <div className="pf-form-group">
                <label htmlFor="pf-engine-preset">{tr('Formato da Engine', 'Engine Preset')}</label>
                <select
                  id="pf-engine-preset"
                  className="pf-select"
                  value={enginePreset}
                  onChange={(e) => setEnginePreset(e.target.value as EngineExportPreset)}
                >
                  <option value="godot_spriteframes">Godot 4.x (SpriteFrames JSON)</option>
                  <option value="unity_texture_importer">Unity 2D (Texture Importer JSON)</option>
                  <option value="unreal_paper2d">Unreal Engine (Paper2D JSON)</option>
                  <option value="generic_json">{tr('JSON Padrão Universal', 'Universal Generic JSON')}</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
              <div className="pf-form-group">
                <label htmlFor="pf-sheet-cols">{tr('Colunas', 'Columns')}</label>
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
                <label htmlFor="pf-sheet-padding">{tr('Margem (px)', 'Padding (px)')}</label>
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
                <label htmlFor="pf-sheet-spacing">{tr('Espaço (px)', 'Spacing (px)')}</label>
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
                <label htmlFor="pf-sheet-scale">{tr('Escala', 'Scale')}</label>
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

            {/* Preview de Dimensões antes da Exportação (RF-089) + Auto-Trim */}
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '10.5px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={trimTransparent}
                onChange={(e) => setTrimTransparent(e.target.checked)}
                data-testid="spritesheet-auto-trim-checkbox"
              />
              <span>{tr('Recorte Auto / Empacotar (remove bordas transparentes para Godot/Unity/Unreal)', 'Auto-Trim / Pack (removes transparent borders for Godot/Unity/Unreal)')}</span>
            </label>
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

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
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
                onClick={handleExportTimelapse}
                aria-label="Exportar Timelapse da Criação em GIF"
                data-testid="export-timelapse-gif-btn"
                title="Reconstrói um GIF animado mostrando toda a evolução do seu desenho passo a passo"
              >
                <Clock size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                Timelapse GIF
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

          {/* 3B. Importar GIF Animado & Spritesheet Fatiado (Cols × Linhas) */}
          <div className="pf-assistant-card" data-testid="import-gif-spritesheet-card">
            <div className="pf-assistant-card__title">
              <Film size={14} />
              <span>Importar GIF Animado & Spritesheet Fatiado</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <label className="pf-file-upload-btn" style={{ flex: '1 1 180px' }}>
                <Film size={13} />
                <span>Importar GIF Animado (.gif)...</span>
                <input
                  type="file"
                  accept="image/gif,.gif"
                  aria-label="Importar arquivo GIF animado"
                  onChange={handleFileInputGif}
                  style={{ display: 'none' }}
                />
              </label>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px' }}>
                <span>Cols:</span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  className="pf-input"
                  style={{ width: '48px', padding: '2px 4px' }}
                  value={sliceCols}
                  onChange={(e) => setSliceCols(Math.max(1, Number(e.target.value)))}
                  aria-label="Colunas para fatiar spritesheet"
                />
                <span>Lin:</span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  className="pf-input"
                  style={{ width: '48px', padding: '2px 4px' }}
                  value={sliceRows}
                  onChange={(e) => setSliceRows(Math.max(1, Number(e.target.value)))}
                  aria-label="Linhas para fatiar spritesheet"
                />
              </div>
              <label className="pf-file-upload-btn" style={{ flex: '1 1 180px' }}>
                <Grid size={13} />
                <span>Fatiar Spritesheet PNG...</span>
                <input
                  type="file"
                  accept="image/png,.png"
                  aria-label="Importar e fatiar spritesheet PNG"
                  onChange={handleFileInputSpritesheetSlice}
                  style={{ display: 'none' }}
                />
              </label>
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

          {/* 5B. Pacote Game Dev (1 Clique), Normal Map 2D & Backup Portátil PC ↔ Celular (v3.3.0) */}
          <div className="pf-assistant-card" data-testid="v33-gamedev-backup-card">
            <div className="pf-assistant-card__title">
              <Download size={14} />
              <span>{tr('Pacote Game Dev 1-Clique, Mapa de Normais 2D & Backup PC ↔ Celular', '1-Click Game Dev Bundle, 2D Normal Map & PC ↔ Mobile Backup')}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--primary"
                onClick={handleExportGameDevBundle}
                data-testid="export-gamedev-bundle-btn"
                style={{ fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Pacote Game Dev (Folha+JSON+Normal+GIF)', 'Game Dev Bundle (Sheet+JSON+Normal+GIF)')}
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={handleExportNormalMap}
                data-testid="export-normal-map-btn"
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Exportar Mapa de Normais 2D (.png)', 'Export 2D Normal Map (.png)')}
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                onClick={handleExportBackup}
                data-testid="export-studio-backup-btn"
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Exportar Backup (.pxbackup)', 'Export Backup (.pxbackup)')}
              </button>
              <label
                className="pf-file-upload-btn"
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                <span>{tr('Importar Backup (.pxbackup)...', 'Import Backup (.pxbackup)...')}</span>
                <input
                  type="file"
                  accept=".pxbackup,.json,application/json"
                  aria-label={tr('Importar backup portátil .pxbackup', 'Import portable .pxbackup backup')}
                  onChange={handleImportBackup}
                  style={{ display: 'none' }}
                  data-testid="import-studio-backup-input"
                />
              </label>
            </div>
          </div>

          {/* 5C. Exportação Web, Desktop (.ICO), Emotes & Código Hardware (v3.5.0) */}
          <div className="pf-assistant-card" data-testid="v35-web-ico-code-card">
            <div className="pf-assistant-card__title">
              <Download size={14} />
              <span>
                {tr(
                  'Ícone Windows (.ICO), Kit Emotes, SVG, CSS & Código Embarcado',
                  'Windows Icon (.ICO), Emotes Kit, SVG, CSS & Embedded Code'
                )}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                data-testid="export-showcase-card-btn"
                onClick={async () => {
                  const res = await exportShowcaseCardPng();
                  if (res.ok) {
                    setFeedback({
                      type: 'ok',
                      text: tr(
                        `Ficha Showcase "${res.fileName}" (${res.width}×${res.height}px) exportada!`,
                        `Showcase Card "${res.fileName}" (${res.width}×${res.height}px) exported!`
                      ),
                    });
                  }
                }}
                style={{ gridColumn: '1 / -1', justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Exportar Ficha de Apresentação / Portfólio (Showcase Card PNG)', 'Export Portfolio Showcase Card (PNG)')}
              </button>
              <button
                type="button"
                className="pf-mini-btn pf-mini-btn--active"
                data-testid="export-windows-ico-btn"
                onClick={async () => {
                  const res = await exportWindowsIco();
                  if (res.ok) {
                    setFeedback({
                      type: 'ok',
                      text: tr(
                        `Ícone "${res.fileName}" exportado (16/32/48/64/256px, ${res.icoBytes?.byteLength ?? 0} bytes)!`,
                        `Icon "${res.fileName}" exported (16/32/48/64/256px, ${res.icoBytes?.byteLength ?? 0} bytes)!`
                      ),
                    });
                  }
                }}
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Exportar .ICO Windows (Multi-Res)', 'Export Windows .ICO (Multi-Res)')}
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="export-emotes-kit-btn"
                onClick={async () => {
                  const res = await exportEmotesKit();
                  if (res.ok && res.items) {
                    for (const item of res.items) {
                      try {
                        const blob = new Blob([new Uint8Array(item.pngBytes)], { type: 'image/png' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = item.fileName;
                        a.click();
                        URL.revokeObjectURL(url);
                      } catch {
                        // JSDOM
                      }
                    }
                    setFeedback({
                      type: 'ok',
                      text: tr(
                        `Kit Emotes pronto: ${res.items.map((i) => `${i.size}px`).join(' · ')}!`,
                        `Emotes Kit ready: ${res.items.map((i) => `${i.size}px`).join(' · ')}!`
                      ),
                    });
                  }
                }}
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Kit Emotes (28/56/112/512px)', 'Emotes Kit (28/56/112/512px)')}
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="export-svg-btn"
                onClick={() => {
                  const svg = exportSpriteSvg(8);
                  setCodePreview(svg);
                  setFeedback({
                    type: 'ok',
                    text: tr('SVG Pixel-Perfect gerado abaixo!', 'Pixel-Perfect SVG generated below!'),
                  });
                }}
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Gerar SVG Pixel-Perfect', 'Generate Pixel-Perfect SVG')}
              </button>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="export-css-btn"
                onClick={() => {
                  const css = exportSpriteCss(4);
                  setCodePreview(css);
                  setFeedback({
                    type: 'ok',
                    text: tr('CSS box-shadow gerado abaixo!', 'CSS box-shadow generated below!'),
                  });
                }}
                style={{ justifyContent: 'center', fontSize: '11px', padding: '6px 8px' }}
              >
                {tr('Gerar CSS box-shadow', 'Generate CSS box-shadow')}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <select
                className="pf-select"
                value={codeFormat}
                onChange={(e) => setCodeFormat(e.target.value as SpriteCodeFormat)}
                data-testid="export-code-format-select"
                style={{ flex: 1 }}
              >
                <option value="c_array">C / C++ Array (uint32_t ARGB8888)</option>
                <option value="arduino_oled">Arduino OLED 1-bit (PROGMEM)</option>
                <option value="micropython">MicroPython (bytearray 1-bit)</option>
                <option value="pico8">PICO-8 Hex Sprite (0-F)</option>
              </select>
              <button
                type="button"
                className="pf-mini-btn"
                data-testid="export-code-btn"
                onClick={() => {
                  const code = exportSpriteCode(codeFormat);
                  setCodePreview(code);
                  setFeedback({
                    type: 'ok',
                    text: tr('Código pronto abaixo!', 'Code generated below!'),
                  });
                }}
              >
                {tr('Gerar Código', 'Generate Code')}
              </button>
            </div>

            {codePreview && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <textarea
                  readOnly
                  value={codePreview}
                  rows={5}
                  data-testid="export-code-preview"
                  className="pf-input"
                  style={{ fontFamily: 'monospace', fontSize: '10px', width: '100%', resize: 'vertical' }}
                />
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={() => {
                    void navigator.clipboard?.writeText(codePreview);
                    setFeedback({
                      type: 'ok',
                      text: tr('Copiado para a área de transferência!', 'Copied to clipboard!'),
                    });
                  }}
                >
                  <Copy size={12} />
                  <span>{tr('Copiar Código / SVG / CSS', 'Copy Code / SVG / CSS')}</span>
                </button>
              </div>
            )}
          </div>

          {/* 5. Projetos Recentes (RF-007) */}
          <div className="pf-assistant-card">
            <div className="pf-assistant-card__title">
              <Clock size={14} />
              <span>{tr(`Projetos Recentes (${recentProjects.length})`, `Recent Projects (${recentProjects.length})`)}</span>
            </div>
            {recentProjects.length === 0 ? (
              <span style={{ color: 'var(--pf-text-muted)', fontSize: '11px' }}>
                {tr('Nenhum projeto salvo recentemente nesta sessão.', 'No projects saved recently in this session.')}
              </span>
            ) : (
              <ul className="pf-layer-list" aria-label={tr('Lista de projetos recentes', 'Recent projects list')}>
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
              {tr('Fechar', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
