# Master Roadmap & Backlog — PixelForge Studio

**Documento:** `docs/roadmap/master-roadmap.md`  
**Versão:** 1.0.0  
**Status:** Todas as Fases (0 a 13) Concluídas — Marco M7 (PixelForge Studio V1 Release) Atingido

---

## 1. Marcos de Produto (Product Milestones)

| Marco | Nome | Fases Incluídas | Objetivo Estratégico |
|---|---|---|---|
| **M1** | **Editor Raster Utilizável** | Fases 0, 1 e 2 | Aplicação desktop Windows 11 executável com motor raster pixel-perfect e ferramentas básicas de desenho. |
| **M2** | **Primeiro MVP Persistente** | Fases 3 e 4 | Documentos multi-camadas, `Undo/Redo` por regiões sujas, formato nativo `.pxforge` atômico e importação/exportação PNG. |
| **M3** | **Editor Tradicional Completo (V1 Base)** | Fases 5 e 6 | Timeline de frames, reprodução com timing real, `Onion Skinning`, paletas avançadas, seleções, transformações e simetria. |
| **M4** | **Criação Assistida Offline Funcional** | Fase 7 | `Creation Assistant v1`: templates paramétricos de silhueta, análise de contorno (*jaggies*/*doubles*), pixels isolados, *banding* e sugestão de sombra. |
| **M5** | **Assistente de Animação Offline Funcional** | Fase 8 | `Animation Assistant v1`: templates determinísticos de movimento (`Idle`, `Walk`, `Jump`, etc.), pivôs discretos, estabilização e diff de frames. |
| **M6** | **Exportação para Jogos, Assets e IA Opcional** | Fases 9, 10 e 11 | Exportação GIF, Spritesheets + JSON para engines, importador `.aseprite` e adaptador opcional de IA generativa. |
| **M7** | **PixelForge Studio V1 Release** | Fases 12 e 13 | Otimização de memória/FPS, autosave/recuperação, auditoria de segurança Tauri e instalador Windows reproduzível. |

---

## 2. Detalhamento das Fases e Status

### FASE 0 — Diagnóstico, Especificação e Planejamento
- **Status:** CONCLUÍDA
- **Entregáveis:**
  - [x] Inspeção do repositório e diagnóstico do ambiente Windows 11.
  - [x] Validação e provisionamento de Node.js (`v24.16.0`), MSVC Build Tools 2022, WebView2 e Rust (`stable-x86_64-pc-windows-msvc`).
  - [x] `docs/requirements/software-requirements.md` (RF-001 a RF-130 + RNF-001 a RNF-015).
  - [x] `docs/architecture/overview.md` (Arquitetura em 5 camadas + Riscos + Formato `.pxforge`).
  - [x] `docs/roadmap/master-roadmap.md` (Roadmap + Backlog estruturado).
  - [x] `docs/decisions/` (ADRs 0001, 0002 e 0003).
  - [x] `docs/testing/test-strategy.md` (Estratégia de testes piramidal).

### FASE 1 — Fundação da Aplicação Desktop
- **Status:** CONCLUÍDA
- **Critérios de Aceite (Gate Técnico da Fase 1 — Todos Aprovados):**
  1. Projeto Tauri 2 + React + TypeScript (`strict: true`) + Vite estruturado sem diretórios órfãos.
  2. Tema escuro profissional original (identidade visual **PixelForge Studio**) com suporte a alternância para tema claro.
  3. Layout principal completo: Barra Superior (Menu, Projeto, Modos `Draw` / `Animate` / `Assist`, Ações Rápidas), Painel Esquerdo (`Tools`), Viewport Central (`Pixel Canvas`), Painéis Direitos redimensionáveis/alternáveis (`Layers`, `Palettes`, `Assistant`), Painel Inferior (`Timeline / Frames / Playback`) e Barra de Status (`Zoom`, `Coordenadas`, `Dimensões`, `FPS`, `Memória/Histórico`).
  4. Estado global da interface estruturado em Zustand e comunicação tipada com comandos nativos Rust (`get_app_metadata`, `validate_project_dimensions`, `get_system_Paths`).
  5. Atalhos globais de teclado operacionais e acessíveis.
  6. Suíte de testes unitários/componentes (Vitest + React Testing Library + Cargo Test), linter/typecheck e build de produção executados e aprovados sem erros.

### FASE 2 — Motor Raster e Canvas
- **Status:** CONCLUÍDA (Marco M1 Atingido)
- **Escopo Implementado e Validado:** `PixelBuffer` (`Uint8ClampedArray`), coordenadas determinísticas (`screenToPixel`, `pixelToScreenRect`), zoom nearest-neighbor, pan interativo (`Barra de Espaço + Arrastar` e botão do meio), grade de pixels, lápis contínuo (Bresenham), borracha contínua, conta-gotas, linha, retângulo (contorno/preenchido), elipse midpoint simétrica (contorno/preenchida), flood fill iterativo sem recursão, overlays temporários não destrutivos e regiões sujas (`DirtyRect` / `extractSubBuffer` / `applySubBuffer`).

### FASE 3 — Documentos, Camadas e Histórico
- **Status:** CONCLUÍDA
- **Escopo Implementado e Validado:** `SpriteDocument`, `LayerSummary`, `CelModel` com isolamento absoluto por `(layerId, frameId)`, composição alpha Porter-Duff *source-over* multi-camadas respeitando ordem/visibilidade/opacidade, painel de camadas com renomeação inline e reversibilidade, `CommandHistory` com `Undo/Redo` baseado em `DirtyPatch` (1 operação por traço contínuo) + snapshots estruturais, limite de orçamento de memória e aviso de alterações não salvas.

### FASE 4 — Persistência e Arquivos
- **Status:** CONCLUÍDA (Marco M2 Atingido — Primeiro MVP Persistente)
- **Escopo Implementado e Validado:** Formato nativo `.pxforge` (`schemaVersion: "1.0.0"`, `PxForgeProjectFileSchema`, CRC32 por `Cel`), serializador/desserializador completo, escrita atômica em Rust (`save_pxforge_atomic`, `load_pxforge_file`, `export_png_atomic`), proteção contra path traversal e corrupção, codec RFC-2083 PNG (`encodePng`, `decodePng`, `scalePixelBufferNearestNeighbor`), lista de projetos recentes persistida e testes de round-trip.

### FASE 5 — Timeline e Animação Tradicional
- **Status:** CONCLUÍDA
- **Escopo Implementado e Validado:** Matriz interativa `Frames × Layers` (`hasCelContent`, `selectCel`), adicionar/duplicar/excluir/reordenar frames (`moveFrameOrder`), duração individual e em lote (`setBatchFrameDuration`), copiar/colar `Cel` entre frames/camadas com `Undo/Redo`, motor de playback real (`Forward`, `Reverse`, `Ping-Pong`, `Loop`, `Restart`), `Onion Skinning` configurável (`renderOnionSkinBuffer` com alcance anterior/posterior e tint temporal), painel `AnimationPreviewPanel` separado (`1x`, `2x`, `4x`) e tags de animação (`AnimationTagModel`).

### FASE 6 — Paletas e Ferramentas Avançadas
- **Status:** CONCLUÍDA (Marco M3 Atingido — Editor Tradicional Completo)
- **Escopo Implementado e Validado:** Importador/exportador de paletas `.gpl` (GIMP), `.pal` (JASC-PAL) e `.hex` (`parsePaletteFromText`, `exportPaletteToText`), detecção perceptual de cores muito semelhantes (`detectSimilarColorsInPalette`), substituição global de cores (`replaceColorGlobal`), quantização/redução de cores (`quantizeBufferToCount`), seleção retangular e por cor (`selectBoundsByColor`), copiar/recortar/colar seleção (`copySelection`, `cutSelection`, `pasteSelection`), mover/espelhar/rotacionar 90° (`flipBufferHorizontal`, `flipBufferVertical`, `rotateBuffer90`, `translateBufferRegion`), simetria em tempo real (`none`, `horizontal`, `vertical`, `both`), contorno automático (`applyAutoOutline`) e mesclagem de camadas (`mergeLayerDown`), todos integrados ao `CommandHistory`.

### FASE 7 — Creation Assistant v1 (Diferencial Offline)
- **Status:** CONCLUÍDA (Marco M4 Atingido — Criação Assistida Offline Funcional)
- **Escopo Implementado e Validado:** Gerador paramétrico de silhuetas (`generateParametricSilhouette` para `humanoid`, `creature`, `tree`, `weapon`, `item` com separação automática de regiões de cor), analisador de contornos e ruído (`analyzePixelArtIssues`: detecção de *jaggies*/*doubles*, contornos quebrados, pixels isolados e *banding*), proposta de correção automática seletiva (`buildProposedCorrectionsBuffer`), sugestão geométrica de luz/sombra (`generateGeometricShadingSuggestion`), alternativa de rampa de paleta (`remapBufferToPaletteRamp`), preview antes/depois não destrutivo (`overlayPixelBuffer`) e confirmação/rejeição explícita integrada ao `Undo/Redo`.

### FASE 8 — Animation Assistant v1 (Diferencial Offline)
- **Status:** CONCLUÍDA (Marco M5 Atingido — Assistente de Animação Offline Funcional)
- **Escopo Implementado e Validado:** Catálogo de 8 templates determinísticos de movimento (`idle`, `breathe`, `walk`, `run`, `jump`, `float`, `hit`, `attack`), segmentação e transformações discretas por regiões anatômicas (`applySegmentedPoseToBuffer` sem blur), validação de aplicabilidade (`validateSpriteForAnimationTemplate`), geração de quadros intermediários discretos (`generateDiscreteInBetweenBuffer` / `insertDiscreteInBetweenFrame`), analisador e estabilizador de linha de base dos pés e volume (`analyzeAnimationStability`, `stabilizeFramesGroundLine`) e visualização de diferenças entre frames adjacentes (`buildFrameDiffBuffer` / `Diff View`), todos reversíveis via `Undo/Redo` e com edição manual completa de cada frame produzido.

### FASE 9 — Exportação para Jogos
- **Status:** CONCLUÍDA
- **Escopo Implementado e Validado:** Codificador GIF89a animado completo com LZW, transparência, extensão de loop Netscape e preservação de durações individuais em centésimos de segundo (`encodeAnimatedGif`, `inspectGifBinary`), gerador de Spritesheets configurável por linhas, colunas, padding, spacing e escala nearest-neighbor (`computeSpritesheetLayout`, `generateSpritesheet`), metadados JSON estruturados com durações e tags, presets de integração para Godot 4.x, Unity 2D e Unreal Paper2D, exportação de sequência numerada de PNGs (`generatePngSequence`) e preview de dimensões antes da exportação.

### FASE 10 — Compatibilidade e Gestão de Assets
- **Status:** CONCLUÍDA
- **Escopo Implementado e Validado:** Codec binário `.ase`/`.aseprite` (`encodeAsepriteBinary`, `decodeAsepriteBinary` com suporte a cabeçalho de 128 bytes, frames, chunks de Layer `0x2004`, Cel `0x2005` raw e Zlib/DEFLATE, Tags `0x2018` e Paleta `0x2019` + relatório explícito de recursos não suportados), explorador de Biblioteca Local de Assets (`assetLibrary.ts`) com busca por texto/categoria/tags, salvamento do sprite atual na biblioteca, inserção como camada reversível (`Undo/Redo`) ou novo documento, e recomendações contextuais Nível 2 (`computeContextualAssistantAdvice`).

### FASE 11 — Integração Opcional de IA Generativa
- **Status:** CONCLUÍDA (Marco M6 Atingido)
- **Escopo Implementado e Validado:** Camada desacoplada `aiProvider.ts` (`AIProviderSettings`, desabilitada por padrão, consentimento explícito obrigatório para provedores externos, estimativa prévia de custo/latência e limite de chamadas por sessão), gerador de candidatos com pós-processamento pixel-art (`postProcessCandidateToPixelArt`: downscale nearest-neighbor, quantização à paleta ativa, limpeza de órfãos e contorno 1px opcional), restrição à seleção retangular ativa, preview não destrutivo e aceitação como camada reversível (`Undo/Redo`).

### FASE 12 — Otimização, Segurança e Qualidade
- **Status:** CONCLUÍDA
- **Escopo Implementado e Validado:** Sistema de Autosave e Recuperação de Sessão (`autosaveRecovery.ts`: `writeAutosaveSnapshot`, `checkAvailableRecovery`, `recoverFromAutosaveSnapshot`, `discardAutosaveSnapshot`) validado por checksum CRC32, e benchmark real em tempo de execução (`runRasterPerformanceBenchmark`) medindo latência de traço Bresenham, Flood Fill iterativo, composição multi-camadas Porter-Duff, FPS estimado e consumo exato de memória RGBA.

### FASE 13 — Distribuição e Lançamento
- **Status:** CONCLUÍDA (Marco M7 Atingido — PixelForge Studio V1 Release)
- **Escopo Implementado e Validado:** Versão `1.0.0` consolidada em `appConfig.ts`, `package.json`, `Cargo.toml` e `tauri.conf.json`, manual inicial do usuário (`docs/USER_MANUAL.md`), guia completo de atalhos (`docs/SHORTCUTS.md`), notas de lançamento (`docs/RELEASE_NOTES.md`), projeto de exemplo oficial validado (`assets/examples/guerreiro_medieval.pxforge`) e arquivo de checksums SHA-256 (`SHA256SUMS.txt`).

---

## 3. Backlog Inicial Rastreável (Fases 1 a 3)

### PF-FOUND-001 — Inicialização Tauri 2 + React + TypeScript Strict
- **Prioridade:** P0
- **Requisitos:** RNF-004, RNF-006, RNF-010
- **Critérios de Aceite:**
  - Configuração de `tsconfig.json` em modo `strict: true`.
  - Backend Rust (`src-tauri`) compilando sem warnings no `cargo check` e `cargo test`.
  - Ponte IPC tipada com fallback seguro quando executado em ambiente de teste (Vitest).

### PF-FOUND-002 — Design System Criativo e Workspace Principal
- **Prioridade:** P0
- **Requisitos:** RF-006, RF-016, RNF-007, RNF-008
- **Critérios de Aceite:**
  - Tokens CSS nativos (`--pf-*`) com tema escuro profissional padrão e tema claro opcional.
  - Barra superior com menu, nome configurável do projeto, seletor de modo (`Draw`, `Animate`, `Assist`) e ações rápidas.
  - Painéis laterais redimensionáveis/colapsáveis (Ferramentas, Camadas, Paletas, Assistente) e Timeline inferior.
  - Barra de status exibindo coordenadas `(X, Y)`, nível de zoom, dimensões do sprite, estado do documento e métricas.

### PF-FOUND-003 — Gerenciamento de Estado Global (Zustand) e Atalhos de Teclado
- **Prioridade:** P0
- **Requisitos:** RF-022..RF-029, RF-054, RNF-008
- **Critérios de Aceite:**
  - Store de interface gerenciando modo de trabalho, ferramenta ativa, cores primária/secundária, zoom, pan, visibilidade da grade, tema e diálogos.
  - Registro central de atalhos (`B` Lápis, `E` Borracha, `I` Conta-gotas, `L` Linha, `U` Retângulo, `O` Elipse, `G` Balde, `X` Inverter Cores, `Ctrl+Z` Undo, `Ctrl+Y` Redo, `#` Grade).

### PF-RASTER-001 — Modelo `PixelBuffer` e Operações Primitivas
- **Prioridade:** P0
- **Dependências:** PF-FOUND-001
- **Requisitos:** RF-006, RF-014, RNF-001, RNF-002
- **Critérios de Aceite:**
  - `PixelBuffer` com `Uint8ClampedArray` (`width * height * 4`), validação de limites, `getPixel`, `setPixel`, `clear`, `clone` e extração/aplicação de sub-retângulos (`DirtyPatch`).

### PF-RASTER-002 — Algoritmos Geométricos de Desenho (Bresenham, Retângulo, Elipse, Flood Fill Iterativo)
- **Prioridade:** P0
- **Dependências:** PF-RASTER-001
- **Requisitos:** RF-022..RF-028
- **Critérios de Aceite:**
  - Traço de linha e lápis sem lacunas via algoritmo de Bresenham.
  - Retângulo (contorno e preenchido) e elipse simétrica por ponto médio.
  - Flood fill 4-conectado iterativo sem recursão.
  - Cobertura de testes unitários pixel-a-pixel.
