import React, { useMemo, useState } from 'react';
import {
  BookOpen,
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
  Paintbrush,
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
}

const HELP_CATEGORIES: {
  id: HelpCategoryId;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: 'overview', label: '1. Visão Geral & Modos', icon: <Sparkles size={14} /> },
  { id: 'tools', label: '2. Ferramentas de Desenho', icon: <Paintbrush size={14} /> },
  { id: 'image_conversion', label: '3. Imagem → Pixel Art & Recorte', icon: <Crop size={14} /> },
  { id: 'grid_zoom', label: '4. Grade, Alta Resolução & Zoom', icon: <Grid size={14} /> },
  { id: 'layers_palette', label: '5. Camadas & Paleta de Cores', icon: <Layers size={14} /> },
  { id: 'animation', label: '6. Animação & Onion Skin', icon: <Film size={14} /> },
  { id: 'export_files', label: '7. Arquivos, PNG & Sprite Sheet', icon: <FolderOpen size={14} /> },
  { id: 'shortcuts', label: '8. Atalhos & Solução de Problemas', icon: <Keyboard size={14} /> },
];

export const HELP_TOPICS: readonly HelpTopicEntry[] = [
  {
    id: 'topic-modes',
    categoryId: 'overview',
    title: 'Modos de Trabalho (Draw, Animate e Assist)',
    shortcut: '1 / 2 / 3',
    summary:
      'O PixelForge Studio organiza o fluxo criativo em três modos sincronizados que operam sobre o mesmo documento em memória, sem perda de dados ao alternar.',
    steps: [
      'Pressione [1] ou clique em "Draw" no topo para focar na pintura pixel a pixel, camadas e paleta.',
      'Pressione [2] ou clique em "Animate" para focar na Linha do Tempo (Timeline), frames e Onion Skinning.',
      'Pressione [3] ou clique em "Assist" para abrir o painel de Assistentes Inteligentes e o Conversor de Imagem Real para Pixel Art.',
    ],
    example:
      'Desenhe seu personagem base no modo Draw [1], gere um ciclo de caminhada no modo Assist [3] e ajuste a duração de cada quadro no modo Animate [2].',
    tips: 'Você pode recolher o Painel Lateral direito ou a Linha do Tempo nos botões de layout do topo para maximizar a área do canvas.',
  },
  {
    id: 'topic-boot-screen',
    categoryId: 'overview',
    title: 'Tela de Inicialização Estilo Jogos (Logo em Pixels 4×4 → 32×32)',
    summary:
      'Na abertura do sistema, a insígnia da espada e bigorna do PixelForge Studio é construída progressivamente em resoluções 4×4, 8×8, 16×16 até 32×32 HD.',
    steps: [
      'Aguarde a conclusão automática da construção dos pixels ou clique em "Entrar no Estúdio Agora" para pular imediatamente.',
      'Para rever a animação a qualquer momento, clique no emblema "PixelForge Studio" no canto superior esquerdo.',
    ],
    example:
      'Demonstra visualmente o conceito de blocagem progressiva (do macro-bloco 4×4 ao refinamento 32×32).',
    tips: 'A animação é 100% determinística e renderizada via Canvas 2D local sem impacto na memória do projeto.',
  },
  {
    id: 'topic-pencil-eraser-fill',
    categoryId: 'tools',
    title: 'Lápis Pixel, Borracha, Balde (Flood Fill) e Conta-Gotas',
    shortcut: 'B / E / G / I (ou Alt+Clique)',
    summary:
      'Ferramentas fundamentais para pintura precisa de pixels na camada e frame ativos, com suporte a cor primária (botão esquerdo) e cor secundária (botão direito).',
    steps: [
      'Lápis Pixel [B]: Clique ou arraste no canvas para desenhar traços contínuos interpolados por Bresenham.',
      'Borracha [E]: Restaura pixels para transparência total (RGBA 0,0,0,0).',
      'Balde de Tinta [G]: Preenche áreas contíguas de mesma cor com algoritmo Flood Fill iterativo.',
      'Conta-Gotas [I] ou [Alt + Clique]: Captura a cor exata do pixel sob o cursor sem precisar trocar de ferramenta.',
    ],
    example:
      'Enquanto desenha com o Lápis [B], segure [Alt] e clique sobre qualquer pixel já pintado para capturar sua cor instantaneamente.',
    tips: 'Use as teclas [ e ] para diminuir ou aumentar o tamanho do pincel (1px a 5px). Pressione [X] para inverter as cores Primária e Secundária.',
  },
  {
    id: 'topic-geometry-symmetry',
    categoryId: 'tools',
    title: 'Formas Geométricas (Linha, Retângulo, Elipse), Simetria e Auto-Outline',
    shortcut: 'L / U / O',
    summary:
      'Desenha primitivas geométricas com preview não destrutivo em camada temporária antes de confirmar o traço, além de espelhamento em tempo real.',
    steps: [
      'Selecione Linha [L], Retângulo [U] ou Elipse [O] na barra esquerda.',
      'Ative "Cheio" na barra esquerda se desejar formas preenchidas em vez de apenas contorno.',
      'Ative Simetria Horizontal (H), Vertical (V) ou Quádrupla (4x) para espelhar seus traços automaticamente.',
      'Clique em "+Borda" (Auto-Outline) na barra esquerda para gerar contorno automático de 1px ao redor da silhueta com a cor primária.',
    ],
    example:
      'Ative a Simetria Horizontal (H) ao desenhar rostos, armaduras, escudos ou poções para garantir proporção bilateral perfeita na metade do tempo.',
    tips: 'Durante o arraste de uma forma geométrica, pressione [Esc] para cancelar o traço antes de soltar o botão do mouse.',
  },
  {
    id: 'topic-selection-move-transform',
    categoryId: 'tools',
    title: 'Seleção Retangular, Seleção por Cor, Mover e Transformações',
    shortcut: 'M / V / Ctrl+C / Ctrl+X / Ctrl+V',
    summary:
      'Permite isolar regiões retangulares ou por cor para copiar, recortar, colar, mover com as setas do teclado, espelhar (Flip) ou girar 90°.',
    steps: [
      'Escolha Seleção Retangular [M] e arraste sobre a área desejada, ou clique em "Cor" na barra esquerda para selecionar todos os pixels da cor primária.',
      'Use [Ctrl+C] para copiar, [Ctrl+X] para recortar e [Ctrl+V] para colar.',
      'Com a ferramenta Mover [V] ou uma seleção ativa, arraste com o mouse ou use as Setas do Teclado para deslocar 1 pixel por vez.',
      'Use os botões de Espelhar Horizontal/Vertical e Rotacionar 90° na barra esquerda para transformar a região.',
    ],
    example:
      'Para ajustar a altura da cabeça de um personagem, selecione-a com [M] e pressione a Seta para Baixo uma vez.',
    tips: 'Pressione [Esc] para limpar a seleção ativa a qualquer momento.',
  },
  {
    id: 'topic-image-crop-conversion',
    categoryId: 'image_conversion',
    title: 'Conversão de Imagem Real para Pixel Art sem Distorção (Recorte Estilo Foto de Perfil)',
    summary:
      'Converte qualquer foto ou imagem real (PNG, JPG, WebP) para as dimensões exatas da grade selecionada, impedindo achatamento ou deformação quando as proporções são diferentes.',
    steps: [
      'No painel lateral direito (aba Assistentes → Criação), clique em "Escolher Imagem Real (PNG / JPG / WebP)..." ou escolha um dos exemplos.',
      'Se a proporção da imagem original for diferente da grade (ex.: foto horizontal 1920×1080 para uma grade vertical 40×56), a janela "Enquadramento e Recorte Proporcional" abre automaticamente.',
      'Arraste a moldura azul sobre a imagem original (ou use os botões Esquerda, Centro, Direita, Topo, Base e o controle de Zoom 1.0x a 4.0x) para escolher qual região preservar.',
      'As áreas escuras fora da moldura são descartadas para manter a proporção 1:1 perfeita, enquanto o preview à direita mostra o resultado exato em Pixel Art.',
      'Escolha o Algoritmo de Redução: "Média de Área (Box Filter)" para fotos suaves, "Cor Dominante" para preservar contornos nítidos ou "Nearest-Neighbor".',
    ],
    example:
      'Ao importar uma foto Full HD 1920×1080 em uma grade 40×56, o sistema cria uma janela vertical de 771×1080px. Você posiciona a janela sobre o personagem e obtém um sprite 40×56 sem nenhuma deformação.',
    tips: 'Você pode reabrir o enquadramento a qualquer momento clicando em "Ajustar Enquadramento / Recorte" no painel lateral ou no botão "Enquadrar" acima da referência.',
  },
  {
    id: 'topic-reference-modes',
    categoryId: 'image_conversion',
    title: 'Modos de Referência Visual: Do Lado, Por Baixo (Tracing) e Camada Editável',
    summary:
      'Após enquadrar sua imagem, utilize-a como guia visual para desenhar por cima, ao lado do quadro ou aplique os pixels diretamente como uma camada editável.',
    steps: [
      'Modo "Do Lado": Exibe um quadro sincronizado ao lado esquerdo do seu canvas com o mesmo zoom, ideal para observar e copiar detalhes.',
      'Modo "Por Baixo": Coloca a imagem sob a grade de pixels com opacidade ajustável (10% a 100%), funcionando como mesa de luz (Tracing) para desenhar por cima.',
      'Modo "Ambos": Mantém simultaneamente o painel lateral e a imagem translúcida por baixo.',
      'Alterne entre "Em Pixel Art" e "Imagem Original" (ambos respeitam o seu recorte proporcional!).',
      'Clique em "Transformar em Camada Editável" (ou "+ Camada") para gravar a conversão em uma nova camada do projeto (reversível com Ctrl+Z).',
    ],
    example:
      'Ative o modo "Por Baixo" com opacidade em 40% para contornar a silhueta com o Lápis [B] na Camada 1 mantendo a referência limpa.',
    tips: 'A imagem de referência no modo "Por Baixo" nunca interfere na exportação PNG a menos que você clique em "Transformar em Camada Editável".',
  },
  {
    id: 'topic-grid-high-res',
    categoryId: 'grid_zoom',
    title: 'Grades de Alta Resolução (até 1920×1080), Zoom Auto-Fit e Expansão Dinâmica (W×H)',
    shortcut: '+ / - / 0 / #',
    summary:
      'O sistema separa a resolução lógica da grade (número real de células no buffer) da escala visual de exibição na tela, suportando desde 16×16 até 1920×1080 células.',
    steps: [
      'Para criar um projeto em qualquer resolução (ex.: 40×56, 64×64 ou 1920×1080), clique em "Novo" (Ctrl+N) e escolha um preset ou digite Largura × Altura.',
      'O sistema calcula automaticamente o Zoom Auto-Fit (de 10% a 1600%) para que toda a grade caiba na janela desde o primeiro instante (ex.: 33% para 1920×1080).',
      'Para expandir ou alterar o tamanho de uma arte já iniciada (ex.: mudar de 50×50 para 75×75), clique no botão "Expandir / W×H" na barra superior do canvas, escolha a âncora (Topo-Esquerda ou Centralizar) e clique em "Aplicar".',
      'Use a roda do mouse (Scroll) ou [+] e [-] para aproximar até 6400% para editar célula por célula, e segure [Espaço + Arraste] para navegar (Pan) por toda a área.',
    ],
    example:
      'Em uma grade 1920×1080, visualize o quadro completo em 33% de zoom, dê zoom para 800% na região do rosto, edite célula por célula com a grade [#] visível e pressione [0] para voltar à visão geral completa.',
    tips: 'Por otimização visual (Level-of-Detail), as linhas de grade de 1px [#] são exibidas automaticamente quando o zoom é >= 400% (4px por célula), evitando que a grade escureça a imagem em zooms reduzidos.',
  },
  {
    id: 'topic-layers-palettes',
    categoryId: 'layers_palette',
    title: 'Gestão de Camadas (Layers), Blend Modes e Paletas de Cores',
    summary:
      'Organize sua arte em múltiplas camadas independentes com modos de mesclagem Porter-Duff e gerencie paletas profissionais.',
    steps: [
      'No painel "Camadas", use [+] para criar camada, Duplicar, Mesclar para Baixo (Merge Down), Ocultar (Olho) ou Bloquear (Cadeado).',
      'Ajuste a Opacidade (0% a 100%) e o Modo de Mesclagem (Normal, Multiply para sombras, Add para brilho/fogo, Overlay para contraste).',
      'No painel "Paleta & Cores", clique com botão esquerdo em uma cor para definir a Primária ou botão direito para a Secundária.',
      'Use "Reduzir Cores" para quantizar automaticamente a camada ou "Trocar Cor" para substituir uma cor em todo o quadro ou documento.',
    ],
    example:
      'Crie uma camada acima do personagem com modo "Multiply" e opacidade 60% para pintar sombras sem perder as cores originais da camada inferior.',
    tips: 'Você pode importar e exportar paletas nos formatos padrão da indústria (.GPL do GIMP/Aseprite, .PAL JASC e lista .HEX).',
  },
  {
    id: 'topic-animation-timeline',
    categoryId: 'animation',
    title: 'Animação Frame a Frame, Onion Skinning e Ciclos Assistidos',
    shortcut: 'Enter / K / , / .',
    summary:
      'Crie animações fluidas com controle individual de tempo por quadro (ms), visualização fantasma dos quadros vizinhos (Onion Skin) e geradores procedurais.',
    steps: [
      'Na Linha do Tempo inferior, clique em "+ Frame" ou "Duplicar" para adicionar quadros à animação.',
      'Use [,] e [.] para avançar ou retroceder quadro a quadro, e [Enter] para dar Play/Pause.',
      'Pressione [K] (ou o ícone Onion no topo) para ativar o Onion Skinning: o quadro anterior aparece em tom avermelhado e o posterior em tom esverdeado/ciano.',
      'Na aba Assistentes → Animação, gere ciclos prontos (Idle, Walk, Run, Jump, Attack, Hit), crie quadros intermediários (+ In-Between) ou estabilize a linha do chão.',
    ],
    example:
      'Desenhe seu personagem parado no Frame 1, selecione o template "Walk Cycle (Caminhada)" no Assistente de Animação e clique em "Gerar Ciclo" para criar os quadros de caminhada automaticamente.',
    tips: 'Crie Tags na Timeline (ex.: "idle" de 1 a 4, "run" de 5 a 8) para exportar animações nomeadas para motores de jogos.',
  },
  {
    id: 'topic-export-persistence',
    categoryId: 'export_files',
    title: 'Arquivos .pxforge, Exportação PNG Escalonada, GIF e Sprite Sheets',
    shortcut: 'Ctrl+S / Ctrl+O',
    summary:
      'Salve seu projeto completo com todas as camadas e frames no formato nativo .pxforge ou exporte arte final para redes sociais e engines (Godot, Unity, Phaser).',
    steps: [
      'Clique em "Arquivos" (Ctrl+O) para abrir a Central de Persistência e Exportação.',
      'Salve em formato nativo (.pxforge) para preservar camadas, frames, tags e paletas.',
      'Exporte o frame ativo em PNG com escala inteira perfeita (1x, 2x, 4x, 8x, 16x) sem borramento.',
      'Exporte GIF Animado ou Sprite Sheet (Atlas PNG + JSON compatível com Phaser 3, Godot 4 e Unity).',
    ],
    example:
      'Um sprite 32×32 exportado em PNG com escala 10x gera uma imagem nítida de 320×320px pronta para postar sem que redes sociais borrem os pixels.',
    tips: 'Na aba Assistentes → IA & Sistema, você pode acionar snapshots de Autosave instantâneos no armazenamento local.',
  },
  {
    id: 'topic-shortcuts-troubleshooting',
    categoryId: 'shortcuts',
    title: 'Mapa Completo de Atalhos e Solução de Problemas Comuns (FAQ)',
    shortcut: 'F1',
    summary:
      'Referência rápida de todos os comandos de teclado e respostas para as dúvidas mais frequentes.',
    steps: [
      'Ferramentas: [B] Lápis | [E] Borracha | [G] Balde | [I] Conta-Gotas | [L] Linha | [U] Retângulo | [O] Elipse | [M] Seleção | [V] Mover | [X] Trocar Cores | [ / ] Tamanho do Pincel | [F] Forma Cheia/Linha | [S] Ciclar Simetria.',
      'Transformações & Camadas: [H] Espelhar Horizontal | [Shift+H] Espelhar Vertical | [R] Girar 90° Horário | [Shift+R] Girar 90° Anti-Horário | [Shift+N] Nova Camada | [Ctrl+J] Duplicar Camada | [Ctrl+E] Mesclar Abaixo.',
      'Navegação & Vista: [Scroll] ou [+ / -] ou [Ctrl++ / Ctrl+-] Zoom (10% a 6400%) | [0] ou [Ctrl+0] Auto-Fit / Centralizar | [Espaço + Arraste] ou [Shift+Scroll] Pan | [#] Grade | [K] Onion Skin | [Tab] Recolher Painel Lateral | [~] Recolher Timeline | [F1] Ajuda.',
      'Projeto & Edição: [Ctrl+N] Novo | [Ctrl+O] Arquivos | [Ctrl+S] Salvar | [Ctrl+Z] Desfazer | [Ctrl+Y / Ctrl+Shift+Z] Refazer | [Ctrl+A] Selecionar Tudo | [Ctrl+D] Limpar Seleção | [Ctrl+C / X / V] Copiar / Recortar / Colar | [Setas / Shift+Setas] Mover 1px / 4px.',
      'Animação & Modos: [1] Modo Draw | [2] Modo Animate | [3] Modo Assist | [Enter] Play/Pause | [, / .] ou [Alt+Setas] Frame Anterior/Próximo | [Alt+N] Novo Frame | [Alt+D] Duplicar Frame | [Home] Primeiro Frame.',
    ],
    example:
      'Problema: "Por que a linha da grade (#) sumiu ao criar um quadro 1920×1080?" → Solução: Em zoom abaixo de 400%, cada célula tem menos de 4px na tela; dê zoom [+] até 400% ou mais para ver a grade individual de cada célula.',
    tips: 'Problema: "Não consigo pintar no quadro!" → Verifique no painel Camadas se a camada ativa não está bloqueada (ícone de cadeado) ou oculta (ícone de olho).',
  },
];

const GUIDED_TOUR_STEPS: {
  title: string;
  badge: string;
  description: string;
  actionHint: string;
  highlightArea: string;
}[] = [
  {
    title: '1. Barra Superior Compacta e Modos de Trabalho',
    badge: 'Passo 1 de 7',
    description:
      'No topo ficam as ações rápidas de Projeto (Novo, Arquivos, Salvar, Desfazer/Refazer), os 3 modos de fluxo (Draw [1], Animate [2], Assist [3]) e os botões de visualização (Grade [#], Onion Skin [K], Recolher Painéis e Ajuda [F1]).',
    actionHint: 'Dica: Passe o mouse sobre qualquer ícone para ver sua explicação e atalho de teclado.',
    highlightArea: 'TopMenuBar (Topo da Tela)',
  },
  {
    title: '2. Ferramentas de Desenho, Geometria e Simetria',
    badge: 'Passo 2 de 7',
    description:
      'Na barra vertical à esquerda estão o Lápis [B], Borracha [E], Conta-Gotas [I], Balde [G], Linha [L], Retângulo [U], Elipse [O], Seleção [M] e Mover [V], além do tamanho do pincel, Simetria (H/V/4x), Auto-Outline e seletores de Cor Primária/Secundária [X].',
    actionHint: 'Dica: Segure [Alt + Clique] no canvas a qualquer momento para capturar uma cor rapidamente.',
    highlightArea: 'ToolBar (Coluna Esquerda)',
  },
  {
    title: '3. Quadro de Pixel Art (16×16 até 1920×1080) e Expansão W×H',
    badge: 'Passo 3 de 7',
    description:
      'O Canvas suporta desde micro-sprites 16×16 até grades Full HD 1920×1080 com Zoom Auto-Fit automático (10% a 6400%). Precisa aumentar o quadro no meio da arte (ex.: 50×50 → 75×75)? Clique em "Expandir / W×H" na barra do canvas!',
    actionHint: 'Dica: Segure [Espaço] e arraste com o mouse para mover o quadro (Pan) em qualquer nível de zoom.',
    highlightArea: 'CanvasViewport (Centro)',
  },
  {
    title: '4. Conversor de Imagem Real → Pixel Art com Enquadramento Proporcional',
    badge: 'Passo 4 de 7',
    description:
      'No painel direito (Assistentes), carregue qualquer foto real (PNG/JPG/WebP). Se a foto tiver proporção diferente da grade (ex.: 1920×1080 para 40×56), o sistema abre o Enquadramento Proporcional estilo foto de perfil — recortando sem jamais achatar ou deformar seus pixels!',
    actionHint: 'Dica: Use a imagem convertida "Do Lado", "Por Baixo" (para desenhar por cima) ou transforme em "+ Camada Editável".',
    highlightArea: 'Painel Assistentes → Imagem Real para Pixel Art',
  },
  {
    title: '5. Camadas (Layers), Blend Modes e Paletas de Cores',
    badge: 'Passo 5 de 7',
    description:
      'No painel lateral direito você gerencia a pilha de Camadas (visibilidade, bloqueio, opacidade e modos Multiply/Add/Overlay) e a Paleta de Cores (com importação .GPL/.HEX, redução automática de cores e troca global).',
    actionHint: 'Dica: Clique no ícone de Painel Lateral no topo se quiser recolher o inspetor e desenhar em tela cheia.',
    highlightArea: 'RightDock (Coluna Direita)',
  },
  {
    title: '6. Linha do Tempo (Timeline), Frames e Onion Skinning',
    badge: 'Passo 6 de 7',
    description:
      'Na parte inferior você adiciona, duplica e reordena quadros de animação, ajusta a duração em milissegundos (ms), cria Tags de ciclo e ativa o Onion Skin [K] para enxergar os quadros anterior e seguinte.',
    actionHint: 'Dica: Pressione [Enter] para testar a animação em tempo real.',
    highlightArea: 'TimelinePanel (Rodapé Superior)',
  },
  {
    title: '7. Telemetria em Tempo Real e Central de Ajuda (F1)',
    badge: 'Passo 7 de 7',
    description:
      'A barra de status inferior mostra as coordenadas exatas (X, Y) da célula sob o cursor, a memória de histórico Undo/Redo e o botão rápido "F1: Ajuda" para abrir a documentação completa quando precisar.',
    actionHint: 'Você concluiu o Tour! Clique em "Concluir Tour" ou abra a Central de Ajuda para explorar tutoriais detalhados.',
    highlightArea: 'StatusBar & Central de Ajuda',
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

  const [searchQuery, setSearchQuery] = useState('');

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
    return HELP_TOPICS.filter((t) => t.categoryId === helpCategoryId);
  }, [searchQuery, helpCategoryId]);

  const currentTourStep = GUIDED_TOUR_STEPS[guidedTourStep] ?? GUIDED_TOUR_STEPS[0]!;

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
        >
          <div className="pf-modal" style={{ width: '820px', maxWidth: '96vw', maxHeight: '88vh' }}>
            <div className="pf-modal__header">
              <div className="pf-modal__title-wrap">
                <BookOpen size={16} />
                <h2 id="pf-help-center-title" className="pf-modal__title">
                  Central de Ajuda, Tutoriais & Manual do PixelForge Studio
                </h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  className="pf-btn pf-btn--primary"
                  style={{ padding: '4px 10px', fontSize: '11px' }}
                  onClick={() => startGuidedTour(0)}
                  data-testid="modal-start-tour-btn"
                >
                  <Compass size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                  Iniciar Tour Guiado Interativo
                </button>
                <button
                  type="button"
                  className="pf-mini-btn"
                  onClick={closeHelpDialog}
                  aria-label="Fechar Central de Ajuda"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="pf-modal__body" style={{ gap: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {/* Barra de Pesquisa Instantânea em Toda a Documentação */}
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: '10px',
                    color: 'var(--pf-text-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  className="pf-input"
                  style={{ width: '100%', paddingLeft: '32px' }}
                  placeholder="Pesquisar ferramentas, atalhos, conversão 1920x1080 -> 40x56, grade, animação..."
                  aria-label="Pesquisar funcionalidades, ferramentas ou atalhos"
                  data-testid="help-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="pf-mini-btn"
                    style={{ position: 'absolute', right: '6px' }}
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar pesquisa de ajuda"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '215px minmax(0, 1fr)',
                  gap: '12px',
                  maxHeight: '60vh',
                  overflow: 'hidden',
                }}
              >
                {/* Menu Lateral de Categorias */}
                <nav
                  aria-label="Categorias da Central de Ajuda"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    overflowY: 'auto',
                    paddingRight: '4px',
                    borderRight: '1px solid var(--pf-border)',
                  }}
                >
                  {HELP_CATEGORIES.map((cat) => {
                    const active = searchQuery.trim().length === 0 && helpCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className={`pf-btn ${active ? 'pf-btn--primary' : 'pf-btn--ghost'}`}
                        style={{
                          justifyContent: 'flex-start',
                          textAlign: 'left',
                          padding: '6px 9px',
                          fontSize: '11.5px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                        }}
                        onClick={() => {
                          setSearchQuery('');
                          openHelpDialog(cat.id);
                        }}
                        data-testid={`help-category-tab-${cat.id}`}
                      >
                        {cat.icon}
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* Conteúdo Detalhado dos Tópicos */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    overflowY: 'auto',
                    paddingRight: '6px',
                  }}
                  data-testid="help-topics-container"
                >
                  {filteredTopics.length === 0 ? (
                    <div
                      style={{
                        padding: '24px',
                        textAlign: 'center',
                        color: 'var(--pf-text-secondary)',
                        fontSize: '12px',
                      }}
                    >
                      Nenhum tópico encontrado para "{searchQuery}". Tente buscar por "recorte", "grade", "zoom", "lápis" ou "atalhos".
                    </div>
                  ) : (
                    filteredTopics.map((topic) => (
                      <article
                        key={topic.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          padding: '12px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--pf-bg-canvas)',
                          border: '1px solid var(--pf-border)',
                        }}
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
                          <h3 style={{ margin: 0, fontSize: '13px', color: 'var(--pf-accent)' }}>
                            {topic.title}
                          </h3>
                          {topic.shortcut && (
                            <span className="pf-badge pf-badge--ok">Atalho: {topic.shortcut}</span>
                          )}
                        </div>

                        <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--pf-text-primary)', lineHeight: 1.45 }}>
                          {topic.summary}
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <strong style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
                            Passo a Passo:
                          </strong>
                          <ol
                            style={{
                              margin: 0,
                              paddingLeft: '18px',
                              fontSize: '11px',
                              color: 'var(--pf-text-primary)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '3px',
                            }}
                          >
                            {topic.steps.map((step, idx) => (
                              <li key={idx} style={{ lineHeight: 1.4 }}>
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div
                          style={{
                            padding: '7px 10px',
                            borderRadius: '6px',
                            backgroundColor: 'rgba(56, 189, 248, 0.08)',
                            border: '1px solid rgba(56, 189, 248, 0.25)',
                            fontSize: '11px',
                            lineHeight: 1.4,
                          }}
                        >
                          <strong>Exemplo Prático:</strong> {topic.example}
                        </div>

                        <div style={{ fontSize: '10.5px', color: 'var(--pf-text-secondary)' }}>
                          <strong>Dica Técnica:</strong> {topic.tips}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>

              <div className="pf-modal__footer" style={{ justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', color: 'var(--pf-text-secondary)' }}>
                  Pressione <kbd className="pf-kbd">F1</kbd> ou <kbd className="pf-kbd">?</kbd> a qualquer momento para abrir esta central.
                </span>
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
            width: '410px',
            maxWidth: '92vw',
            zIndex: 1200,
            backgroundColor: 'var(--pf-bg-panel)',
            border: '2px solid var(--pf-accent)',
            borderRadius: '10px',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: 'var(--pf-accent)' }}>
              <Compass size={14} />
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

          <h3 style={{ margin: 0, fontSize: '13.5px', color: 'var(--pf-text-primary)' }}>
            {currentTourStep.title}
          </h3>

          <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--pf-text-primary)', lineHeight: 1.45 }}>
            {currentTourStep.description}
          </p>

          <div
            style={{
              padding: '6px 9px',
              borderRadius: '6px',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              fontSize: '10.5px',
              color: 'var(--pf-text-secondary)',
            }}
          >
            {currentTourStep.actionHint}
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
                style={{ padding: '4px 8px', fontSize: '11px' }}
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
                  style={{ padding: '4px 10px', fontSize: '11px' }}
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
                  style={{ padding: '4px 10px', fontSize: '11px' }}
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
