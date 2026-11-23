# Manual Completo do Usuário e Documentação Funcional — PixelForge Studio v1.0.0

Bem-vindo ao **PixelForge Studio**, uma plataforma multiplataforma (**Windows Desktop via Tauri 2 + React 19** e **Android Mobile via Flutter**) projetada com arquitetura **local-first** e **offline-first** para criação de Pixel Art, conversão proporcional de imagens reais, animação 2D quadro a quadro e preparação de assets para motores de jogos (**Godot 4**, **Unity** e **Phaser 3**).

---

## Sumário

1. [Visão Geral da Interface, Ergonomia e Modos de Trabalho](#1-visão-geral-da-interface-ergonomia-e-modos-de-trabalho)
2. [Sistema de Ajuda Integrado (F1), Ajuda Contextual (?) e Tour Guiado](#2-sistema-de-ajuda-integrado-f1-ajuda-contextual--e-tour-guiado)
3. [Conversão de Imagem Real para Pixel Art e Recorte Proporcional (Sem Distorção)](#3-conversão-de-imagem-real-para-pixel-art-e-recorte-proporcional-sem-distorção)
4. [Configuração da Grade, Alta Resolução (até 1920×1080), Expansão W×H e Zoom](#4-configuração-da-grade-alta-resolução-até-19201080-expansão-wh-e-zoom)
5. [Ferramentas de Desenho, Geometria, Seleção e Simetria](#5-ferramentas-de-desenho-geometria-seleção-e-simetria)
6. [Gerenciamento de Camadas (Layers) e Paletas de Cores](#6-gerenciamento-de-camadas-layers-e-paletas-de-cores)
7. [Animação Frame a Frame, Timeline e Onion Skinning](#7-animação-frame-a-frame-timeline-e-onion-skinning)
8. [Assistentes Inteligentes de Criação, Animação e IA Local](#8-assistentes-inteligentes-de-criação-animação-e-ia-local)
9. [Persistência Nativa (.pxforge), Exportação PNG, GIF e Sprite Sheet](#9-persistência-nativa-pxforge-exportação-png-gif-e-sprite-sheet)
10. [Mapa Completo de Atalhos e Solução de Problemas (Troubleshooting)](#10-mapa-completo-de-atalhos-e-solução-de-problemas-troubleshooting)

---

## 1. Visão Geral da Interface, Ergonomia e Modos de Trabalho

A interface aplica os princípios de **baixa poluição visual (Lei de Hick-Hyman e Heurísticas de Jakob Nielsen)**: ações universais utilizam ícones limpos com *tooltips* detalhados e atalhos de teclado, enquanto painéis secundários podem ser recolhidos para maximizar a área de pintura.

| Região | Localização | Finalidade Principal | Como Acessar / Alternar |
| :--- | :--- | :--- | :--- |
| **Barra Superior (`TopMenuBar`)** | Topo da janela | Ações de projeto (`Novo`, `Arquivos`, `Salvar`, `Undo`, `Redo`, `Limpar`), troca de modos (`Draw`, `Animate`, `Assist`), toggles de visualização (`Grade`, `Onion`, `Auto-Fit`, `Painéis`) e `Ajuda (F1)`. | Sempre visível no topo. |
| **Barra de Ferramentas (`ToolBar`)** | Coluna esquerda | Ferramentas de desenho (`B`, `E`, `I`, `G`, `L`, `U`, `O`, `M`, `V`), tamanho do pincel (`1px..5px`), Simetria (`H/V/4x`), Auto-Outline (`+Borda`) e Cores Primária/Secundária (`X`). | Sempre visível à esquerda; botão `?` no rodapé abre a ajuda de ferramentas. |
| **Quadro de Pixel Art (`CanvasViewport`)** | Área central | Palco principal do canvas com grade pixel-perfect, HUD de dimensões (`Expandir / W×H`), controles de zoom (`10%` a `6400%`) e suporte a referência `Do Lado` ou `Por Baixo`. | Área central expansível. |
| **Inspetor Lateral (`RightDock`)** | Coluna direita | Filtro rápido (`Completo`, `Camadas & Cor`, `Assistentes`), Preview Ao Vivo, Camadas, Paleta de Cores e Assistentes Inteligentes. | Pode ser recolhido/expandido pelo ícone de Painel Lateral no topo. |
| **Linha do Tempo (`TimelinePanel`)** | Parte inferior | Controles de reprodução (`Play/Pause`, `Loop`, `Direção`), duração por frame (`ms`), Tags e matriz de `Camadas × Frames`. | Pode ser recolhida/expandida pelo ícone de Timeline no topo. |
| **Barra de Status (`StatusBar`)** | Rodapé | Mensagem de feedback contextual, coordenadas `(X, Y)`, ferramenta ativa, memória do histórico `Undo/Redo`, tamanho do buffer RGBA e botão `F1: Ajuda`. | Sempre visível no rodapé. |

---

## 2. Sistema de Ajuda Integrado (F1), Ajuda Contextual (?) e Tour Guiado

- **Nome da Funcionalidade:** Central de Ajuda, Tutoriais & Tour Guiado Interativo.
- **Finalidade:** Oferecer consulta rápida, busca instantânea por palavra-chave e aprendizado guiado na própria interface sem poluir a área de trabalho com textos fixos.
- **Onde Encontrar:** Botão **`Ajuda`** (`F1`) ou ícone de bússola (**`Tour Guiado`**) no canto superior direito da Barra Superior, botões **`?`** nos cabeçalhos dos painéis ou botão **`F1: Ajuda`** na Barra de Status.
- **Como Utilizar (Passo a Passo):**
  1. Pressione `F1` (ou `?`) em qualquer momento para abrir a Central de Ajuda.
  2. Digite qualquer termo na barra de pesquisa (ex.: `recorte`, `1920x1080`, `grade`, `onion`, `lápis`) ou navegue pelas 8 categorias à esquerda.
  3. Para um passeio interativo pela interface, clique em **"Iniciar Tour Guiado Interativo"** e avance pelos 7 passos explicativos usando `Próximo` / `Anterior` ou encerre a qualquer momento.

---

## 3. Conversão de Imagem Real para Pixel Art e Recorte Proporcional (Sem Distorção)

- **Nome da Funcionalidade:** Conversor Imagem Real → Pixel Art com Enquadramento Proporcional (`ImageCropDialog`) e Guia de Referência (`Do Lado` / `Por Baixo` / `+ Camada`).
- **Finalidade:** Converter fotos ou imagens reais (`PNG`, `JPG`, `WebP`) exatamente para as dimensões da grade selecionada (`W × H` células), **garantindo proporção geométrica 1:1 (isotropia) sem achatar, esticar ou deformar a imagem** quando a proporção original difere da proporção da grade.
- **Onde Encontrar:** Painel Lateral Direito → seção **Assistentes** → cartão **"Imagem Real → Pixel Art & Referência"**.
- **Quando Usar:** Sempre que desejar transformar uma imagem externa em Pixel Art ou utilizá-la como referência visual ao lado ou por baixo do quadro de desenho.
- **Como Utilizar (Passo a Passo):**
  1. Defina o tamanho desejado da sua grade (ex.: `40 × 56` células em orientação vertical).
  2. Clique em **"Escolher Imagem Real (PNG / JPG / WebP)..."** e selecione sua imagem (ex.: uma foto Full HD `1920 × 1080` em orientação horizontal).
  3. O sistema detecta automaticamente que a proporção da imagem (`16:9`) é diferente da proporção da grade (`40:56`) e abre a janela **"Enquadramento e Recorte Proporcional para Pixel Art"**.
  4. **Ajuste o Enquadramento (estilo foto de perfil):**
     - Arraste a moldura azul diretamente com o mouse sobre a imagem original, ou utilize os botões rápidos (`Esquerda`, `Centro`, `Direita`, `Topo`, `Base`) e os controles deslizantes `Enquadramento X`, `Enquadramento Y` e `Zoom Recorte (1.0x a 4.0x)`.
     - As áreas escuras fora da moldura indicam o que será descartado para preservar a proporção exata da grade.
     - À direita, o **Resultado Pixel Art (`W × H`)** é atualizado em tempo real.
  5. **Escolha o Algoritmo de Redução (Downsampling):**
     - **Média de Área (Box Filter Anti-Aliasing):** Calcula a média ponderada de todos os pixels da sub-região de origem que caem dentro de cada célula da grade — ideal para fotografias e gradientes suaves.
     - **Cor Dominante (Mode Pooling):** Seleciona o tom predominante na sub-região — ideal para preservar contornos nítidos e silhuetas de ilustrações.
     - **Nearest-Neighbor (Amostragem Direta):** Amostra o pixel central exato de cada sub-região.
  6. Marque opcionalmente **"Quantizar na Paleta Ativa"** e **"Dithering 2×2"**.
  7. Clique em **"Confirmar Enquadramento (Referência)"** para usar como guia visual (`Do Lado` ou `Por Baixo`) ou clique em **"Aplicar como Camada (`W×H`)"** para inserir os pixels diretamente em uma nova camada editável.
- **Comportamento Esperado:** A imagem convertida possui exatamente `W × H` células e preserva círculos e proporções anatômicas sem nenhuma distorção horizontal ou vertical.
- **Observações e Limitações:** Quando as proporções da imagem e da grade são diferentes, partes externas à moldura de recorte são descartadas (comportamento esperado de recorte isotrópico). O enquadramento pode ser reajustado a qualquer momento clicando em **"Ajustar Enquadramento / Recorte"** porque o buffer original permanece intacto em memória.

---

## 4. Configuração da Grade, Alta Resolução (até 1920×1080), Expansão W×H e Zoom

- **Nome da Funcionalidade:** Motor de Grade Multi-Resolução (`16×16` a `1920×1080`), Zoom Sub-100% Auto-Fit e Expansão Dinâmica de Canvas (`Expandir / W×H`).
- **Finalidade:** Permitir trabalhar tanto com micro-sprites clássicos (`16×16`, `32×32`, `40×56`, `64×64`) quanto com telas e artes de alta resolução (`1920 × 1080` células) mantendo visualização completa, alinhamento perfeito entre clique e célula pintada, e fluidez a 60 FPS.
- **Onde Encontrar:**
  - Criação: Botão **`Novo`** (`Ctrl+N`) na Barra Superior (inclui presets `16×16`, `32×32`, `40×56`, `64×64`, `128×128`, `256×256`, `512×512`, `1920×1080` e campos personalizados).
  - Redimensionamento de arte em andamento: Botão **`Expandir / W×H`** na barra HUD superior do Canvas.
  - Controles de Zoom: Botões `-`, `+` e `Centralizar (0)` no canto superior direito do Canvas ou roda do mouse (`Scroll`).
- **Como Utilizar (Passo a Passo):**
  1. **Trabalhando com Alta Resolução (`1920 × 1080` células):**
     - Ao criar ou redimensionar para `1920 × 1080`, o sistema mantém `1920 × 1080` células reais no buffer RGBA e aplica automaticamente o **Zoom Auto-Fit (`33%`, escala `0.33x`)**, exibindo o quadro inteiro dentro da janela sem cortar bordas.
     - Use o `Scroll` do mouse ou `+` para aproximar até `400%..6400%` quando desejar editar células individuais com as linhas divisórias da grade (`#`) visíveis.
     - Segure `Espaço + Arraste` (ou botão do meio do mouse) para mover o quadro (`Pan`) até qualquer um dos 4 cantos extremos `(0,0)` a `(1919,1079)`.
     - Pressione `0` a qualquer momento para reajustar o quadro inteiro à janela (`Auto-Fit`).
  2. **Expandindo uma Arte Existente (ex.: `50×50` → `75×75`):**
     - Clique em **`Expandir / W×H`** na barra superior do Canvas.
     - Digite a nova Largura e Altura, escolha a âncora (**Topo-Esq (0,0)** para expandir para a direita/baixo ou **Centralizar** para adicionar margem igual ao redor) e clique em **`Aplicar`**.
     - Todos os pixels desenhados em todas as camadas e frames são preservados, e a operação pode ser desfeita com `Ctrl+Z`.
- **Observações Técnicas (Level-of-Detail — LOD):** Quando o zoom está abaixo de `400%` (menos de `4×4` pixels de tela por célula), a grade divisória de `1px` (`#`) é ocultada automaticamente para evitar que as linhas cubram a cor dos pixels em grades densas como `1920 × 1080`. Assim que você aproxima o zoom para `>= 400%`, a grade reaparece automaticamente.

---

## 5. Ferramentas de Desenho, Geometria, Seleção e Simetria

| Ferramenta / Recurso | Atalho | Finalidade | Passo a Passo Rápido |
| :--- | :---: | :--- | :--- |
| **Lápis Pixel (`pencil`)** | `B` | Pintura contínua pixel a pixel sem falhas em movimentos rápidos. | Selecione `B`, escolha o tamanho (`1px..5px` ou `[ / ]`) e clique/arraste com botão esquerdo (Cor Primária) ou direito (Cor Secundária). |
| **Borracha (`eraser`)** | `E` | Apaga pixels da camada ativa restaurando transparência (`alpha = 0`). | Selecione `E` e passe sobre os pixels que deseja apagar. |
| **Conta-Gotas (`eyedropper`)** | `I` ou `Alt+Clique` | Captura a cor exata de um pixel do canvas. | Pressione `I` (ou segure `Alt` com qualquer ferramenta ativa) e clique com botão esquerdo (Primária) ou direito (Secundária). |
| **Balde de Tinta (`fill`)** | `G` | Preenche área contígua de mesma cor (Flood Fill 4-conectado). | Selecione `G` e clique dentro da região fechada que deseja colorir. |
| **Linha de Bresenham (`line`)** | `L` | Desenha retas contínuas com preview não destrutivo. | Clique no ponto inicial, arraste até o ponto final e solte (ou pressione `Esc` para cancelar). |
| **Retângulo (`rectangle`)** | `U` | Desenha caixas vazadas ou preenchidas (`Cheio`). | Alterne `Borda / Cheio` na barra esquerda, clique e arraste no canvas. |
| **Elipse / Círculo (`ellipse`)** | `O` | Desenha círculos e elipses por ponto médio com preview ao vivo. | Alterne `Borda / Cheio`, clique e arraste para definir os eixos. |
| **Seleção Retangular (`select_rect`)** | `M` | Isola uma sub-região para cópia (`Ctrl+C`), recorte (`Ctrl+X`), colagem (`Ctrl+V`) ou transformação. | Arraste sobre a área desejada; use `Esc` para limpar a seleção. |
| **Seleção por Cor (`Cor`)** | Botão `Cor` | Seleciona automaticamente a caixa delimitadora dos pixels da cor primária. | Clique no botão `Cor` na barra esquerda. |
| **Mover Pixels (`move`)** | `V` ou `Setas` | Desloca os pixels da seleção ou da camada ativa inteira. | Arraste com o mouse ou pressione as `Setas do Teclado` para mover `1px` por vez. |
| **Simetria (`Off / SimH / SimV / SimHV`)** | Botão `Sim` | Espelha o desenho em tempo real no eixo horizontal, vertical ou em 4 quadrantes. | Clique no botão de Simetria na barra esquerda até o modo desejado. |
| **Contorno Automático (`+Borda`)** | Botão `+Borda` | Adiciona outline de `1px` com a cor primária ao redor dos pixels opacos da camada. | Selecione a cor do contorno como Primária e clique em `+Borda`. |
| **Espelhar e Girar 90°** | Botões `Flip / 90°` | Inverte horizontalmente/verticalmente ou gira 90° a camada/seleção. | Clique nos ícones de espelhamento ou rotação na barra esquerda. |

---

## 6. Gerenciamento de Camadas (Layers) e Paletas de Cores

### 6.1. Painel de Camadas (`LayerPanel`)
- **Onde Encontrar:** Painel Lateral Direito → seção **Camadas**.
- **Operações Disponíveis:**
  - **Nova Camada (`+`)**, **Renomear (`Lápis`)**, **Duplicar**, **Mesclar para Baixo (`Merge Down`)**, **Mover Ordem (`↑ / ↓`)** e **Remover (`Lixeira`)** (a última camada nunca é removida para garantir integridade do documento).
  - **Visibilidade (`Olho`)** e **Bloqueio contra edição acidental (`Cadeado`)**.
  - **Opacidade (`0%` a `100%`)** com composição Porter-Duff em tempo real.
- **Exemplo Prático:** Mantenha o rascunho ou a imagem convertida na camada inferior bloqueada com `50%` de opacidade e desenhe a arte final limpa na camada superior.

### 6.2. Painel de Paletas e Cores (`PalettePanel`)
- **Onde Encontrar:** Painel Lateral Direito → seção **Paleta de Cores**.
- **Operações Disponíveis:**
  - Seleção entre paletas predefinidas curadas para Pixel Art.
  - Adição de novas cores via seletor visual ou código Hexadecimal (`#RRGGBB`).
  - **Importação e Exportação de Paletas** nos formatos `.GPL` (GIMP/Aseprite), `.PAL` (JASC) e `.HEX`.
  - **Troca Global de Cor (`Trocar Cor`):** Substitui todas as ocorrências da Cor Secundária pela Cor Primária na célula atual ou no documento inteiro.
  - **Quantização (`Max 8 Cores`):** Reduz automaticamente a quantidade de cores da camada ativa para criar estética retrô consistente.

---

## 7. Animação Frame a Frame, Timeline e Onion Skinning

- **Onde Encontrar:** **Linha do Tempo (`TimelinePanel`)** na parte inferior e **Preview de Animação (`AnimationPreviewPanel`)** no topo do painel direito.
- **Como Utilizar:**
  1. Clique em **`+ Frame`** para adicionar um quadro em branco ou **`Duplicar`** para copiar o quadro atual e fazer pequenas alterações no movimento.
  2. Defina a duração individual do quadro em milissegundos (ex.: `100 ms` = `10 FPS`) ou aplique duração em lote (**`Lote`**) para todos os frames selecionados.
  3. Ative o **Onion Skin (`K`)** para visualizar os quadros anteriores (em tom avermelhado) e posteriores (em tom ciano/esverdeado) diretamente sobre o canvas.
  4. Configure a direção de reprodução (**`Forward`**, **`Reverse`** ou **`Ping-Pong`**) e pressione **`Play`** (`Enter`).
  5. Crie **Tags de Animação** (ex.: `idle`, `walk`, `attack`) para agrupar intervalos de quadros que serão exportados nos metadados da Sprite Sheet.

---

## 8. Assistentes Inteligentes de Criação, Animação e IA Local

Localizados no Painel Direito → **Assistentes**:
1. **Gerador de Silhueta & Blocagem:** Cria silhuetas base paramétricas (`Humanoide`, `Criatura`, `Arma / Espada`, `Árvore`, `Item / Poção`) nas variações `Heroica`, `Padrão` ou `Compacta (Chibi)` com preview não destrutivo (**Aceitar** / **Fechar Preview**).
2. **Diagnóstico de Contorno & Pixel Art:** Detecta automaticamente pixels isolados (ruído), quebras de contorno e sugerindo correção automática em 1 clique.
3. **Luz, Sombra & Rampa de Cores:** Aplica sombreamento geométrico conforme a direção da luz (`Sup. Esquerda ↖`, `Sup. Direita ↗`, `Topo ↑`, `Esquerda ←`, `Direita →`) ou testa o remapeamento do sprite para outra paleta em preview.
4. **Ciclos & Estabilização de Animação:** Gera ciclos completos (`Idle`, `Walk`, `Run`, `Jump`, `Attack`, `Hit`, `Cast`, `Death`) a partir do frame atual, insere quadros intermediários discretos (**`+ In-Between`**), analisa a estabilidade do centro de massa, alinha a linha dos pés (**`Estabilizar Pés`**) e exibe o **`Diff View`** entre frames consecutivos.
5. **Geração Assistida (IA / Sintetizador Local):** Quando ativada, gera candidatos a partir de um prompt textual respeitando o limite de chamadas por sessão, permitindo visualizar em preview ou importar como nova camada.
6. **Autosave, Recuperação & Desempenho:** Permite gravar snapshots imediatos de recuperação local, medir a latência real das operações raster (**`Benchmark`**) e consultar métricas de ocupação de pixels e cores únicas em uso.

---

## 9. Persistência Nativa (.pxforge), Exportação PNG, GIF e Sprite Sheet

Acesse clicando em **`Arquivos`** (`Ctrl+O`) na Barra Superior:
- **Salvar / Abrir Projeto Nativo (`.pxforge`):** Preserva 100% das camadas, cels, durações de frames, tags e paletas com soma de verificação CRC32.
- **Exportar PNG Escalonado (`1x` a `16x`):** Exporta o quadro composto atual com ampliação inteira Nearest-Neighbor (sem borramento).
- **Importar PNG (Único ou em Lote):** Importa arquivos PNG como novas camadas, novos frames de animação ou novo documento.
- **Exportar GIF Animado (`GIF89a`):** Gera arquivo `.gif` animado com os tempos exatos da Timeline.
- **Exportar Sprite Sheet + JSON (`Phaser 3`, `Godot 4`, `Unity`):** Empacota os frames em grade ou faixa horizontal/vertical com `padding`, `trim` opcional e arquivo `.json` pronto para importação em engines de jogos.
- **Interoperabilidade Aseprite (`.ase` / `.aseprite`):** Importa e exporta estruturas binárias compatíveis com Aseprite.

---

## 10. Mapa Completo de Atalhos e Solução de Problemas (Troubleshooting)

### 10.1. Tabela Rápida de Atalhos de Teclado

| Atalho | Ação |
| :---: | :--- |
| `F1` ou `?` | Abrir Central de Ajuda, Tutoriais e Manual |
| `B` / `E` / `G` / `I` | Lápis Pixel / Borracha / Balde (Flood Fill) / Conta-Gotas |
| `Alt + Clique` | Conta-Gotas rápido (captura cor sem sair da ferramenta atual) |
| `L` / `U` / `O` | Linha / Retângulo / Elipse |
| `M` / `V` | Seleção Retangular / Mover Pixels |
| `Setas (↑ ↓ ← →)` | Mover seleção ou camada ativa em `1 pixel` |
| `X` | Inverter Cor Primária e Cor Secundária |
| `[` e `]` | Diminuir / Aumentar tamanho do pincel |
| `+` e `-` (ou `Scroll`) | Aumentar / Reduzir Zoom (`10%` a `6400%`) |
| `0` | Auto-Fit / Centralizar Canvas inteiro na janela |
| `Espaço + Arraste` | Pan (navegar livremente pelo canvas) |
| `#` ou `'` | Mostrar / Ocultar Grade de Pixels |
| `K` | Mostrar / Ocultar Onion Skinning |
| `1` / `2` / `3` | Alternar para Modo `Draw` / `Animate` / `Assist` |
| `Enter` / `Home` | Play & Pause da Animação / Voltar ao Frame 1 |
| `,` e `.` | Ir para o Frame Anterior / Próximo Frame |
| `Ctrl+N` / `Ctrl+O` / `Ctrl+S` | Novo Projeto / Central de Arquivos & Exportação / Salvar `.pxforge` |
| `Ctrl+Z` / `Ctrl+Y` | Desfazer (Undo) / Refazer (Redo) |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Copiar / Recortar / Colar Seleção |
| `Esc` | Fechar modal ativo, cancelar traço geométrico ou limpar seleção |

### 10.2. Solução de Problemas Comuns (FAQ)

1. **"Importei uma foto horizontal (ex.: 1920×1080) para uma grade vertical (ex.: 40×56). Como evitar que ela fique achatada?"**
   - O PixelForge Studio resolve isso automaticamente: ao detectar proporções diferentes, ele abre a janela de **Enquadramento e Recorte Proporcional** com uma moldura travada na proporção `40:56`. Posicione a moldura sobre a área desejada; o restante externo é descartado e o resultado `40×56` sai com proporção `1:1` perfeita, sem nenhuma deformação.
2. **"Criei uma grade de alta resolução (1920×1080) e as linhas divisórias da grade (#) não estão aparecendo na visão geral. Por quê?"**
   - Em `1920×1080` ajustado à tela (`33%` de zoom), cada célula ocupa `0.33px`. Se linhas divisórias de `1px` fossem desenhadas nessa escala, elas cobririam `100%` da tela. Por isso, o sistema aplica **Level-of-Detail (LOD)**: use o `Scroll` ou `+` para aproximar o zoom até `400%` ou mais e as linhas divisórias de cada célula aparecerão automaticamente com nitidez total.
3. **"Estou clicando no quadro mas nenhum pixel é pintado."**
   - Verifique no painel **Camadas** à direita se a camada selecionada não está com o **Cadeado (Bloqueada)** ativo ou com o **Olho (Oculta)** desativado. Verifique também se você não está com a Borracha (`E`) selecionada; pressione `B` para voltar ao Lápis.
