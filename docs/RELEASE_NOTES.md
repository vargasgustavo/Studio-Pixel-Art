# Notas de Lançamento — PixelForge Studio v2.1.0 (Paridade Completa Android APK ↔ Desktop, Renderização GPU & SAF Nativo)

**Data de Lançamento:** Dezembro de 2026  
**Versão:** `2.1.0` (Schema `.pxforge`: `2.0.0` — com migração automática e transparente de projetos `1.0.0`)  
**Plataformas:** Windows 11 x64 (Portátil `.exe`, Instalador NSIS `.exe`, Instalador `.msi` via Tauri 2) e Android (`.apk` `2.1.0+10` via Flutter 3).

---

## Novidades e Correções da v2.1.0

1. **Galeria e Arquivos Reais no Android (Storage Access Framework):**
   - Importação de fotos reais (`PNG/JPG/WebP`) da galeria/arquivos do celular diretamente para o conversor **Imagem Real → Pixel Art (PDI completo)**.
   - Exportação e salvamento real no dispositivo para **`.pxforge`**, **Frame PNG**, **GIF89a**, **Aseprite (`.aseprite`)** e **Spritesheets completos (PNG + JSON para Godot e Unity)**, além de abertura nativa de `.pxforge` e `.aseprite`.
2. **Renderização GPU Rápida & Gestos Precisos no Mobile:**
   - Canvas rasterizado em cache `ui.Image` (`FilterQuality.none`) + quadriculado `ImageShader` GPU e memoização de buffers compostos.
   - Pinça de zoom ancorada no ponto focal real dos dedos, pincéis pares (`2px`/`4px`) alinhados ao Desktop, recorte fiel na referência *Original* e Toast com auto-dismiss (`2.6s`).
3. **Design System Unificado (*Espírito do Pixel* + *Slate Clean*) & Ergonomia Mobile:**
   - Paleta consistente `#F43F5E` / `#FBBF24` / `#06B6D4` no Modo Escuro e Tema Claro completo (incluindo Central de Ajuda, Splash, modais e Status Bar Android).
   - Alvos de toque ampliados, botões para recolher **Timeline** e **Painel Inferior**, dropdowns estilizados e layout responsivo sem overflow em retrato (`360×640`) e paisagem (`640×360`).
4. **Paridade Completa de Ferramentas & Painéis no APK:**
   - **Seleção Retangular** com Copiar, Recortar, Colar, Mover Seleção e Apagar Seleção.
   - **Camadas completas:** Opacidade (`0–100%`), Blend Modes (`Normal`, `Multiply`, `Add`, `Overlay`), Renomear, Duplicar, Subir/Descer e Mesclar Abaixo.
   - **Timeline avançada:** Duração editável (`ms`), Loop, Direção (`→` / `←` / `⇄ Ping-Pong`) e **Preview Ao Vivo (`1x/2x/4x`)**.
   - **Paleta & Assistentes:** Círculo Cromático com **HEX, Saturação, Brilho e Harmonias clicáveis**, **Reduzir 8 cores (K-Means++)**, **Direção da Luz** e **Opacidade da Guia**.
5. **Qualidade & Testes Automatizados (144 testes):**
   - **Desktop (Vitest + RTL):** 90 testes em 15 suítes (`typecheck`, `eslint` e `vite build` zerados).
   - **Backend Nativo (Rust/Cargo):** 6 testes aprovados.
   - **Mobile (Flutter):** 48 testes em 8 suítes dedicadas (`flutter analyze` zerado).

---

## Correções e Melhorias da v2.0.1 (Auditoria Técnica Carbon)

1. **Persistência Nativa Real & Resolução Segura de Diretório Padrão (Windows/Tauri):**
   - Caminhos relativos simples (ex.: `Novo_Projeto_01.pxforge`, `.png`, `.gif`, `.aseprite`) são resolvidos automaticamente para `Documents\PixelForge Studio\`, evitando erros de permissão (`os error 5`) quando instalado em `Program Files`.
   - Exportação nativa atômica em disco para **GIF89a**, **JSON de Spritesheet** e **Aseprite (`.aseprite`)**, além de **Autosave em Disco Nativo (até 64 MB)** contornando o limite de 5 MB do `localStorage` em projetos HD.
2. **Motor Gráfico, Blend Modes Reais & Transformações sem Perda:**
   - Modos de mesclagem **`Multiply`**, **`Add`** e **`Overlay`** reais na composição de camadas e no *Merge Down* (Desktop e Mobile).
   - Rotação 90° (`CW`/`CCW`) sem corte de pixels em sprites retangulares (`64×32 ↔ 32×64`), scanlines diretas sem pressão de GC em retângulos/elipses preenchidos em `1920×1080` e preservação de zoom fracionário (`150% = 1.5x`).
   - Tecla `Delete`/`Backspace` apaga apenas a seleção (`deleteSelection`) preservando o clipboard (`Ctrl+C`), atalhos isolados quando há modais abertos e rastreamento exato de `isDirty` em `Save → Undo → Redo`.
3. **Estabilidade Mobile Android (Teto de Memória 48 MB, Codecs & Layout Responsivo):**
   - Histórico `Undo/Redo` com patches por Cel e orçamento estrito de **48 MB**, eliminando quedas por falta de memória (*OOM*) em telas grandes.
   - Suporte a **Linked Cels**, **16bpp Grayscale** e transparência `8bpp` em arquivos `.aseprite`, autosave atômico com trava concorrente + `WidgetsBindingObserver` ao minimizar o app, e eliminação de `RenderFlex overflow` em `360×640` (retrato) e `640×360` (paisagem).
4. **Cobertura de Testes Ampliada (133 testes automatizados):**
   - **Desktop (Vitest + RTL):** 90 testes em 15 suítes (`typecheck`, `eslint` e `vite build` zerados).
   - **Backend Nativo (Rust/Cargo):** 6 testes de segurança, resolução de workspace e exportadores atômicos aprovados.
   - **Mobile (Flutter):** 37 testes em 7 suítes dedicadas, com `flutter analyze` zerado.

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
