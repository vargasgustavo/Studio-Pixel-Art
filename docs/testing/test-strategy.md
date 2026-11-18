# Estratégia de Testes e Qualidade — PixelForge Studio

**Documento:** `docs/testing/test-strategy.md`  
**Versão:** 1.0.0  
**Status:** Aprovado (Fase 0)

---

## 1. Filosofia de Validação

Nenhuma funcionalidade do **PixelForge Studio** é considerada concluída sem validação executada e aprovada. Como o motor raster e o modelo de documentos são desacoplados da interface gráfica, todos os algoritmos de manipulação de pixels, camadas, frames, histórico e assistentes são testados deterministicamente byte a byte.

---

## 2. Pirâmide de Testes

### 2.1. Testes Unitários (Vitest & Cargo Test)
- **Alvo Frontend/Core (`src/core/`, `src/store/`):**
  - `PixelBuffer`: criação, leitura/escrita de pixels RGBA, limites (`out-of-bounds`), extração e aplicação de `DirtyPatch`.
  - Algoritmos geométricos: linha de Bresenham, retângulo, elipse midpoint, flood fill iterativo (incluindo áreas complexas e limites de canvas).
  - Modelo de Documento: criação/remoção/ordenação de `Layer` e `Frame`, isolamento de `Cel`, composição alpha.
  - Histórico (`CommandHistory`): `Undo`, `Redo`, invalidação da pilha de redo após nova ação e respeito ao limite de memória.
  - Assistentes determinísticos (Fases 7 e 8): detecção de pixels isolados, quebras de contorno, *banding* e transformações discretas.
- **Alvo Backend Nativo (`src-tauri/src/` via `cargo test`):**
  - Validação de dimensões e limites de projeto.
  - Sanitização de caminhos contra *path traversal*.
  - Serialização/desserialização e escrita atômica do formato `.pxforge`.

### 2.2. Testes de Integração e Componentes (Vitest + React Testing Library)
- Renderização completa da Workspace (`Draw Mode`, `Animate Mode`, `Assist Mode`).
- Seleção de ferramentas via clique e via atalhos de teclado (`B`, `E`, `I`, `L`, `U`, `O`, `G`, `X`).
- Interação entre painéis (Camadas, Paletas, Timeline, Barra de Status) e a store Zustand.
- Comunicação com a ponte IPC (`tauriBridge`) usando adaptador resiliente.

### 2.3. Testes Visuais / Golden Buffers
- Comparação exata de matrizes RGBA produzidas pelos algoritmos raster contra resultados esperados (*golden pixel grids*), garantindo zero regressão na geometria de linhas, elipses, preenchimentos e composição alpha.

### 2.4. Testes de Desempenho e Limites
- Verificação de tempo de execução em canvases de `16×16`, `32×32`, `64×64`, `128×128`, `256×256` e `512×512`.
- Garantia de ausência de estouro de pilha em flood fill de `512×512` (262.144 pixels).

---

## 3. Comandos Oficiais de Validação

| Verificação | Comando | Critério de Aprovação |
|---|---|---|
| **Typecheck Frontend** | `npm run typecheck` | Exit code `0` (`tsc --noEmit` em modo `strict`) |
| **Lint Frontend** | `npm run lint` | Exit code `0` (zero erros ESLint) |
| **Testes Frontend/Core** | `npm run test` | 100% dos testes aprovados no Vitest |
| **Build Frontend** | `npm run build` | Bundle de produção gerado em `dist/` sem erros |
| **Testes Rust Backend** | `cargo test --manifest-path src-tauri/Cargo.toml` | 100% dos testes unitários Rust aprovados |
| **Check/Clippy Rust** | `cargo check --manifest-path src-tauri/Cargo.toml` | Compilação nativa limpa sem erros |
