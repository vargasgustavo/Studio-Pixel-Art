# Especificação de Requisitos de Software (SRS) — PixelForge Studio

**Documento:** `docs/requirements/software-requirements.md`  
**Versão:** 1.0.0  
**Status:** Aprovado (Fase 0)  
**Estratégia:** Local-first, Modular, Escalável e Offline-first  
**Plataforma Prioritária:** Windows 11 x64 (preparado para Linux e macOS)

---

## 1. Visão Geral e Princípio Central

O **PixelForge Studio** (nome configurável via manifesto/configuração, desacoplado da lógica de domínio) é uma plataforma desktop profissional para criação, edição e animação 2D em Pixel Art.

> **Princípio Central:** O software deve ajudar o artista a criar, não retirar dele o controle sobre sua própria arte. Toda operação assistida ou inteligente deve produzir resultados editáveis, não destrutivos e reversíveis via histórico de comandos (`Undo/Redo`).

---

## 2. Personas e Público-Alvo

| Código | Persona | Perfil | Necessidades Críticas |
|---|---|---|---|
| **PER-01** | Desenvolvedor Independente | Cria jogos 2D sem artista dedicado | Criação rápida, templates, paletas prontas, animações comuns, exportação direta para engines (Godot, Unity, Unreal). |
| **PER-02** | Artista Iniciante | Conhece conceitos básicos, mas tem dificuldade em proporções, luz e movimento | Criação guiada, sugestões visuais, comparação antes/depois, detecção de problemas (jaggies, banding, pixels isolados), histórico reversível. |
| **PER-03** | Pixel Artist Experiente | Domina editores tradicionais e busca produtividade | Ferramentas rápidas, precisão pixel-perfect, atalhos personalizáveis, edição não destrutiva, operações em lote, interface enxuta. |
| **PER-04** | Animador 2D | Produz ciclos complexos e consistentes | Timeline avançada, onion skinning configurável, separação de partes/pivôs, estabilização de frames, controle de timing por frame. |

---

## 3. Escopo Modular do Sistema

| Módulo | Identificador | Responsabilidade Principal |
|---|---|---|
| **Editor Core** | `MOD-CORE` | Documentos, buffers de pixels (`Uint8ClampedArray`), ferramentas de desenho, camadas (`Layers`), células (`Cels`) e histórico (`Command History`). |
| **Animation Studio** | `MOD-ANIM` | Frames, linha do tempo (`Timeline`), tags de animação, reprodução (`Playback`), `Onion Skinning` e preview. |
| **Creation Assistant** | `MOD-CASSIST` | Assistência determinística e contextual para construção de silhuetas, análise de contornos, sombreamento e diagnóstico de pixel art. |
| **Animation Assistant** | `MOD-AASSIST` | Templates de movimento, rig/pivôs 2D discretos, interpolação sem borrões e estabilização entre frames. |
| **Asset Manager** | `MOD-ASSET` | Persistência no formato nativo `.pxforge`, paletas, templates, importação/exportação (PNG, GIF, Spritesheets + JSON, `.aseprite`). |
| **AI Integration** | `MOD-AI` | Integração estritamente opcional com provedores generativos locais ou remotos, com pós-processamento raster e quantização. |

### 3.1. Exclusões Explícitas do Escopo (MVP/V1)
Não fazem parte do escopo: rede social, marketplace, chat, multiplayer/colaboração em tempo real, renderização 3D, editor vetorial completo, treinamento de modelos de IA, sistema de assinaturas, backend remoto obrigatório, sincronização em nuvem obrigatória e aplicativo mobile.

---

## 4. Requisitos Funcionais (RF) e Matriz de Rastreabilidade

Classificação de prioridades:
- **P0:** Essencial ao núcleo do editor e MVP (Fases 1 a 5).
- **P1:** Necessário à primeira versão completa V1 (Fases 6 a 9, 12 e 13).
- **P2:** Avançado ou evolutivo para V2 (Fases 8 parcial, 10 e 11).

### 4.1. Gerenciamento de Projetos (`MOD-ASSET` / `MOD-CORE`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-001** | **P0** | Criar projeto novo com metadados e documento inicial | Fase 3 / 4 | Projeto instanciado em memória com ID único (UUID), camada e frame padrão. |
| **RF-002** | **P0** | Abrir projeto existente (`.pxforge`) | Fase 4 | Reconstrução fiel de documentos, camadas, frames, cels, paletas e pixels. |
| **RF-003** | **P0** | Salvar projeto no formato nativo `.pxforge` | Fase 4 | Arquivo salvo em disco de forma atômica e validado por schema. |
| **RF-004** | **P0** | Detectar alterações não salvas (`dirty state`) | Fase 3 | Indicador visual no título/aba imediatamente após comando de edição. |
| **RF-005** | **P0** | Exibir confirmação ao fechar projeto modificado | Fase 3 / 4 | Modal/diálogo bloqueando descarte acidental sem confirmação explícita. |
| **RF-006** | **P0** | Permitir configurar dimensões iniciais (largura × altura) | Fase 2 / 3 | Suporte validado a presets (16×16 a 512×512) e dimensões customizadas válidas. |
| **RF-007** | **P1** | Listar projetos recentes | Fase 4 | Lista persistida localmente com verificação de existência do caminho. |
| **RF-008** | **P1** | Implementar salvamento automático e recuperação | Fase 12 | Backup periódico em diretório seguro e fluxo de recuperação na inicialização. |
| **RF-009** | **P1** | Permitir múltiplos documentos em um projeto | Fase 3 / 4 | Alternância entre abas/documentos preservando histórico e estado individual. |
| **RF-010** | **P2** | Criar projetos a partir de templates | Fase 10 | Inicialização com estrutura pré-configurada de camadas, dimensões e paleta. |

### 4.2. Canvas e Navegação (`MOD-CORE`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-011** | **P0** | Exibir canvas com fundo xadrez para transparência | Fase 2 | Fundo xadrez renderizado exclusivamente na visualização, sem afetar o `PixelBuffer`. |
| **RF-012** | **P0** | Implementar zoom sem interpolação (`nearest-neighbor`) | Fase 2 | Bordas 100% nítidas de 100% a 6400% de zoom em qualquer DPI. |
| **RF-013** | **P0** | Implementar pan (deslocamento da câmera no viewport) | Fase 2 | Pan fluido via barra de espaço + arrasto ou botão do meio do mouse. |
| **RF-014** | **P0** | Mapear corretamente coordenadas da tela para pixels | Fase 2 | Conversão determinística `screenToPixel(x, y)` considerando zoom, pan e `devicePixelRatio`. |
| **RF-015** | **P0** | Exibir grade de pixels (`pixel grid`) | Fase 2 | Grade alinhada exatamente às fronteiras dos pixels em níveis de zoom adequados (ex.: >= 400%). |
| **RF-016** | **P0** | Exibir coordenadas do cursor na barra de status | Fase 1 / 2 | Atualização em tempo real `(X, Y)` dentro dos limites do canvas. |
| **RF-017** | **P1** | Ajustar canvas à tela (`Fit to Screen` / `1:1`) | Fase 2 | Centralização e cálculo automático de zoom ótimo para o tamanho do viewport. |
| **RF-018** | **P1** | Configurar cor e opacidade da grade | Fase 6 | Persistência nas configurações locais e atualização imediata do overlay. |
| **RF-019** | **P1** | Implementar régua e linhas-guia | Fase 6 | Guias horizontais/verticais posicionáveis com snap opcional. |
| **RF-020** | **P1** | Criar painel/janela de preview em escala real (1x/2x/4x) | Fase 5 | Visualização simultânea enquanto o usuário edita com zoom alto no canvas principal. |
| **RF-021** | **P2** | Oferecer modo de canvas infinito para estudos | Fase 10 | Expansão dinâmica de blocos mantendo exportação para limites finitos de sprite. |

### 4.3. Ferramentas de Desenho (`MOD-CORE`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-022** | **P0** | Lápis de 1 pixel (com interpolação contínua de Bresenham em movimentos rápidos) | Fase 2 | Sem falhas (gaps) ao mover o cursor rapidamente; respeita limites e camada ativa. |
| **RF-023** | **P0** | Borracha (define RGBA para `0,0,0,0`) | Fase 2 | Limpa pixels para transparência total com suporte a traço contínuo. |
| **RF-024** | **P0** | Conta-gotas (`Eyedropper`) | Fase 2 | Captura cor exata da camada ativa ou da composição visível. |
| **RF-025** | **P0** | Linha reta (algoritmo de Bresenham pixel-perfect) | Fase 2 | Preview em overlay temporário antes de consolidar no `PixelBuffer`. |
| **RF-026** | **P0** | Retângulo (contorno e preenchido) | Fase 2 | Preview no overlay e commit exato em coordenadas inteiras. |
| **RF-027** | **P0** | Elipse rasterizada (algoritmo midpoint/pixel-perfect) | Fase 2 | Simetria nos quatro quadrantes sem pixels duplos indevidos. |
| **RF-028** | **P0** | Balde de preenchimento (`Flood Fill` iterativo em fila/scanline) | Fase 2 | Preenchimento sem recursão (zero risco de stack overflow) em áreas conectadas. |
| **RF-029** | **P0** | Desfazer (`Undo`) e Refazer (`Redo`) | Fase 3 | Reversão exata por diffs de região (`dirty patches`), limpando a pilha de redo após nova ação. |
| **RF-030** | **P1** | Seleção retangular | Fase 6 | Máscara de seleção com indicação visual (marching ants) e restrição de área de desenho. |
| **RF-031** | **P1** | Seleção livre (`Lasso`) | Fase 6 | Polígono/traço fechado convertido em máscara binária de seleção. |
| **RF-032** | **P1** | Mover conteúdo selecionado | Fase 6 | Translação flutuante com commit reversível no histórico. |
| **RF-033** | **P1** | Copiar, recortar e colar | Fase 6 | Área de transferência interna preservando canal alpha. |
| **RF-034** | **P1** | Espelhamento horizontal e vertical | Fase 6 | Inversão exata do buffer da camada ou da seleção ativa. |
| **RF-035** | **P1** | Rotação em ângulos de 90° (90° CW, 90° CCW, 180°) | Fase 6 | Rotação sem perdas da região selecionada ou cel. |
| **RF-036** | **P1** | Desenho com simetria (eixos X, Y ou ambos) | Fase 6 | Espelhamento em tempo real dos traços sobre o eixo configurável. |
| **RF-037** | **P1** | Pincéis customizados (tamanho e forma) | Fase 6 | Pincéis quadrados/circulares de N pixels e carimbos customizados. |
| **RF-038** | **P1** | Contorno automático (`Auto-Outline` 4-conectado / 8-conectado) | Fase 6 | Adição de borda de 1px ao redor de pixels opacos com cor selecionada. |
| **RF-039** | **P1** | Seleção por cor (`Magic Wand` contígua ou global) | Fase 6 | Geração de máscara de seleção por igualdade/tolerância de cor. |
| **RF-040** | **P2** | Gradientes próprios para pixel art | Fase 10 | Gradientes discretos quantizados na rampa da paleta ativa. |
| **RF-041** | **P2** | Desenho de padrões e matrizes de dithering (Bayer 2×2, 4×4, xadrez) | Fase 10 | Aplicação determinística baseada na paridade `(x, y)` do pixel. |
| **RF-042** | **P2** | Ferramentas de transformação em múltiplos frames | Fase 10 | Aplicação em lote da transformação a um intervalo selecionado de frames. |

### 4.4. Camadas (`MOD-CORE`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-043** | **P0** | Criar camada | Fase 3 | Nova camada inserida acima da ativa e registrada no histórico. |
| **RF-044** | **P0** | Renomear camada | Fase 3 | Atualização do nome com validação de não-vazio e reversibilidade. |
| **RF-045** | **P0** | Excluir camada (impedindo excluir a última camada restante) | Fase 3 | Confirmação quando contiver pixels; reversível via `Undo`. |
| **RF-046** | **P0** | Alterar ordem de empilhamento das camadas | Fase 3 | Reordenação reflete imediatamente na composição visual. |
| **RF-047** | **P0** | Ocultar e exibir camada (`visibility toggle`) | Fase 3 | Camada oculta é ignorada na composição e bloqueada contra edição acidental. |
| **RF-048** | **P0** | Bloquear e desbloquear camada (`lock toggle`) | Fase 3 | Ferramentas de desenho rejeitam modificações em camadas bloqueadas. |
| **RF-049** | **P1** | Alterar opacidade da camada (0% a 100%) | Fase 3 / 6 | Composição alpha multiplica o alpha do cel pela opacidade da camada. |
| **RF-050** | **P1** | Duplicar camada (incluindo seus cels nos frames) | Fase 3 / 6 | Clona metadados e buffers de pixels de forma independente (deep copy). |
| **RF-051** | **P1** | Mesclar camada com a inferior (`Merge Down`) | Fase 6 | Composição definitiva nos frames correspondentes com suporte a `Undo`. |
| **RF-052** | **P1** | Agrupar camadas em pastas hierárquicas | Fase 6 | Visibilidade e bloqueio propagados do grupo pai para camadas filhas. |
| **RF-053** | **P2** | Modos de mesclagem adicionais (`Multiply`, `Add`, `Overlay`, `Screen`) | Fase 10 | Pipeline de composição aplica função de blend por pixel. |

### 4.5. Cores e Paletas (`MOD-CORE` / `MOD-ASSET`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-054** | **P0** | Selecionar cores RGBA (primária e secundária + troca rápida `X`) | Fase 2 | Seletor visual + inputs HEX/RGBA exatos (`0-255`). |
| **RF-055** | **P0** | Criar paleta personalizada | Fase 2 / 6 | Inicialização e edição de lista ordenada de swatches RGBA. |
| **RF-056** | **P0** | Adicionar, editar e remover cores da paleta | Fase 2 / 6 | Operações imediatas no painel de paleta do documento. |
| **RF-057** | **P1** | Importar e exportar paletas (`.pal` JASC, `.gpl` GIMP, `.hex`, `.png` 1px) | Fase 6 | Parser e serializador validados para formatos abertos de paleta. |
| **RF-058** | **P1** | Disponibilizar paletas predefinidas originais/livres | Fase 1 / 6 | Paletas curadas embutidas com licença livre verificada. |
| **RF-059** | **P1** | Substituir cor globalmente (no cel, camada ou documento inteiro) | Fase 6 | Troca exata de `(R1,G1,B1,A1)` por `(R2,G2,B2,A2)` com `Undo`. |
| **RF-060** | **P1** | Detectar cores muito semelhantes (distância perceptual $\Delta E$ / RGB) | Fase 6 / 7 | Identifica pares de cores abaixo do limiar configurado. |
| **RF-061** | **P1** | Aplicar redução/quantização de cores | Fase 6 | Reduz o número de cores únicas preservando contraste e transparência. |
| **RF-062** | **P2** | Suportar modo de cor indexado | Fase 10 | Pixels referenciam índices da tabela de paleta com atualização dinâmica. |
| **RF-063** | **P2** | Sugerir harmonias e rampas de cores (hue shifting para luz/sombra) | Fase 7 / 10 | Geração algorítmica de rampas com desvio de matiz frio nas sombras e quente nas luzes. |

### 4.6. Sistema de Animação (`MOD-ANIM`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-064** | **P0** | Criar frames em branco | Fase 5 | Insere novo frame na timeline com duração padrão (ex.: 100 ms). |
| **RF-065** | **P0** | Duplicar frame (clonando seus cels de todas as camadas) | Fase 5 | Novos cels possuem buffers independentes dos originais. |
| **RF-066** | **P0** | Excluir frame (preservando ao menos 1 frame no documento) | Fase 5 | Remove frame e cels associados de modo reversível via `Undo`. |
| **RF-067** | **P0** | Reordenar frames na timeline | Fase 5 | Alteração da ordem reflete no playback e na exportação. |
| **RF-068** | **P0** | Definir duração individual do frame em milissegundos (`ms`) | Fase 5 | Suporte a durações variáveis por frame (ex.: 50 ms a 10.000 ms). |
| **RF-069** | **P0** | Reproduzir animação respeitando a duração exata de cada frame | Fase 5 | Loop baseado em `requestAnimationFrame` + acumulador de delta de tempo real. |
| **RF-070** | **P0** | Pausar, avançar/retroceder 1 frame e reiniciar reprodução | Fase 5 | Controles de transporte acessíveis via cliques e atalhos (`Enter`/`Space`, `,`, `.`). |
| **RF-071** | **P0** | Reproduzir em loop contínuo | Fase 5 | Retorno automático ao frame inicial do documento ou da tag ativa. |
| **RF-072** | **P0** | Implementar `Onion Skinning` | Fase 5 | Exibição translúcida dos frames adjacentes sob o frame atual no canvas. |
| **RF-073** | **P1** | Configurar alcance e coloração (tint vermelho/azul/verde) do Onion Skin | Fase 5 | Controle de N frames anteriores/posteriores e opacidade decrescente. |
| **RF-074** | **P1** | Permitir tags de animação (ex.: `idle`, `walk`, `attack`) | Fase 5 | Intervalo `[startFrame, endFrame]`, cor e direção de reprodução. |
| **RF-075** | **P1** | Reprodução `Forward`, `Reverse` e `Ping-Pong` | Fase 5 | Motor de playback respeita a direção configurada na tag ou globalmente. |
| **RF-076** | **P1** | Selecionar múltiplos frames na matriz da timeline | Fase 5 / 6 | Seleção de intervalo para operações conjuntas. |
| **RF-077** | **P1** | Copiar e colar cels específicos entre camadas e frames | Fase 5 / 6 | Transferência pontual de cel na matriz `Camada × Frame`. |
| **RF-078** | **P1** | Alterar duração de múltiplos frames simultaneamente | Fase 5 / 6 | Aplicação em lote de duração em `ms` para os frames selecionados. |
| **RF-079** | **P2** | Implementar `Linked Cels` com semântica visual explícita | Fase 10 | Cels vinculados compartilham o mesmo buffer até serem desvinculados. |
| **RF-080** | **P2** | Adicionar marcadores e referências visuais de timing | Fase 10 | Anotações por frame para sincronia de eventos de jogo (ex.: hit frame). |

### 4.7. Importação e Exportação (`MOD-ASSET`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-081** | **P0** | Importar arquivo PNG como novo documento ou camada | Fase 4 | Decodificação RGBA exata sem pré-multiplicação destrutiva de alpha. |
| **RF-082** | **P0** | Exportar frame atual como PNG com transparência e escala opcional (1x..16x) | Fase 4 | Imagem PNG gerada com preservação pixel-a-pixel e nearest-neighbor na escala. |
| **RF-083** | **P0** | Exportar animação como sequência numerada de PNGs | Fase 5 / 9 | Gera `nome_001.png`, `nome_002.png`... com composição correta de cada frame. |
| **RF-084** | **P1** | Exportar GIF animado preservando transparência e durações | Fase 9 | Quantização local/global e delay de frame convertido para centésimos de segundo. |
| **RF-085** | **P1** | Exportar Spritesheet (folha de sprites única em PNG) | Fase 9 | Empacotamento de todos os frames ou de tags selecionadas em uma única imagem. |
| **RF-086** | **P1** | Exportar metadados JSON acompanhando o Spritesheet | Fase 9 | Coordenadas `(x, y, w, h)`, duração (`durationMs`) e tags de animação no JSON. |
| **RF-087** | **P1** | Configurar linhas, colunas, padding e spacing do Spritesheet | Fase 9 | Cálculo determinístico do layout horizontal, vertical ou em grade (`grid`). |
| **RF-088** | **P1** | Preservar duração individual de animação nos formatos compatíveis | Fase 9 | Durações refletidas no JSON de spritesheet e no delay de frames do GIF. |
| **RF-089** | **P1** | Oferecer preview visual antes da exportação | Fase 9 | Diálogo de exportação exibe dimensões finais, layout dos quadros e tamanho estimado. |
| **RF-090** | **P2** | Importar arquivos `.ase` e `.aseprite` | Fase 10 | Leitura de cabeçalho, frames, chunks de layers, cels comprimidos (ZLIB) e tags. |
| **RF-091** | **P2** | Exportar `.aseprite` (somente após validação binária completa) | Fase 10 | Geração binária compatível com especificação pública do formato. |
| **RF-092** | **P2** | Presets de metadados para Godot, Unity e Unreal Paper2D | Fase 9 / 10 | Estrutura JSON/recursos adaptada às convenções de importação de cada engine. |
| **RF-093** | **P2** | Exportar atlas otimizado (trim de bordas transparentes + offset original) | Fase 10 | Redução de área vazia preservando o bounding box de reconstrução no JSON. |

### 4.8. Creation Assistant — Assistente Inteligente de Criação (`MOD-CASSIST` / `MOD-AI`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-094** | **P1** | Gerar silhuetas base com templates paramétricos editáveis (humanoide, criatura, espada, árvore, item) | Fase 7 | Geração determinística offline em camada separada ou preview, ajustável por proporções. |
| **RF-095** | **P1** | Analisar contornos (detectar quebras, degraus irregulares / *jaggies* e *doubles*) | Fase 7 | Heurística geométrica identifica coordenadas exatas dos pixels candidatos a revisão. |
| **RF-096** | **P1** | Exibir correções propostas de contorno em overlay não destrutivo | Fase 7 | Usuário pode inspecionar antes/depois e aceitar tudo ou por região com suporte a `Undo`. |
| **RF-097** | **P1** | Aplicar sugestões de luz e sombra por regras geométricas (vetor de luz 8 direções) | Fase 7 | Cálculo de normais 2D de borda + distância interna, aplicando tons da rampa da paleta sem blur. |
| **RF-098** | **P1** | Detectar cores redundantes ou subutilizadas no sprite | Fase 7 | Relatório de frequência de cores e pares com distância perceptual mínima. |
| **RF-099** | **P1** | Recomendar paletas limitadas e harmoniosas | Fase 7 | Sugestão de paletas coerentes com possibilidade de remapeamento em preview. |
| **RF-100** | **P1** | Visualizar alternativas de cores (recolorização não destrutiva) | Fase 7 | Troca de rampa de cores com comparação lado a lado / toggle rápido. |
| **RF-101** | **P1** | Detectar pixels isolados (ruído de 1px desconectado) | Fase 7 | Identificação de pixels cuja vizinhança 8-conectada é 100% transparente ou discrepante. |
| **RF-102** | **P1** | Detectar padrões potencialmente problemáticos de *banding* | Fase 7 | Identificação de escadas paralelas adjacentes de mesma extensão (*parallel pixel stairs*). |
| **RF-103** | **P1** | Corrigir irregularidades selecionadas mediante confirmação do usuário | Fase 7 | Aplicação seletiva em transação única de histórico (`Command History`). |
| **RF-104** | **P2** | Oferecer ações contextuais baseadas na seleção ativa | Fase 10 | Sugestões adaptadas ao conteúdo selecionado (simetria, outline, sombra, variação). |
| **RF-105** | **P2** | Painel de sugestões contextuais com aplicação em um clique | Fase 10 | Cards de ação rápida com explicação técnica do efeito. |
| **RF-106** | **P2** | Previews não destrutivos para todas as ações contextuais | Fase 7 / 10 | Renderização em camada de overlay antes da confirmação. |
| **RF-107** | **P2** | Gerar candidatos a pixel art por prompt (via provedor IA opcional) | Fase 11 | Pós-processamento obrigatório: downscale nearest/grid-snap + quantização na paleta. |
| **RF-108** | **P2** | Gerar variações de sprites existentes | Fase 11 | Importação como nova camada/documento sem sobrescrever o original. |
| **RF-109** | **P2** | Permitir geração limitada à máscara de seleção (`inpainting` assistido) | Fase 11 | Alteração restrita exclusivamente aos pixels dentro da seleção ativa. |
| **RF-110** | **P2** | Criar sugestões de acessórios e detalhes em camadas separadas | Fase 11 | Elementos gerados entram como camadas independentes. |
| **RF-111** | **P2** | Gerar alternativas de paletas assistidas | Fase 11 | Sugestão estruturada de paletas temáticas. |
| **RF-112** | **P2** | Configurar provedor generativo (local ou remoto) com chave segura | Fase 11 | Interface desacoplada (`AIProvider`), desabilitada por padrão, sem bloqueio offline. |
| **RF-113** | **P2** | Mostrar aviso de envio externo e estimativa de custo/tokens quando aplicável | Fase 11 | Consentimento informado explícito antes de qualquer requisição de rede. |
| **RF-114** | **P2** | Manter histórico local de candidatos aceitos | Fase 11 | Registro local auditável dentro do projeto ou biblioteca do usuário. |

### 4.9. Animation Assistant — Assistente de Animação (`MOD-AASSIST`)

| ID | Prioridade | Descrição | Fase Alvo | Critério de Aceite / Validação |
|---|---|---|---|---|
| **RF-115** | **P1** | Disponibilizar catálogo de templates de animação (`Idle`, `Breathe`, `Blink`, `Walk`, `Jump`, `Hit`, `Float`, `Swing`) | Fase 8 | Catálogo determinístico offline com parâmetros configuráveis (amplitude, número de frames, cadência). |
| **RF-116** | **P1** | Aplicar templates de movimento a camadas ou regiões compatíveis | Fase 8 | Gera frames reais editáveis na timeline usando transformações inteiras de pixel (`pixel snapping`). |
| **RF-117** | **P2** | Criar rig 2D simples por partes (cabeça, tronco, membros, acessório) | Fase 8 / V2 | Mapeamento de camadas/regiões para nós hierárquicos com pontos de conexão. |
| **RF-118** | **P2** | Manipular partes por pivôs com rotação/translação discreta (sem blur) | Fase 8 / V2 | Rotação pixel-safe (algoritmo RotSprite/nearest-neighbor com ancoragem inteira). |
| **RF-119** | **P2** | Criar keyframes de poses | Fase 8 / V2 | Armazenamento de transformações por parte em frames-chave. |
| **RF-120** | **P2** | Gerar poses intermediárias (*in-betweens*) por transformações discretas | Fase 8 / V2 | Interpolação de deslocamento e pivôs com arredondamento inteiro e preservação da paleta. |
| **RF-121** | **P2** | Permitir editar manualmente cada frame resultante | Fase 8 | Frames gerados são `Cels` padrão, 100% editáveis com lápis, borracha e demais ferramentas. |
| **RF-122** | **P2** | Criar previews de animação assistida antes da aplicação no documento | Fase 8 | Reprodução de teste no painel do assistente antes de confirmar a inserção dos frames. |
| **RF-123** | **P2** | Comparar frames adjacentes (centro de massa, bounding box, linha de base dos pés) | Fase 8 | Cálculo de métricas geométricas por frame da sequência. |
| **RF-124** | **P2** | Identificar variações involuntárias de volume, tamanho, paleta ou alinhamento | Fase 8 | Alerta quando a área opaca ou a linha de base variar além do limiar sem deslocamento intencional. |
| **RF-125** | **P2** | Sugerir estabilização de alinhamento (ex.: fixar linha do chão / centro de gravidade) | Fase 8 | Ajuste de offset `(dx, dy)` inteiro com preview antes de aplicar. |
| **RF-126** | **P2** | Oferecer visualização de diferenças (`Diff View`) entre frames consecutivos | Fase 8 | Mapa visual destacando pixels adicionados, removidos ou alterados entre `Frame[i]` e `Frame[i-1]`. |
| **RF-127** | **P2** | Gerar candidatos de animação por prompt (extensão opcional futura) | Fase 11 | Integrado ao `AIProvider` com validação de consistência de paleta e volume. |
| **RF-128** | **P2** | Avaliar consistência entre frames gerados | Fase 8 / 11 | Score determinístico de preservação de cores, volume e dimensões. |
| **RF-129** | **P2** | Permitir regenerar apenas frames selecionados | Fase 8 / 11 | Substituição restrita aos índices de frame escolhidos pelo usuário. |
| **RF-130** | **P2** | Preservar o sprite original e as decisões manuais do usuário | Fase 8 / 11 | Opção de gerar em nova tag/documento ou reverter integralmente via `Undo`. |

---

## 5. Requisitos Não Funcionais (RNF)

| ID | Categoria | Especificação e Métrica Verificável |
|---|---|---|
| **RNF-001** | **Desempenho** | Renderização interativa do viewport visando **60 FPS** ($\le 16.6\text{ ms}$ por quadro de tela). Desenho com lápis sem bloqueio da UI; operações pesadas de análise/exportação isoladas ou assíncronas. |
| **RNF-002** | **Memória** | Uso de `Uint8ClampedArray` para buffers de pixels; histórico baseado em diffs retangulares (`DirtyRegionPatch`) em vez de clonar o documento inteiro a cada movimento do mouse; orçamento de histórico configurável (padrão: 100 comandos ou limite de MB). |
| **RNF-003** | **Escalabilidade Local** | Suporte validado e testado de **16×16** até **512×512** pixels, com dezenas de camadas e centenas de frames. |
| **RNF-004** | **Compatibilidade** | Prioridade máxima para **Windows 11 x64**; código de domínio e backend Rust livres de chamadas exclusivas do Win32 para permitir builds em Linux e macOS. |
| **RNF-005** | **Integridade de Dados** | Escrita atômica em disco (gravação em `.pxforge.tmp` seguida de `rename` atômico); validação estrita via Zod/Serde; limites contra *zip bombs* e *path traversal*. |
| **RNF-006** | **Segurança** | Capabilities mínimas no Tauri 2; nenhuma execução arbitrária de scripts; chaves de API nunca registradas em logs; zero telemetria obrigatória. |
| **RNF-007** | **Usabilidade (IHC)** | Conformidade com princípios de Norman, Nielsen, Lei de Hick, Lei de Fitts, Lei de Miller e Carga Cognitiva de Sweller; três modos integrados (`Draw`, `Animate`, `Assist`) sobre o mesmo documento. |
| **RNF-008** | **Acessibilidade** | Navegação por teclado, foco visível (`:focus-visible`), contraste adequado, tooltips informativos com atalhos e identificação textual clara das ferramentas. |
| **RNF-009** | **Testabilidade** | Núcleo raster (`src/core/`) 100% desacoplado de React e do DOM, permitindo testes unitários determinísticos em milissegundos via Vitest e Cargo Test. |
| **RNF-010** | **Manutenibilidade** | TypeScript `strict: true`, ESLint, Prettier, `rustfmt` e `clippy`; módulos coesos sem componentes monolíticos. |
| **RNF-011** | **Disponibilidade Offline** | 100% das funcionalidades de edição, animação, persistência e assistentes determinísticos (Níveis 1 e 2) funcionam sem conexão com a internet. |
| **RNF-012** | **Portabilidade** | Exportação aberta para PNG, GIF, Spritesheet + JSON e paletas padrão, garantindo zero *vendor lock-in*. |
| **RNF-013** | **Privacidade** | Todos os projetos permanecem locais por padrão; nenhum byte de arte do usuário é transmitido externamente sem ação e consentimento explícito. |
| **RNF-014** | **Internacionalização** | Arquitetura de textos preparada para múltiplos idiomas (`pt-BR` como idioma principal inicial e suporte estruturado para `en-US`). |
| **RNF-015** | **Recuperabilidade** | Tratamento estruturado de erros (`Result<T, E>` em Rust e fronteiras seguras no frontend) impedindo que falhas de importação/exportação derrubem a sessão de edição. |
