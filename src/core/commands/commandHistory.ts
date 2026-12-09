import {
  getOrCreateCel,
  restoreDocumentSnapshot,
  type SpriteDocument,
  type SpriteDocumentSnapshot,
} from '../document/spriteDocument';
import { applySubBuffer, type DirtyPatch } from '../raster/pixelBuffer';

export interface CommandExecutionResult {
  activeLayerId?: string;
  activeFrameId?: string;
}

export interface HistoryCommand {
  readonly id: string;
  readonly type: string;
  readonly label: string;
  readonly byteSize: number;
  undo: (doc: SpriteDocument) => CommandExecutionResult | void;
  redo: (doc: SpriteDocument) => CommandExecutionResult | void;
}

export interface CommandHistoryStats {
  undoCount: number;
  redoCount: number;
  totalBytes: number;
  canUndo: boolean;
  canRedo: boolean;
  lastUndoLabel: string | null;
  lastRedoLabel: string | null;
}

let commandSequence = 0;

export function createRasterPatchCommand(params: {
  type?: string;
  label: string;
  layerId: string;
  frameId: string;
  patch: DirtyPatch;
}): HistoryCommand {
  commandSequence++;
  const beforeCopy = new Uint8ClampedArray(params.patch.before);
  const afterCopy = new Uint8ClampedArray(params.patch.after);
  const rect = { ...params.patch.rect };

  return {
    id: `cmd-raster-${commandSequence}`,
    type: params.type ?? 'DrawStrokeCommand',
    label: params.label,
    byteSize: beforeCopy.byteLength + afterCopy.byteLength,
    undo: (doc) => {
      const cel = getOrCreateCel(doc, params.layerId, params.frameId);
      applySubBuffer(cel.buffer, rect, beforeCopy);
      return {
        activeLayerId: params.layerId,
        activeFrameId: params.frameId,
      };
    },
    redo: (doc) => {
      const cel = getOrCreateCel(doc, params.layerId, params.frameId);
      applySubBuffer(cel.buffer, rect, afterCopy);
      return {
        activeLayerId: params.layerId,
        activeFrameId: params.frameId,
      };
    },
  };
}

function estimateSnapshotBytes(snapshot: SpriteDocumentSnapshot): number {
  let bytes = 256;
  for (const cel of Object.values(snapshot.cels)) {
    bytes += cel.buffer.data.byteLength;
  }
  return bytes;
}

export function createDocumentSnapshotCommand(params: {
  type: string;
  label: string;
  before: SpriteDocumentSnapshot;
  after: SpriteDocumentSnapshot;
}): HistoryCommand {
  commandSequence++;
  const byteSize = estimateSnapshotBytes(params.before) + estimateSnapshotBytes(params.after);

  return {
    id: `cmd-struct-${commandSequence}`,
    type: params.type,
    label: params.label,
    byteSize,
    undo: (doc) => restoreDocumentSnapshot(doc, params.before),
    redo: (doc) => restoreDocumentSnapshot(doc, params.after),
  };
}

export class CommandHistory {
  private undoStack: HistoryCommand[] = [];
  private redoStack: HistoryCommand[] = [];
  private maxEntries: number;
  private maxBytes: number;

  constructor(options?: { maxEntries?: number; maxBytes?: number }) {
    this.maxEntries = options?.maxEntries ?? 100;
    this.maxBytes = options?.maxBytes ?? 64 * 1024 * 1024; // 64 MB padrão
  }

  public setLimits(options: { maxEntries?: number; maxBytes?: number }): void {
    if (typeof options.maxEntries === 'number' && options.maxEntries >= 1) {
      this.maxEntries = Math.floor(options.maxEntries);
    }
    if (typeof options.maxBytes === 'number' && options.maxBytes >= 1024) {
      this.maxBytes = Math.floor(options.maxBytes);
    }
    this.enforceBudget();
  }

  public push(command: HistoryCommand): void {
    // Limpa o ramo de redo após qualquer nova edição (Regra obrigatória da Seção 13)
    this.redoStack = [];
    this.undoStack.push(command);
    this.enforceBudget();
  }

  public undo(doc: SpriteDocument): {
    command: HistoryCommand;
    result: CommandExecutionResult | void;
  } | null {
    const command = this.undoStack.pop();
    if (!command) return null;

    const result = command.undo(doc);
    this.redoStack.push(command);
    return { command, result };
  }

  public redo(doc: SpriteDocument): {
    command: HistoryCommand;
    result: CommandExecutionResult | void;
  } | null {
    const command = this.redoStack.pop();
    if (!command) return null;

    const result = command.redo(doc);
    this.undoStack.push(command);
    return { command, result };
  }

  public clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }

  public peekUndoId(): string | null {
    const top = this.undoStack[this.undoStack.length - 1];
    return top ? top.id : null;
  }

  public getUndoEntries(): readonly HistoryCommand[] {
    return this.undoStack;
  }

  public getRedoEntries(): readonly HistoryCommand[] {
    return this.redoStack;
  }

  public getTimeline(): {
    entries: { index: number; id: string; label: string; applied: boolean }[];
    activeIndex: number;
  } {
    const entries: { index: number; id: string; label: string; applied: boolean }[] = [];
    for (let i = 0; i < this.undoStack.length; i++) {
      const cmd = this.undoStack[i]!;
      entries.push({ index: i, id: cmd.id, label: cmd.label, applied: true });
    }
    // redoStack tem o próximo redo no topo (último elemento)
    for (let j = this.redoStack.length - 1; j >= 0; j--) {
      const cmd = this.redoStack[j]!;
      entries.push({
        index: entries.length,
        id: cmd.id,
        label: cmd.label,
        applied: false,
      });
    }
    return {
      entries,
      activeIndex: this.undoStack.length - 1,
    };
  }

  public getStats(): CommandHistoryStats {
    let totalBytes = 0;
    for (const cmd of this.undoStack) totalBytes += cmd.byteSize;
    for (const cmd of this.redoStack) totalBytes += cmd.byteSize;

    const lastUndo = this.undoStack[this.undoStack.length - 1] ?? null;
    const lastRedo = this.redoStack[this.redoStack.length - 1] ?? null;

    return {
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length,
      totalBytes,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      lastUndoLabel: lastUndo ? lastUndo.label : null,
      lastRedoLabel: lastRedo ? lastRedo.label : null,
    };
  }

  private enforceBudget(): void {
    while (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }

    let currentBytes = this.undoStack.reduce((sum, cmd) => sum + cmd.byteSize, 0);
    while (this.undoStack.length > 1 && currentBytes > this.maxBytes) {
      const removed = this.undoStack.shift();
      if (removed) {
        currentBytes -= removed.byteSize;
      }
    }
  }
}
