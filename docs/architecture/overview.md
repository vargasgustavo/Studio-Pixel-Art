# Arquitetura de Software — PixelForge Studio

**Documento:** `docs/architecture/overview.md`  
**Versão:** 1.0.0  
**Status:** Aprovado (Fase 0)

---

## 1. Visão Arquitetural

O **PixelForge Studio** adota uma **Arquitetura Híbrida Local-First Orientada a Domínio e Funcionalidades**, projetada para entregar desempenho determinístico de 60 FPS na edição de pixels, baixo consumo de memória e separação rigorosa entre:

1. **Fonte de Verdade dos Pixels (`Domain / Core Engine`):** Estruturas em memória tipadas (`Uint8ClampedArray` RGBA) e modelo de documento desacoplados de frameworks de interface.
2. **Camada de Apresentação e Interação (`React 19 + Zustand`):** Painéis, barras de ferramentas, linha do tempo, atalhos e estado reativo leve (metadados e seletores de UI).
3. **Pipeline de Renderização (`Canvas 2D Determinístico + Composição Incremental`):** Exibição pixel-perfect (`image-rendering: pixelated` / `imageSmoothingEnabled = false`) com rastreamento de regiões sujas (*dirty regions*), overlays não destrutivos e suporte a aceleração via GPU (PixiJS 8 para composição avançada quando aplicável).
4. **Camada Nativa (`Tauri 2 + Rust`):** Persistência atômica de projetos (`.pxforge`), diálogos nativos do sistema operacional, codificação/decodificação segura de imagens e operações pesadas fora da thread principal da UI.

---

## 2. Diagrama de Camadas e Fluxo de Dados

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. PRESENTATION LAYER (React + TypeScript + CSS Custom Properties)         │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌───────────────────┐  │
│  │ Toolbars &   │ │ Pixel Canvas │ │ Layer &      │ │ Timeline &        │  │
│  │ Menus        │ │ Viewport     │ │ Palette UI   │ │ Assistant Panels  │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └─────────┬─────────┘  │
└─────────┼────────────────┼────────────────┼───────────────────┼────────────┘
          │ Eventos UI     │ PointerEvents  │ Ações             │ Comandos
          ▼                ▼                ▼                   ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ 2. APPLICATION LAYER (Controllers + Zustand UI Store + Command History)    │
│  ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────────┐  │
│  │ DocumentController │ │ ToolController     │ │ CommandHistory         │  │
│  │ & WorkspaceStore   │ │ & SelectionCtrl    │ │ (DirtyPatch Undo/Redo) │  │
│  └─────────┬──────────┘ └─────────┬──────────┘ └───────────┬────────────┘  │
└────────────┼──────────────────────┼────────────────────────┼───────────────┘
             │                      │                        │
             ▼                      ▼                        ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ 3. DOMAIN / CORE LAYER (Puro TypeScript — Zero Dependência de React/DOM)   │
│  ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────────┐  │
│  │ SpriteDocument,    │ │ PixelBuffer (RGBA) │ │ Assistentes Offline:   │  │
│  │ Layer, Frame, Cel, │ │ Bresenham, Fill,   │ │ Silhueta, Contorno,    │  │
│  │ Palette, Tag       │ │ Elipse, AlphaBlend │ │ Sombra, Estabilização  │  │
│  └─────────┬──────────┘ └─────────┬──────────┘ └───────────┬────────────┘  │
└────────────┼──────────────────────┼────────────────────────┼───────────────┘
             │                      │                        │
             ▼                      ▼                        ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ 4. INFRASTRUCTURE LAYER (Tauri Bridge, Zod Schemas, Workers, Codecs)       │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ IPC Tipado (@tauri-apps/api/core)
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ 5. NATIVE LAYER — RUST (Tauri 2 Backend)                                   │
│  ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────────┐  │
│  │ Project I/O        │ │ Validador & Limites│ │ Metadados do Sistema,  │  │
│  │ (.pxforge Atomic)  │ │ Anti-Traversal/Zip │ │ Codecs PNG/GIF/Aseprite│  │
│  └────────────────────┘ └────────────────────┘ └────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Regras Arquiteturais Inegociáveis

1. **O Renderer nunca é a fonte de verdade dos pixels:** O conteúdo real de cada célula (`Cel`) reside em instâncias de `PixelBuffer` (`Uint8ClampedArray` de tamanho `width * height * 4`). O Canvas/GPU apenas reflete a composição atual.
2. **Proibição de cópia de buffers no estado do React:** O Zustand armazena ponteiros lógicos, IDs ativos (`activeDocumentId`, `activeLayerId`, `activeFrameId`, `activeToolId`), configurações de ferramentas e um contador de revisão (`revision` / `dirtyRect`) para sinalizar invalidação sem serializar ou clonar buffers em cada `pointermove`.
3. **Sem IPC Rust por pixel desenhado:** Operações interativas de desenho (lápis, borracha, linha, retângulo, elipse, flood fill em resoluções padrão) executam diretamente em memória no `Core Raster Engine` em TypeScript com latência sub-milissegundo. O Rust é acionado para I/O nativo, persistência atômica `.pxforge`, validação de pacotes e processamento pesado em lote.
4. **Histórico baseado em Regiões Modificadas (`DirtyRegionPatch`):** Um traço contínuo do mouse (`pointerdown` → N × `pointermove` → `pointerup`) acumula os pixels originais da caixa delimitadora modificada e gera **uma única entrada lógica** no `CommandHistory` ao finalizar o traço.
5. **Camadas (`Layers`) vs. Quadros (`Frames`) vs. Células (`Cels`):**
   - `Layer` define propriedades verticais da pilha (nome, visibilidade, bloqueio, opacidade, modo de mesclagem, ordem).
   - `Frame` define fatias temporais horizontais (ordem temporal, duração em `ms`).
   - `Cel` é a interseção `(layerId, frameId)` que detém o `PixelBuffer` específico daquela camada naquele instante de tempo.

---

## 4. Riscos Arquiteturais Identificados na Fase 0 e Mitigações

| ID | Risco Técnico Identificado | Impacto | Estratégia de Mitigação Adotada |
|---|---|---|---|
| **RISK-01** | **Degradação de FPS ao re-renderizar a árvore React durante o desenho** | Alto | Isolar eventos de ponteiro no viewport do canvas; atualizar coordenadas de cursor de forma leve e compor pixels diretamente no buffer do canvas usando regiões sujas (`dirtyRect`). |
| **RISK-02** | **Estouro de pilha (`Maximum call stack size exceeded`) no Flood Fill** | Alto | Proibir implementação recursiva. Implementar algoritmo iterativo scanline/fila baseada em arrays tipados (`Int32Array`) com complexidade $O(W \times H)$ estrita. |
| **RISK-03** | **Explosão de memória no Undo/Redo em canvases de 256×256 ou 512×512** | Alto | Armazenar apenas o sub-retângulo (`x, y, width, height`) efetivamente alterado por cada comando (`DirtyPatch`), com orçamento máximo configurável de memória/passos. |
| **RISK-04** | **Interpolação bilinear acidental pelo navegador/WebView2 em alto DPI** | Médio | Forçar `image-rendering: pixelated` via CSS, `ctx.imageSmoothingEnabled = false` em todos os contextos 2D e cálculo explícito de coordenadas inteiras antes da rasterização. |
| **RISK-05** | **Corrupção de arquivo `.pxforge` em queda de energia ou fechamento abrupto** | Crítico | Escrita atômica em Rust: gravar em arquivo temporário no mesmo volume (`<nome>.pxforge.tmp`), fazer `sync_all()` no descritor de arquivo e executar `std::fs::rename` atômico. |
| **RISK-06** | **Arquivos `.pxforge` ou ZIP maliciosos (*Zip Bomb* / *Path Traversal*)** | Alto | Validar entradas no backend Rust: rejeitar caminhos contendo `..` ou barras absolutas, limitar número máximo de arquivos internos e limitar bytes totais descomprimidos. |
| **RISK-07** | **Incompatibilidade de versões muito recentes do ecossistema JS (ex.: TS 7 / ESLint 10)** | Médio | Selecionar e validar versões estáveis compatíveis entre si (Vite, Vitest, TypeScript 5.8+/strict, React 19, Tauri 2.x) e comprovar com execução real de `typecheck`, `test` e `build`. |

---

## 5. Ajustes Tecnológicos Validados na Fase 0

Durante a inspeção do ambiente Windows 11 (`NT 10.0.26200.0`, Node.js `v24.16.0`, VS 2022 Build Tools MSVC x64, WebView2 `157.0.4341.46`), foram definidos os seguintes ajustes técnicos justificados:

1. **Pipeline de Renderização Híbrido (Canvas 2D + Composição em Camadas):**
   - Para garantir determinismo absoluto pixel-a-pixel nos testes automatizados (Vitest/JSDOM e Playwright) e zero artefatos de sub-pixel no WebView2, o motor de composição base opera sobre `PixelBuffer` puro (`Uint8ClampedArray`) e projeta no `HTMLCanvasElement` com `imageSmoothingEnabled = false`.
   - O `PixiJS 8` permanece previsto como acelerador opcional de viewport/efeitos sem jamais substituir o `PixelBuffer` como fonte de verdade (conforme Seção 12.3 da especificação).
2. **Alinhamento de Versões TypeScript e Ferramentas de Qualidade:**
   - O pacote `typescript` no npm acabou de lançar a linha `7.x`, porém plugins de linting e compiladores de ecossistema mantêm estabilidade comprovada na linha `5.8.x / 5.9.x` ou configuração `strict` compatível com Vite e Vitest. Validaremos a combinação exata no `package.json` garantindo zero warnings e 100% de aprovação no `tsc --noEmit`.
3. **Instalação Local da Toolchain Rust (`stable-x86_64-pc-windows-msvc`):**
   - Como o sistema já possui o **Visual Studio 2022 Build Tools (MSVC C++ x64)** e o **Windows 11 SDK (`10.0.26100.0`)**, o `rustup` é provisionado no perfil do usuário (`~/.cargo/bin`), habilitando compilação nativa completa do `src-tauri` e execução de `cargo test` e `cargo clippy`.

---

## 6. Especificação do Formato Nativo `.pxforge`

O arquivo `.pxforge` é um pacote estruturado e versionado (`schemaVersion: "1.0.0"`), projetado para inspeção transparente, integridade e migração futura:

```text
projeto.pxforge (Contêiner ZIP ou Pacote Estruturado Versionado)
├── manifest.json          # Versão do schema, nome do app, datas, lista de documentos e checksums
├── documents/
│   └── doc-<uuid>.json    # Dimensões, modo de cor, layers, frames, tags e referências de cels
├── cels/
│   └── cel-<uuid>.png     # Pixels RGBA sem perdas de cada cel não vazio
├── palettes/
│   └── pal-<uuid>.json    # Swatches RGBA, grupos e metadados da paleta
└── metadata/
    └── workspace.json     # Estado não crítico da sessão (zoom inicial, camada/frame selecionados)
```

### Garantias de Segurança na Leitura/Escrita (Rust & Zod):
- Verificação de assinatura e `schemaVersion`.
- Limite máximo de entradas no pacote (ex.: 10.000 entradas) e tamanho máximo descomprimido (ex.: 512 MB) para prevenção de *Zip Bomb*.
- Sanitização rigorosa de nomes de arquivos internos (proibição de `..`, `/`, `\` iniciais ou caracteres de controle).
- Salvamento atômico via arquivo `.tmp` + `flush/sync` + `rename`.
