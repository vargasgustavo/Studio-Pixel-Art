# Arquitetura — PixelForge Studio

Consulte a documentação completa e detalhada em [`docs/architecture/overview.md`](./docs/architecture/overview.md) e os Registros de Decisão Arquitetural (ADRs) em [`docs/decisions/`](./docs/decisions/).

## Resumo das Camadas
1. **Presentation Layer (`src/components/`, `src/app/`):** Interface React 19 + CSS Custom Properties (`--pf-*`), organizada em `Draw Mode`, `Animate Mode` e `Assist Mode`.
2. **Application Layer (`src/store/`, `src/hooks/`):** Orquestração de estado via Zustand, atalhos globais e controle de histórico reversível.
3. **Domain / Core Layer (`src/core/`):** Tipos, buffers raster `Uint8ClampedArray` RGBA, paletas, validação com Zod e algoritmos de manipulação de pixels desacoplados de UI.
4. **Infrastructure Layer (`src/services/`):** Ponte tipada Tauri (`tauriBridge`) com fallback determinístico para testes automatizados.
5. **Native Layer (`src-tauri/`):** Backend em Rust (Tauri 2) responsável por persistência atômica `.pxforge`, validação de segurança de arquivos e operações nativas do sistema operacional.
