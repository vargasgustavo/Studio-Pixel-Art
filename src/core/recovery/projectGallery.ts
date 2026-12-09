import { encodePng } from '../io/pngCodec';
import { prepareBufferForScaledExport } from '../raster/proTools';
import type { PixelBuffer } from '../raster/pixelBuffer';

export const PROJECT_GALLERY_STORAGE_KEY = 'studioPixelArt.projectGallery.v1';

export interface ProjectGalleryItem {
  id: string;
  name: string;
  width: number;
  height: number;
  frameCount: number;
  layerCount: number;
  updatedAt: string;
  thumbnailDataUrl: string;
  serializedPxForge: string;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return '';
}

/**
 * Gera uma miniatura PNG nítida (Nearest-Neighbor) em data URL para a Galeria Visual.
 */
export function buildThumbnailDataUrl(buffer: PixelBuffer): string {
  const maxDim = Math.max(1, buffer.width, buffer.height);
  const scale = maxDim <= 16 ? 4 : maxDim <= 32 ? 2 : 1;
  const prepared = prepareBufferForScaledExport(buffer, scale, null);
  const pngBytes = encodePng(prepared, 1);
  const b64 = uint8ToBase64(pngBytes);
  return b64 ? `data:image/png;base64,${b64}` : '';
}

export function listGalleryProjects(): ProjectGalleryItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PROJECT_GALLERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ProjectGalleryItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as ProjectGalleryItem).id === 'string' &&
          typeof (item as ProjectGalleryItem).name === 'string' &&
          typeof (item as ProjectGalleryItem).serializedPxForge === 'string'
      )
      .slice(0, 16);
  } catch {
    return [];
  }
}

function persistGalleryProjects(items: ProjectGalleryItem[]): ProjectGalleryItem[] {
  const trimmed = items.slice(0, 16);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PROJECT_GALLERY_STORAGE_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // Se exceder cota de storage, reduz gradualmente para os mais recentes
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(PROJECT_GALLERY_STORAGE_KEY, JSON.stringify(trimmed.slice(0, 6)));
      }
    } catch {
      // Ignora em ambientes sem localStorage
    }
  }
  return trimmed;
}

export function upsertGalleryProject(item: ProjectGalleryItem): ProjectGalleryItem[] {
  const existing = listGalleryProjects().filter(
    (entry) => entry.id !== item.id && entry.name !== item.name
  );
  return persistGalleryProjects([item, ...existing]);
}

export function deleteGalleryProject(id: string): ProjectGalleryItem[] {
  const remaining = listGalleryProjects().filter((entry) => entry.id !== id);
  return persistGalleryProjects(remaining);
}

export function duplicateGalleryProject(id: string): ProjectGalleryItem[] {
  const all = listGalleryProjects();
  const target = all.find((e) => e.id === id);
  if (!target) return all;
  const copy: ProjectGalleryItem = {
    ...target,
    id: `gal-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    name: `${target.name}_Copia`,
    updatedAt: new Date().toISOString(),
  };
  return persistGalleryProjects([copy, ...all]);
}
