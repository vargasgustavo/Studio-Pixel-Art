import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crop,
  Film,
  FolderOpen,
  Grid,
  HelpCircle,
  Keyboard,
  Layers,
  Lightbulb,
  ListFilter,
  Paintbrush,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEditorStore, type HelpCategoryId } from '../../store/editorStore';

export interface HelpTopicEntry {
  id: string;
  categoryId: HelpCategoryId;
  title: string;
  shortcut?: string;
  summary: string;
  steps: string[];
  example: string;
  tips: string;
  tryActionId?:
    | 'mode_assist'
    | 'tool_eyedropper_ref'
    | 'tool_symmetry'
    | 'tool_selection'
    | 'sample_ref'
    | 'toggle_grid'
    | 'layers_tab'
    | 'palette_tab'
    | 'toggle_onion'
    | 'open_files';
  tryActionLabel?: string;
}

const HELP_CATEGORIES: {
  id: HelpCategoryId;
  label: string;
  shortDesc: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'overview',
    label: '1. Visão Geral & Modos',
    shortDesc: 'Fluxo de trabalho nos modos Draw, Animate e Assist, feedback HUD e tela inicial.',
    icon: <Sparkles size={14} />,
  },
  {
    id: 'tools',
    label: '2. Ferramentas de Desenho',
    shortDesc: 'Lápis, Borracha, Balde, Conta-Gotas, Formas Geométricas, Simetria e Seleção.',
    icon: <Paintbrush size={14} />,
  },
  {
    id: 'image_conversion',
    label: '3. Imagem → Pixel Art & PDI',
    shortDesc: 'Recorte proporcional sem distorção, remoção de fundo, dithering e extração de paleta.',
    icon: <Crop size={14} />,
  },
  {
    id: 'grid_zoom',
    label: '4. Grade, Alta Resolução & Zoom',
    shortDesc: 'Grades de 16×16 a 1920×1080 células, Zoom Auto-Fit (10% a 6400%) e Expansão W×H.',
    icon: <Grid size={14} />,
  },
  {
    id: 'layers_palette',
    label: '5. Camadas & Círculo Cromático',
    shortDesc: 'Pilha de camadas, opacidade, 14 paletas curadas, Círculo Cromático HSV e harmonias.',
    icon: <Layers size={14} />,
  },
  {
    id: 'animation',
    label: '6. Animação & Onion Skin',
    shortDesc: 'Timeline quadro a quadro, Onion Skinning, tags e geradores de ciclos assistidos.',
    icon: <Film size={14} />,
  },
  {
    id: 'export_files',
    label: '7. Arquivos, PNG & Sprite Sheet',
    shortDesc: 'Formato nativo .pxforge (PC ↔ Mobile), PNG escalonado, GIF e Atlas para Engines.',
    icon: <FolderOpen size={14} />,
  },
  {
    id: 'shortcuts',
    label: '8. Mapa de Atalhos & FAQ',
    shortDesc: 'Tabela visual completa de teclas de atalho no Desktop, gestos Mobile e solução de dúvidas.',
    icon: <Keyboard size={14} />,
  },
];

const SHORTCUT_GROUPS: {
  title: string;
  items: { keys: string[]; action: string; matchIds?: string[] }[];
}[] = [
  {
    title: 'Ferramentas de Pintura & Cor',
    items: [
      { keys: ['B', 'P'], action: 'Lápis Pixel (Bresenham)', matchIds: ['B', 'P'] },
      { keys: ['E'], action: 'Borracha (Transparência)', matchIds: ['E'] },
      { keys: ['G'], action: 'Balde de Tinta (Flood Fill)', matchIds: ['G'] },
      { keys: ['I'], action: 'Conta-Gotas (Canvas + Referência Por Baixo / Do Lado)', matchIds: ['I'] },
      { keys: ['L'], action: 'Linha Reta com Preview', matchIds: ['L'] },
      { keys: ['U'], action: 'Retângulo (Contorno / Cheio)', matchIds: ['U'] },
      { keys: ['O'], action: 'Elipse / Círculo', matchIds: ['O'] },
      { keys: ['M'], action: 'Seleção Retangular', matchIds: ['M'] },
      { keys: ['V'], action: 'Mover Pixels / Seleção', matchIds: ['V'] },
      { keys: ['X'], action: 'Inverter Cor Primária ↔ Secundária', matchIds: ['X'] },
      { keys: ['[', ']'], action: 'Diminuir / Aumentar Pincel (1px..16px, ABNT2 ok)', matchIds: ['[', ']', 'Ctrl+[', 'Ctrl+]'] },
      { keys: ['F'], action: 'Alternar Forma: Contorno ↔ Preenchida', matchIds: ['F'] },
      { keys: ['S'], action: 'Ciclar Simetria (Off → H → V → 4x)', matchIds: ['S'] },
      { keys: ['Shift', 'O'], action: 'Contorno Automático 1px (Auto-Outline, ou Alt+O)', matchIds: ['Shift+O', 'Alt+O'] },
    ],
  },
  {
    title: 'Transformações, Camadas & Referência',
    items: [
      { keys: ['H'], action: 'Espelhar Horizontalmente (Flip H)', matchIds: ['H'] },
      { keys: ['Shift', 'H'], action: 'Espelhar Verticalmente (Flip V)', matchIds: ['Shift+H'] },
      { keys: ['R'], action: 'Rotacionar 90° Horário', matchIds: ['R'] },
      { keys: ['Shift', 'R'], action: 'Rotacionar 90° Anti-Horário', matchIds: ['Shift+R'] },
      { keys: ['Setas'], action: 'Mover Seleção 1px (ou navegar Frames/Camadas)', matchIds: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] },
      { keys: ['Shift', 'Setas'], action: 'Mover Seleção Rápido (4px por passo)', matchIds: ['Shift+ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowUp', 'Shift+ArrowDown'] },
      { keys: ['Shift', 'N'], action: 'Criar Nova Camada em Branco', matchIds: ['Shift+N'] },
      { keys: ['Ctrl', 'J'], action: 'Duplicar Camada Ativa', matchIds: ['Ctrl+J'] },
      { keys: ['Ctrl', 'E'], action: 'Mesclar Camada com a Inferior (Merge Down)', matchIds: ['Ctrl+E'] },
      { keys: ['Alt', 'V'], action: 'Mostrar / Ocultar Camada Ativa', matchIds: ['Alt+V'] },
      { keys: ['Alt', 'L'], action: 'Bloquear / Desbloquear Camada Ativa', matchIds: ['Alt+L'] },
      { keys: ['Alt', 'R'], action: 'Mostrar / Ocultar Imagem de Referência', matchIds: ['Alt+R'] },
      { keys: ['Alt', 'W'], action: 'Alternar Referência (Do Lado → Por Baixo → Ambos)', matchIds: ['Alt+W'] },
      { keys: ['Alt', 'Q'], action: 'Alternar Referência: Pixel Art ↔ Original', matchIds: ['Alt+Q'] },
    ],
  },
  {
    title: 'Zoom, Grade & Layout da Tela (ABNT2)',
    items: [
      { keys: ['+', '-'], action: 'Ampliar / Reduzir Zoom (10% a 6400%)', matchIds: ['+', '=', '-', '_', 'Ctrl++', 'Ctrl+-'] },
      { keys: ['0'], action: 'Zoom Auto-Fit & Centralizar Quadro (ou Ctrl+0)', matchIds: ['0', 'Ctrl+0'] },
      { keys: ['Scroll'], action: 'Zoom Dinâmico com a Roda do Mouse' },
      { keys: ['Shift', 'Scroll'], action: 'Deslocar Quadro Horizontalmente (Pan X)' },
      { keys: ['Espaço', 'Arraste'], action: 'Mover o Quadro Livremente (Pan 2D)' },
      { keys: ['Shift', 'G'], action: 'Mostrar / Ocultar Grade de Pixels (ou # / Ctrl+\')', matchIds: ['Shift+G', '#', "'", "Ctrl+'"] },
      { keys: ['K'], action: 'Ativar / Desativar Onion Skinning', matchIds: ['K'] },
      { keys: ['Tab'], action: 'Recolher / Expandir Painel Lateral (ou Ctrl+\\)', matchIds: ['Tab', 'Ctrl+\\'] },
      { keys: ['Shift', 'T'], action: 'Recolher / Expandir Linha do Tempo (ou ~)', matchIds: ['Shift+T', '`', '~'] },
      { keys: ['Alt', 'T'], action: 'Alternar Tema Escuro ↔ Claro', matchIds: ['Alt+T'] },
      { keys: ['Alt', 'P'], action: 'Alternar Lápis Pixel Perfect (Sem "L" duplos)', matchIds: ['Alt+P'] },
      { keys: ['Alt', 'M'], action: 'Alternar Modo Tilemap 3×3 Contínuo', matchIds: ['Alt+M'] },
      { keys: ['Alt', 'A'], action: 'Desenhar Referência Direto no Quadro', matchIds: ['Alt+A'] },
      { keys: ['Alt', 'Shift', 'A'], action: 'Auto-Desenhar Referência (Animado)', matchIds: ['Alt+Shift+A'] },
    ],
  },
  {
    title: 'Projeto, Seleção & Animação',
    items: [
      { keys: ['Ctrl', 'N'], action: 'Novo Projeto de Pixel Art (Em Branco)', matchIds: ['Ctrl+N'] },
      { keys: ['Ctrl', 'O'], action: 'Central de Arquivos & Exportação', matchIds: ['Ctrl+O'] },
      { keys: ['Ctrl', 'S'], action: 'Salvar Projeto (.pxforge Atômico)', matchIds: ['Ctrl+S'] },
      { keys: ['Ctrl', 'Z'], action: 'Desfazer Última Ação (Undo)', matchIds: ['Ctrl+Z'] },
      { keys: ['Ctrl', 'Y'], action: 'Refazer Ação (ou Ctrl+Shift+Z)', matchIds: ['Ctrl+Y', 'Ctrl+Shift+Z'] },
      { keys: ['Ctrl', 'A'], action: 'Selecionar Todo o Quadro', matchIds: ['Ctrl+A'] },
      { keys: ['Ctrl', 'D'], action: 'Limpar Seleção Ativa (ou Esc)', matchIds: ['Ctrl+D', 'Escape'] },
      { keys: ['Ctrl', 'C / X / V'], action: 'Copiar / Recortar / Colar Seleção', matchIds: ['Ctrl+C', 'Ctrl+X', 'Ctrl+V'] },
      { keys: ['Enter'], action: 'Reproduzir / Pausar Animação', matchIds: ['Enter'] },
      { keys: [',', '.'], action: 'Frame Anterior / Próximo (ou Alt+Setas)', matchIds: [',', '.', 'Alt+ArrowLeft', 'Alt+ArrowRight'] },
      { keys: ['Alt', 'N'], action: 'Adicionar Novo Frame na Timeline', matchIds: ['Alt+N'] },
      { keys: ['Alt', 'D'], action: 'Duplicar Frame Atual', matchIds: ['Alt+D'] },
      { keys: ['F1'], action: 'Abrir Central de Ajuda & Tutoriais (ou ?)', matchIds: ['F1', '?'] },
    ],
  },
];

export const HELP_TOPICS: readonly HelpTopicEntry[] = [
  {
    id: 'topic-modes',
    categoryId: 'overview',
    title: 'Modos de Trabalho (Draw, Animate e Assist) & Feedbacks HUD',
    shortcut: '1 / 2 / 3 / Tab',
    summary:
      'O PixelForge Studio organiza o fluxo criativo em três modos sincronizados que operam sobre o mesmo documento em memória, com notificações visuais em tempo real (Toast HUD) para cada ação.',
    steps: [
      'Pressione [1] ou clique em "Draw" no topo para focar na pintura pixel a pixel, camadas e paleta de cores.',
      'Pressione [2] ou clique em "Animate" para focar na Linha do Tempo (Timeline), duração de frames e Onion Skinning.',
      'Pressione [3] ou clique em "Assist" para destacar o Conversor de Imagem Real para Pixel Art e os Assistentes Inteligentes.',
      'Observe o Toast Flutuante na base do canvas e a pílula da ferramenta ativa no topo do quadro: eles confirmam instantaneamente cada atalho, cor capturada ou alerta de camada bloqueada.',
    ],
    example:
      'Desenhe seu personagem base no modo Draw [1], gere um ciclo de caminhada no modo Assist [3] e ajuste a duração de cada quadro no modo Animate [2].',
    tips: 'Pressione [Tab] a qualquer momento para recolher o Painel Lateral direito e desenhar com o canvas ampliado.',
    tryActionId: 'mode_assist',
    tryActionLabel: 'Abrir Modo Assist [3] →',
  },
  {
    id: 'topic-boot-screen',
    categoryId: 'overview',
    title: 'Tela de Inicialização com Emblema HD Estático e Progresso dos Módulos',
    summary:
      'Na abertura do sistema (Desktop e Mobile), o emblema oficial 32×32 em alta definição do PixelForge Studio é exibido com o checklist e a barra contínua de inicialização dos subsistemas gráficos.',
    steps: [
      'Acompanhe o carregamento dos 4 módulos (Motor Gráfico 2D, Ferramentas & Paletas, Conversor Imagem → Pixel Art e Timeline) ou clique em "Entrar no Estúdio Agora" para acessar imediatamente.',
      'Para rever a tela de apresentação a qualquer momento, clique no emblema "PixelForge Studio" no canto superior esquerdo da barra superior.',
    ],
    example:
      'Ao iniciar um projeto ou clicar em "Novo" (Ctrl+N), o estúdio entrega um quadro 100% limpo e transparente (1 camada e 1 frame cru), pronto para sua arte.',
    tips: 'A renderização é 100% local e determinística, sem depender de conexão com a internet.',
  },
  {
    id: 'topic-pencil-eraser-fill',
    categoryId: 'tools',
    title: 'Lápis Pixel, Borracha, Balde (Flood Fill) e Conta-Gotas Rápido',
    shortcut: 'B / E / G / I (ou Alt+Clique)',
    summary:
      'Ferramentas fundamentais para pintura precisa de pixels na camada e frame ativos, com suporte a cor primária (botão esquerdo), cor secundária (botão direito) e visualização da pegada exata do pincel no cursor.',
    steps: [
      'Lápis Pixel [B]: Clique ou arraste no canvas para desenhar traços contínuos interpolados por Bresenham.',
      'Borracha [E]: Restaura pixels para transparência total (RGBA 0,0,0,0), exibindo cursor tracejado ciano.',
      'Balde de Tinta [G]: Preenche áreas contíguas de mesma cor com algoritmo Flood Fill iterativo.',
      'Conta-Gotas [I] ou [Alt + Clique] (ou segurar e deslizar 1 dedo no celular): Captura a cor exata do pixel sob o cursor — funciona no canvas, na Referência Por Baixo e clicando direto na Referência Do Lado (mesmo em camadas bloqueadas)!',
    ],
    example:
      'Enquanto desenha com o Lápis [B/P], clique direto sobre qualquer pixel da Imagem de Referência ao lado (botão esquerdo = Primária, direito = Secundária) para copiar a cor sem trocar de ferramenta.',
    tips: 'Use as teclas [ e ] (compatível com ABNT2) para diminuir ou aumentar o tamanho do pincel (1px a 16px). Pressione [X] para inverter as cores Primária e Secundária.',
    tryActionId: 'tool_eyedropper_ref',
    tryActionLabel: 'Testar Conta-Gotas [I] →',
  },
  {
    id: 'topic-geometry-symmetry',
    categoryId: 'tools',
    title: 'Formas Geométricas (Linha, Retângulo, Elipse), Simetria e Auto-Outline',
    shortcut: 'L / U / O / F / S',
    summary:
      'Desenha primitivas geométricas com preview não destrutivo em camada temporária antes de confirmar o traço, além de espelhamento bilateral ou quádruplo em tempo real.',
    steps: [
      'Selecione Linha [L], Retângulo [U] ou Elipse [O] na barra esquerda ou pelo teclado.',
      'Pressione [F] (ou clique em "Line / Full" na barra esquerda) para alternar entre formas em contorno ou preenchidas.',
      'Pressione [S] (ou o botão de Simetria na barra esquerda) para alternar entre Simetria Horizontal (SimH), Vertical (SimV) ou Quádrupla (SimHV).',
      'Clique no ícone de Escudo (Auto-Outline) na barra esquerda para gerar contorno automático de 1px ao redor da silhueta com a cor primária.',
    ],
    example:
      'Ative a Simetria Horizontal [S] ao desenhar rostos, armaduras, escudos ou poções para garantir proporção bilateral perfeita na metade do tempo.',
    tips: 'Durante o arraste de uma forma geométrica, pressione [Esc] para cancelar o traço. Use [Shift+O] ou [Alt+O] para gerar Contorno Automático 1px.',
    tryActionId: 'tool_symmetry',
    tryActionLabel: 'Ativar Lápis + Simetria →',
  },
  {
    id: 'topic-selection-move-transform',
    categoryId: 'tools',
    title: 'Seleção Retangular, Mover e Transformações Rápidas (Flip & Rotação)',
    shortcut: 'M / V / H / R / Ctrl+A / Ctrl+D',
    summary:
      'Permite isolar regiões do sprite para copiar, recortar, colar, deslocar com precisão de 1px ou 4px, espelhar (Flip) ou girar 90°.',
    steps: [
      'Escolha Seleção Retangular [M] e arraste sobre a área desejada, ou pressione [Ctrl+A] para selecionar todo o quadro.',
      'Use [Ctrl+C] para copiar, [Ctrl+X] para recortar, [Ctrl+V] para colar e [Ctrl+D] (ou Esc) para limpar a seleção.',
      'Com a ferramenta Mover [V] ou uma seleção ativa, use as Setas do Teclado para mover 1px por vez, ou [Shift + Setas] para mover 4px por vez.',
      'Pressione [H] para Espelhar Horizontalmente, [Shift+H] para Espelhar Verticalmente, [R] para Girar 90° Horário e [Shift+R] para Girar 90° Anti-Horário.',
    ],
    example:
      'Para ajustar a posição da cabeça de um personagem, selecione-a com [M] e pressione a Seta para Baixo uma vez.',
    tips: 'Quando nenhuma seleção está ativa nas outras ferramentas, as Setas Esquerda/Direita navegam pelos frames e Cima/Baixo trocam a camada ativa!',
    tryActionId: 'tool_selection',
    tryActionLabel: 'Ativar Seleção Retangular [M] →',
  },
  {
    id: 'topic-image-crop-conversion',
    categoryId: 'image_conversion',
    title: 'Conversão de Imagem Real para Pixel Art sem Distorção (Recorte Estilo Foto de Perfil)',
    summary:
      'Converte qualquer foto ou imagem real (PNG, JPG, WebP) para as dimensões exatas da grade selecionada, impedindo achatamento ou deformação quando as proporções são diferentes.',
    steps: [
      'No topo do painel lateral direito (card em destaque "Imagem Real → Pixel Art"), clique em "Escolher Imagem Real (PNG / JPG / WebP)...".',
      'Se a proporção da imagem original for diferente da grade (ex.: foto horizontal 1920×1080 para uma grade vertical 40×56), a janela "Enquadramento e Recorte Proporcional" abre automaticamente.',
      'Arraste a moldura azul sobre a imagem original (ou use os botões Esquerda, Centro, Direita, Topo, Base e os sliders de Posição X, Posição Y e Zoom 1.0x a 4.0x) para escolher qual região preservar.',
      'As áreas escuras fora da moldura são descartadas para manter a proporção 1:1 perfeita, enquanto o preview à direita mostra o resultado exato em Pixel Art.',
    ],
    example:
      'Ao importar uma foto Full HD 1920×1080 em uma grade 40×56, o sistema calcula uma janela vertical de 771×1080px. Você posiciona a janela sobre o personagem e obtém um sprite 40×56 sem nenhuma deformação.',
    tips: 'Você pode reabrir o enquadramento a qualquer momento clicando em "Ajustar Enquadramento / Recorte" no painel lateral ou em "Enquadrar" acima da referência.',
  },
  {
    id: 'topic-pdi-presets-bg-removal',
    categoryId: 'image_conversion',
    title: 'Pipeline PDI Avançado: Presets 1-Clique, Remoção de Fundo, Dithering e Extração de Paleta',
    summary:
      'Transforma fotos reais em sprites autênticos de jogos usando amostragem com realce de bordas (Sobel), remoção inteligente de fundo pelas bordas, quantização K-Means++ perceptual e matrizes de dithering.',
    steps: [
      'Escolha um dos 5 Perfis Rápidos em 1 Clique: "Sprite Limpo", "Sem Fundo + Borda", "16-Bit Dither", "8-Bit Retrô" ou "4 Cores GB".',
      'Fundo da Imagem: Use "Recortar Fundo (Bordas)" (Flood-Fill BFS nos 4 cantos que remove o fundo externo preservando cores claras internas como olhos ou armaduras) ou "Chroma-Key Global".',
      'Textura / Dithering e Limite de Cores: Escolha entre 4 e 64 cores com "Sem Dither (Clusters Limpos)", "Atkinson", "Bayer 4×4" ou "Bayer 2×2".',
      'Ative "Limpar Ruído" (remove pixels órfãos isolados), "Contorno 1px" e clique em "Extrair Paleta" para criar uma paleta no estúdio com as cores exatas da imagem convertida!',
    ],
    example:
      'Importe a foto de um personagem em fundo branco, clique no preset "Sem Fundo + Borda" e depois em "+ Camada Editável" para obter o sprite recortado e contornado em 1 segundo.',
    tips: 'Abra a seção "Ajustes Finos (Contraste, Saturação, Nitidez)" para realçar os traços antes da pixelização.',
  },
  {
    id: 'topic-reference-modes',
    categoryId: 'image_conversion',
    title: 'Desenhar Referência Direto no Quadro, Auto-Desenho Animado, 3 Camadas e Paleta #HEX',
    shortcut: 'Alt+A / Alt+Shift+A / Alt+R / Alt+W',
    summary:
      'Além de usar a imagem como guia visual (Do Lado ou Por Baixo), você pode pintar a pixel art automaticamente no quadro em 1 clique, assistir ao Auto-Desenho animado, separar em 3 camadas inteligentes e copiar qualquer código #HEX da paleta da referência.',
    steps: [
      'Paleta da Referência (#HEX): Logo abaixo dos ajustes de PDI, veja todas as cores convertidas com código #RRGGBB e porcentagem. Clique para usar como Cor Primária, botão direito para Secundária ou clique no ícone de cópia para copiar o #HEX.',
      'Desenhar no Quadro [Alt+A]: Escolha o destino (+ Nova Camada, Mesclar na Ativa, Substituir Ativa ou Separar 3 Camadas: Contorno + Cores Base + Sombras & Luzes) e aplique no frame atual ou em todos os frames.',
      'Auto-Desenhar Animado [Alt+Shift+A]: Veja o estúdio pintar automaticamente pixel a pixel (Ordem Artística: Traço → Base → Luzes ou Por Cor), com barra de progresso, "Concluir Agora" e Undo único no Ctrl+Z.',
      'Auto-Desenhar ao Importar: Ative a caixa "Desenhar automaticamente no quadro ao importar" para que toda foto escolhida já seja convertida e desenhada direto no canvas!',
    ],
    example:
      'Importe sua foto, selecione "Separar 3 Camadas", clique em "Auto-Desenhar" e veja Contorno, Base e Sombras serem pintados separadamente — depois ajuste cores clicando nos chips #HEX da referência!',
    tips: 'Com "Ocultar fundo guia" ativado, o estúdio desliga a imagem por baixo após desenhar no quadro para que a Borracha [E] apague normalmente sem mostrar o fundo fantasma atrás.',
    tryActionId: 'sample_ref',
    tryActionLabel: 'Carregar Referência de Exemplo →',
  },
  {
    id: 'topic-grid-high-res',
    categoryId: 'grid_zoom',
    title: 'Grades de Alta Resolução (até 1920×1080), Zoom Auto-Fit e Expansão Dinâmica (W×H)',
    shortcut: '+ / - / 0 / #',
    summary:
      'O sistema separa a resolução lógica da grade (número real de células no buffer) da escala visual de exibição na tela, suportando desde 16×16 até 1920×1080 células.',
    steps: [
      'Para criar um projeto em qualquer resolução (ex.: 40×56, 64×64 ou 1920×1080), clique em "Novo" (Ctrl+N) e escolha um dos 8 presets na grade 4×2 ou digite Largura × Altura.',
      'O sistema calcula automaticamente o Zoom Auto-Fit (de 10% a 1600%) para que toda a grade caiba na janela desde o primeiro instante (ex.: 33% para 1920×1080).',
      'Para expandir ou alterar o tamanho de uma arte já iniciada (ex.: mudar de 50×50 para 75×75), clique no botão "Expandir / W×H" na barra superior do canvas, escolha a âncora (Topo-Esquerda ou Centralizar) e clique em "Aplicar".',
      'Use a roda do mouse (Scroll), [+ / -] ou [Ctrl++ / Ctrl+-] para aproximar até 6400% e segure [Espaço + Arraste] para navegar (Pan) por toda a área.',
    ],
    example:
      'Em uma grade 1920×1080, visualize o quadro completo em 33% de zoom, dê zoom para 800% na região do rosto, edite célula por célula com a grade [#] visível e pressione [0] para voltar à visão geral.',
    tips: 'Por otimização visual (Level-of-Detail), as linhas de grade de 1px ([Shift+G] ou [#]) são exibidas automaticamente quando o zoom é >= 400% (4px por célula).',
    tryActionId: 'toggle_grid',
    tryActionLabel: 'Alternar Grade [Shift+G] →',
  },
  {
    id: 'topic-layers-palettes',
    categoryId: 'layers_palette',
    title: 'Gestão de Camadas (Layers), Desbloqueio Rápido e Operações de Pilha',
    shortcut: 'Shift+N / Ctrl+J / Ctrl+E',
    summary:
      'Organize sua arte em múltiplas camadas independentes com controle de opacidade, visibilidade, bloqueio contra edição acidental e mesclagem.',
    steps: [
      'No painel "Camadas", use [+] (ou Shift+N) para criar camada, Renomear (duplo clique), Duplicar (Ctrl+J), Mesclar para Baixo (Ctrl+E), Mover Ordem, Ocultar (Olho) ou Bloquear (Cadeado).',
      'Se tentar desenhar em uma camada bloqueada ou oculta, o sistema exibe um alerta no Toast HUD e um botão vermelho "Camada Bloqueada (Desbloquear)" no topo do canvas para liberá-la em 1 clique.',
      'Ajuste a Opacidade (0% a 100%) no controle deslizante para criar efeitos de transparência, vidro, sombras ou rascunhos.',
    ],
    example:
      'Crie uma camada separada acima do personagem com opacidade 65% para testar sombras e detalhes sem alterar os pixels da camada base.',
    tips: 'Use as Setas para Cima/Baixo para alternar camadas, [Alt+V] para visibilidade e [Alt+L] para bloquear/desbloquear.',
    tryActionId: 'layers_tab',
    tryActionLabel: 'Abrir Painel de Camadas →',
  },
  {
    id: 'topic-color-wheel-palettes',
    categoryId: 'layers_palette',
    title: 'Círculo Cromático Interativo (HSV), Harmonias em 1 Clique e 14 Paletas Curadas',
    shortcut: 'X / Alt+Clique',
    summary:
      'Escolha entre 14 paletas clássicas de Pixel Art e consoles retrô ou crie qualquer matiz personalizado no Círculo Cromático HSV com sugestões automáticas de harmonia.',
    steps: [
      'No seletor do painel "Paleta de Cores (14)", alterne entre PixelForge Master 16, PICO-8, Sweetie 16, Endesga 32, DawnBringer 16/32, Game Boy DMG, NES Classic, Cyberpunk Neon, Pastel Dreams, Outono Medieval, Oceano Abissal, Inferno Solar e Noir Monocromático.',
      'No "Círculo Cromático & Cor Personalizada", escolha se deseja editar a Cor Primária ou Secundária e arraste diretamente na roda de matiz/saturação.',
      'Ajuste os sliders de largura total de "Brilho / Luz (5% a 100%)" e "Saturação (0% a 100%)" abaixo do círculo ou clique no quadrado da cor para abrir o seletor nativo do sistema.',
      'Clique nos 4 botões de "Harmonias Cromáticas (1 Clique)" (Compl., Anál. -, Anál. +, Luz/Som.) para aplicar cores harmônicas ou clique em "+ Salvar na Paleta".',
    ],
    example:
      'Ao escolher um tom de azul para uma armadura no Círculo Cromático, clique na harmonia "Luz/Som." para obter instantaneamente o tom de sombreamento ideal e salve-o na paleta.',
    tips: 'Você também pode importar e exportar paletas nos formatos padrão .GPL (GIMP/Aseprite), .PAL e .HEX, além de usar "Trocar Cor" e "Reduzir (8)".',
    tryActionId: 'palette_tab',
    tryActionLabel: 'Abrir Paletas & Círculo HSV →',
  },
  {
    id: 'topic-animation-timeline',
    categoryId: 'animation',
    title: 'Animação Frame a Frame, Onion Skinning e Ciclos Assistidos',
    shortcut: 'Enter / K / , / . / Alt+N',
    summary:
      'Crie animações 2D fluidas com controle individual de tempo por quadro (ms), visualização fantasma dos quadros vizinhos (Onion Skin) e geradores procedurais.',
    steps: [
      'Na Linha do Tempo inferior, clique em "+ Novo Frame" (Alt+N) ou "Duplicar" (Alt+D) para adicionar quadros à animação.',
      'Use [,] e [.] (ou Alt + Setas Esquerda/Direita) para navegar quadro a quadro, e [Enter] para dar Play/Pause.',
      'Pressione [K] para ativar o Onion Skinning: o quadro anterior aparece em tom avermelhado e o posterior em tom ciano/esverdeado.',
      'Na aba Assistentes → Animação, gere ciclos prontos (Idle, Walk, Run, Jump, Attack, Hit), crie quadros intermediários (+ In-Between) ou estabilize a linha dos pés.',
    ],
    example:
      'Desenhe seu personagem parado no Frame 1, selecione o template "Walk Cycle (Caminhada)" no Assistente de Animação e clique em "Gerar Ciclo" para criar os 4 quadros de caminhada automaticamente.',
    tips: 'Crie Tags na Timeline (ex.: "idle", "run") para organizar e reproduzir sub-ciclos independentes. Use [Shift+T] para recolher/expandir a Timeline.',
    tryActionId: 'toggle_onion',
    tryActionLabel: 'Ativar Onion Skin [K] →',
  },
  {
    id: 'topic-export-persistence',
    categoryId: 'export_files',
    title: 'Arquivos .pxforge (PC ↔ Mobile), PNG Escalonado, GIF e Sprite Sheets',
    shortcut: 'Ctrl+S / Ctrl+O',
    summary:
      'Salve seu projeto completo com todas as camadas e frames no formato nativo .pxforge (com verificação CRC32) ou exporte arte final para redes sociais e motores de jogos.',
    steps: [
      'Clique em "Arquivos" (Ctrl+O) para abrir a Central de Persistência e Exportação.',
      'Salve em formato nativo (.pxforge) para preservar camadas, frames, tags e paletas, podendo transferir o projeto livremente entre o App Desktop Windows e o App Mobile Android.',
      'Exporte o frame ativo em PNG com escala inteira perfeita (1x, 2x, 4x, 8x) sem borramento.',
      'Exporte GIF Animado, Sequência PNG, arquivo compatível com Aseprite (.aseprite) ou Sprite Sheet (Atlas PNG + JSON para Godot 4, Unity 2D e Unreal Paper2D).',
    ],
    example:
      'Um sprite 32×32 exportado em PNG com escala 8x gera uma imagem nítida de 256×256px pronta para publicar sem perda de nitidez.',
    tips: 'Na aba Assistentes → IA & Sistema, você pode acionar snapshots de Autosave instantâneos e medir a taxa de FPS do motor.',
    tryActionId: 'open_files',
    tryActionLabel: 'Abrir Central de Arquivos [Ctrl+O] →',
  },
  {
    id: 'topic-shortcuts-troubleshooting',
    categoryId: 'shortcuts',
    title: 'Gestos Multi-Toque no Celular & Solução de Problemas Comuns (FAQ)',
    shortcut: 'F1 / ?',
    summary:
      'Guia de gestos táteis do aplicativo Android e respostas rápidas para as dúvidas mais frequentes durante a edição.',
    steps: [
      'No App Mobile (Android): Use o movimento de Pinça com 2 Dedos (abrir/fechar) em qualquer lugar do palco para ampliar ou reduzir o Zoom (15% a 3200%) e mover o quadro simultaneamente.',
      'No App Mobile (Android): Dê um Toque Rápido com 2 Dedos para Desfazer (Undo), Toque Rápido com 3 Dedos para Refazer (Redo), ou Segure 1 Dedo sobre o pixel (Long-Press) para acionar o Conta-Gotas Rápido.',
      'FAQ 1 — "Por que não consigo pintar no quadro?": Verifique se a camada ativa está bloqueada ou oculta. Clique no botão vermelho "Camada Bloqueada (Desbloquear)" que aparece no topo do canvas.',
      'FAQ 2 — "Por que a grade (#) não aparece em um quadro 1920×1080 em zoom baixo?": Por otimização visual (LOD), a grade de 1px aparece automaticamente quando o zoom é >= 400% (aproxime com + ou Scroll).',
    ],
    example:
      'No celular, se você começar a apoiar o 1º dedo e logo em seguida colocar o 2º dedo para fazer pinça de zoom, o sistema cancela automaticamente o ponto inicial para nunca sujar sua arte!',
    tips: 'Consulte abaixo a Tabela Visual Completa de Atalhos de Teclado do Desktop.',
  },
];

const GUIDED_TOUR_STEPS: {
  title: string;
  badge: string;
  description: string;
  actionHint: string;
  highlightArea: string;
  keys: string[];
}[] = [
  {
    title: '1. Barra Superior Compacta e Modos de Trabalho',
    badge: 'Passo 1 de 7',
    description:
      'No topo ficam as ações rápidas de Projeto (Novo, Arquivos, Salvar, Desfazer/Refazer), os 3 modos de fluxo (Draw [1], Animate [2], Assist [3]) e os botões de visualização (Grade [#], Onion Skin [K], Recolher Painéis [Tab] e Ajuda [F1]).',
    actionHint: 'Dica: Passe o mouse sobre qualquer ícone para ver sua explicação e atalho de teclado.',
    highlightArea: 'TopMenuBar (Topo da Tela)',
    keys: ['1', '2', '3', 'Ctrl+N', 'Ctrl+S'],
  },
  {
    title: '2. Ferramentas de Desenho, Geometria e Simetria',
    badge: 'Passo 2 de 7',
    description:
      'Na barra vertical à esquerda estão o Lápis [B], Borracha [E], Conta-Gotas [I], Balde [G], Linha [L], Retângulo [U], Elipse [O], Seleção [M] e Mover [V], além do tamanho do pincel ([ e ]), Simetria [S], Forma Cheia [F] e inversão de cores [X].',
    actionHint: 'Dica: Segure [Alt + Clique] no canvas a qualquer momento para capturar uma cor rapidamente.',
    highlightArea: 'ToolBar (Coluna Esquerda)',
    keys: ['B', 'E', 'G', 'I', 'X', '[ / ]', 'S'],
  },
  {
    title: '3. Quadro de Pixel Art (16×16 até 1920×1080), Feedbacks HUD e Expansão W×H',
    badge: 'Passo 3 de 7',
    description:
      'O Canvas suporta desde micro-sprites 16×16 até grades Full HD 1920×1080 com Zoom Auto-Fit (10% a 6400%), cursor com a pegada real do pincel e Toast HUD flutuante na base confirmando cada ação!',
    actionHint: 'Dica: Segure [Espaço] e arraste com o mouse para mover o quadro (Pan) ou clique em "Expandir / W×H".',
    highlightArea: 'CanvasViewport (Centro)',
    keys: ['+ / -', '0', 'Espaço+Arraste', '#'],
  },
  {
    title: '4. Conversor de Imagem Real → Pixel Art com PDI Avançado',
    badge: 'Passo 4 de 7',
    description:
      'No topo do painel direito, carregue qualquer foto real (PNG/JPG/WebP). Use o Enquadramento Proporcional sem distorção, os 5 Presets de 1 Clique, Remoção de Fundo pelas Bordas, Dithering e "Extrair Paleta"!',
    actionHint: 'Dica: Posicione a referência "Do Lado", "Por Baixo" (mesa de luz) ou aplique como "+ Camada Editável".',
    highlightArea: 'Imagem Real → Pixel Art (Destaque)',
    keys: ['3', 'Ctrl+Z'],
  },
  {
    title: '5. Camadas, 14 Paletas Curadas e Círculo Cromático HSV',
    badge: 'Passo 5 de 7',
    description:
      'Gerencie a pilha de Camadas (opacidade, bloqueio, duplicação e mesclagem) e explore as 14 paletas clássicas ou o Círculo Cromático interativo com sliders de Brilho/Saturação em largura total e 4 Harmonias em 1 clique.',
    actionHint: 'Dica: Pressione [Tab] se quiser recolher o painel lateral e desenhar em tela cheia.',
    highlightArea: 'RightDock (Camadas & Cores)',
    keys: ['Tab', 'Shift+N', 'Ctrl+J', 'Ctrl+E'],
  },
  {
    title: '6. Linha do Tempo (Timeline), Frames e Onion Skinning',
    badge: 'Passo 6 de 7',
    description:
      'Na parte inferior você adiciona, duplica e reordena quadros de animação, ajusta a duração em milissegundos (ms), cria Tags de ciclo e ativa o Onion Skin [K] para enxergar os quadros anterior e seguinte.',
    actionHint: 'Dica: Pressione [Enter] para testar a animação em tempo real ou [,] e [.] para avançar quadro a quadro.',
    highlightArea: 'TimelinePanel (Rodapé)',
    keys: ['Enter', 'K', ',', '.', 'Alt+N'],
  },
  {
    title: '7. Telemetria em Tempo Real e Central de Ajuda (F1)',
    badge: 'Passo 7 de 7',
    description:
      'A barra de status inferior mostra as coordenadas exatas (X, Y) da célula sob o cursor, a memória de histórico Undo/Redo e o botão rápido "F1: Ajuda" para consultar a documentação e o mapa de atalhos quando precisar.',
    actionHint: 'Você concluiu o Tour! Clique em "Concluir Tour" ou abra a Central de Ajuda para explorar os tutoriais.',
    highlightArea: 'StatusBar & Central de Ajuda',
    keys: ['F1', '?'],
  },
];

export const HelpCenterDialog: React.FC = () => {
  const isHelpDialogOpen = useEditorStore((s) => s.isHelpDialogOpen);
  const helpCategoryId = useEditorStore((s) => s.helpCategoryId);
  const isGuidedTourOpen = useEditorStore((s) => s.isGuidedTourOpen);
  const guidedTourStep = useEditorStore((s) => s.guidedTourStep);

  const openHelpDialog = useEditorStore((s) => s.openHelpDialog);
  const closeHelpDialog = useEditorStore((s) => s.closeHelpDialog);
  const startGuidedTour = useEditorStore((s) => s.startGuidedTour);
  const setGuidedTourStep = useEditorStore((s) => s.setGuidedTourStep);
  const closeGuidedTour = useEditorStore((s) => s.closeGuidedTour);
  const setWorkspaceMode = useEditorStore((s) => s.setWorkspaceMode);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const setSymmetryMode = useEditorStore((s) => s.setSymmetryMode);
  const loadSampleReferenceImage = useEditorStore((s) => s.loadSampleReferenceImage);
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const setRightDockTab = useEditorStore((s) => s.setRightDockTab);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);

  const [searchQuery, setSearchQuery] = useState('');
  const [viewAllCategories, setViewAllCategories] = useState(false);
  const [testedCombo, setTestedCombo] = useState<string | null>(null);
  const [practicedTourSteps, setPracticedTourSteps] = useState<number[]>([]);
  const topicsContainerRef = useRef<HTMLDivElement | null>(null);

  const handleTryTopicAction = (actionId?: HelpTopicEntry['tryActionId']) => {
    if (!actionId) return;
    closeHelpDialog();
    switch (actionId) {
      case 'mode_assist':
        setWorkspaceMode('assist');
        break;
      case 'tool_eyedropper_ref':
        setActiveTool('eyedropper');
        break;
      case 'tool_symmetry':
        setActiveTool('pencil');
        setSymmetryMode('horizontal');
        break;
      case 'tool_selection':
        setActiveTool('select_rect');
        break;
      case 'sample_ref':
        setWorkspaceMode('assist');
        loadSampleReferenceImage('portrait', 'both');
        break;
      case 'toggle_grid':
        toggleGrid();
        break;
      case 'layers_tab':
        setWorkspaceMode('draw');
        setRightDockTab('layers');
        break;
      case 'palette_tab':
        setWorkspaceMode('draw');
        setRightDockTab('palettes');
        break;
      case 'toggle_onion':
        setWorkspaceMode('animate');
        toggleOnionSkin();
        break;
      case 'open_files':
        setPersistenceModalOpen(true);
        break;
    }
  };

  const handlePracticeTourStep = (stepIdx: number) => {
    setPracticedTourSteps((prev) => (prev.includes(stepIdx) ? prev : [...prev, stepIdx]));
    switch (stepIdx) {
      case 0:
        setWorkspaceMode('draw');
        break;
      case 1:
        setActiveTool('pencil');
        setSymmetryMode('horizontal');
        break;
      case 2:
        toggleGrid();
        break;
      case 3:
        setWorkspaceMode('assist');
        loadSampleReferenceImage('portrait', 'both');
        break;
      case 4:
        setWorkspaceMode('draw');
        setRightDockTab('palettes');
        break;
      case 5:
        setWorkspaceMode('animate');
        toggleOnionSkin();
        break;
      case 6:
        openHelpDialog('shortcuts');
        break;
    }
  };

  const formatShortcutCombo = (e: React.KeyboardEvent): string | null => {
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey && e.key.length > 0 && !['+', '?', '#', '~', '_'].includes(e.key)) {
      parts.push('Shift');
    }
    const rawKey =
      e.key === ' '
        ? 'Space'
        : e.key.length === 1
          ? e.key.toUpperCase()
          : e.key;
    parts.push(rawKey);
    return parts.join('+');
  };

  const matchedShortcutAction = useMemo(() => {
    if (!testedCombo) return null;
    for (const grp of SHORTCUT_GROUPS) {
      for (const item of grp.items) {
        if (item.matchIds?.some((m) => m.toLowerCase() === testedCombo.toLowerCase())) {
          return { group: grp.title, action: item.action };
        }
      }
    }
    return null;
  }, [testedCombo]);

  // Sempre rola o painel de conteúdo de volta para o topo ao trocar de categoria ou pesquisar
  useEffect(() => {
    if (topicsContainerRef.current && typeof topicsContainerRef.current.scrollTo === 'function') {
      topicsContainerRef.current.scrollTo({ top: 0 });
    }
  }, [helpCategoryId, searchQuery, viewAllCategories, isHelpDialogOpen]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of HELP_CATEGORIES) {
      counts[cat.id] = HELP_TOPICS.filter((t) => t.categoryId === cat.id).length;
    }
    return counts;
  }, []);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length > 0) {
      return HELP_TOPICS.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q) ||
          t.example.toLowerCase().includes(q) ||
          t.tips.toLowerCase().includes(q) ||
          (t.shortcut && t.shortcut.toLowerCase().includes(q)) ||
          t.steps.some((s) => s.toLowerCase().includes(q))
      );
    }
    if (viewAllCategories) {
      return HELP_TOPICS;
    }
    return HELP_TOPICS.filter((t) => t.categoryId === helpCategoryId);
  }, [searchQuery, helpCategoryId, viewAllCategories]);

  const activeCategoryMeta =
    HELP_CATEGORIES.find((c) => c.id === helpCategoryId) ?? HELP_CATEGORIES[0]!;
  const currentTourStep = GUIDED_TOUR_STEPS[guidedTourStep] ?? GUIDED_TOUR_STEPS[0]!;
  const showShortcutCheatSheet =
    viewAllCategories ||
    helpCategoryId === 'shortcuts' ||
    searchQuery.trim().toLowerCase().includes('atalho');

  return (
    <>
      {/* 1. Modal da Central de Ajuda, Tutoriais e Manual do Sistema (F1) */}
      {isHelpDialogOpen && (
        <div
          className="pf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pf-help-center-title"
          data-testid="help-center-dialog"
          onClick={closeHelpDialog}
        >
          <div className="pf-help-modal" onClick={(e) => e.stopPropagation()}>
            {/* Cabeçalho Principal */}
            <div className="pf-modal__header">
              <div className="pf-modal__title-wrap">
                <BookOpen size={17} />
                <div>
                  <h2 id="pf-help-center-title" className="pf-modal__title" style={{ fontSize: '14px' }}>
                    Central de Ajuda, Tutoriais & Manual do PixelForge Studio
                  </h2>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="pf-btn pf-btn--primary"
                  style={{ padding: '5px 12px', fontSize: '11.5px' }}
                  onClick={() => startGuidedTour(0)}
                  data-testid="modal-start-tour-btn"
                >
                  <Compass size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                  Iniciar Tour Guiado Interativo (7 Passos)
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={closeHelpDialog}
                  aria-label="Fechar Central de Ajuda"
                  style={{ padding: '4px 6px' }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Barra de Pesquisa Instantânea + Filtros Rápidos */}
            <div className="pf-help-modal__toolbar">
              <div className="pf-help-search-row">
                <div className="pf-help-search-wrap">
                  <Search
                    size={14}
                    style={{
                      position: 'absolute',
                      left: '11px',
                      color: 'var(--pf-text-muted)',
                      pointerEvents: 'none',
                    }}
                  />
                  <input
                    type="text"
                    className="pf-input"
                    style={{ width: '100%', paddingLeft: '34px', paddingRight: '70px', height: '32px', fontSize: '12px' }}
                    placeholder="Pesquisar ferramentas, atalhos, conversão 1920×1080 → 40×56, círculo cromático, pinça, animação..."
                    aria-label="Pesquisar funcionalidades, ferramentas ou atalhos"
                    data-testid="help-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="pf-mini-btn"
                      style={{ position: 'absolute', right: '6px', padding: '2px 6px' }}
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpar pesquisa de ajuda"
                    >
                      <X size={12} />
                      <span>Limpar</span>
                    </button>
                  )}
                </div>

                <span className="pf-badge pf-badge--ok" style={{ flexShrink: 0, padding: '4px 10px', fontSize: '10.5px' }}>
                  {filteredTopics.length} {filteredTopics.length === 1 ? 'tópico visível' : 'tópicos visíveis'}
                </span>
              </div>

              <div className="pf-help-quick-tags">
                <span style={{ fontSize: '10.5px', color: 'var(--pf-text-muted)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <ListFilter size={11} />
                  <span>Acesso Rápido:</span>
                </span>
                <button
                  type="button"
                  className={`pf-mini-btn ${viewAllCategories && !searchQuery ? 'pf-mini-btn--active' : ''}`}
                  onClick={() => {
                    setSearchQuery('');
                    setViewAllCategories(true);
                  }}
                >
                  <span>Manual Completo ({HELP_TOPICS.length} Tópicos)</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${!viewAllCategories && !searchQuery && helpCategoryId === 'image_conversion' ? 'pf-mini-btn--active' : ''}`}
                  onClick={() => {
                    setSearchQuery('');
                    setViewAllCategories(false);
                    openHelpDialog('image_conversion');
                  }}
                >
                  <span>Imagem Real → Pixel Art</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${!viewAllCategories && !searchQuery && helpCategoryId === 'layers_palette' ? 'pf-mini-btn--active' : ''}`}
                  onClick={() => {
                    setSearchQuery('');
                    setViewAllCategories(false);
                    openHelpDialog('layers_palette');
                  }}
                >
                  <span>Círculo Cromático & Paletas</span>
                </button>
                <button
                  type="button"
                  className={`pf-mini-btn ${!viewAllCategories && !searchQuery && helpCategoryId === 'shortcuts' ? 'pf-mini-btn--active' : ''}`}
                  onClick={() => {
                    setSearchQuery('');
                    setViewAllCategories(false);
                    openHelpDialog('shortcuts');
                  }}
                >
                  <span>Mapa de Atalhos & Gestos</span>
                </button>
              </div>
            </div>

            {/* Corpo Principal com Duas Colunas Independentes e Rolagem 100% Garantida */}
            <div className="pf-help-layout">
              {/* Menu Lateral de Categorias */}
              <nav className="pf-help-sidebar" aria-label="Categorias da Central de Ajuda">
                <button
                  type="button"
                  className={`pf-help-nav-btn ${viewAllCategories && searchQuery.trim().length === 0 ? 'pf-help-nav-btn--active' : ''}`}
                  onClick={() => {
                    setSearchQuery('');
                    setViewAllCategories(true);
                  }}
                  data-testid="help-category-tab-all"
                >
                  <span className="pf-help-nav-btn__left">
                    <span className="pf-help-nav-btn__icon">
                      <BookOpen size={13} />
                    </span>
                    <span>Ver Todos os Tópicos</span>
                  </span>
                  <span className="pf-help-nav-btn__count">{HELP_TOPICS.length}</span>
                </button>

                <div
                  style={{
                    height: '1px',
                    backgroundColor: 'var(--pf-border)',
                    margin: '3px 4px',
                    flexShrink: 0,
                  }}
                />

                {HELP_CATEGORIES.map((cat) => {
                  const active =
                    !viewAllCategories &&
                    searchQuery.trim().length === 0 &&
                    helpCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`pf-help-nav-btn ${active ? 'pf-help-nav-btn--active' : ''}`}
                      onClick={() => {
                        setSearchQuery('');
                        setViewAllCategories(false);
                        openHelpDialog(cat.id);
                      }}
                      data-testid={`help-category-tab-${cat.id}`}
                    >
                      <span className="pf-help-nav-btn__left">
                        <span className="pf-help-nav-btn__icon">{cat.icon}</span>
                        <span>{cat.label}</span>
                      </span>
                      <span className="pf-help-nav-btn__count">{categoryCounts[cat.id] ?? 0}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Painel Direito Rolável com os Tópicos e Tabela Visual de Atalhos */}
              <div
                ref={topicsContainerRef}
                className="pf-help-content"
                data-testid="help-topics-container"
              >
                {/* Banner de Cabeçalho da Categoria Atual */}
                <div className="pf-help-category-banner">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        fontSize: '13.5px',
                        fontWeight: 700,
                        color: 'var(--pf-accent)',
                      }}
                    >
                      {searchQuery.trim() ? (
                        <>
                          <Search size={15} />
                          <span>Resultados da Pesquisa para "{searchQuery}"</span>
                        </>
                      ) : viewAllCategories ? (
                        <>
                          <BookOpen size={15} />
                          <span>Manual Completo do PixelForge Studio ({HELP_TOPICS.length} Tópicos)</span>
                        </>
                      ) : (
                        <>
                          {activeCategoryMeta.icon}
                          <span>{activeCategoryMeta.label}</span>
                        </>
                      )}
                    </div>
                    <span style={{ fontSize: '11.5px', color: 'var(--pf-text-secondary)' }}>
                      {searchQuery.trim()
                        ? `Exibindo ${filteredTopics.length} tópico(s) correspondente(s) em toda a documentação.`
                        : viewAllCategories
                          ? 'Role para baixo para ler todos os capítulos, exemplos práticos e a tabela visual de atalhos.'
                          : activeCategoryMeta.shortDesc}
                    </span>
                  </div>

                  {!viewAllCategories && !searchQuery.trim() && (
                    <button
                      type="button"
                      className="pf-mini-btn"
                      onClick={() => setViewAllCategories(true)}
                      style={{ flexShrink: 0, padding: '5px 10px' }}
                    >
                      <span>Ver Manual Inteiro ({HELP_TOPICS.length})</span>
                    </button>
                  )}
                </div>

                {/* Lista de Tópicos Detalhados */}
                {filteredTopics.length === 0 ? (
                  <div
                    style={{
                      padding: '32px 20px',
                      textAlign: 'center',
                      backgroundColor: 'var(--pf-bg-panel)',
                      border: '1px dashed var(--pf-border-strong)',
                      borderRadius: '10px',
                      color: 'var(--pf-text-secondary)',
                      fontSize: '12.5px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <HelpCircle size={24} style={{ color: 'var(--pf-accent)' }} />
                    <div>
                      Nenhum tópico encontrado para <strong>"{searchQuery}"</strong>.
                    </div>
                    <button
                      type="button"
                      className="pf-btn pf-btn--ghost"
                      onClick={() => {
                        setSearchQuery('');
                        setViewAllCategories(true);
                      }}
                    >
                      Mostrar Todos os {HELP_TOPICS.length} Tópicos do Manual
                    </button>
                  </div>
                ) : (
                  filteredTopics.map((topic, topicIdx) => {
                    const catObj = HELP_CATEGORIES.find((c) => c.id === topic.categoryId);
                    return (
                      <article key={topic.id} className="pf-help-topic-card">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span
                              className="pf-badge pf-badge--warn"
                              style={{ fontFamily: 'JetBrains Mono, Consolas, monospace' }}
                            >
                              #{topicIdx + 1}
                            </span>
                            <h3 style={{ margin: 0, fontSize: '13.5px', color: 'var(--pf-accent)' }}>
                              {topic.title}
                            </h3>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {catObj && (viewAllCategories || searchQuery.trim().length > 0) && (
                              <span
                                className="pf-badge"
                                style={{
                                  backgroundColor: 'var(--pf-bg-elevated)',
                                  border: '1px solid var(--pf-border)',
                                  color: 'var(--pf-text-secondary)',
                                }}
                              >
                                {catObj.label}
                              </span>
                            )}
                            {topic.shortcut && (
                              <span className="pf-badge pf-badge--ok">Atalho: {topic.shortcut}</span>
                            )}
                          </div>
                        </div>

                        <p
                          style={{
                            margin: 0,
                            fontSize: '12px',
                            color: 'var(--pf-text-primary)',
                            lineHeight: 1.5,
                          }}
                        >
                          {topic.summary}
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                              color: 'var(--pf-text-secondary)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <CheckCircle2 size={12} style={{ color: 'var(--pf-accent)' }} />
                            <span>Passo a Passo ({topic.steps.length} etapas):</span>
                          </div>
                          <ol className="pf-help-steps-list">
                            {topic.steps.map((step, idx) => (
                              <li key={idx} className="pf-help-step-item">
                                <span className="pf-help-step-num">{idx + 1}</span>
                                <span style={{ flex: 1 }}>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div className="pf-help-callouts-grid">
                          <div className="pf-help-callout pf-help-callout--example">
                            <div
                              style={{
                                fontWeight: 700,
                                color: 'var(--pf-cyan)',
                                marginBottom: '3px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <Sparkles size={12} />
                              <span>Exemplo Prático</span>
                            </div>
                            <div>{topic.example}</div>
                          </div>

                          <div className="pf-help-callout pf-help-callout--tip">
                            <div
                              style={{
                                fontWeight: 700,
                                color: 'var(--pf-accent)',
                                marginBottom: '3px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <Lightbulb size={12} />
                              <span>Dica de Estúdio</span>
                            </div>
                            <div>{topic.tips}</div>
                          </div>
                        </div>

                        {topic.tryActionId && topic.tryActionLabel && (
                          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                            <button
                              type="button"
                              className="pf-mini-btn pf-mini-btn--active"
                              data-testid={`help-try-action-${topic.id}`}
                              onClick={() => handleTryTopicAction(topic.tryActionId)}
                              style={{ padding: '5px 11px', fontSize: '11px', fontWeight: 700 }}
                            >
                              <Play size={11} />
                              <span>{topic.tryActionLabel}</span>
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}

                {/* Tabela Visual Completa de Atalhos de Teclado + Detector Interativo Ao Vivo */}
                {showShortcutCheatSheet && (
                  <section
                    className="pf-help-topic-card"
                    aria-label="Tabela Visual de Atalhos de Teclado"
                    style={{ borderColor: 'var(--pf-accent)' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Keyboard size={16} style={{ color: 'var(--pf-accent)' }} />
                        <h3 style={{ margin: 0, fontSize: '13.5px', color: 'var(--pf-accent)' }}>
                          Mapa Visual Completo de Atalhos de Teclado (Desktop • ABNT2)
                        </h3>
                      </div>
                      <span className="pf-badge pf-badge--ok">Testador Interativo Ao Vivo</span>
                    </div>

                    {/* Laboratório Interativo de Teclas */}
                    <div
                      tabIndex={0}
                      role="textbox"
                      aria-label="Testador interativo de atalhos de teclado"
                      data-testid="shortcut-live-tester"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') return;
                        e.preventDefault();
                        e.stopPropagation();
                        const combo = formatShortcutCombo(e);
                        if (combo) setTestedCombo(combo);
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--pf-bg-panel-header)',
                        border: '1px dashed var(--pf-accent)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                        cursor: 'pointer',
                        outline: 'none',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--pf-text-primary)' }}>
                          Clique aqui e pressione qualquer tecla ou atalho para testar:
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
                          {testedCombo ? (
                            matchedShortcutAction ? (
                              <>
                                Atalho <kbd className="pf-help-kbd">{testedCombo}</kbd> →{' '}
                                <strong style={{ color: 'var(--pf-success)' }}>
                                  {matchedShortcutAction.action}
                                </strong>{' '}
                                ({matchedShortcutAction.group})
                              </>
                            ) : (
                              <>
                                Tecla detectada: <kbd className="pf-help-kbd">{testedCombo}</kbd> — não atribuída a um atalho fixo.
                              </>
                            )
                          ) : (
                            'Ex.: B, P, I, Shift+G (Grade), Shift+T (Timeline), Shift+O (Outline), Alt+R (Referência), Ctrl+Z...'
                          )}
                        </span>
                      </div>
                      {testedCombo && (
                        <button
                          type="button"
                          className="pf-mini-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTestedCombo(null);
                          }}
                        >
                          Limpar
                        </button>
                      )}
                    </div>

                    <div className="pf-help-shortcuts-grid">
                      {SHORTCUT_GROUPS.map((group) => (
                        <div key={group.title} className="pf-help-shortcut-group">
                          <strong
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--pf-accent)',
                              paddingBottom: '4px',
                              borderBottom: '1px solid var(--pf-border)',
                            }}
                          >
                            {group.title}
                          </strong>
                          {group.items.map((item, idx) => {
                            const isMatched =
                              Boolean(testedCombo) &&
                              Boolean(
                                item.matchIds?.some(
                                  (m) => m.toLowerCase() === testedCombo?.toLowerCase()
                                )
                              );
                            return (
                              <div
                                key={idx}
                                className="pf-help-shortcut-row"
                                style={
                                  isMatched
                                    ? {
                                        backgroundColor: 'var(--pf-accent-soft)',
                                        borderRadius: '5px',
                                        padding: '3px 6px',
                                        border: '1px solid var(--pf-accent)',
                                      }
                                    : undefined
                                }
                              >
                                <span style={{ color: 'var(--pf-text-primary)', fontSize: '11px' }}>
                                  {item.action}
                                </span>
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    flexShrink: 0,
                                  }}
                                >
                                  {item.keys.map((k, kIdx) => (
                                    <React.Fragment key={k}>
                                      {kIdx > 0 && (
                                        <span style={{ color: 'var(--pf-text-muted)', fontSize: '10px' }}>
                                          +
                                        </span>
                                      )}
                                      <kbd className="pf-help-kbd">{k}</kbd>
                                    </React.Fragment>
                                  ))}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </div>

            {/* Rodapé Fixo */}
            <div
              className="pf-modal__footer"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '10px 16px',
                margin: 0,
                backgroundColor: 'var(--pf-bg-panel-header)',
                borderTop: '1px solid var(--pf-border)',
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: '11.5px', color: 'var(--pf-text-secondary)' }}>
                Pressione <kbd className="pf-help-kbd">F1</kbd> ou <kbd className="pf-help-kbd">?</kbd> a qualquer momento para abrir esta central, ou clique nos ícones <kbd className="pf-help-kbd">?</kbd> de cada painel.
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="pf-btn pf-btn--ghost"
                  onClick={() => startGuidedTour(0)}
                >
                  <Compass size={13} style={{ marginRight: 5 }} />
                  Tour Passo a Passo
                </button>
                <button
                  type="button"
                  className="pf-btn pf-btn--primary"
                  onClick={closeHelpDialog}
                >
                  Entendi, Voltar ao Estúdio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Tour Guiado Interativo Passo a Passo sobre a Interface */}
      {isGuidedTourOpen && (
        <div
          role="region"
          aria-label="Tour Guiado Interativo do PixelForge Studio"
          data-testid="guided-tour-overlay"
          style={{
            position: 'fixed',
            bottom: '38px',
            right: '24px',
            width: '440px',
            maxWidth: '94vw',
            zIndex: 1200,
            backgroundColor: 'var(--pf-bg-panel)',
            border: '2px solid var(--pf-accent)',
            borderRadius: '12px',
            boxShadow: '0 16px 42px rgba(0, 0, 0, 0.75)',
            padding: '15px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11.5px',
                fontWeight: 700,
                color: 'var(--pf-accent)',
              }}
            >
              <Compass size={15} />
              <span>{currentTourStep.badge}</span>
              <span className="pf-badge pf-badge--ok">{currentTourStep.highlightArea}</span>
            </span>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={closeGuidedTour}
              aria-label="Encerrar Tour Guiado"
              data-testid="close-guided-tour-btn"
            >
              <X size={13} />
            </button>
          </div>

          {/* Barra de Progresso Visual e Seletor Direto dos 7 Passos */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
            {GUIDED_TOUR_STEPS.map((st, idx) => {
              const isCurrent = idx === guidedTourStep;
              const isDone = idx < guidedTourStep;
              return (
                <button
                  key={st.badge}
                  type="button"
                  onClick={() => setGuidedTourStep(idx)}
                  title={`Ir para ${st.title}`}
                  style={{
                    height: '6px',
                    borderRadius: '999px',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    backgroundColor: isCurrent
                      ? 'var(--pf-accent)'
                      : isDone
                        ? 'var(--pf-success)'
                        : 'var(--pf-border-strong)',
                  }}
                />
              );
            })}
          </div>

          <h3 style={{ margin: 0, fontSize: '14px', color: 'var(--pf-text-primary)' }}>
            {currentTourStep.title}
          </h3>

          <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--pf-text-primary)', lineHeight: 1.5 }}>
            {currentTourStep.description}
          </p>

          {/* Teclas de Atalho Relacionadas a Este Passo */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
            <span style={{ fontSize: '10px', color: 'var(--pf-text-muted)', fontWeight: 600 }}>
              Atalhos desta área:
            </span>
            {currentTourStep.keys.map((k) => (
              <kbd key={k} className="pf-help-kbd">
                {k}
              </kbd>
            ))}
          </div>

          <div
            style={{
              padding: '8px 10px',
              borderRadius: '7px',
              backgroundColor: 'var(--pf-accent-soft)',
              border: '1px solid var(--pf-accent)',
              fontSize: '11px',
              color: 'var(--pf-text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span>{currentTourStep.actionHint}</span>
            <button
              type="button"
              className="pf-mini-btn pf-mini-btn--active"
              data-testid="tour-try-step-btn"
              onClick={() => handlePracticeTourStep(guidedTourStep)}
              style={{ flexShrink: 0, padding: '4px 9px', fontWeight: 700 }}
            >
              <Play size={11} />
              <span>
                {practicedTourSteps.includes(guidedTourStep) ? 'Praticado ✓' : 'Praticar Agora'}
              </span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
            <button
              type="button"
              className="pf-mini-btn"
              onClick={() => openHelpDialog('overview')}
              title="Abrir documentação detalhada na Central de Ajuda"
            >
              <HelpCircle size={12} />
              <span>Ver Manual Completo</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="pf-btn pf-btn--ghost"
                style={{ padding: '4px 9px', fontSize: '11px' }}
                disabled={guidedTourStep === 0}
                onClick={() => setGuidedTourStep(guidedTourStep - 1)}
                aria-label="Passo anterior do tour"
              >
                <ChevronLeft size={13} />
                <span>Anterior</span>
              </button>

              {guidedTourStep < GUIDED_TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  className="pf-btn pf-btn--primary"
                  style={{ padding: '4px 11px', fontSize: '11px' }}
                  onClick={() => setGuidedTourStep(guidedTourStep + 1)}
                  aria-label="Próximo passo do tour"
                  data-testid="next-guided-tour-step-btn"
                >
                  <span>Próximo</span>
                  <ChevronRight size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  className="pf-btn pf-btn--primary"
                  style={{ padding: '4px 11px', fontSize: '11px' }}
                  onClick={closeGuidedTour}
                  aria-label="Concluir Tour Guiado"
                  data-testid="finish-guided-tour-btn"
                >
                  <span>Concluir Tour</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
