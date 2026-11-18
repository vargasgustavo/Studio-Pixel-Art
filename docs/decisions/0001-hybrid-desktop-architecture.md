# ADR 0001 — Arquitetura Híbrida Desktop (Tauri 2 + React + Motor Raster Desacoplado)

- **Status:** Aceito
- **Data:** 2026-11-16
- **Fase:** Fase 0

## Contexto
O PixelForge Studio exige uma interface gráfica rica e responsiva (painéis redimensionáveis, timeline, seletores de cor, assistentes visuais), combinada com manipulação determinística de pixels em 60 FPS e persistência local segura no sistema operacional Windows 11 (e futuramente Linux e macOS).

## Decisão
1. Utilizar **Tauri 2** com **Rust** (`stable-x86_64-pc-windows-msvc`) para o host nativo, operações de sistema de arquivos atômicas, validação estrutural de pacotes `.pxforge` e codificação/decodificação pesada.
2. Utilizar **React 19 + TypeScript (strict) + Zustand** exclusivamente para a camada de apresentação e controle de estado da interface.
3. Isolar o **Motor Raster e Modelo de Domínio** em módulos TypeScript puros (`src/core/`), operando diretamente sobre `Uint8ClampedArray` sem passar pelo estado reativo do React nem pela ponte IPC do Rust a cada evento de ponteiro.

## Consequências
- **Positivas:** Latência sub-milissegundo durante o desenho contínuo; binário desktop leve; 100% testável em Vitest (frontend/core) e Cargo Test (backend Rust).
- **Negativas / Cuidados:** Requer sincronização explícita por contadores de revisão (`revision`) entre o motor de documento e os componentes de UI que exibem metadados (como miniaturas ou lista de camadas).
