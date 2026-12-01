# Notas de Lançamento — PixelForge Studio v2.0.0 (Arquitetura 2.0 & Paridade Total Desktop ↔ Mobile)

**Data de Lançamento:** Dezembro de 2026  
**Versão:** `2.0.0` (Schema `.pxforge`: `2.0.0` — com migração automática e transparente de projetos `1.0.0`)  
**Plataformas:** Windows 11 x64 (Portátil `.exe`, Instalador NSIS `.exe`, Instalador `.msi` via Tauri 2) e Android (`.apk` via Flutter 3).

---

## Principais Evoluções da v2.0.0

1. **`.pxforge` Schema `2.0.0` (Compressão Zlib + Imagem de Referência/Recorte + Migração v1.0.0):**
   - Cels comprimidos via **Zlib RFC-1950/1951** (economia superior a 75%–95% em sprites típicos) mantendo checksum **CRC32** individual sobre os dados descomprimidos.
   - A imagem de referência, o enquadramento de recorte proporcional (`effectiveCropRect`, `cropZoom`, `cropCenterX`, `cropCenterY`) e as opções PDI são agora salvos e restaurados dentro do próprio `.pxforge` tanto no PC quanto no Android.
   - Projetos legados `.pxforge v1.0.0` são detectados e migrados automaticamente para `v2.0.0` ao abrir.
2. **Refatoração Modular & Bundle Vite Otimizado (`< 500 kB`):**
   - `editorStore.ts` (4.784 linhas) fatiado por domínio em 4 slices + `editorRuntime.ts`; `main.dart` (3.047 linhas) fatiado em 7 módulos em `mobile_flutter/lib/widgets/`.
   - Code-splitting no Vite 8 reduziu o chunk inicial de `646 kB` para `112,49 kB` sem nenhum aviso de tamanho de bundle.
3. **Paridade Funcional Completa Mobile ↔ Desktop:**
   - O aplicativo Android agora conta com o mesmo motor PDI completo do Desktop (**K-Means++**, **Flood-Border**, **Atkinson**, **Bayer 4×4**, **Edge-Aware**, 5 presets), exportação **GIF89a**, **Spritesheet PNG+JSON** (Godot/Unity/Unreal), **Aseprite (`.ase`)** e **Autosave Atômico em Disco** com validação CRC32.
4. **Cobertura de Testes Ampliada (123 testes automatizados):**
   - **Desktop (Vitest + RTL):** 85 testes em 14 suítes (`typecheck`, `eslint` e `vite build` zerados).
   - **Backend Nativo (Rust/Cargo):** 5 testes de segurança e persistência atômica aprovados.
   - **Mobile (Flutter):** 33 testes em 6 suítes dedicadas (`PixelBuffer`, `SpriteDocument`/codecs, gestos multi-toque, assistentes/PDI, autosave/recuperação em disco e integração completa), com `flutter analyze` limpo.

---

## Novidades Acumuladas da v1.1.0 até a v1.6.0

- **Identidade Visual "Espírito do Pixel" (`Ember & Turquoise`) & Splash Screen Minimalista (`v1.6.0`):**
  - Novos ícones nativos Windows/Android, tema escuro padrão `Ember & Turquoise` e Splash Screen limpa/minimalista com arte oficial `128×128` intacta, máquina de 8 estados e eliminação de flash branco nativo no Android e Desktop.
- **Central de Ajuda e Tour Guiado Redesenhados (`v1.5.0`):**
  - Navegação com rolagem independente no Desktop (`F1`), modo "Ver Todos os Tópicos (14)", tabela visual de atalhos com `<kbd>` e ajuda categorizada no Mobile.
- **Feedbacks HUD, Gestos Multi-Toque Mobile & Atalhos Expandidos (`v1.4.0`):**
  - Pinça de 2 dedos (`15%..3200%`) e gestos rápidos (2/3 dedos Undo/Redo, toque longo Conta-Gotas) no Android, além de toasts flutuantes HUD e atalhos completos de seleção, transformação e visualização no Desktop.
- **Círculo Cromático HSV, 14 Paletas Curadas & Projetos 100% Crus (`v1.3.0` / `v1.3.1`):**
  - Seleção personalizada por roda cromática HSV com harmonias e inicialização/Novo Projeto limpos sem arte de exemplo pré-carregada.
- **Pipeline PDI Avançado & Recorte Proporcional sem Distorção (`v1.1.0` / `v1.2.0`):**
  - Enquadramento proporcional (ex.: `1920×1080 → 40×56`), extração K-Means++, remoção de fundo *flood-border*, dithering Atkinson/Bayer 4×4, suporte a grades HD (`1920×1080`) com Auto-Fit Sub-100% e expansão dinâmica `W×H` reversível.

---

## Destaques da Base Oficial V1 (`1.0.0`)

O **PixelForge Studio v1.0.0** entrega uma suíte completa, determinística, **local-first** e **offline-first** para artistas de pixel art e desenvolvedores de jogos 2D, unindo precisão de edição pixel-a-pixel com assistentes procedurais inteligentes que operam 100% sem dependência de nuvem.

### 1. Motor Raster Determinístico e Viewport de Baixa Latência (M1)
- Buffers de pixels `Uint8ClampedArray` RGBA desacoplados do estado reativo do React para pintura fluida em 60 FPS.
- Algoritmos exatos de Bresenham (com filtro pixel-perfect L-corner), ponto médio para elipses, Flood Fill iterativo e simetria axial em tempo real (`Horizontal`, `Vertical`, `4-Way`).
- Histórico reversível (`CommandHistory`) baseado em `DirtyPatch` por Cel e snapshots estruturais com limite seguro de memória.

### 2. Formato Nativo `.pxforge` com Verificação CRC32 e Escrita Atômica (M2)
- Persistência completa de camadas, cels, durações de frames, tags de animação e paletas.
- Checksum **CRC32 individual por Cel** para detecção imediata de corrupção de dados.
- Comandos nativos em Rust (`save_pxforge_atomic`, `export_png_atomic`) com gravação em arquivo temporário (`.tmp`) seguida de renomeação atômica.

### 3. Timeline, Camadas, Paletas e Ferramentas Avançadas (M3)
- Suporte a múltiplas camadas com opacidade, bloqueio, visibilidade e modos de mesclagem (`Normal`, `Multiply`, `Add`, `Overlay`).
- Timeline quadro a quadro com durações individuais (`ms`), tags de ciclo (`forward`, `reverse`, `pingpong`), Onion Skinning customizável e painel de **Preview Ao Vivo** com controle de FPS independente.
- Importação e exportação de paletas nos formatos `.gpl` (GIMP Palette) e `.hex`, gerador de rampas tonais, extração automática de paleta, seleção retangular com clipboard (`Copy`/`Cut`/`Paste`) e transformações (`Flip H/V`, `Rotate 90° CW/CCW`, `Outline`, `Replace Color`).

### 4. Creation Assistant v1 — Assistente de Criação Offline (M4)
- Gerador paramétrico de silhuetas base (`Humanoid`, `Creature`, `Prop`, `Tile`) com proporções configuráveis e semente determinística.
- Geração automática de contorno de 1px, sombreamento geométrico direcional e remapeamento inteligente de rampas de cores.
- Linter técnico de pixel art que detecta e corrige automaticamente **pixels isolados (orphans)**, **jaggies** e **banding**.

### 5. Animation Assistant v1 — Assistente de Animação Offline (M5)
- 8 templates procedurais de movimento (`Idle`, `Walk`, `Run`, `Jump`, `Attack`, `Hit`, `Cast`, `Death`) com segmentação anatômica automática (`head`, `torso`, `arms`, `legs`) e estabilização da linha do chão (**Ground-Line Stabilization**).
- Interpolação discreta (**In-Betweening**) entre quadros-chave sem introduzir borrões ou anti-aliasing indesejado.
- Modo **Diff View** na viewport para comparação cromática exata entre frames adjacentes.

### 6. Pipeline de Jogos, Interoperabilidade `.aseprite` e IA Opcional (M6)
- Exportação de **GIF89a animado** com encoder LZW próprio, **Sequência PNG**, e **Spritesheet + JSON** com presets nativos para **Godot 4**, **Unity** e **Unreal Engine (Paper2D)**.
- Importador e exportador binário compatível com **Aseprite (`.ase` / `.aseprite`)** (cabeçalho de 128 bytes, chunks de Layer `0x2004`, Cel `0x2005` raw/zlib, Palette `0x2019` e Tags `0x2018`).
- **Biblioteca Local de Assets** com busca textual, filtragem por categoria/tags e inserção direta como camada ou documento.
- Camada de **IA Generativa Opcional** (`AIProviderAdapter`) desabilitada por padrão, com estimativa prévia de custo/latência, pós-processamento pixel-art (downscale Nearest-Neighbor + quantização + limpeza de órfãos) e fallback determinístico local.

### 7. Estabilidade, Autosave e Qualidade Verificada (M7)
- Sistema de **Autosave e Recuperação de Falhas** com snapshots validados por CRC32.
- Suite de benchmark integrada no código confirmando pintura e composição em tempo de sub-milissegundo para canvases de `64×64` a `256×256`.
