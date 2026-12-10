# Changelog — Studio Pixel Art

Todas as alterações relevantes deste projeto são documentadas neste arquivo.

## [3.6.0] - 2026-12-10
### Pacote Completo v3.6.0 — 10 Recursos de Estúdio Indie (Desktop & Mobile Android, PT-BR & EN-US)
- **1. Pincel de Contorno ao Vivo (*Live Outline*) + Borracha por Cor (*Color Eraser*):**
  - *Live Outline:* desenha o miolo com a cor Primária envolvendo automaticamente com borda 1px na cor Secundária.
  - *Color Eraser:* apaga apenas pixels da cor Primária (com tolerância), ideal para limpar rascunho sem encostar na lineart.
- **2. Transformação de Carimbo (`↻90°`, `⇆H`, `⇅V`, `2×`), 12 Carimbos 16-Bit por Categoria & Meus Carimbos Salvos:**
  - Biblioteca expandida para **12 sprites 16-bit** organizados nas abas **RPG**, **Natureza** e **UI** (*Escudo Real, Moeda Ouro, Chave Mestra, Gema Diamante* + os 8 anteriores), com salvamento de carimbos personalizados em **Meus Carimbos (`★`)**.
- **3. Inclinar (*Shear*) & Esticar/Esmagar (*Squash & Stretch*) Pixel-Safe:**
  - Presets de 1 clique (`Squash 120×80%`, `Stretch 80×125%`, `Inclinar ±25%`) respeitando seleção e base dos pés.
- **4. Grades de Composição & Perspectiva:**
  - Subdivisão de **Grade de Tiles (`8×8`, `16×16`, `32×32`)**, **Regra dos Terços** e **Perspectiva de 1 e 2 Pontos de Fuga** não-destrutivos sobre o canvas.
- **5. Gerador de Efeitos de Clima & Ambiente em Loop Perfeito (Timeline VFX):**
  - Cria em 1 clique camadas animadas em loop contínuo de **Chuva**, **Neve**, **Poeira Mágica** e **Ondulação de Água / Vento**.
- **6. Exportador de Ficha de Apresentação (*Showcase Card / Portfolio PNG*):**
  - Gera em 1 clique uma ficha pronta para compartilhar (`540×380px`) com fundo degradê, título bitmap, sprite ampliado nítido, paleta `#HEX` e tira de até 6 quadros.
- **7. Modo Foco / Tela Zen (`F11` Desktop / Opções Mobile):**
  - Esconde painéis laterais, barra superior e timeline deixando ~95% da tela livre para desenhar, com pílula flutuante discreta para Desfazer e Sair do Modo Zen.
- **8. Gerador de Paletas por Harmonia Cromática + Misturador de Cores (`A ↔ B`):**
  - Gera paletas completas **Complementar, Análoga, Tríade, Pastel e Retrô** a partir da cor ativa, somado ao **Misturador 25% / 50% / 75%** clicável.
- **9. Inspetor de Cores Usadas no Canvas (*Color Usage Inspector*):**
  - Lista todas as cores presentes no sprite com contagem, `%` e `#HEX`, permitindo **Usar** ou **Mesclar com a cor mais parecida** em 1 clique.
- **10. Simulador de Daltonismo (Acessibilidade Visual):**
  - Prévia não-destrutiva em tempo real para **Protanopia**, **Deuteranopia** e **Tritanopia** no Canvas e na Prévia Ao Vivo.

## [3.5.1] - 2026-12-09
### Redesign Completo da Biblioteca de Carimbos 16-Bit com Prévia Visual Pixel-Perfect (Desktop & Mobile)
- **8 Carimbos Artísticos 16-Bit Redesenhados (13×15 a 16×13px):**
  - Substituídos os antigos carimbos simples de 2 cores por **8 sprites de pixel art profissional** com contorno *Selout*, sombreamento curvo *Hue-Shifted*, luz top-left e brilho especular: **Coração RPG**, **Espada Heroica**, **Poção Mágica**, **Chama / Fogo**, **Copa / Folhagem**, **Nuvem Fofa**, **Tijolo Medieval** e **Estrela Brilho**.
- **Modo Duplo de Cores (`Cor: 16-Bit` ↔ `Cor: Ativa`):**
  - Por padrão cada carimbo carrega sua paleta artística natural 16-bit de 6 a 8 tons; com 1 clique você também pode alternar para **Cor Ativa** para tingir automaticamente qualquer carimbo em 5 tons *Hue-Shifted* a partir da sua cor selecionada.
- **Prévia Visual Pixel-Perfect em Tempo Real (Sem Texto Cortado):**
  - **Desktop:** Grade visual 2×4 na barra lateral exibindo a miniatura SVG nítida (`crispEdges`) de cada carimbo — nada mais de botões cortados como `"Folhag"` ou `"Coraçã"`.
  - **Mobile:** Novo **Seletor Visual de Carimbos 16-Bit** (Bottom Sheet com grade 4 colunas de miniaturas PNG pixel-perfect `FilterQuality.none`), alternador `Cor: 16-Bit / Cor: Ativa` e atalhos para Capturar Seleção ou Voltar ao Lápis.

## [3.5.0] - 2026-12-09
### Pacote Completo Pro v3.5.0 — 12 Grandes Novidades (Desktop & Mobile Android, PT-BR & EN-US)
- **1. Contorno Colorido Inteligente (Selout com Hue-Shifting):**
  - Gera em 1 clique um contorno colorido harmonioso adaptado à cor de cada pixel vizinho com desvio de matiz (*Hue-Shifting*), substituindo contornos pretos chapados.
- **2. Pincel Spray / Aerógrafo + Biblioteca de Carimbos Prontos:**
  - Novo modo de tinta **Spray** com controle de densidade (`5%–90%`) para folhagens, poeira, nuvens e texturas orgânicas, somado a **6 Carimbos Prontos** (`Folhagem`, `Tijolo / Pedra`, `Nuvem`, `Brilho / Estrela`, `Coração`, `Espada`) tingidos dinamicamente com suas cores Primária/Secundária.
- **3. Value Check (Escala de Cinza Rec.709 em 1 Clique):**
  - Alterna a visualização do canvas e da prévia para Preto e Branco não-destrutivo para checar contraste e silhueta instantaneamente.
- **4. Efeitos de Combate FX na Timeline (1 Clique):**
  - Novos geradores automáticos de quadros para jogos de ação/RPG: **Hit-Flash** (piscada de dano), **Rastro de Dash** (*Afterimage*), **Tremor de Impacto** (*Screen Shake*) e **Arco de Golpe** (*Sword Smear*).
- **5. Controle de Velocidade da Prévia (`0.25×` a `2×`) + Cores Personalizadas na Casca de Cebola:**
  - Reproduza animações em câmera lenta (`0.25×`, `0.5×`), normal (`1×`) ou acelerada (`2×`), e escolha entre 3 paletas de tintura na Casca de Cebola (**Vermelho/Azul**, **Verde/Roxo**, **Âmbar/Ciano**).
- **6. Pivô por Camada (`Rigging 2D` + RotSprite no Pivô):**
  - Defina o ponto de pivô (`pivotX`, `pivotY`) em qualquer camada com marcador visual no canvas — o **RotSprite** passa a girar a peça exatamente ao redor da articulação escolhida.
- **7. Busca Rápida de Comandos (`Ctrl+K` no Desktop / Lupa Rápida no Mobile):**
  - Paleta de comandos com busca instantânea e navegação por teclado (`↑/↓/Enter/Esc`) cobrindo ferramentas, filtros, Combate FX, carimbos, perfis retrô, paletas, exportações e idioma.
- **8. Modo Desafio Retrô (Limitador de Console Ao Vivo):**
  - Perfis de orçamento de cores em tempo real para **Game Boy (4 cores)**, **NES 8-Bit (16 cores)**, **PICO-8 (16 cores)** e **SNES 16-Bit (32 cores)**, com contador vivo no HUD e botão 1-clique para **Quantizar** quando o limite for ultrapassado.
- **9. Templates Prontos de Início Rápido:**
  - Crie projetos instantâneos no diálogo Novo Projeto: **Personagem RPG (32×32)**, **Ícone Inventário (16×16)**, **Emote Twitch/Discord (32×32)**, **Tileset Plataforma (16×16 com Mosaico 3×3 já ativo)** e **Retrato/Avatar (64×64)**.
- **10. Exportador `.ICO` Windows Multi-Resolução (`16/32/48/64/256px`) & Kit Emotes (`28/56/112/512px`):**
  - Gere ícones nativos `.ico` prontos para desktop/favicon e o pacote completo de emotes para Twitch/Discord/WhatsApp sem distorção.
- **11. Exportador SVG Pixel-Perfect, CSS `box-shadow` & Código Embarcado / Hardware:**
  - Exporte diretamente para **SVG vetorial nítido (`crispEdges`)**, **CSS `box-shadow` puro**, **C/C++ ARGB8888**, **Arduino OLED 1-bit (`PROGMEM`)**, **MicroPython (`bytearray`)** e **PICO-8 Hex Sprite**.
- **12. Auto-Tiling Inteligente (`9-Slice / Wang 4-bit`) no Editor de Mapa de Blocos:**
  - Ative **Auto-Tile 9-Slice** no Tilemap Painter (Desktop e Mobile) para conectar automaticamente cantos, bordas e miolos ao pintar fases.

## [3.4.2] - 2026-12-09
### Redesign da Central de Ajuda & Tutoriais para Leitura Clara e Sem Poluição Visual (Desktop & Mobile Android)
- **Cartões Expansíveis (Acordeão Inteligente) sem "Parede de Texto":**
  - Cada tópico agora aparece como um cartão limpo e fácil de escanear (número + título em alto contraste + resumo em 1 linha + atalho + contagem de passos), mantendo apenas o 1º tópico aberto por padrão (e abrindo automaticamente ao pesquisar ou clicar em **`Expandir tudo`**).
  - Removida a barra duplicada de tags rápidas no topo do Desktop para dar mais área livre de leitura.
- **Tipografia de Alto Contraste & Linha do Tempo Visual de Passos:**
  - Títulos mudaram de vermelho sobre roxo para texto primário nítido (`14.5px`), largura de linha confortável (`72ch`), espaçamento generoso (`line-height: 1.62`) e trilha vertical conectando os passos numerados (`1 → 2 → 3 → 4`) sem caixas pesadas em volta de cada frase.
  - Destaque automático em **negrito** do termo inicial antes de `:` e realce em chips sutis para nomes de botões entre aspas (`"Enquadrar"`, `"Novo Quadro"`).
- **Blocos de Exemplo e Dica Mais Calmos:**
  - `Exemplo Prático` e `Dica de Estúdio` redesenhados com borda lateral discreta e fundo suave de baixa saturação, tanto no Desktop quanto no Mobile Android.

## [3.4.1] - 2026-12-09
### Redesign da Barra Lateral de Ferramentas Desktop (Grade 2 Colunas `124px`)
- **Barra Lateral Esquerda Espaçosa & Organizada (`124px` em 2 Colunas):**
  - Substituída a antiga coluna estreita (`62px` de 1 coluna) por um dock profissional em **grade de 2 colunas (`124px`)** com botões de ferramentas maiores (`34px` de altura), atalhos bem alinhados e barra ativa interna sem cortes na borda.
  - A 15ª ferramenta (`Mover / V`) agora ocupa a largura dupla na última linha da grade, deixando o bloco 100% simétrico e reduzindo drasticamente a altura vertical para que as cores Primária/Secundária fiquem sempre visíveis sem cortes.
- **Fim de Cortes e Textos Esmagados:**
  - Botões de tamanho de pincel (`1px`, `2px`, `4px`), `Linha`/`Cheio`, Simetria, **`Pixel Perfeito`**, seletor de **Modo de Tinta (`Normal`, `Luz +`, `Somb -`, `Pont. 50`)** e **`Carimbo`** (com ícone nítido) agora têm largura confortável e zero truncamento.
- **Modo Canhoto Desktop Corrigido:**
  - Ajustada a inversão real das colunas de CSS Grid quando o Modo Canhoto está ativo.

## [3.4.0] - 2026-12-09
### Internacionalização Completa: Português (Brasil) & English (US) (Desktop & Mobile Android)
- **Seletor Instantâneo de Idioma (`pt-BR` ↔ `en-US`) em 1 Clique:**
  - **Desktop (Windows/Tauri):** Novo botão `PT`/`EN` direto na barra superior (`TopMenuBar`) e opção **Idioma / Language** dentro do menu `Visualizar ▾`, com persistência em `localStorage` (`studio_pixel_art_locale`) e sincronia automática de `<html lang="...">`.
  - **Mobile (Android/Flutter):** Novo botão rápido `PT`/`EN` na barra de modos e item **Idioma: Português (Brasil) / Language: English (US)** nas **Opções do Estúdio (`⚙`)**.
- **Limpeza Completa de Termos em Inglês Soltos no Modo Português (Brasil):**
  - Termos que antes apareciam em inglês no modo PT-BR agora estão 100% traduzidos: `Cheio`/`Linha` (antes `Full`/`Line`), `Reproduzir` (antes `Play`), `Avanço`/`Reverso`/`Vai-e-Volta` (antes `Forward`/`Reverse`/`Ping-Pong`), `Multiplicar`/`Adicionar`/`Sobrepor` (antes `Multiply`/`Add`/`Overlay`), `Desl.` (antes `Off`), `100% Offline` (antes `Local-First`), `Recorte Auto` (antes `Auto-Trim`), `Brilho` (antes `Glow`), `Mosaico 3×3` (antes `Tilemap 3×3`), `Casca de Cebola` (antes `Onion Skin`), `Caminhada/Parado/Corrida/Pulo/Ataque/Dano` (antes `Walk/Idle/Run/Jump/Attack/Hit`) e `Quadro Interm.` (antes `In-Between`).
- **Interface 100% Traduzida para English (US):**
  - Todas as 15 ferramentas, barras, painéis laterais (Cores, Camadas, Foto → Pixel, Assistentes, Prévia), Linha do Tempo, diálogos (Novo Projeto, Arquivos/Galeria/Exportação, Recorte, Mapa de Blocos, Histórico Visual, Central de Ajuda) e opções do app Desktop e Mobile alternam instantaneamente entre **Português (Brasil)** e **English (US)**.

## [3.3.2] - 2026-12-09
### Instalador Windows Personalizado (Setup NSIS & MSI) — Ícone Exclusivo, Arte Espírito do Pixel e Idioma PT-BR
- **Ícones Exclusivos de Instalação & Desinstalação (`setup-icon.ico` / `uninstall-icon.ico`):**
  - Ícone multi-resolução (`16×16` até `256×256`) combinando o emblema oficial HD do **Studio Pixel Art** com borda luminosa dourado→ciano e selo de instalação dedicado (mais ícone coral dedicado para o desinstalador).
- **Telas Personalizadas do Instalador Windows (NSIS `Setup.exe` & WiX `.msi`):**
  - Arte lateral personalizada **Espírito do Pixel** (`nsis-sidebar.bmp` `164×314` e `wix-dialog.bmp` `493×312`) para as telas de Boas-Vindas e Conclusão.
  - Cabeçalhos personalizados (`nsis-header.bmp`, `nsis-uninstaller-header.bmp` e `wix-banner.bmp`) com o emblema oficial HD.
- **Português do Brasil & Marca Unificada no Windows:**
  - Instaladores NSIS (`PortugueseBR`) e MSI (`pt-BR`) totalmente em Português do Brasil, com `productName: "Studio Pixel Art"`, pasta `"Studio Pixel Art"` no Menu Iniciar e opção de instalação para usuário atual ou todos os usuários (`installMode: "both"`).

## [3.3.1] - 2026-12-09
### Atualização Completa da Central de Ajuda, Tutoriais, Tour Guiado, Mapa de Atalhos & Configurações (Desktop & Mobile Android)
- **Central de Ajuda & Manual Desktop (`HelpCenterDialog.tsx`):**
  - Marca 100% unificada para **`Studio Pixel Art`** em cabeçalhos, manual e Tour Guiado (7 Passos).
  - Novos capítulos detalhados e ações interativas ("Testar Agora") cobrindo todas as novidades da série `v3.1–v3.3`: Pincéis Pro (*Shading*, *Dither*, Carimbo), Gradiente (`D`), Curva Bézier (`C`), Polígono (`Y`), Texto Pixel (`T`), Laço (`Q`), Varinha (`W`), RotSprite, Filtros Rápidos, Cleaner, Grade Isométrica 2:1 (`Alt+I`), Editor de Mapa de Tiles, Histórico Visual & Antes/Depois, Alpha Lock, Clipping Mask (`↳`), Pastas, Linked Cels, 20 Paletas, Paleta Viva, Skins HSL, Rampas, Tweening, Áudio Waveform, Luz Dinâmica 2D (Normal Map), Pacote Game Dev 1-Clique, Backup `.pxbackup` e Modo Canhoto.
  - Testador Interativo de Atalhos atualizado com todos os novos atalhos ABNT2 e acesso direto à Central de Ajuda no menu `Visualizar ▾`.
- **Central de Ajuda & Configurações Mobile (`mobile_dialogs.dart`):**
  - Cabeçalho atualizado para **`Central de Ajuda & Tutoriais — Studio Pixel Art`** com 7 abas organizadas (incluindo nova aba dedicada **`Pro: RotSprite & Luz 2D`**).
  - Novo diálogo **`Personalizar Barra de Polegar`** (1 a 5 atalhos configuráveis) e acesso direto à **Central de Ajuda & Tutoriais** dentro de **Opções do Estúdio (`⚙`)**.
- **Documentação (`docs/SHORTCUTS.md`):**
  - Guia de atalhos e gestos multi-toque atualizado para o `Studio Pixel Art v3.3.1`.

## [3.3.0] - 2026-12-09
### Mega Atualização Pro — Texto Pixel, Laço/Polígono, RotSprite, Filtros Rápidos, Normal Map 2D + Luz Dinâmica, Paleta Viva, Cleaner, Pastas & Clipping Mask, Áudio Waveform, Game Dev 1-Clique, Backup PC ↔ Celular & Modo Canhoto (Desktop & Mobile Android)
- **Ferramenta Texto Pixel Art (`T`) com Fontes *Bitmap* Embutidas:**
  - Fontes *pixel-perfect* `3×5` e `5×7` embutidas sem *anti-aliasing*, com opções de **Contorno 1px** (Cor Secundária) e **Sombra Projetada 1px** integradas ao histórico de Undo/Redo.
- **Laço Livre (*Lasso Select*, `Q`) & Polígono Livre (`Y`):**
  - Seleção irregular a mão livre com máscara poligonal *scanline* exata (respeitada ao apagar e inverter seleção) e desenho de polígonos fechados em contorno ou preenchido.
- **Rotação Livre *RotSprite* (`-180°` a `+180°`) & Redimensionar Seleção (`25%–300%`):**
  - Algoritmo *RotSprite* com *upscale* EPX (`Scale2x × 2 = 4×`) + rotação de alta precisão + *downsample* centralizado preservando diagonais limpas, além de redimensionamento *Nearest-Neighbor* da seleção/camada.
- **Filtros Rápidos de Acabamento (*Drop Shadow*, *Glow* & Borda Dupla):**
  - Aplica sombra projetada, brilho externo colorido (*outer glow*) e borda dupla estilo *sticker* em 1 clique com Undo atômico.
- **Gerador Automático de *Normal Map* 2D + Preview com Luz Dinâmica 2D:**
  - Gera *Normal Map* 2D por gradiente Sobel (`_normal.png`) pronto para Godot/Unity e permite arrastar uma luz 2D ao vivo diretamente sobre o painel de Preview.
- **Paleta Viva (*Live Palette Remap*):**
  - Editar qualquer cor da paleta com a **Paleta Viva** ativa remapeia automaticamente todos os pixels daquela cor na animação inteira ao vivo.
- **Limpeza Automática de Pixel Art (*Orphans & Jaggies Fixer*):**
  - Remove pixels órfãos isolados e corrige cantos duplos em `"L"` (*jaggies*) em 1 clique.
- **Grupos / Pastas de Camadas (*Layer Folders*) + *Clipping Mask* Não-Destrutiva:**
  - Agrupe camadas em pastas com visibilidade em bloco (`toggleGroupVisibility`) e ative **Clipping Mask (`↳`)** para recortar luzes, sombras e texturas automaticamente pela silhueta da camada base abaixo.
- **Sincronia de Áudio na Timeline (`.wav` PCM + *Waveform*):**
  - Carregue faixas de áudio diretamente na Linha do Tempo com visualização de forma de onda (*waveform*) sincronizada aos frames.
- **Pacote de Exportação 1-Clique (*Game Dev Bundle*):**
  - Gera de uma só vez: **Spritesheet Empacotado (*Auto-Trim*) + JSON da engine + Normal Map 2D + GIF 4× + Manifesto**.
- **Backup Portátil PC ↔ Celular (`.pxbackup`):**
  - Exporta e importa todas as criações da Galeria Visual e paletas personalizadas em um único arquivo `.pxbackup` compatível entre Desktop e Android.
- **Modo Canhoto (*Left-Handed Mode*) + Barra de Polegar Customizável:**
  - No Mobile, barra flutuante de polegar configurável (`Desfazer`, `Conta-gotas`, `Alpha Lock`, `Trocar Cores`) com troca de lado instantânea no **Modo Canhoto**; no Desktop, opção no menu `Visualizar ▾` espelha a barra de ferramentas.
- **Regressão Automatizada:**
  - Suíte expandida para **162 testes automatizados** (`99` Vitest + `6` Rust + `57` Flutter) cobrindo todas as 12 funcionalidades em Desktop e Mobile.

## [3.2.0] - 2026-12-09
### Mega Atualização — Alpha Lock, Gradiente Dither, Curva Bézier, Skins HSL, Rampas, Eixo de Simetria Arrastável, Tolerância/Inverter Seleção, Tweening/Partículas, Spritesheet Auto-Trim, Preview Cenário/CRT, Tilemap Painter & Histórico Visual (Desktop & Mobile Android)
- **Trava de Transparência (*Alpha Lock*) por Camada:**
  - Novo botão de gota (`Alpha Lock`) em cada camada no Desktop e Mobile: restringe pintura, balde, formas, curvas e gradientes aos pixels já desenhados (sem nunca borrar fora da silhueta), com preservação no formato `.pxforge`.
- **Ferramenta Gradiente Pixel Art (`D`) — Linear & Radial + Dithering Bayer 4×4:**
  - Arraste com preview ao vivo entre Cor Primária e Secundária, escolhendo modo **Linear** ou **Radial** e **Dithering Bayer 4×4** ou transição sólida suave.
- **Curva Bézier / Arco Pixelado (`C`):**
  - Traça arcos e curvas Bézier quadráticas nítidas com controle de curvatura (`-100%` a `+100%`) e preview em tempo real antes de confirmar.
- **Eixo de Simetria Arrastável / Customizável:**
  - Linhas guia visuais sobre o canvas e controles rápidos (`◀` / `▶` / `Centro`) para posicionar o eixo de simetria em qualquer coordenada X/Y.
- **Ajuste de Matiz / Saturação / Brilho (*Skins HSL*) + Gerador Automático de Rampas (*Hue-Shifting*):**
  - Recolorir camada, frame ou animação inteira ao vivo para criar *skins* e variações de inimigos em segundos.
  - Botões **`+ Rampa 5`** e **`+ Rampa 7`** geram automaticamente rampas harmoniosas com sombras frias e luzes quentes na paleta ativa.
- **Tolerância no Balde & Varinha (`0–64`) + Inverter Seleção (`Ctrl+Shift+I`):**
  - Preenche ou seleciona áreas com variações leves de cor e permite inverter a região selecionada para apagar, pintar gradientes ou recolorir a área externa.
- **Gerador de *Tweening* & Partículas (4–12 Frames):**
  - 5 presets instantâneos (**Flutuar**, **Quicar**, **Pulso**, **Brilho Metálico** e **Fumaça/Partículas**) com 1 único passo de Undo.
- **Spritesheet Empacotado (*Auto-Trim / Crop*):**
  - Opção para remover automaticamente bordas transparentes desperdiçadas de cada frame ao exportar para Godot, Unity, Unreal e JSON (`trimmed: true`, `spriteSourceSize`, `sourceSize`).
- **Preview em Cenário (*Dia / Noite / Caverna*) + Filtro Retrô CRT:**
  - Teste animações sobre cenários prontos e com simulação opcional de scanlines CRT no painel de Preview (Desktop e Mobile).
- **Editor de Mapa de Tiles (*Tilemap Painter*):**
  - Modal interativo para pintar mapas de fase usando os frames do projeto como *tiles* e gerar o mapa completo em 1 clique.
- **Histórico Visual Clicável & Comparador Antes/Depois:**
  - Navegue por todos os passos da criação em 1 clique e compare o snapshot "Antes" com o estado atual de forma não-destrutiva.
- **Regressão Automatizada:**
  - Suíte expandida para **160 testes automatizados** (`98` Vitest + `6` Rust + `56` Flutter).

## [3.1.0] - 2026-12-09
### Super Atualização Pro — Pincéis Artísticos, Varinha, Carimbo, Radial/Iso, Linked Cels, GIF/Spritesheet, Timelapse & Galeria (Desktop & Mobile Android)
- **Marca Unificada na UI (`Studio Pixel Art`) + 6 Paletas Clássicas Embutidas:**
  - Unificação completa do nome **`Studio Pixel Art`** em cabeçalhos, splash screens, título de janela e manifesto Android (Desktop e Mobile).
  - Adicionadas 6 paletas lendárias da cena pixel art (CC0): **PICO-8 (16)**, **Sweetie 16**, **Endesga 32**, **Apollo 24**, **GameBoy Pocket (4)** e **Resurrect 32** em ambos os apps.
- **Pincel de Luz & Sombra por Rampa (*Shading Brush* com *Hue-Shifting*) + Pincel de Dithering (`25% / 50% / 75%`):**
  - Novo seletor de **Modo de Tinta** (`Normal`, `Luz +`, `Sombra -`, `Dith 50%`, `Dith 25%`, `Dith 75%`): clareia ou escurece seguindo a rampa da paleta ativa (com fallback artístico *Hue-Shifting* quente/frio) e aplica padrões Bayer 4×4 / xadrez 50% entre Cor Primária e Secundária.
- **Varinha Mágica (`W`), Transformações na Seleção & Pincel Carimbo (*Custom Brush*):**
  - Nova ferramenta **Varinha Mágica** (BFS 4-conectado) para selecionar instantaneamente regiões contíguas de mesma cor.
  - Transformações de **Flip H / Flip V / Rotação 90°** agora respeitam a seleção ativa também no Mobile (100% em paridade com o Desktop).
  - Botão **Carimbo (*Custom Brush*)** captura a área selecionada (ou camada ativa) e permite carimbar sprites/folhagens com suporte a simetria.
- **Grade Isométrica (`2:1` — `Alt+I`) & Simetria Radial (`4×` e `8×` Mandala):**
  - Overlay nítido de **Grade Isométrica 2:1** no Desktop (`Visualizar ▾`) e Mobile (`Opções do Estúdio`).
  - Ciclo de Simetria expandido com **Radial 4× (`Rad4`)** e **Mandala 8× (`Rad8`)** para escudos, flores, runas e efeitos mágicos.
- **Células Vinculadas (*Linked Cels*) por Camada:**
  - Ícone de corrente (`Link`) em cada camada no Desktop e Mobile: sincroniza automaticamente edições e novos frames em todos os quadros da animação (ideal para cenários/fundos fixos) com preservação no formato `.pxforge`.
- **Importar GIF Animado (`.gif`) & Fatiar Spritesheet PNG (`Cols × Linhas`):**
  - Decodificador GIF87a/89a LZW completo (100% nativo em TypeScript e Dart) para reabrir qualquer GIF animado em frames editáveis.
  - Importador de **Spritesheet PNG fatiado** por grade configurável (`Colunas × Linhas`).
- **Exportar Timelapse da Criação (GIF89a):**
  - Reconstrói automaticamente um GIF animado com a evolução passo a passo da arte a partir do histórico de edição, pronto para redes sociais.
- **Modo Carimbo Livre da Referência (*Stamp & Fit*):**
  - Controles de **Escala (`25%–100%`)** e **Posição X / Y** para carimbar referências pixelizadas exatamente onde desejar no quadro.
- **Galeria Visual de Projetos (*Meus Projetos*):**
  - Nova galeria integrada com miniaturas pixel art *Nearest-Neighbor*, permitindo **Salvar na Galeria**, **Abrir em 1 clique**, **Duplicar** e **Excluir** no Desktop e Mobile Android.
- **Regressão Automatizada:**
  - Suíte expandida para **158 testes automatizados** (`97` Vitest + `6` Rust + `55` Flutter).

## [3.0.0] - 2026-12-08
### Redesign Completo de Layout & Design — "Studio Clean" (Desktop & Mobile Android)
- **Desktop — Interface *Canvas-First* e Abas Focadas:**
  - **Painel Direito refatorado em 4 abas focadas (1 painel por vez):** `Cores` *(padrão ao abrir)*, `Camadas`, `Foto→Pixel` e `Assist.` — eliminando a parede infinita de 5 painéis empilhados na primeira visita.
  - **Barra Superior Minimalista em 3 Zonas:** Esquerda (`Novo`, `Salvar`, `Desfazer/Refazer`, nome e dimensões), Centro (`Desenhar` | `Animar` | `Foto → Pixel`) e Direita (novo popover **`Visualizar ▾`** agrupando Grade, Pixel Perfect, Tilemap 3×3, Onion Skin, Timeline, Zoom e Tour + `Painel`, `Tema`, `Ajuda` e botão primário **`Exportar`**).
  - **Timeline Sob Demanda:** inicia recolhida numa faixa discreta de 28px no modo **Desenhar** (liberando +120px para o canvas) e expande automaticamente ao entrar no modo **Animar** ou clicar na faixa.
  - **Zero Ruído Técnico & Boas-Vindas:** removidos `DirtyRect`, códigos `RF-xxx` e telemetria bruta da vista principal; adicionada barra discreta de **"Primeiros Passos"** sobre o canvas vazio (desaparece automaticamente no 1º pixel desenhado).
  - Contraste de checkboxes corrigido para branco sobre Coral Rubi nos Temas Escuro e Claro.
- **Mobile Android — Redesign *Pocket Clean*:**
  - **TopBar Enxuta (5 ações vitais):** `Desfazer`, `Refazer`, `Exportar`, `Ajuda` e novo botão **`Opções (⚙)`** abrindo uma **Bottom Sheet "Opções do Estúdio"** legível em português com switches e explicações para *Novo Projeto*, *Grade*, *Lupa de Dedo*, *Onion Skin* e *Tema Claro/Escuro*.
  - **Palco Maximizado:** removida a faixa fixa de referência quando nenhuma foto está carregada (devolvendo +45px ao canvas), aba **Cores** como padrão ao abrir, rótulos claros em português (`Desenhar`, `Animar`, `Foto & IA`, `PP`, `3×3`, `Frames`, `Painel`) e dica sutil de primeiros passos no canvas vazio.
- **Regressão Automatizada:**
  - Suíte expandida para **156 testes automatizados** (`96` Vitest + `6` Rust + `54` Flutter).

## [2.4.0] - 2026-12-08
### Lápis Pixel Perfect, Substituir Cor Global (3 Escopos), Exportação 1x–16x, Tilemap 3×3 & Lupa de Dedo (Desktop & Android)
- **Lápis *Pixel Perfect* (`Alt+P` no Desktop / botão na TopBar Mobile):**
  - Remove automaticamente "pixels duplos em L" (L-corners) em tempo real durante traços livres de `1px`, mantendo curvas e diagonais limpas no estilo clássico profissional, 100% compatível com Simetria e Undo único.
- **Substituir Cor Global (*Color Replace*) em 3 Escopos (Desktop & Mobile):**
  - Nova barra dedicada na aba Paleta com preview `#Primária → #Secundária` e escolha de escopo: **Camada atual (`cel`)**, **Frame atual (todas as camadas)** ou **Animação inteira (`document`)**, com 1 único passo de Undo.
- **Exportação Escalada *Nearest-Neighbor* (`1x / 2x / 4x / 8x / 16x`) + Fundo Transparente ou Sólido (PNG & GIF89a):**
  - Agora tanto PNG quanto GIF animado podem ser exportados em até `16x` com pixels 100% nítidos e opção de cor de fundo sólida — prontos para WhatsApp, Discord e redes sociais (Desktop e Mobile Android).
- **Modo Tilemap / Textura Infinita (`3×3` ao vivo — `Alt+M`):**
  - Renderiza as 8 cópias vizinhas ao redor do quadro principal em tempo real (GPU no Mobile e Canvas dedicado no Desktop) com borda guia central para criar pisos, paredes e cenários *seamless*.
- **Lupa de Dedo (*Finger Loupe* `9×9`) no Mobile Android:**
  - Visor ampliado automático no canto oposto ao dedo durante o toque/arraste (Lápis, Borracha e Conta-gotas), com mira central exata, coordenadas `(x, y)` e amostra da cor sob o dedo — alternável na TopBar.
- **Regressão Automatizada:**
  - Suíte expandida para **154 testes automatizados** (`95` Vitest + `6` Rust + `53` Flutter).

## [2.3.0] - 2026-12-08
### Auto-Desenho da Referência Direto no Quadro, Separação em 3 Camadas & Paleta `#HEX` (Desktop & Mobile Android)
- **Desenhar Referência Direto no Quadro (1 Clique & Auto ao Importar):**
  - Novos controles unificados no Desktop (`Alt+A`) e Mobile Android para desenhar a imagem convertida em pixel art direto no canvas sem trabalho manual.
  - **4 modos de destino:** `+ Nova Camada`, `Mesclar na Ativa` (preservando transparência; cria nova camada automaticamente se a ativa estiver bloqueada), `Substituir Ativa` e **`Separar 3 Camadas`**.
  - Opções práticas: **`Desenhar automaticamente ao importar`**, **`Todos os frames`**, **`Ocultar fundo guia após desenhar`** (evita a confusão visual de apagar com a Borracha e a guia continuar por baixo) e **`+ Importar Paleta`**.
- **Auto-Separação Inteligente em 3 Camadas (`Contorno`, `Cores Base`, `Sombras & Luzes`):**
  - Particiona deterministicamente 100% dos pixels opacos em 3 camadas editáveis com fidelidade pixel-a-pixel ao recompor e 1 único passo de Undo (`Ctrl+Z` / toque de 2 dedos).
- **Auto-Desenho Animado (*Auto-Paint* ao vivo — `Alt+Shift+A`):**
  - Pinta a imagem pixel a pixel a 60fps em **Ordem Artística** (`Contorno → Cores Base → Sombras & Luzes`) ou **Por Cor**, exibindo barra de progresso + swatch `#HEX` atual + botões **`Concluir Agora`** e **`Cancelar`** (restaura o quadro intacto).
- **Paleta da Referência com Códigos `#HEX` Ao Vivo (Desktop & Mobile):**
  - Exibe todas as cores da imagem convertida ordenadas por cobertura (`%`) com código **`#RRGGBB`** em fonte monoespaçada: clique/toque aplica como Cor Primária, botão direito/long-press aplica como Cor Secundária, cópia individual por `#HEX` e botão **`Copiar #HEX`** (todas as cores).
- **Regressão Automatizada:**
  - Suíte expandida para **152 testes automatizados** (`94` Vitest + `6` Rust + `52` Flutter).

## [2.2.1] - 2026-12-07
### Correção Completa do Tema Claro (Desktop & Mobile Android)
- **Desktop — Bug Crítico de Especificidade CSS Corrigido:**
  - `.pf-workspace[data-identity='spirit']` possuía especificidade maior (`0,2,0`) que `[data-theme='light']` (`0,1,0`), mantendo todo o aplicativo Desktop escuro mesmo ao ativar o Tema Claro. Os temas escuros de identidade agora são escopados em `.pf-workspace[data-theme='dark'][data-identity='...']` e o Tema Claro agora usa `:root[data-theme='light'], [data-theme='light'], .pf-workspace[data-theme='light']` com destaque unificado Coral Rubi (`#e11d48`) e `--pf-on-accent: #ffffff`.
  - `App.tsx` sincroniza `document.documentElement.setAttribute('data-theme', theme)` automaticamente na inicialização e em cada alternância.
  - Removidos fundos/cores escuras fixas em `.pf-viewport-toast`, `.pf-play-btn`, `.pf-btn--primary`, `.pf-help-nav-btn--active`, `.pf-boot-res-pill`, `PixelBootScreen.tsx`, `ImageReferenceCard.tsx`, `PalettePanel.tsx` e `ImageCropDialog.tsx`.
- **Mobile Android — Contraste & Polimento do Tema Claro (*Slate Clean*):**
  - `ThemeData` agora define `dialogTheme` (`titleTextStyle`/`contentTextStyle`) e `chipTheme` (`ActionChip`/`ChoiceChip`) com contraste explícito para o Tema Claro.
  - Sombra da Splash Screen adaptada dinamicamente ao Tema Claro (`0x280F172A`).
- **Regressão Automatizada:**
  - Suíte expandida para **150 testes automatizados** (`93` Vitest + `6` Rust + `51` Flutter), incluindo proteção estática de especificidade CSS no Desktop e validação de `ThemeData` / `Dialog` / `Chip` no Mobile.

## [2.2.0] - 2026-12-07
### Atalhos ABNT2 Aprimorados, Gestos Multi-Toque Refinados & Tutoriais Interativos (Desktop e Mobile)
- **Mapeamento de Teclas Desktop (100% Compatível com ABNT2):**
  - Novos atalhos imunes a *dead keys* do teclado brasileiro: `Shift+G` (Grade), `Shift+T` (Timeline), `B` ou `P` (Lápis), `Shift+O` / `Alt+O` (Auto-Outline 1px), `Alt+R` (Mostrar/Ocultar Referência), `Alt+W` (Alternar Modo da Referência), `Alt+Q` (Pixel Art ↔ Original), `Alt+V` (Visibilidade da Camada), `Alt+L` (Bloquear Camada), `Alt+T` (Tema Escuro ↔ Claro), além de compatibilidade física `BracketLeft`/`BracketRight`/`Backquote`.
  - Proteção de foco em `Enter` para não disparar Play da timeline ao acionar botões focados.
- **Gestos Táteis & Teclado Físico no Mobile Android:**
  - Proteção anti-Undo acidental após pinça de zoom (`_didPinchZoomInGesture`) e Pan silencioso com 2 dedos sem spam de Toast.
  - **Conta-gotas ao vivo ao segurar e deslizar 1 dedo** (`onLongPressMoveUpdate`) com **amostra visual da cor + `#HEX`** no Toast HUD.
  - Toque duplo no Modo Pan centraliza o canvas, e suporte a **teclado físico (Bluetooth/Tablet)** para ferramentas e Undo/Redo.
- **Tutoriais Atualizados e Muito Mais Interativos (Desktop & Mobile):**
  - **Desktop:** **Laboratório Interativo de Atalhos (Detector Ao Vivo)** na Central de Ajuda (pressione qualquer tecla para ver a função e destacar na tabela), botões **"Praticar no Estúdio →"** em cada tópico e botão **"Praticar Agora"** em cada passo do Tour Guiado.
  - **Mobile:** nova aba **"Treinar Gestos (Ao Vivo)"** (`MobileGesturePlayground`) com arena tátil real e checklist de 5 missões interativas, conteúdo atualizado `v2.2.0` e botões **"Testar no Estúdio →"** em cada card.
  - Suíte expandida para **148 testes automatizados** (`92` Vitest + `6` Rust + `50` Flutter).

## [2.1.1] - 2026-12-07
### Corrigido (Desktop & Mobile Android)
- **Conta-gotas (`Eyedropper`) na Imagem de Referência:**
  - **Referência "Por Baixo" (`underlay` / `both`):** ao usar o Conta-gotas (`I`, `Alt+Clique`, toque ou long-press) sobre um pixel transparente do canvas, o editor agora amostra automaticamente a cor exata da imagem de referência (mapeando proporcionalmente tanto no modo *Pixel Art* quanto no *Original* com recorte).
  - **Referência "Do Lado" (`side_by_side` / `both`):** clicar/tocar ou arrastar diretamente sobre o painel lateral de referência captura a cor na hora (Desktop: botão esquerdo = cor primária, botão direito = secundária; Mobile: toque = cor primária, segurar/arrastar = secundária).
  - **Camadas bloqueadas/ocultas:** o Conta-gotas (leitura pura de cor) agora funciona normalmente mesmo quando a camada ativa está bloqueada ou oculta.
  - Suíte expandida para **146 testes automatizados** (`91` Vitest + `6` Rust + `49` Flutter).

## [2.1.0] - 2026-12-07
### Paridade Total Mobile Android (.apk) ↔ Desktop, Renderização GPU, SAF Nativo & Identidade Unificada
- **I/O Nativo Real no Android (`Storage Access Framework`):**
  - Novos handlers nativos em `MainActivity.kt` (`ACTION_OPEN_DOCUMENT` / `ACTION_CREATE_DOCUMENT`) e ponte `AndroidFileBridge` em Flutter.
  - *"Abrir Galeria"* importa fotos reais (`PNG/JPG/WebP`) do celular com decodificação nativa `dart:ui` e pipeline PDI completo (substituindo a importação de exemplo fixa).
  - Exportação real de arquivos no armazenamento Android para `.pxforge`, `.png`, `.gif` (GIF89a), `.aseprite` e **Spritesheets completos (PNG + JSON Godot/Unity)** sem limite de 1 MB do Clipboard; adicionados botões nativos *"Abrir .pxforge"* e *"Importar .aseprite"*.
- **Motor de Renderização GPU & Precisão de Gestos Mobile:**
  - `PixelCanvasPainter` migrado de loops `drawRect` por pixel para cache GPU `ui.Image` (`PixelRasterSlot`, `FilterQuality.none`) + quadriculado `ImageShader` 2×2 em 1 chamada GPU (`CheckerboardTileCache`), com memoização de `compositedFrameBuffer`/`onionSkinBuffer`.
  - Zoom por pinça ancorado no ponto focal exato dos dedos (`focalLocalOffset`), offset de pincéis pares (`2px`/`4px`) alinhado ao Desktop (`(size - 1) ~/ 2`), referência *Original* respeitando o recorte `effectiveCropRect` e proporção lateral fiel, e Toast com auto-dismiss (`2.6s`).
- **Identidade Visual Unificada (*Espírito do Pixel* + *Slate Clean*) & Ergonomia:**
  - Novo `StudioThemePalette` eliminando todos os `#F59E0B` antigos e fundos escuros fixos no Tema Claro (Central de Ajuda, Toast, Banner de Camada Bloqueada, Splash Screen e modais), com sincronização de `SystemUiOverlayStyle`.
  - Alvos de toque ampliados na TopBar, Zoom HUD e lista de camadas; botões para recolher/expandir **Timeline** e **Painel Inferior**; dropdowns estilizados; paleta em grade adaptativa e zero overflow em `360×640` e `640×360`.
- **Paridade Funcional Completa na UI Mobile (Fase 4):**
  - **Seleção Retangular (`selectRect`)** com marquee de alto contraste + **Copiar, Recortar, Colar, Mover Seleção e Apagar Seleção** com Undo/Redo.
  - **Camadas completas na UI:** Slider de **Opacidade (`0–100%`)**, seletor de **Blend Mode (`Normal`, `Multiply`, `Add`, `Overlay`)**, **Renomear**, **Duplicar**, **Subir/Descer** e **Mesclar Abaixo**.
  - **Timeline avançada:** **Duração editável por frame (`ms`)**, **Loop**, **Direção (`→` / `←` / `⇄ Ping-Pong`)** e **Mini Painel Flutuante de Preview Ao Vivo (`1x/2x/4x`)**.
  - **Paleta & Assistentes:** **Círculo Cromático com código HEX, Saturação, Brilho e Harmonias clicáveis**, botão **"Reduzir 8 cores" (K-Means++)**, seletor de **Direção da Luz** e slider de **Opacidade da Guia**.
  - Suíte expandida para **144 testes automatizados** (`90` Vitest + `6` Rust + `48` Flutter).

## [2.0.1] - 2026-12-02
### Corrigido e Otimizado (Auditoria Técnica Carbon — Hardening Desktop, Rust & Mobile Flutter)
- **Persistência Nativa, Exportação Real em Disco e Autosave HD (Tauri / Rust):**
  - Resolução automática de nomes simples de arquivo para `%USERPROFILE%\Documents\PixelForge Studio` em builds instalados (`C:\Program Files\...`), eliminando falhas `Access is denied (os error 5)` ao salvar/exportar pela primeira vez.
  - Novos comandos IPC atômicos nativos (`export_gif_atomic`, `export_json_atomic`, `export_aseprite_atomic`, `save_autosave_recovery_native`, `load_autosave_recovery_native`, `discard_autosave_recovery_native`) com escrita `.pid.seq.tmp` e retentativa contra bloqueios transitórios do Windows Defender.
  - Sincronização das chaves de armazenamento e limpeza do Modo Seguro na `splashStateMachine.ts`.
- **Motor Raster, Blend Modes, Rotação Retangular e Histórico (`Undo/Redo` & `isDirty`):**
  - Implementação matemática real dos modos de mesclagem **`multiply`**, **`add`** e **`overlay`** + suporte a `cel.offsetX`/`cel.offsetY` em `blendBufferSourceOver`, `compositeFrameLayers` e `mergeLayerDown` (Desktop e Mobile).
  - Rotação de 90° (`CW`/`CCW`) **sem perda de pixels** em documentos retangulares (`W != H`, ex.: `64×32 ↔ 32×64`) e atualização proporcional de `selectionRect`.
  - Scanlines diretas em retângulos e elipses preenchidos (eliminando milhões de alocações em grades HD `1920×1080`), preservação de escalas fracionárias (`150% = 1.5x`) e `skipOnionSkin` durante traços contínuos.
  - Rastreamento preciso de `isDirty` via comando salvo (`peekUndoId`) após `Save → Undo → Redo`, nova ação `deleteSelection` (`Delete`/`Backspace` sem sobrescrever o clipboard), isolamento de atalhos com modal aberto e preservação de `Tab` em controles focados.
- **Memória Mobile (`OOM Guard`), Codecs Binários & Responsividade (`RenderFlex`):**
  - Histórico no `EditorController` migrado para patches leves por Cel com teto estrito de **48 MB** de RAM, evitando estouro de memória em projetos `512×512`–`2048×2048` no Android.
  - Escrita atômica serializada no `MobileAutosaveService` sem janela de perda em Android/POSIX e ciclo de vida `WidgetsBindingObserver` (cancelamento de gesto pendente, pausa de animação e autosave ao minimizar).
  - Suporte a **Linked Cels (`celType = 1`)**, **Grayscale `16bpp`**, paletas legadas (`0x0004`/`0x0011`) e índice transparente `8bpp` no codec `.aseprite`, além de dicionário LZW inteiro no `GifCodec`.
  - Layout adaptativo sem `RenderFlex overflow` em retrato estreito (`360×640`) e paisagem (`640×360`), e suíte expandida para **133 testes automatizados** (`90` Vitest + `6` Rust + `37` Flutter).

## [2.0.0] - 2026-12-01
### Breaking / Evolução de Schema & Arquitetura Multiplataforma (v2.0.0)
- **`.pxforge` Schema `2.0.0` com Compressão Zlib, Persistência de Referência/Recorte e Migração Automática (`v1.0.0 → v2.0.0`):**
  - Novo codec Zlib RFC-1950/1951 puro em TypeScript (`src/core/io/zlibCodec.ts`) com compressão LZ77 + Huffman fixo + checksum Adler-32, reutilizado em `.pxforge`, `pngCodec.ts` e `asepriteCodec.ts`.
  - Cels serializados com compressão Zlib (`encoding: 'zlib'`, redução típica > 75%–95% em sprites reais) mantendo validação **CRC32** sobre os bytes RGBA descomprimidos.
  - Persistência completa da imagem de referência (`referenceImage`) no arquivo `.pxforge` (buffer original comprimido em Zlib, `displayMode`, `sourceMode`, `opacity`, `effectiveCropRect` e opções PDI/recorte), tanto no Desktop quanto no Mobile Flutter.
  - Migração transparente e automática de projetos legados `.pxforge` `v1.0.0` para `v2.0.0` preservando 100% dos pixels e camadas.
- **Refatoração Modular & Performance de Bundle (`< 500 kB`):**
  - `src/store/editorStore.ts` fatiado de 4.784 linhas em 4 slices de domínio (`projectPersistenceSlice.ts`, `drawingToolsSlice.ts`, `layersTimelineSlice.ts`, `assistantsReferenceSlice.ts`) + `editorRuntime.ts`.
  - `mobile_flutter/lib/main.dart` fatiado de 3.047 linhas para 166 linhas com 7 módulos de UI em `mobile_flutter/lib/widgets/`.
  - Code-splitting estruturado no `vite.config.ts` (`vendor-react`, `vendor-libs`, `core-io-codecs`, `core-pdi-assistants`, `ui-dialogs`), reduzindo o chunk principal de **646,40 kB → 112,49 kB** com zero avisos de chunk no build de produção.
- **Paridade Funcional Completa Mobile ↔ Desktop (Flutter):**
  - Motor PDI completo em `mobile_flutter/lib/core/pdi_engine.dart`: extração de paleta **K-Means++**, remoção de fundo **Flood-Border** (preservando interiores fechados) e Chroma-Key, dithering **Atkinson** (6/8) e **Bayer 4×4**, amostragem **Edge-Aware** e os 5 perfis PDI de 1 toque.
  - Exportadores de jogos nativos em Dart: **GIF89a animado** (`gif_codec.dart`), **Spritesheet PNG + JSON** com presets para Godot 4.x / Unity 2D / Unreal Paper2D (`png_spritesheet_exporter.dart`) e **Aseprite `.ase`** (`aseprite_codec.dart`).
  - **Autosave Atômico em Disco com CRC32** (`autosave_service.dart` + MethodChannel Android `MainActivity.kt`), com gravação `.tmp → flushSync → renameSync` e recuperação segura contra corrupção.
- **Suíte Unitária Dedicada no Flutter (33 testes em 6 arquivos):**
  - Adicionados `pixel_buffer_test.dart`, `sprite_document_test.dart`, `gestures_test.dart`, `assistants_pdi_test.dart` e `autosave_recovery_test.dart` cobrindo motor raster, `.pxforge 2.0.0`, codecs GIF/Spritesheet/`.ase`, gestos multi-toque, PDI e recuperação de falhas em disco.

## [1.6.0] - 2026-12-01
### Adicionado e Consolidado (Identidade Visual "Espírito do Pixel" & Nova Splash Screen Multiplataforma)
- **Identidade Visual Oficial "Espírito do Pixel" (`Ember & Turquoise`):**
  - Novos ícones nativos gerados em alta definição para Windows (`icon.ico`, `icon.png`, `32x32.png`, `128x128.png`, `128x128@2x.png`, `public/favicon.png`) e Android (`mipmap-mdpi` a `mipmap-xxxhdpi/ic_launcher.png`).
  - Paleta padrão `Ember & Turquoise` aplicada no Desktop e no Mobile Flutter (`#0C0812` / `#150F1F` / `#F43F5E` / `#FBBF24` / `#06B6D4`) preservando o tema claro (`Slate Clean`).
- **Splash Screen Profissional, Minimalista e Integrada (Desktop & Mobile):**
  - Máquina de estados formal (`IDLE`, `INITIALIZING`, `ANIMATING`, `READY`, `TRANSITIONING`, `COMPLETED`, `ERROR`, `TIMEOUT`) integrada ao carregamento real dos 4 subsistemas em `src/components/splash/splashStateMachine.ts`.
  - Continuidade de First-Paint sem flash branco: CSS inline em `index.html` e tema nativo `#0C0812` em `launch_background.xml` / `styles.xml` no Android.
  - Layout minimalista e limpo exibindo a arte oficial `128×128` intacta em Desktop (`public/favicon.png`) e Mobile (`kOfficialBrandEmblemPng`), barra discreta de progresso, acessibilidade (`prefers-reduced-motion`, tecla `Escape`) e painel de recuperação (`ERROR` / `TIMEOUT`).
  - Documentação técnica completa em `ROADMAP_SPLASH_SCREEN.md` e suíte dedicada `src/tests/splash-screen.test.tsx`.
- **Consolidação Real SemVer `1.6.0`:**
  - Atualização unificada para `1.6.0` em `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src/config/appConfig.ts`, `mobile_flutter/pubspec.yaml` (`1.6.0+7`), `Runner.rc`, `SHA256SUMS.txt` e binários Windows/Android (mantendo `schemaVersion: "1.0.0"` para 100% de retrocompatibilidade `.pxforge`).

## [1.5.0] - 2026-11-25
### Adicionado e Melhorado (Central de Ajuda & Tour Guiado Interativo)
- **Redesign Completo da Central de Ajuda (`F1`) no Desktop e Mobile:**
  - Correção definitiva da rolagem independente no Desktop com layout Flexbox dedicado (`.pf-help-modal`, `.pf-help-layout`, `.pf-help-sidebar`, `.pf-help-content`).
  - Modo **"Ver Todos os Tópicos (14)"**, cards numerados passo a passo, tabela visual de atalhos de teclado com badges `<kbd>` organizados em 4 categorias e progresso interativo de 7 etapas no Tour Guiado.
  - Categorização e barra de rolagem aprimoradas na Central de Ajuda do aplicativo Mobile.

## [1.4.0] - 2026-11-25
### Adicionado (Feedbacks HUD, Gestos Multi-Toque Mobile & Atalhos Globais Desktop)
- **Toasts Flutuantes de Feedback Visual (`viewport-feedback-toast` e `mobile-feedback-toast`):**
  - Retorno imediato em mudanças de ferramenta, zoom, simetria, seleção, camadas bloqueadas/ocultas (com pill de desbloqueio em 1 clique) e destaque dinâmico da área do pincel sob o cursor.
- **Gestos Multi-Toque Completos no Mobile (`mobile_flutter/lib/main.dart`):**
  - Pinça com 2 dedos fluida para ampliar/reduzir zoom (`15%..3200%`) e pan simultâneo com cancelamento seguro de traço pendente.
  - Toque com 2 dedos para Desfazer (`Undo`), toque com 3 dedos para Refazer (`Redo`) e toque longo de 1 dedo para Conta-Gotas (`Eyedropper`).
- **Atalhos de Teclado Expandidos no Desktop (`src/hooks/useGlobalShortcuts.ts`):**
  - Adicionados `Ctrl+A`, `Ctrl+D`, `Ctrl+J`, `Ctrl+E`, `Ctrl++ / Ctrl+- / Ctrl+0`, `H / Shift+H`, `R / Shift+R`, `S`, `F`, `Tab`, `~` e `Shift+Setas`.

## [1.3.1] - 2026-11-24
### Corrigido (Layout Flexbox, Sliders e Modais)
- Corrigido o encolhimento indesejado do `.pf-right-dock` e overflow horizontal no `PalettePanel.tsx` (sliders de Brilho/Saturação e grade de harmonias em 4 colunas).
- Corrigidos os sliders de enquadramento em `ImageCropDialog.tsx` e a rolagem interna dos modais (`.pf-modal__body { flex: 1; min-height: 0; overflow-y: auto }`).

## [1.3.0] - 2026-11-24
### Adicionado (Projeto Inicial Cru, 14 Paletas Curadas & Círculo Cromático HSV)
- **Inicialização e Novo Projeto 100% Crus/Limpos:** removidos os exemplos pré-desenhados ao criar ou abrir o estúdio, garantindo reset completo de referência, camadas e frames.
- **14 Paletas Curadas de Pixel Art & Círculo Cromático HSV Interativo:** seleção contínua de Matiz/Saturação/Brilho (`hsvToRgba` / `rgbaToHsv`), suporte a cor primária/secundária e harmonias cromáticas integradas ao Desktop e Mobile.

## [1.2.0] - 2026-11-24
### Adicionado (Pipeline PDI Avançado para Imagem → Pixel Art)
- Amostragem consciente de bordas (*edge-aware*), remoção inteligente de fundo conectada às bordas preservando pixels internos fechados (*flood-border*), extração automática de paleta via **K-Means++**, dithering **Atkinson** e **Bayer 4×4**, além de presets de conversão em 1 clique.

## [1.1.0] - 2026-11-23
### Adicionado (Recorte Proporcional, Grades HD & UI Limpa)
- Conversão proporcional de imagens reais sem distorção (ex.: `1920×1080 → 40×56`) com modal interativo de enquadramento e zoom de recorte (`1.0x..4.0x`).
- Suporte a grades de alta resolução (até `1920×1080` células) com **Zoom Auto-Fit Sub-100%**, **Level-of-Detail (LOD)** automático, expansão dinâmica `W×H` com `Undo/Redo`, modais/painéis recolhíveis e primeira versão da Central de Ajuda (`F1`).

## [1.0.0] - 2026-11-18
### Adicionado (Fases 10 a 13 — Marcos M6 & M7: Lançamento Oficial PixelForge Studio V1)
- **Fase 10 — Compatibilidade Aseprite (`.ase` / `.aseprite`) e Biblioteca Local de Assets:**
  - `src/core/io/asepriteCodec.ts`: `encodeAsepriteBinary` e `decodeAsepriteBinary` com suporte a cabeçalho binário de 128 bytes (`0xA5E0`), frames (`0xF1FA`), chunks de Layer (`0x2004`), Cel (`0x2005` raw e Zlib/DEFLATE), Frame Tags (`0x2018`), Palette (`0x2019`) e relatório explícito de recursos não suportados (`unsupportedWarnings` — `RF-010`, `RF-011`).
  - `src/core/assets/assetLibrary.ts`: catálogo padrão de assets pixel-art, busca por texto/categoria/tags (`searchAssetLibrary`), salvamento do sprite atual na biblioteca (`createAssetEntryFromBuffer`), inserção como camada reversível (`Undo/Redo`) ou novo documento (`RF-012`), e recomendações contextuais Nível 2 (`computeContextualAssistantAdvice` — `RF-127`, `RF-128`).
- **Fase 11 — Integração Opcional de IA Generativa (Marco M6):**
  - `src/core/ai/aiProvider.ts`: camada desacoplada `AIProviderSettings` (desabilitada por padrão, sem bloqueio dos fluxos 100% offline), validação de consentimento explícito para provedores remotos (`RF-113`), estimativa prévia de custo/latência (`estimateAIGenerationCost`) e controle de limite de chamadas por sessão.
  - Pós-processamento pixel-art determinístico (`postProcessCandidateToPixelArt`): downscale nearest-neighbor, quantização à paleta ativa, remoção de pixels órfãos, contorno 1px opcional e respeito estrito à região de seleção retangular ativa (`RF-108`, `RF-109`), com importação reversível como camada editável (`Undo/Redo`).
- **Fase 12 — Autosave, Recuperação de Sessão e Benchmarks de Desempenho:**
  - `src/core/recovery/autosaveRecovery.ts`: `writeAutosaveSnapshot`, `checkAvailableRecovery`, `recoverFromAutosaveSnapshot` e `discardAutosaveSnapshot` com validação de integridade CRC32 (`RF-008`, `UC-007`).
  - `runRasterPerformanceBenchmark`: aferição real de latência de traço Bresenham, Flood Fill iterativo, composição multi-camadas Porter-Duff, FPS estimado da viewport e consumo de memória RGBA (`RNF-001` a `RNF-003`).
- **Fase 13 — Distribuição, Documentação e Lançamento V1 (Marco M7):**
  - Consolidação da versão `1.0.0` em `src/config/appConfig.ts`, `package.json`, `src-tauri/Cargo.toml` e `src-tauri/tauri.conf.json`.
  - Documentação de lançamento: `docs/USER_MANUAL.md`, `docs/SHORTCUTS.md`, `docs/RELEASE_NOTES.md`, projeto exemplo oficial `assets/examples/guerreiro_medieval.pxforge` e `SHA256SUMS.txt`.
  - Suítes `src/tests/compatibility-assets.test.ts` e `src/tests/ai-recovery-quality.test.ts` (total de 69 testes frontend/core em 13 suítes + 5 testes Rust aprovados).

## [0.9.0] - 2026-11-16
### Adicionado (Fase 9 — Exportação para Jogos)
- **Codificador GIF89a Animado (`src/core/io/gifCodec.ts`):**
  - `encodeAnimatedGif` e `inspectGifBinary`: geração de arquivo GIF89a com tabela global de cores, índice 0 reservado para transparência, extensão de loop contínuo `NETSCAPE2.0`, compressão LZW e preservação da duração individual de cada frame em centésimos de segundo (`RF-084`, `RF-088`).
- **Gerador de Spritesheets, Sequência PNG e Presets para Engines (`src/core/io/spritesheetExporter.ts`):**
  - `computeSpritesheetLayout` e `generateSpritesheet`: empacotamento por grade (`columns`), faixa horizontal ou vertical, com configuração de `padding`, `spacing` e `scale` nearest-neighbor (`RF-085`, `RF-087`).
  - Exportação de metadados JSON (`SpritesheetMetadata` — `RF-086`) incluindo durações, tags de animação e seção `engineIntegration` com presets para **Godot 4.x**, **Unity 2D** e **Unreal Paper2D** (`RF-092`).
  - `generatePngSequence`: exportação numerada de quadros PNG (`RF-083`).
- **Interface de Exportação com Preview (`PersistenceDialog.tsx` & `editorStore.ts`):**
  - Preview de dimensões finais da folha (`sheetWidth × sheetHeight`, colunas × linhas) antes da exportação (`RF-089`) e ações `exportSpritesheetBundle`, `exportAnimatedGif` e `exportPngSequenceFiles`.
  - Suíte `src/tests/game-export.test.ts` (total de 60 testes frontend/core + 5 testes Rust aprovados).

## [0.8.0] - 2026-11-16
### Adicionado (Fase 8 — Animation Assistant v1 / Marco M5 — Assistente de Animação Offline Funcional)
- **Catálogo de Templates de Movimento e Segmentação por Partes (`src/core/assistants/animationAssistant.ts`):**
  - `ANIMATION_TEMPLATES` e `generateAnimationCycleFrames`: 8 templates determinísticos offline (`idle`, `breathe`, `walk`, `run`, `jump`, `float`, `hit`, `attack`) (`RF-115`, `RF-116`).
  - `applySegmentedPoseToBuffer`: segmentação anatômica (cabeça, tronco, perna esquerda, perna direita) com deslocamento inteiro pixel-safe e zero suavização/blur (`RF-117`, `RF-118`, `RF-119`).
  - `validateSpriteForAnimationTemplate`: validação explícita de aplicabilidade (quadro vazio ou dimensões insuficientes).
- **Interpolação Assistida Discreta (`RF-120`, `RF-121`):**
  - `generateDiscreteInBetweenBuffer` e `insertDiscreteInBetweenFrame`: cálculo de centro de massa e inserção de quadros intermediários com *pixel snapping* inteiro e edição individual livre.
- **Estabilização e Visualização de Diferenças (`RF-123` a `RF-126`):**
  - `analyzeAnimationStability` e `stabilizeFramesGroundLine`: detecção de oscilação na base dos pés (`foot_jitter`), variação de volume e alinhamento automático da linha do chão com suporte a `Undo/Redo`.
  - `buildFrameDiffBuffer` (`previewFrameDiffWithPrevious`): mapa visual `Diff View` destacando pixels adicionados (Verde Esmeralda), removidos (Vermelho Coral) e alterados (Âmbar).
  - Suíte `src/tests/animation-assistant.test.ts` (total de 57 testes frontend/core + 5 testes Rust aprovados).

## [0.7.0] - 2026-11-16
### Adicionado (Fase 7 — Creation Assistant v1 / Marco M4 — Criação Assistida Offline Funcional)
- **Gerador Paramétrico de Silhuetas (`src/core/assistants/creationAssistant.ts`):**
  - `generateParametricSilhouette`: geração determinística de templates editáveis (`humanoid`, `creature`, `tree`, `weapon`, `item`) com proporções configuráveis (`widthRatio`, `heightRatio`), variações de pose (`heroic`, `standard`, `compact`) e separação automática de regiões do corpo/objeto por cor (`RF-094`).
- **Analisador e Corretor de Contornos, Pixels Isolados e Banding:**
  - `analyzePixelArtIssues`: detecção algorítmica de pixels isolados (`isolated_pixel` `RF-101`), degraus duplos em L (`jaggies_double` `RF-095`), contornos quebrados de 1px (`broken_outline` `RF-095`), *banding* em escada paralela (`banding` `RF-102`) e cores redundantes (`RF-098`).
  - `buildProposedCorrectionsBuffer`: geração de proposta seletiva de correção não destrutiva (`RF-096`, `RF-103`).
- **Sombreamento Geométrico e Alternativas de Rampa de Paleta:**
  - `generateGeometricShadingSuggestion`: cálculo de normais 2D de borda + produto escalar com 5 direções de luz (`top_left`, `top_right`, `top`, `left`, `right`), aplicando *hue-shifting* sem blur (`RF-097`).
  - `remapBufferToPaletteRamp`: visualização não destrutiva de alternativas de paleta (`RF-100`).
- **Fluxo de Preview Não Destrutivo e Confirmação Explícita (`AssistantPanel.tsx` & `editorStore.ts`):**
  - Ações `previewSilhouetteTemplate`, `runPixelArtDiagnostics`, `previewAutoFixIssues`, `previewShadingSuggestion`, `previewPaletteAlternative`, `acceptAssistantProposal` (reversível via `Undo/Redo`) e `rejectAssistantProposal` (`RF-106`).
  - Suíte `src/tests/creation-assistant.test.ts` (total de 53 testes frontend/core + 5 testes Rust aprovados).

## [0.6.0] - 2026-11-16
### Adicionado (Fase 6 — Paletas e Ferramentas Avançadas / Marco M3)
- **Formatos de Paleta, Análise Perceptual e Quantização (`src/core/palettes/paletteFormats.ts`):**
  - `exportPaletteToText` e `parsePaletteFromText`: suporte aos formatos `.gpl` (GIMP Palette), `.pal` (JASC-PAL) e `.hex` (`RF-057`).
  - `detectSimilarColorsInPalette` (`colorDistancePerceptual`): detecção de pares de cores muito semelhantes via distância Redmean RGB (`RF-060`).
  - `replaceColorInBuffer` (`RF-059`) e `quantizeBufferToCount` (`RF-061`): substituição global e redução determinística de cores sem suavização indesejada.
- **Transformações, Simetria, Seleção e Contorno Automático (`src/core/raster/transforms.ts`):**
  - `computeSymmetryPoints`: simetria em tempo real (`none`, `horizontal`, `vertical`, `both`) (`RF-036`).
  - `flipBufferHorizontal`, `flipBufferVertical` (`RF-034`), `rotateBuffer90` (`cw`/`ccw` `RF-035`) e `translateBufferRegion` (`RF-032`).
  - `applyAutoOutline`: contorno automático de 1px 4-conectado / 8-conectado (`RF-038`).
  - `selectBoundsByColor`: seleção por cor (`RF-039`).
- **Mesclagem de Camadas e Área de Transferência de Seleção (`src/store/editorStore.ts`, `ToolBar.tsx`, `LayerPanel.tsx`, `PalettePanel.tsx`):**
  - `mergeLayerDown`: mesclagem Porter-Duff da camada superior na inferior em todos os frames (`RF-051`) com suporte a `Undo/Redo`.
  - `copySelection`, `cutSelection`, `pasteSelection` (`Ctrl+C`, `Ctrl+X`, `Ctrl+V` `RF-033`) e marquee visual `pixel-selection-overlay` no `CanvasViewport`.
  - Suíte `src/tests/advanced-tools-palettes.test.ts` (total de 49 testes frontend/core + 5 testes Rust aprovados).

## [0.5.0] - 2026-11-16
### Adicionado (Fase 5 — Timeline e Animação Tradicional)
- **Motor de Animação e Onion Skinning (`src/core/animation/animationEngine.ts`):**
  - `renderOnionSkinBuffer`: geração determinística de frames anteriores (tint ciano temporal) e posteriores (tint esmeralda temporal) com decaimento de opacidade (`RF-072`, `RF-073`).
  - `computeNextPlaybackStep` e `resolvePlaybackRange`: motor de reprodução com suporte aos modos `Forward`, `Reverse` e `Ping-Pong`, loop e filtro por `AnimationTagModel` (`RF-069` a `RF-075`).
  - `hasCelContent`: inspeção rápida de presença de pixels opacos para a matriz `Camadas × Frames`.
- **Painel de Preview em Escala Real (`src/components/canvas/AnimationPreviewPanel.tsx`):**
  - Visualização independente em `1x`, `2x` e `4x` (`RF-020`) integrada ao `RightDock`.
- **Timeline Avançada e Operações de Cel (`src/components/timeline/TimelinePanel.tsx` & `src/store/editorStore.ts`):**
  - Reordenação de frames (`moveFrameOrder`), cópia e colagem de `Cel` (`copyActiveCel`, `pasteToActiveCel`) com suporte a `Undo/Redo`, duração em lote (`setBatchFrameDuration`) e criação/seleção de Tags de Animação.
  - Matriz interativa `Camadas × Frames` com indicadores `●` (preenchido) e `○` (vazio).
  - Atalhos de navegação temporal (`,` frame anterior, `.` próximo frame, `Enter` Play/Pause, `Home` reiniciar).
  - Suíte `src/tests/animation-timeline.test.ts` (total de 44 testes frontend/core + 5 testes Rust aprovados).

## [0.4.0] - 2026-11-16
### Adicionado (Fase 4 — Persistência e Arquivos / Marco M2 — Primeiro MVP Persistente)
- **Formato Nativo `.pxforge` e Validação contra Corrupção (`src/core/io/pxforgeFormat.ts`):**
  - Schema `PxForgeProjectFileSchema` (`schemaVersion: "1.0.0"`, `PXFORGE_FORMAT_MAGIC`) validado por Zod.
  - Serializador `serializePxForgeProject` e desserializador `deserializePxForgeProject` com cálculo e verificação de checksum CRC32 por `Cel` (`computeCrc32`, `computeBufferChecksumHex`).
- **Codec PNG RFC-2083 Determinístico (`src/core/io/pngCodec.ts`):**
  - `encodePng` e `scalePixelBufferNearestNeighbor`: geração de PNG RGBA de 32 bits sem perdas com escala inteira nearest-neighbor (`1x`..`16x`).
  - `decodePng`: parser e descompressor Zlib/DEFLATE completo (`stored`, `fixed Huffman`, `dynamic Huffman` e filtros PNG `None`, `Sub`, `Up`, `Average`, `Paeth`) com verificação CRC32 por chunk.
- **Escrita Atômica e Segurança no Backend Nativo Rust (`src-tauri/src/lib.rs` & `src/services/tauriBridge.ts`):**
  - Comandos nativos `save_pxforge_atomic`, `load_pxforge_file` e `export_png_atomic` usando gravação em `.tmp` + `sync_all()` + `std::fs::rename` atômico e proteção contra *path traversal* (`..`).
- **Gerenciamento de Arquivos e Projetos Recentes (`PersistenceDialog.tsx`, `editorStore.ts`, `TopMenuBar.tsx`):**
  - Ações `saveProject`, `saveProjectAs`, `openProjectFromPath`, `openProjectFromContent`, `exportActiveFramePng` e `importPngBytes` (como camada com suporte a `Undo/Redo` ou como novo documento).
  - Lista de projetos recentes (`RF-007`) e atalhos globais `Ctrl+S` e `Ctrl+O`.
  - Suíte `src/tests/persistence.test.ts` e teste nativo `test_atomic_save_and_load_pxforge_roundtrip_and_security` (total de 40 testes frontend/core + 5 testes Rust aprovados).

## [0.3.0] - 2026-11-16
### Adicionado (Fase 3 — Documentos, Camadas e Histórico)
- **Modelo de Documento e Composição de Camadas (`src/core/document/spriteDocument.ts`):**
  - Entidades `SpriteDocument`, `CelModel` (`layerId::frameId`) e `AnimationTagModel`.
  - Composição alpha multi-camadas Porter-Duff *source-over* (`blendBufferSourceOver`, `compositeFrameLayers`) respeitando ordem de empilhamento, visibilidade e opacidade (`0..100%`).
  - Isolamento estrito de buffers de pixels entre camadas e frames.
- **Histórico de Comandos Reversível (`src/core/commands/commandHistory.ts`):**
  - `CommandHistory` com orçamento configurável de passos (`maxEntries`) e bytes (`maxBytes`).
  - `createRasterPatchCommand`: armazena sub-retângulos modificados (`DirtyPatch`) agrupando todo um traço contínuo do mouse em uma única transação de `Undo/Redo`.
  - `createDocumentSnapshotCommand`: suporte a `Undo/Redo` para criação, duplicação, exclusão (com restauração integral dos pixels da camada removida), renomeação e reordenação de camadas/frames.
  - Limpeza automática da pilha de `redo` ao realizar nova edição após um `undo`.
- **Interface e Atalhos (`TopMenuBar`, `LayerPanel`, `StatusBar`, `NewProjectDialog`, `useGlobalShortcuts`):**
  - Botões `Undo` e `Redo` na barra superior com contadores dinâmicos e atalhos globais (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+Shift+Z`).
  - Renomeação inline de camadas no `LayerPanel` (duplo clique ou botão de edição).
  - Alerta de alterações não salvas (`unsaved-warning`) no `NewProjectDialog` e telemetria de memória do histórico na `StatusBar`.
  - Suíte `src/tests/document-history.test.ts` (total de 35 testes frontend/core + 4 testes Rust aprovados).

## [0.2.0] - 2026-11-16
### Adicionado (Fase 2 — Motor Raster e Canvas / Marco M1)
- **Modelo `PixelBuffer` e Regiões Modificadas (`src/core/raster/pixelBuffer.ts`):**
  - Validação estrita de dimensões e bytes RGBA (`Uint8ClampedArray`).
  - Operações primitivas (`getPixel`, `setPixel`, `stampBrush`, `clearPixelBuffer`, `clonePixelBuffer`).
  - Rastreamento de regiões sujas (`DirtyRect`, `mergeDirtyRects`) e extração/aplicação de patches retangulares (`extractSubBuffer`, `applySubBuffer`).
- **Coordenadas Determinísticas (`src/core/geometry/coordinates.ts`):**
  - Conversão `screenToPixel`, `pixelToScreenRect`, `clampPointToCanvas` e `zoomToScale`.
- **Algoritmos Geométricos Pixel-Perfect (`src/core/raster/algorithms.ts`):**
  - Linha de Bresenham em 8 octantes (`plotBresenhamLinePoints`, `drawBresenhamLine`) para ferramenta de linha e interpolação contínua de lápis/borracha sem lacunas.
  - Retângulo em contorno e preenchido (`plotRectanglePoints`, `drawRectangle`).
  - Elipse simétrica de ponto médio nos 4 quadrantes (`plotEllipsePoints`, `drawEllipse`).
  - Preenchimento `floodFillIterative` 4-conectado usando `Int32Array` e `Uint8Array` (zero recursão, validado até 512×512).
- **Overlays Temporários e Viewport (`src/components/canvas/CanvasViewport.tsx` & `src/store/editorStore.ts`):**
  - Segundo canvas de overlay não destrutivo (`pixel-overlay-canvas`) para pré-visualização em tempo real de Linha, Retângulo e Elipse antes do commit.
  - Pan interativo com `Barra de Espaço + Arrastar` ou botão do meio do mouse.
  - Alternador de modo de forma geométrica (`Contorno` vs `Preenchido`) na `ToolBar`.
  - Suíte `src/tests/raster.test.ts` com 12 novos testes cobrindo todos os algoritmos e fluxos de interação (total de 29 testes frontend/core + 4 testes Rust aprovados).

## [0.1.0] - 2026-11-16
### Adicionado (Fase 0 & Fase 1)
- **Fase 0 — Diagnóstico, Especificação e Planejamento:**
  - Especificação completa de requisitos (`RF-001` a `RF-130`, `RNF-001` a `RNF-015`) em `docs/requirements/software-requirements.md`.
  - Arquitetura em 5 camadas e especificação do formato nativo `.pxforge` em `docs/architecture/overview.md`.
  - Registros de Decisão Arquitetural (`ADR 0001`, `ADR 0002`, `ADR 0003`) em `docs/decisions/`.
  - Master Roadmap e Backlog inicial rastreável em `docs/roadmap/master-roadmap.md`.
  - Estratégia de testes em `docs/testing/test-strategy.md`.
- **Fase 1 — Fundação da Aplicação Desktop:**
  - Configuração de Tauri 2 (`src-tauri`) com Rust `stable-x86_64-pc-windows-msvc` e comandos nativos testados (`get_app_metadata`, `validate_project_dimensions`, `sanitize_project_name`).
  - Configuração de React 19 + TypeScript (`strict: true`) + Vite + Zustand + Zod + Lucide.
  - Design system original com tema escuro profissional padrão e tema claro opcional (`--pf-*`).
  - Workspace completa com Barra Superior, Modos (`Draw`, `Animate`, `Assist`), Barra de Ferramentas, Canvas Viewport interativo com fundo xadrez/grade/zoom/pan, Painéis de Camadas, Paletas e Assistente, Timeline de Frames e Barra de Status com telemetria local.
  - Sistema de atalhos globais de teclado e diálogo funcional de Novo Projeto.
  - Suíte de testes automatizados (Vitest + React Testing Library + Cargo Test) e pipeline de CI GitHub Actions.
