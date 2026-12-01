# PixelForge Studio

**Plataforma Desktop Inteligente para Criação, Edição e Animação 2D em Pixel Art**

> **Princípio Central:** O software deve ajudar o artista a criar, não retirar dele o controle sobre sua própria arte.

---

## 1. Visão Geral

O **PixelForge Studio** é uma aplicação desktop **local-first, modular e offline-first** construída com **Tauri 2 (Rust)** e **React + TypeScript (strict)**, projetada para unir a precisão de um editor profissional de pixel art e animação por quadros (*frames*) com assistentes determinísticos e contextuais de criação.

### Diferenciais Principais
- **Motor Raster Pixel-Perfect:** Manipulação direta de buffers `Uint8ClampedArray` RGBA sem interpolação indesejada (`nearest-neighbor` garantido).
- **Três Modos Integrados sobre o Mesmo Documento:**
  - **Draw Mode:** Foco total em desenho, camadas e paletas.
  - **Animate Mode:** Foco em timeline de frames, reprodução, *onion skinning* e tags.
  - **Assist Mode:** Assistentes determinísticos offline (silhueta, análise de contorno, detecção de *jaggies*/*banding*/pixels isolados, sombreamento geométrico e templates de movimento).
- **Arquitetura Híbrida Eficiente:** Operações interativas em tempo real na memória do motor raster em TypeScript e operações nativas, validação de pacotes e persistência atômica (`.pxforge`) em Rust.

---

## 2. Stack Tecnológica

| Camada | Tecnologias |
|---|---|
| **Host Desktop & Nativo** | Tauri 2, Rust (`stable-x86_64-pc-windows-msvc`), Serde |
| **Interface & Estado** | React 19, TypeScript (`strict: true`), Vite 8, Zustand 5, Zod 4, Lucide Icons |
| **Estilização** | CSS Modules / CSS Custom Properties (`--pf-*`), Temas Escuro (padrão) e Claro |
| **Renderização** | HTML5 Canvas 2D Determinístico (`image-rendering: pixelated`), Buffers Tipados RGBA |
| **Qualidade & Testes** | Vitest, React Testing Library, JSDOM, ESLint, Prettier, Cargo Test, Clippy |

---

## 3. Pré-requisitos do Ambiente

- **Sistema Operacional Prioritário:** Windows 11 x64 (compatível com Linux e macOS)
- **Node.js:** v22+ LTS ou v24+ (`v24.16.0` verificado)
- **Rust Toolchain:** `stable-x86_64-pc-windows-msvc` (`rustc` / `cargo` 1.85+)
- **C++ Build Tools:** Visual Studio 2022 Build Tools com workload *Desktop development with C++* e Windows 10/11 SDK
- **Runtime Web:** Microsoft Edge WebView2 Runtime (nativo no Windows 11)

---

## 4. Instalação e Execução

```bash
# 1. Instalar dependências do frontend
npm install

# 2. Executar o ambiente de desenvolvimento web/UI rápido
npm run dev

# 3. Executar a aplicação desktop completa via Tauri 2
npm run tauri:dev

# 4. Executar verificação de tipos, lint e suíte de testes
npm run typecheck
npm run lint
npm run test
cargo test --manifest-path src-tauri/Cargo.toml

# 5. Gerar build de produção
npm run build
```

---

## 5. Estrutura do Repositório

```text
pixelforge-studio/
├── src/
│   ├── app/                  # Componente raiz e orquestração da Workspace
│   ├── components/
│   │   ├── layout/           # TopMenuBar, StatusBar, RightDock, WorkspaceLayout
│   │   ├── canvas/           # CanvasViewport interativo pixel-perfect
│   │   ├── timeline/         # TimelinePanel (frames, cels, playback, onion skin)
│   │   ├── layers/           # LayerPanel (visibilidade, bloqueio, opacidade, ordem)
│   │   ├── palette/          # PalettePanel (swatches RGBA, presets, adição de cores)
│   │   ├── tools/            # ToolBar (ferramentas de desenho e seletor primário/secundário)
│   │   ├── dialogs/          # NewProjectDialog e modais de confirmação
│   │   └── assistants/       # AssistantPanel (diagnóstico e criação assistida)
│   ├── config/               # Identidade configurável da aplicação (appConfig)
│   ├── core/                 # Domínio, tipos, schemas Zod e paletas padrão
│   ├── hooks/                # Hooks de atalhos globais (useGlobalShortcuts)
│   ├── services/             # Ponte IPC com Tauri 2 (tauriBridge)
│   ├── store/                # Estado global Zustand (editorStore)
│   ├── styles/               # Tokens visuais e estilos globais do tema criativo
│   └── tests/                # Testes unitários e de integração (Vitest + RTL)
├── src-tauri/                # Backend nativo em Rust (Tauri 2)
│   ├── src/                  # Comandos nativos, validações de segurança e testes Cargo
│   ├── capabilities/         # Permissões de segurança mínimas do Tauri 2
│   └── Cargo.toml            # Manifesto Rust
└── docs/                     # Documentação arquitetural, requisitos, ADRs, roadmap e testes
```

---

## 6. Documentação Oficial (V1.6.0)

- [Manual do Usuário (docs/USER_MANUAL.md)](./docs/USER_MANUAL.md) e [Referência de Atalhos (docs/SHORTCUTS.md)](./docs/SHORTCUTS.md)
- [Notas de Lançamento v1.6.0 (docs/RELEASE_NOTES.md)](./docs/RELEASE_NOTES.md) e [Checksums SHA-256 (SHA256SUMS.txt)](./SHA256SUMS.txt)
- [Projeto Exemplo Oficial (`assets/examples/guerreiro_medieval.pxforge`)](./assets/examples/guerreiro_medieval.pxforge)
- [Requisitos de Software (REQUIREMENTS.md)](./REQUIREMENTS.md) e [Detalhamento SRS](./docs/requirements/software-requirements.md)
- [Arquitetura do Sistema (ARCHITECTURE.md)](./ARCHITECTURE.md) e [Visão Técnica](./docs/architecture/overview.md)
- [Master Roadmap (ROADMAP.md)](./ROADMAP.md) e [Backlog Detalhado](./docs/roadmap/master-roadmap.md)
- [Estratégia de Testes (TESTING.md)](./TESTING.md) e [Plano de Validação](./docs/testing/test-strategy.md)
- [Registro de Alterações (CHANGELOG.md)](./CHANGELOG.md)
