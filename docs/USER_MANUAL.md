# Manual do Usuário — PixelForge Studio v1.0.0

Bem-vindo ao **PixelForge Studio**, uma plataforma desktop **local-first** e **offline-first** para criação de pixel art, animação 2D quadro a quadro e preparação de assets para motores de jogos (Godot, Unity e Unreal Engine).

---

## 1. Visão Geral da Interface e Modos de Trabalho

A interface do PixelForge Studio é dividida em 5 regiões ergonômicas de alta densidade:
1. **Topbar (Barra Superior)**: Nome do projeto, seletor de Modo de Trabalho (`Draw`, `Animate`, `Assist`), botões de **Projeto / Export** (`Ctrl+S`), **Histórico** (`Undo`/`Redo`), **Onion Skin**, **Grid** e **Zoom**.
2. **Barra de Ferramentas (Esquerda)**: Ferramentas de desenho, seleção, formas geométricas, preenchimento, conta-gotas, câmera e espelhamento.
3. **Viewport Central**: Canvas pixel-perfect com zoom discreto (`1x` a `64x`), fundo xadrez de transparência, grade 1x1/8x8/16x16, overlay de Onion Skinning e Diff View.
4. **Inspetor Direito**:
   - Nos modos **Draw** e **Animate**: Gerenciador de **Camadas** (visibilidade, bloqueio, opacidade, blend modes) e **Paletas de Cores** (presets, importação/exportação `.gpl`/`.hex`, gerador de rampas tonais e troca global de cor).
   - No modo **Assist**: Painel completo do **Creation Assistant v1**, **Animation Assistant v1**, **Biblioteca Local de Assets**, **Provedor IA Opcional** e **Recuperação/Benchmark**.
5. **Timeline Inferior**: Grade de **Frames × Camadas (Cels)**, tags de animação (`forward`, `reverse`, `pingpong`), duração individual em milissegundos (`ms`) e painel de **Preview Ao Vivo** desacoplado.

---

## 2. Criando, Salvando e Recuperando Projetos

- **Novo Projeto (`Ctrl+N`)**: Escolha entre presets rápidos (`16×16`, `32×32`, `48×48`, `64×64`, `128×128`) ou dimensões personalizadas até `2048×2048`.
- **Formato Nativo `.pxforge` (`Ctrl+S` / `Ctrl+O`)**:
  - Salva todas as camadas, frames, durações, tags de animação, paletas e buffers RGBA com validação **CRC32 por Cel**.
  - Gravação atômica via arquivo temporário (`.tmp` → rename) no backend Rust/Tauri para impedir corrupção em quedas de energia.
- **Autosave e Recuperação de Falhas**:
  - Snapshots locais são gravados automaticamente com verificação de integridade CRC32. Caso o aplicativo seja fechado abruptamente, você pode restaurar o estado pelo painel de Recuperação no modo **Assist**.

---

## 3. Ferramentas de Desenho e Transformação

| Ferramenta | Atalho | Descrição |
| :--- | :---: | :--- |
| **Lápis (Pencil)** | `B` | Desenho pixel-perfect 1px ou brush quadrado configurável com algoritmo de Bresenham contínuo. |
| **Borracha (Eraser)** | `E` | Limpa pixels para transparência (`alpha = 0`). |
| **Conta-gotas (Eyedropper)** | `I` ou `Alt+Clique` | Captura a cor exata do canvas para o slot primário. |
| **Balde de Tinta (Flood Fill)** | `G` | Preenchimento por conectividade de 4 vizinhos no Cel ativo. |
| **Linha Pixel-Perfect** | `L` | Traçado de linha reta sem serrilhados duplos. |
| **Retângulo / Elipse** | `U` / `O` | Formas geométricas em modo contorno ou preenchido (toggle na barra lateral). |
| **Seleção Retangular** | `M` | Seleciona uma sub-região do canvas para recorte (`Ctrl+X`), cópia (`Ctrl+C`), colagem (`Ctrl+V`) ou transformações. |
| **Mover Cel / Seleção** | `V` | Desloca o conteúdo da seleção ou do Cel inteiro sem perda de bordas. |
| **Pan (Mão)** | `H` ou `Espaço+Arraste` | Move a câmera livremente pelo viewport. |

### Transformações Rápidas
Na barra lateral esquerda (ou com seleção ativa), utilize os botões:
- **Flip Horizontal (`↔`)** e **Flip Vertical (`↕`)**.
- **Rotação 90° Horário (`90°↻`)** e **90° Anti-horário (`90°↺`)**.
- **Simetria Axial**: Ative o espelhamento Horizontal (`Sym H`), Vertical (`Sym V`) ou Quádruplo (`4x`) para desenhar personagens ou tiles simétricos em tempo real.

---

## 4. Assistente de Criação Inteligente v1 (Offline)

Acesse o modo **Assist** (`3`) → aba **Criação** para acelerar a blocagem e o polimento técnico do sprite:

1. **Gerador Paramétrico de Silhueta**:
   - Escolha a categoria (`Personagem Humanoide`, `Criatura / Monstro`, `Item / Espada / Poção`, `Tile de Cenário`), proporção (`Chibi`, `Heroico`, ` Compacto`), simetria e semente determinística (`Seed`).
   - Clique em **Gerar Silhueta Base** para criar uma blocagem limpa e pronta para pintura.
2. **Contorno Automático e Sombreamento Direcional**:
   - **Aplicar Contorno 1px**: Gera outline externo respeitando os limites do canvas.
   - **Sombreamento Geométrico**: Escolha a direção da luz (`Top-Left`, `Top-Right`, `Top`) para aplicar áreas de luz (highlight) e sombra automática nos volumes da silhueta.
3. **Diagnóstico Técnico de Pixel Art (Linting Visual)**:
   - Clique em **Analisar Qualidade** para detectar **Pixels Isolados (Orphans)**, **Jaggies (Serrilhados na Curva)**, **Banding** e **Contraste Insuficiente**.
   - Clique em **Auto-Corrigir Problemas** para limpar pixels órfãos e suavizar serrilhados automaticamente (totalmente reversível via `Ctrl+Z`).

---

## 5. Assistente de Animação Inteligente v1 (Offline)

Acesse o modo **Assist** (`3`) → aba **Animação** para gerar ciclos completos de animação a partir do seu frame base:

1. **Templates Procedurais de Movimento (8 Ciclos)**:
   - `Idle` (Respiração sutil), `Walk` (Caminhada 4–8 frames), `Run` (Corrida dinâmica), `Jump` (Salto com squash & stretch), `Attack` (Antecipação, golpe com smear e recuperação), `Hit` (Recuo de dano), `Cast` (Canalização mágica) e `Death` (Colapso ao solo).
2. **Segmentação Anatômica Automática**:
   - O assistente divide o sprite em regiões (`Cabeça`, `Torso`, `Braços`, `Pernas`) e aplica deslocamentos sub-pixel discretizados com estabilização automática da linha do chão (**Ground-Line Stabilization**).
3. **Interpolação Discreta (In-Between) e Diff View**:
   - Gere quadros intermediários entre dois keyframes com **Inserir In-Between**.
   - Ative o **Diff View** para inspecionar em verde/magenta exatamente quais pixels mudaram entre o frame anterior e o atual.

---

## 6. Exportação para Motores de Jogos e Interoperabilidade

Abra o modal **Projeto / Export** (`Ctrl+S`):
- **PNG Estático e Sequência PNG**: Exporta o frame atual ou todos os frames numerados com escala inteira (`1x` a `16x`).
- **GIF Animado (GIF89a)**: Exporta animação com compressão LZW nativa, transparência e atrasos (`durationMs`) fiéis à timeline.
- **Spritesheet + Metadados JSON**:
  - Empacota frames em `Grid`, `Horizontal Strip` ou `Vertical Strip` com padding configurável e corte opcional de bordas transparentes (`Trim`).
  - Gera metadados prontos para **Godot 4**, **Unity** e **Unreal Engine (Paper2D)** com coordenadas UV, pivôs e durações por frame.
- **Compatibilidade Aseprite (`.ase` / `.aseprite`)**:
  - Importa e exporta arquivos binários `.aseprite` preservando camadas, cels, durações de frames e paleta, com relatório transparente de recursos avançados convertidos.
