# ADR 0002 — Motor Raster Determinístico, Regiões Sujas e Histórico Reversível por Patches

- **Status:** Aceito
- **Data:** 2026-11-16
- **Fase:** Fase 0

## Contexto
Editores de pixel art sofrem com dois problemas clássicos quando mal arquitetados:
1. Suavização involuntária (*blur* / interpolação bilinear) ou desalinhamento de sub-pixel no canvas.
2. Consumo excessivo de memória no `Undo/Redo` ao clonar o documento inteiro a cada movimento do cursor.

## Decisão
1. Representar todo conteúdo de `Cel` através da estrutura `PixelBuffer` (`width`, `height`, `data: Uint8ClampedArray` RGBA de $W \times H \times 4$ bytes).
2. Desativar qualquer interpolação visual na cadeia de renderização (`ctx.imageSmoothingEnabled = false` e `image-rendering: pixelated`).
3. Implementar rastreamento de **Regiões Modificadas (`DirtyRect`)**: cada operação de pintura calcula o retângulo delimitador afetado `(x, y, width, height)`.
4. Implementar o `CommandHistory` usando **Patches Reversíveis (`DirtyRegionPatch`)**: um comando de pintura grava apenas os bytes anteriores e posteriores do sub-retângulo alterado, agrupando todo o traço entre `pointerdown` e `pointerup` em uma única transação lógica.

## Consequências
- **Positivas:** Redução superior a 90% no uso de memória do histórico para traços localizados; reversibilidade exata bit-a-bit; atualização incremental rápida.
- **Negativas / Cuidados:** Exige validação rigorosa de limites (`bounds clamping`) ao recortar e restaurar sub-retângulos.
