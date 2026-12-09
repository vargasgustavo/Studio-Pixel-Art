import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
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
  Paintbrush,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../../hooks/useI18n';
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
    | 'tool_text'
    | 'tool_gradient'
    | 'sample_ref'
    | 'toggle_grid'
    | 'open_tilemap_editor'
    | 'layers_tab'
    | 'palette_tab'
    | 'toggle_onion'
    | 'open_files'
    | 'open_history_panel';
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
    shortDesc: 'Modos Desenhar, Animar e Foto → Pixel, Modo Canhoto, feedback HUD e tela inicial.',
    icon: <Sparkles size={14} />,
  },
  {
    id: 'tools',
    label: '2. Ferramentas & Acabamento',
    shortDesc: 'Lápis, Shading/Dither, Gradiente, Curva, Polígono, Texto Pixel, Laço, Varinha, RotSprite, Filtros e Cleaner.',
    icon: <Paintbrush size={14} />,
  },
  {
    id: 'image_conversion',
    label: '3. Imagem → Pixel Art & PDI',
    shortDesc: 'Recorte proporcional, remoção de fundo, Auto-Desenho animado, 3 Camadas e Paleta #HEX.',
    icon: <Crop size={14} />,
  },
  {
    id: 'grid_zoom',
    label: '4. Grade, Iso 2:1 & Tilemap',
    shortDesc: 'Grades até 1920×1080, Grade Isométrica 2:1, Tilemap 3×3, Editor de Mapas, Histórico Visual e Antes/Depois.',
    icon: <Grid size={14} />,
  },
  {
    id: 'layers_palette',
    label: '5. Camadas, Clipping & Paleta Viva',
    shortDesc: 'Alpha Lock, Clipping Mask, Pastas, Linked Cels, 20 Paletas, Paleta Viva, Skins HSL e Rampas.',
    icon: <Layers size={14} />,
  },
  {
    id: 'animation',
    label: '6. Animação, Áudio & Luz 2D',
    shortDesc: 'Timeline, Onion Skin, Tweening/Partículas, Áudio Waveform, Preview Cenário/CRT e Normal Map com Luz 2D.',
    icon: <Film size={14} />,
  },
  {
    id: 'export_files',
    label: '7. Game Dev, Galeria & Backup',
    shortDesc: 'Pacote Game Dev 1-Clique, Auto-Trim, GIF/Timelapse, .pxforge, Galeria Visual e Backup .pxbackup PC ↔ Celular.',
    icon: <FolderOpen size={14} />,
  },
  {
    id: 'shortcuts',
    label: '8. Mapa de Atalhos & FAQ',
    shortDesc: 'Tabela visual completa de teclas ABNT2 no Desktop, gestos Mobile, Barra de Polegar e FAQ.',
    icon: <Keyboard size={14} />,
  },
];

const SHORTCUT_GROUPS: {
  title: string;
  items: { keys: string[]; action: string; matchIds?: string[] }[];
}[] = [
  {
    title: 'Ferramentas de Pintura, Vetor & Seleção',
    items: [
      { keys: ['B', 'P'], action: 'Lápis Pixel (Normal, Luz/Sombra, Dither, Carimbo)', matchIds: ['B', 'P'] },
      { keys: ['E'], action: 'Borracha (Transparência)', matchIds: ['E'] },
      { keys: ['G'], action: 'Balde de Tinta (Flood Fill com Tolerância 0–64)', matchIds: ['G'] },
      { keys: ['D'], action: 'Gradiente Pixel Art (Linear/Radial + Dither Bayer)', matchIds: ['D'] },
      { keys: ['I'], action: 'Conta-Gotas (Canvas + Referência Por Baixo / Do Lado)', matchIds: ['I'] },
      { keys: ['L'], action: 'Linha Reta com Preview', matchIds: ['L'] },
      { keys: ['C'], action: 'Curva Bézier / Arco Pixelado (-100%..+100%)', matchIds: ['C'] },
      { keys: ['U'], action: 'Retângulo (Contorno / Cheio)', matchIds: ['U'] },
      { keys: ['O'], action: 'Elipse / Círculo', matchIds: ['O'] },
      { keys: ['Y'], action: 'Polígono Livre (Contorno / Preenchido)', matchIds: ['Y'] },
      { keys: ['T'], action: 'Texto Pixel Art (Fontes Bitmap 3×5 e 5×7 + Borda/Sombra)', matchIds: ['T'] },
      { keys: ['M'], action: 'Seleção Retangular', matchIds: ['M'] },
      { keys: ['Q'], action: 'Laço Livre (Seleção Irregular Poligonal)', matchIds: ['Q'] },
      { keys: ['W'], action: 'Varinha Mágica (Região Conectada + Tolerância)', matchIds: ['W'] },
      { keys: ['V'], action: 'Mover Pixels / Seleção', matchIds: ['V'] },
      { keys: ['X'], action: 'Inverter Cor Primária ↔ Secundária', matchIds: ['X'] },
      { keys: ['[', ']'], action: 'Diminuir / Aumentar Pincel (1px..16px, ABNT2 ok)', matchIds: ['[', ']', 'Ctrl+[', 'Ctrl+]'] },
      { keys: ['F'], action: 'Alternar Forma: Contorno ↔ Preenchida', matchIds: ['F'] },
      { keys: ['S'], action: 'Ciclar Simetria (Off → H → V → HV → Radial 4× → Radial 8×)', matchIds: ['S'] },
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
      { keys: ['Alt', 'I'], action: 'Ativar / Desativar Grade Isométrica (2:1)', matchIds: ['Alt+I'] },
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
      { keys: ['Ctrl', 'Shift', 'I'], action: 'Inverter Seleção Ativa', matchIds: ['Ctrl+Shift+I'] },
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
    title: 'Modos de Trabalho (Desenhar, Animar e Foto → Pixel), Modo Canhoto & Feedbacks HUD',
    shortcut: '1 / 2 / 3 / Tab',
    summary:
      'O Studio Pixel Art organiza o fluxo criativo em três modos sincronizados sobre o mesmo documento, com layout limpo, menu Visualizar ▾, Modo Canhoto (espelhar barra) e notificações visuais em tempo real (Toast HUD).',
    steps: [
      'Pressione [1] ou clique em "Desenhar" no topo para focar no quadro, cores e camadas com a Linha do Tempo recolhida para maximizar a área de pintura.',
      'Pressione [2] ou clique em "Animar" para expandir automaticamente a Linha do Tempo (Timeline), duração de frames, áudio waveform e Onion Skinning.',
      'Pressione [3] ou clique em "Foto → Pixel" para abrir o Conversor de Imagem Real para Pixel Art e os Assistentes Inteligentes.',
      'No menu "Visualizar ▾" no topo, ative Grade Isométrica 2:1, Tilemap 3×3, Editor de Mapa de Tiles, Histórico Visual & Antes/Depois ou "Modo Canhoto" (move a barra de ferramentas para o lado direito).',
    ],
    example:
      'Desenhe no modo Desenhar [1], converta uma foto em Foto → Pixel [3] e ajuste os quadros e áudio no modo Animar [2].',
    tips: 'Pressione [Tab] para recolher o Painel Lateral direito e [Alt+T] para alternar entre Tema Escuro e Tema Claro.',
    tryActionId: 'mode_assist',
    tryActionLabel: 'Abrir Modo Foto → Pixel [3] →',
  },
  {
    id: 'topic-boot-screen',
    categoryId: 'overview',
    title: 'Tela de Inicialização HD, Boas-Vindas e Experiência 100% Local-First',
    summary:
      'Na abertura do Studio Pixel Art (Desktop e Mobile), o emblema oficial HD em alta definição acompanha a inicialização instantânea dos módulos gráficos locais, sem exigir internet.',
    steps: [
      'Acompanhe o carregamento dos módulos ou clique em "Entrar no Estúdio Agora" para começar imediatamente.',
      'Para rever a abertura a qualquer momento, clique no emblema "Studio Pixel Art" no canto superior esquerdo.',
      'No canvas em branco, use a barra de boas-vindas com atalhos rápidos para Novo Projeto, Importar Foto ou abrir o Tour Guiado.',
    ],
    example:
      'Ao clicar em "Novo" (Ctrl+N), o estúdio entrega um quadro 100% limpo e transparente pronto para desenhar.',
    tips: 'Todos os motores (PDI, RotSprite, Normal Map, GIF, Spritesheet e Backup .pxbackup) rodam localmente com privacidade total.',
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
    id: 'topic-pro-brushes-gradient-text-lasso',
    categoryId: 'tools',
    title: 'Pincéis Pro (Shading, Dither, Carimbo), Gradiente, Curva, Polígono, Texto Pixel & Laço',
    shortcut: 'D / C / Y / T / Q / W / Alt+P',
    summary:
      'Conjunto completo de ferramentas profissionais de Pixel Art: tinta inteligente de luz/sombra, dithering Bayer, pincel carimbo, gradientes pixelados, curvas Bézier, polígonos, fontes bitmap 3×5/5×7, laço livre e varinha mágica.',
    steps: [
      'Modos de Tinta & Carimbo (Barra Esquerda): troque entre Normal, Luz +, Sombra - (Shading Brush com Hue-Shifting), Dither 25%/50%/75%, ative Pixel Perfect [Alt+P] ou clique em "Carimbo" para transformar qualquer seleção em pincel personalizado.',
      'Gradiente [D] & Curva Bézier [C]: arraste com preview ao vivo para preencher gradientes Lineares/Radiais (com Dither Bayer 4×4 ou sólido) e arcos Bézier com curvatura ajustável (-100% a +100%).',
      'Polígono Livre [Y] & Texto Pixel Art [T]: desenhe polígonos irregulares (contorno ou preenchido) e carimbe textos nítidos com fontes bitmap 3×5 ou 5×7 (com Contorno 1px e Sombra opcionais).',
      'Laço Livre [Q], Varinha Mágica [W] & Inverter Seleção [Ctrl+Shift+I]: selecione contornos irregulares a mão livre ou áreas conectadas (com tolerância 0–64 no Balde/Varinha) e inverta a seleção quando quiser editar o exterior.',
    ],
    example:
      'Use Texto [T] com fonte 5×7 + Borda para criar títulos retrô ("START", "HP 99"), ou Gradiente [D] com Dither Bayer para céus de 16-bit.',
    tips: 'A Simetria [S] agora também inclui Radial 4× e Radial 8× (Mandala) com eixo de simetria arrastável/customizável!',
    tryActionId: 'tool_text',
    tryActionLabel: 'Testar Texto Pixel [T] →',
  },
  {
    id: 'topic-rotsprite-filters-cleaner',
    categoryId: 'tools',
    title: 'RotSprite Livre (-180°..+180°), Escala, Filtros Rápidos & Limpeza de Órfãos/Jaggies',
    summary:
      'No painel Assistentes → Criação ("RotSprite, Filtros & Limpeza Pro"), gire e redimensione sprites sem borrar pixels, aplique efeitos de acabamento em 1 clique e limpe serrilhados automaticamente.',
    steps: [
      'Rotação RotSprite (-180° a +180°): usa upscale EPX 4× + rotação precisa + downsample centralizado para girar espadas, braços e itens mantendo as bordas nítidas.',
      'Redimensionar Seleção/Camada (25% a 300%): aumenta ou reduz a região selecionada via Nearest-Neighbor puro.',
      'Filtros Rápidos em 1 Clique: aplique Sombra Projetada (Drop Shadow), Brilho Externo (Glow com a Cor Primária) ou Borda Dupla estilo Sticker (Primária + Secundária).',
      'Limpar Pixels Órfãos & Serrilhados: remove pixels soltos isolados e suaviza cantos duplos em "L" (jaggies) automaticamente, preservando blocos sólidos 2×2.',
    ],
    example:
      'Selecione uma espada com Laço [Q], gire +30° com RotSprite e aplique o filtro "Borda 2×" para gerar um ícone de inventário pronto para RPG!',
    tips: 'Todas as operações de RotSprite, Escala, Filtros e Limpeza possuem Undo instantâneo no Ctrl+Z.',
    tryActionId: 'tool_gradient',
    tryActionLabel: 'Testar Gradiente [D] →',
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
    id: 'topic-iso-tilemap-history',
    categoryId: 'grid_zoom',
    title: 'Grade Isométrica 2:1, Tilemap 3×3, Editor de Mapas & Histórico Visual Antes/Depois',
    shortcut: 'Alt+I / Alt+M',
    summary:
      'Recursos avançados de cenário e controle de revisão acessíveis pelo menu "Visualizar ▾" no topo do estúdio.',
    steps: [
      'Grade Isométrica (2:1) [Alt+I]: sobrepõe linhas diagonais 2:1 perfeitas para desenhar blocos, casas e cenários de RPG tático.',
      'Modo Tilemap 3×3 [Alt+M]: replica seu quadro em grade 3×3 em tempo real para conferir emendas de texturas contínuas (grama, água, tijolos).',
      'Editor de Mapa de Tiles (Tilemap Painter): abra em Visualizar ▾ para pintar um mapa de fase completo usando os frames do seu projeto como tiles e gerar o mapa como novo documento.',
      'Histórico Visual & Comparar Antes/Depois: abra a linha do tempo de ações para pular para qualquer passo anterior em 1 clique ou comparar o snapshot "Antes" sem perder o estado atual.',
    ],
    example:
      'Desenhe 4 tiles (grama, pedra, água, caminho) em 4 frames e monte um mapa 8×8 completo no Editor de Mapa de Tiles em segundos.',
    tips: 'Você pode salvar um novo snapshot "Antes" a qualquer momento dentro do painel de Histórico Visual.',
    tryActionId: 'open_tilemap_editor',
    tryActionLabel: 'Abrir Editor de Mapa de Tiles →',
  },
  {
    id: 'topic-layers-palettes',
    categoryId: 'layers_palette',
    title: 'Camadas Pro: Alpha Lock, Clipping Mask (↳), Pastas, Linked Cels & Blend Modes',
    shortcut: 'Shift+N / Ctrl+J / Ctrl+E',
    summary:
      'Organize sprites complexos com Trava de Transparência (Alpha Lock), Máscara de Recorte não-destrutiva (Clipping Mask), Pastas de Camadas, Células Vinculadas entre frames e 4 Blend Modes.',
    steps: [
      'No painel "Camadas", use [+] (Shift+N), Renomear (duplo clique), Duplicar (Ctrl+J), Mesclar Abaixo (Ctrl+E), Mover Ordem, Opacidade e Blend Modes (Normal, Multiply, Add, Overlay).',
      'Alpha Lock (ícone Gota): trava a transparência da camada — pinte sombras, gradientes ou brilhos sem nunca borrar fora da silhueta já desenhada!',
      'Clipping Mask (ícone ↳): recorta automaticamente uma camada superior pela silhueta opaca da camada base logo abaixo (ideal para sombras não-destrutivas em Multiply!).',
      'Pastas / Grupos (ícone Pasta) & Linked Cels (ícone Corrente): agrupe camadas (ex.: Personagem, FX) para ocultar/exibir em bloco, ou vincule uma camada de fundo para sincronizar edições em todos os frames.',
    ],
    example:
      'Crie a camada base do personagem, adicione uma camada "Sombras" acima com Blend Mode Multiply + Clipping Mask (↳) e pinte sombras livres sem sair do contorno!',
    tips: 'Use Setas Cima/Baixo para trocar de camada, [Alt+V] para visibilidade e [Alt+L] para bloquear/desbloquear.',
    tryActionId: 'layers_tab',
    tryActionLabel: 'Abrir Painel de Camadas →',
  },
  {
    id: 'topic-color-wheel-palettes',
    categoryId: 'layers_palette',
    title: '20 Paletas Clássicas, Paleta Viva (Live Remap), Skins HSL, Rampas & Círculo HSV',
    shortcut: 'X / Alt+Clique',
    summary:
      'Explore 20 paletas curadas (incluindo PICO-8, Sweetie 16, Endesga 32, Apollo 24, GameBoy Pocket e Resurrect 32), gere rampas Hue-Shifting automáticas e remapeie cores da animação inteira ao vivo.',
    steps: [
      'No painel "Paleta de Cores", escolha entre 20 paletas profissionais ou importe/exporte arquivos .GPL, .PAL e .HEX.',
      'Paleta Viva (Live Remap): ative o botão "Paleta Viva", clique em uma cor da paleta e altere o seletor ao lado — todos os pixels daquela cor em TODOS os frames e camadas mudam ao vivo!',
      'Rampas Hue-Shifting (+ Rampa 5 / + Rampa 7) & Skins HSL: gere automaticamente rampas profissionais com sombras frias e luzes quentes, ou abra "Skins HSL" para recolorir Matiz/Saturação/Brilho de toda a animação.',
      'No Círculo Cromático HSV, arraste para escolher matizes personalizados, ajuste Brilho/Saturação e use as 4 Harmonias em 1 clique.',
    ],
    example:
      'Com a Paleta Viva ligada, mude a cor azul da armadura para vermelho e veja toda a animação de caminhada se transformar em um inimigo raro ao vivo!',
    tips: 'Você também pode usar "Trocar Cor" (Camada, Frame ou Animação) e "Reduzir (8)" para simplificar paletas.',
    tryActionId: 'palette_tab',
    tryActionLabel: 'Abrir Paletas & Paleta Viva →',
  },
  {
    id: 'topic-animation-timeline',
    categoryId: 'animation',
    title: 'Animação 2D, Tweening/Partículas, Áudio Waveform & Preview Luz Dinâmica 2D / CRT',
    shortcut: 'Enter / K / , / . / Alt+N',
    summary:
      'Crie animações quadro a quadro com Onion Skinning, gere movimentos automáticos (Tweening & Partículas), sincronize áudio (.wav/.mp3) com forma de onda e teste sprites com Cenários, filtro CRT e Luz Dinâmica 2D.',
    steps: [
      'Timeline & Áudio Waveform: adicione frames [Alt+N], duplique [Alt+D], ajuste ms por frame, crie Tags, ative Onion Skin [K] e clique em "+ Áudio" para visualizar a forma de onda (.wav/.mp3) sincronizada aos quadros.',
      'Tweening & Partículas (Assistentes → Animação): gere de 4 a 12 frames automáticos com 5 presets (Flutuar, Quicar, Pulso, Brilho Metálico e Fumaça/Partículas), além de ciclos Idle/Walk/Run/Jump/Attack/Hit.',
      'Preview em Cenário & Filtro CRT: no painel Preview (1x/2x/4x), teste o sprite sobre Grade, Dia, Noite ou Caverna e ligue o filtro retrô CRT com scanlines.',
      'Luz Dinâmica 2D (Normal Map): clique em "Luz 2D" no painel Preview e passe o mouse sobre o sprite para iluminar o relevo gerado automaticamente em tempo real!',
    ],
    example:
      'Desenhe uma poção mágica, gere 6 frames com o Tween "Flutuar", ative o cenário "Caverna" + "Luz 2D" no Preview e confira como o brilho reage à iluminação!',
    tips: 'Use [Shift+T] para recolher ou expandir a Linha do Tempo rapidamente.',
    tryActionId: 'toggle_onion',
    tryActionLabel: 'Ativar Onion Skin [K] →',
  },
  {
    id: 'topic-export-persistence',
    categoryId: 'export_files',
    title: 'Pacote Game Dev 1-Clique, Auto-Trim, Normal Map, Galeria Visual & Backup .pxbackup',
    shortcut: 'Ctrl+S / Ctrl+O',
    summary:
      'Exporte tudo o que uma engine 2D precisa em 1 clique, importe GIFs e Spritesheets fatiados, grave Timelapse GIF do processo criativo e leve seus projetos entre PC e Celular com .pxbackup.',
    steps: [
      'Galeria Visual (Meus Projetos): em "Exportar / Arquivos" (Ctrl+O), salve projetos com miniatura nítida para abrir, duplicar ou gerenciar rapidamente.',
      'Pacote Game Dev (1 Clique) & Normal Map 2D: gera de uma só vez Spritesheet Empacotado (Auto-Trim sem bordas vazias) + JSON (Godot/Unity/Unreal) + Normal Map 2D (_normal.png) + GIF 4× + Manifesto.',
      'PNG/GIF 1x–16x, Timelapse GIF & Importação: exporte PNG ou GIF89a com fundo transparente ou sólido, gere Timelapse GIF do seu histórico Undo, ou importe GIFs animados e Spritesheets fatiados (Cols × Linhas).',
      'Backup Portátil PC ↔ Celular (.pxbackup): exporte sua Galeria Visual e paletas personalizadas em um único arquivo .pxbackup e restaure no aplicativo Android ou vice-versa!',
    ],
    example:
      'Clique em "Pacote Game Dev" e receba imediatamente o Atlas empacotado, JSON para Godot 4, Normal Map 2D para iluminação dinâmica e GIF 4× para divulgação.',
    tips: 'O formato nativo .pxforge (Schema 2.0.0 com Zlib + CRC32) preserva camadas, Alpha Lock, Clipping Mask, pastas, frames, tags e imagem de referência.',
    tryActionId: 'open_files',
    tryActionLabel: 'Abrir Exportar & Backup [Ctrl+O] →',
  },
  {
    id: 'topic-shortcuts-troubleshooting',
    categoryId: 'shortcuts',
    title: 'Gestos Mobile, Barra de Polegar, Modo Canhoto & Solução de Problemas (FAQ)',
    shortcut: 'F1 / ?',
    summary:
      'Guia de gestos táteis do Studio Pixel Art Mobile (Android) e respostas rápidas para as dúvidas mais comuns.',
    steps: [
      'Gestos Mobile (Android): Pinça com 2 Dedos para Zoom/Pan focal; Toque Rápido com 2 Dedos = Undo; Toque Rápido com 3 Dedos = Redo; Segurar 1 Dedo = Conta-Gotas ao vivo (com Lupa de Dedo 9×9).',
      'Barra de Polegar & Modo Canhoto (Mobile): a barra flutuante de acesso rápido (Undo, Conta-Gotas, Alpha Lock, Trocar Cores) pode ser personalizada e movida para o lado direito ativando o "Modo Canhoto" em Opções do Estúdio.',
      'FAQ 1 — "Por que não consigo pintar?": verifique se a camada está bloqueada/oculta ou se o Alpha Lock / Clipping Mask está ativo impedindo pintura fora da silhueta.',
      'FAQ 2 — "Por que a grade não aparece em zoom baixo?": por otimização visual (LOD), a grade de 1px ([Shift+G]) aparece automaticamente quando o zoom é >= 400%.',
    ],
    example:
      'No celular, se você começar a apoiar o 1º dedo e colocar o 2º para pinça de zoom, o estúdio cancela o ponto inicial automaticamente para nunca sujar sua arte!',
    tips: 'Use o Testador Interativo Ao Vivo abaixo para experimentar qualquer atalho de teclado (incluindo D, C, Y, T, Q, W e Ctrl+Shift+I).',
    tryActionId: 'open_history_panel',
    tryActionLabel: 'Abrir Histórico Visual →',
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
    title: '1. Barra Superior Limpa, Modos e Menu Visualizar',
    badge: 'Passo 1 de 7',
    description:
      'No topo ficam Novo/Salvar/Undo, os 3 modos focados (Desenhar [1], Animar [2], Foto → Pixel [3]), o menu Visualizar ▾ (Grade, Iso 2:1, Tilemap, Histórico Visual, Antes/Depois e Modo Canhoto), Tema, Ajuda [F1] e Exportar.',
    actionHint: 'Dica: Abra "Visualizar ▾" para ativar Grade Isométrica, Editor de Tiles ou Modo Canhoto.',
    highlightArea: 'TopMenuBar (Topo da Tela)',
    keys: ['1', '2', '3', 'Alt+I', 'Alt+T'],
  },
  {
    title: '2. Ferramentas Pro: Gradiente, Curva, Polígono, Texto Pixel, Laço & Varinha',
    badge: 'Passo 2 de 7',
    description:
      'Na barra de ferramentas estão Lápis [B], Borracha [E], Balde [G], Gradiente [D], Curva [C], Polígono [Y], Texto Pixel 3×5/5×7 [T], Laço [Q], Varinha [W], modos de tinta (Luz/Sombra, Dither, Carimbo) e Simetria até Radial 8× [S].',
    actionHint: 'Dica: Ative Pixel Perfect [Alt+P] ou selecione uma área e clique em "Carimbo" para criar um pincel próprio.',
    highlightArea: 'ToolBar (Barra de Ferramentas)',
    keys: ['B', 'D', 'C', 'Y', 'T', 'Q', 'W', 'S'],
  },
  {
    title: '3. Canvas até 1920×1080, RotSprite, Filtros Rápidos & Limpeza Pro',
    badge: 'Passo 3 de 7',
    description:
      'Desenhe em grades de 16×16 até 1920×1080 com Zoom Auto-Fit, Expansão W×H e eixo de simetria arrastável. Nos Assistentes, use RotSprite (-180°..+180°), Escala, Filtros (Sombra, Glow, Borda 2×) e Limpar Órfãos/Jaggies!',
    actionHint: 'Dica: Segure [Espaço] e arraste para mover o quadro (Pan) ou pressione [0] para centralizar.',
    highlightArea: 'CanvasViewport & Assistentes',
    keys: ['+ / -', '0', 'Shift+G', 'Alt+M'],
  },
  {
    title: '4. Foto → Pixel Art, Auto-Desenho Animado, 3 Camadas & Paleta #HEX',
    badge: 'Passo 4 de 7',
    description:
      'Na aba Foto → Pixel [3], converta qualquer imagem real sem distorção, copie códigos #HEX da paleta convertida e use "Desenhar no Quadro" [Alt+A] ou "Auto-Desenhar Animado" [Alt+Shift+A] com separação automática em 3 camadas!',
    actionHint: 'Dica: Use o Conta-Gotas [I] clicando direto na imagem de referência ao lado ou por baixo.',
    highlightArea: 'Foto → Pixel (Referência PDI)',
    keys: ['3', 'Alt+A', 'Alt+Shift+A', 'I'],
  },
  {
    title: '5. Camadas (Alpha Lock, Clipping Mask, Pastas) & 20 Paletas + Paleta Viva',
    badge: 'Passo 5 de 7',
    description:
      'Use Alpha Lock (gota), Clipping Mask não-destrutiva (↳), Pastas de Camadas e Linked Cels. Em Cores, explore 20 paletas (PICO-8, Sweetie 16, Endesga 32...), Paleta Viva (Live Remap), Rampas 5/7 e Skins HSL!',
    actionHint: 'Dica: Ligue "Paleta Viva" para editar uma cor e atualizar a animação inteira em tempo real.',
    highlightArea: 'RightDock (Cores & Camadas)',
    keys: ['Tab', 'Shift+N', 'Ctrl+J', 'Ctrl+E'],
  },
  {
    title: '6. Timeline, Áudio Waveform, Tweening & Preview com Luz Dinâmica 2D / CRT',
    badge: 'Passo 6 de 7',
    description:
      'Crie animações com Onion Skin [K], 5 presets de Tweening/Partículas (Flutuar, Quicar, Pulso, Brilho, Fumaça), faixa de Áudio (.wav/.mp3 com Waveform) e teste no Preview com Cenários (Dia/Noite/Caverna), CRT e Luz Dinâmica 2D!',
    actionHint: 'Dica: No Preview, clique em "Luz 2D" e mova o mouse sobre o sprite para ver o Normal Map reagindo à luz.',
    highlightArea: 'Timeline & Preview 2D',
    keys: ['Enter', 'K', ',', '.', 'Alt+N', 'Shift+T'],
  },
  {
    title: '7. Pacote Game Dev 1-Clique, Galeria Visual & Backup PC ↔ Celular (.pxbackup)',
    badge: 'Passo 7 de 7',
    description:
      'Em Exportar [Ctrl+O], salve na Galeria Visual, exporte o Pacote Game Dev (Sheet Auto-Trim + JSON + Normal Map + GIF 4×), Timelapse GIF ou faça Backup .pxbackup para levar suas artes e paletas entre Windows e Android!',
    actionHint: 'Você concluiu o Tour do Studio Pixel Art! Pressione F1 sempre que quiser consultar o manual completo.',
    highlightArea: 'Exportar, Galeria & Ajuda',
    keys: ['Ctrl+O', 'Ctrl+S', 'F1'],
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
  const { tr } = useI18n();
  const toggleGrid = useEditorStore((s) => s.toggleGrid);
  const setRightDockTab = useEditorStore((s) => s.setRightDockTab);
  const toggleOnionSkin = useEditorStore((s) => s.toggleOnionSkin);
  const setPersistenceModalOpen = useEditorStore((s) => s.setPersistenceModalOpen);
  const setTilemapEditorOpen = useEditorStore((s) => s.setTilemapEditorOpen);
  const setHistoryPanelOpen = useEditorStore((s) => s.setHistoryPanelOpen);

  const [searchQuery, setSearchQuery] = useState('');
  const [viewAllCategories, setViewAllCategories] = useState(false);
  const [testedCombo, setTestedCombo] = useState<string | null>(null);
  const [practicedTourSteps, setPracticedTourSteps] = useState<number[]>([]);
  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>([]);
  const [expandAllMode, setExpandAllMode] = useState(false);
  const topicsContainerRef = useRef<HTMLDivElement | null>(null);

  const renderFormattedStep = (raw: string): React.ReactNode => {
    const colonIdx = raw.indexOf(':');
    const hasLead = colonIdx > 0 && colonIdx <= 46 && !raw.slice(0, colonIdx).includes('http');
    const leadText = hasLead ? raw.slice(0, colonIdx + 1) : '';
    const bodyText = hasLead ? raw.slice(colonIdx + 1) : raw;

    const parts = bodyText.split(/("[^"]{1,42}")/g);
    return (
      <>
        {leadText && <strong className="pf-help-step-lead">{leadText}</strong>}
        {parts.map((part, i) =>
          part.startsWith('"') && part.endsWith('"') ? (
            <span key={i} className="pf-help-ui-chip">
              {part.slice(1, -1)}
            </span>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          )
        )}
      </>
    );
  };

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
      case 'tool_text':
        setActiveTool('text');
        break;
      case 'tool_gradient':
        setActiveTool('gradient');
        break;
      case 'sample_ref':
        setWorkspaceMode('assist');
        loadSampleReferenceImage('portrait', 'both');
        break;
      case 'toggle_grid':
        toggleGrid();
        break;
      case 'open_tilemap_editor':
        setTilemapEditorOpen(true);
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
      case 'open_history_panel':
        setHistoryPanelOpen(true);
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

  // Ao trocar de categoria ou abrir o modal, abre automaticamente apenas o 1º tópico (evita parede de texto)
  useEffect(() => {
    if (!isHelpDialogOpen) return;
    setExpandAllMode(false);
    const firstId = filteredTopics[0]?.id;
    setExpandedTopicIds(firstId ? [firstId] : []);
  }, [helpCategoryId, viewAllCategories, isHelpDialogOpen]);

  const isTopicOpen = (topicId: string) =>
    expandAllMode || searchQuery.trim().length > 0 || expandedTopicIds.includes(topicId);

  const toggleTopicOpen = (topicId: string) => {
    if (expandAllMode) {
      setExpandAllMode(false);
      setExpandedTopicIds(filteredTopics.map((t) => t.id).filter((id) => id !== topicId));
      return;
    }
    setExpandedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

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
                    {tr('Central de Ajuda, Tutoriais & Manual do Studio Pixel Art', 'Help Center, Tutorials & Studio Pixel Art Manual')}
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
                  {tr('Iniciar Tour Guiado Interativo (7 Passos)', 'Start Interactive Guided Tour (7 Steps)')}
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={closeHelpDialog}
                  aria-label={tr('Fechar Central de Ajuda', 'Close Help Center')}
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
                    placeholder={tr(
                      'Pesquisar RotSprite, Normal Map, Paleta Viva, Clipping Mask, Texto Pixel, Laço, 1920×1080, atalhos...',
                      'Search RotSprite, Normal Map, Live Palette, Clipping Mask, Pixel Text, Lasso, 1920×1080, shortcuts...'
                    )}
                    aria-label={tr('Pesquisar funcionalidades, ferramentas ou atalhos', 'Search features, tools, or shortcuts')}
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
                      aria-label={tr('Limpar pesquisa de ajuda', 'Clear help search')}
                    >
                      <X size={12} />
                      <span>{tr('Limpar', 'Clear')}</span>
                    </button>
                  )}
                </div>

                <span className="pf-badge pf-badge--ok" style={{ flexShrink: 0, padding: '4px 10px', fontSize: '10.5px' }}>
                  {filteredTopics.length} {filteredTopics.length === 1 ? tr('tópico', 'topic') : tr('tópicos', 'topics')}
                </span>
                <button
                  type="button"
                  className={`pf-mini-btn ${expandAllMode ? 'pf-mini-btn--active' : ''}`}
                  data-testid="help-toggle-expand-all-btn"
                  onClick={() => {
                    if (expandAllMode) {
                      setExpandAllMode(false);
                      setExpandedTopicIds(filteredTopics[0] ? [filteredTopics[0].id] : []);
                    } else {
                      setExpandAllMode(true);
                    }
                  }}
                  style={{ flexShrink: 0, padding: '5px 10px', fontSize: '11px' }}
                >
                  {expandAllMode ? tr('Recolher tudo', 'Collapse all') : tr('Expandir tudo', 'Expand all')}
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
                          <span>Manual Completo do Studio Pixel Art ({HELP_TOPICS.length} Tópicos)</span>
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
                    const open = isTopicOpen(topic.id);
                    return (
                      <article
                        key={topic.id}
                        className={`pf-help-topic-card ${open ? 'pf-help-topic-card--open' : ''}`}
                        data-testid={`help-topic-card-${topic.id}`}
                      >
                        <button
                          type="button"
                          className="pf-help-topic-header"
                          onClick={() => toggleTopicOpen(topic.id)}
                          aria-expanded={open}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1, minWidth: 0 }}>
                            <span className="pf-help-topic-num">
                              {String(topicIdx + 1).padStart(2, '0')}
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '7px' }}>
                                <h3 className="pf-help-topic-title">{topic.title}</h3>
                                {catObj && (viewAllCategories || searchQuery.trim().length > 0) && (
                                  <span
                                    className="pf-badge"
                                    style={{
                                      backgroundColor: 'var(--pf-bg-elevated)',
                                      border: '1px solid var(--pf-border)',
                                      color: 'var(--pf-text-secondary)',
                                      fontSize: '9.5px',
                                    }}
                                  >
                                    {catObj.label}
                                  </span>
                                )}
                              </div>
                              <p className="pf-help-topic-summary">{topic.summary}</p>
                            </div>
                          </div>

                          <div className="pf-help-topic-meta">
                            {topic.shortcut && (
                              <kbd className="pf-help-kbd">{topic.shortcut}</kbd>
                            )}
                            <span
                              className="pf-badge"
                              style={{
                                backgroundColor: 'var(--pf-bg-elevated)',
                                border: '1px solid var(--pf-border)',
                                color: 'var(--pf-text-muted)',
                                fontSize: '9.5px',
                              }}
                            >
                              {topic.steps.length} {tr('passos', 'steps')}
                            </span>
                            <span style={{ color: 'var(--pf-text-secondary)', display: 'inline-flex' }}>
                              {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            </span>
                          </div>
                        </button>

                        {open && (
                          <div className="pf-help-topic-body">
                            <div>
                              <div className="pf-help-steps-heading">
                                <CheckCircle2 size={12} style={{ color: 'var(--pf-accent)' }} />
                                <span>
                                  {tr(`Como fazer (${topic.steps.length} passos)`, `How to do it (${topic.steps.length} steps)`)}
                                </span>
                              </div>
                              <ol className="pf-help-steps-list">
                                {topic.steps.map((step, idx) => (
                                  <li key={idx} className="pf-help-step-item">
                                    <span className="pf-help-step-num">{idx + 1}</span>
                                    <span style={{ flex: 1 }}>{renderFormattedStep(step)}</span>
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
                                    marginBottom: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    fontSize: '11.5px',
                                  }}
                                >
                                  <Sparkles size={12} />
                                  <span>{tr('Exemplo Prático', 'Practical Example')}</span>
                                </div>
                                <div>{renderFormattedStep(topic.example)}</div>
                              </div>

                              <div className="pf-help-callout pf-help-callout--tip">
                                <div
                                  style={{
                                    fontWeight: 700,
                                    color: 'var(--pf-accent)',
                                    marginBottom: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    fontSize: '11.5px',
                                  }}
                                >
                                  <Lightbulb size={12} />
                                  <span>{tr('Dica de Estúdio', 'Studio Tip')}</span>
                                </div>
                                <div>{renderFormattedStep(topic.tips)}</div>
                              </div>
                            </div>

                            {topic.tryActionId && topic.tryActionLabel && (
                              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="pf-btn pf-btn--primary"
                                  data-testid={`help-try-action-${topic.id}`}
                                  onClick={() => handleTryTopicAction(topic.tryActionId)}
                                  style={{ padding: '6px 13px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                                >
                                  <Play size={12} />
                                  <span>{topic.tryActionLabel}</span>
                                </button>
                              </div>
                            )}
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
                            'Ex.: B, D (Gradiente), C (Curva), Y (Polígono), T (Texto), Q (Laço), W (Varinha), Shift+G, Alt+I, Ctrl+Shift+I...'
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
                  {tr('Tour Passo a Passo', 'Step-by-Step Tour')}
                </button>
                <button
                  type="button"
                  className="pf-btn pf-btn--primary"
                  onClick={closeHelpDialog}
                >
                  {tr('Entendi, Voltar ao Estúdio', 'Got it, Back to Studio')}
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
          aria-label="Tour Guiado Interativo do Studio Pixel Art"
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
