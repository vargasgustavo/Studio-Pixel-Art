# Referência de Atalhos de Teclado e Gestos — Studio Pixel Art v3.3.1

Todos os atalhos foram projetados para operação ergonômica em teclados PT-BR (ABNT2) e US, com paridade entre Desktop (Windows) e Mobile (Android com teclado físico ou gestos multi-toque).

---

## 1. Ferramentas de Desenho, Vetor & Seleção

| Tecla | Ferramenta / Ação |
| :---: | :--- |
| `B` ou `P` | **Lápis Pixel** (Normal, Luz +, Sombra -, Dither 25/50/75%, Carimbo) |
| `E` | **Borracha** — Restaura pixels para transparência (`alpha = 0`) |
| `I` | **Conta-Gotas** — Captura cor do canvas ou da Referência (Por Baixo / Do Lado) |
| `G` | **Balde de Tinta (Flood Fill)** — Com tolerância ajustável (`0–64`) |
| `D` | **Gradiente Pixel Art** — Linear ou Radial com Dithering Bayer 4×4 ou Sólido |
| `L` | **Linha Reta** — Traça linha Bresenham com preview |
| `C` | **Curva Bézier / Arco Pixelado** — Curvatura ajustável (`-100%` a `+100%`) |
| `U` | **Retângulo** — Contorno ou Preenchido |
| `O` | **Elipse / Círculo** — Contorno ou Preenchido |
| `Y` | **Polígono Livre** — Polígono irregular (Contorno ou Preenchido) |
| `T` | **Texto Pixel Art** — Fontes Bitmap `3×5` e `5×7` + Contorno 1px e Sombra |
| `M` | **Seleção Retangular** — Caixa de seleção |
| `Q` | **Laço Livre (Lasso Select)** — Seleção irregular poligonal |
| `W` | **Varinha Mágica** — Seleciona área conectada (com tolerância `0–64`) |
| `V` | **Mover** — Desloca a seleção ou a camada ativa |
| `X` | **Inverter Cores** — Troca Cor Primária ↔ Cor Secundária |
| `[` / `]` | **Tamanho do Pincel** — Diminuir / Aumentar (`1px..16px`) |
| `F` | **Alternar Forma** — Contorno (`Line`) ↔ Preenchida (`Full`) |
| `S` | **Ciclar Simetria** — `Off → H → V → HV → Radial 4× → Radial 8×` |
| `Shift + O` / `Alt + O` | **Contorno Automático 1px** (*Auto-Outline*) |

---

## 2. Transformações, Camadas & Imagem de Referência

| Tecla | Ação |
| :---: | :--- |
| `H` / `Shift + H` | **Espelhar Horizontal** / **Espelhar Vertical** |
| `R` / `Shift + R` | **Rotacionar 90° Horário** / **Anti-Horário** |
| `Setas` / `Shift + Setas` | **Mover Seleção** (`1px` / `4px`) ou navegar Frames & Camadas |
| `Shift + N` | **Nova Camada** |
| `Ctrl + J` | **Duplicar Camada Ativa** |
| `Ctrl + E` | **Mesclar Camada com a Inferior** (*Merge Down*) |
| `Alt + V` / `Alt + L` | **Visibilidade** / **Bloquear Camada Ativa** |
| `Alt + R` / `Alt + W` / `Alt + Q` | **Mostrar Referência** / **Modo Do Lado ↔ Por Baixo ↔ Ambos** / **Pixel ↔ Original** |
| `Alt + A` / `Alt + Shift + A` | **Desenhar Referência no Quadro** / **Auto-Desenhar Animado** |

---

## 3. Modos de Trabalho, Visualização & Ergonomia

| Tecla / Gesto | Ação |
| :---: | :--- |
| `1` / `2` / `3` | Alternar entre **Desenhar**, **Animar** e **Foto → Pixel** |
| `Shift + G` / `#` / `Ctrl + '` | Mostrar / Ocultar **Grade de Pixels** |
| `Alt + I` | Ativar / Desativar **Grade Isométrica (2:1)** |
| `Alt + P` | Ativar / Desativar **Lápis Pixel Perfect** |
| `Alt + M` | Ativar / Desativar **Modo Tilemap 3×3 Contínuo** |
| `K` | Ativar / Desativar **Onion Skinning** |
| `Tab` / `Ctrl + \` | Recolher / Expandir **Painel Lateral** |
| `Shift + T` / `~` | Recolher / Expandir **Linha do Tempo** |
| `Alt + T` | Alternar **Tema Escuro ↔ Claro** |
| `+` / `-` / `0` / `Scroll` | **Zoom In / Zoom Out / Auto-Fit Centralizar** (`10%` a `6400%`) |
| `Espaço + Arraste` | **Pan 2D** da câmera sem trocar de ferramenta |
| `Alt + Clique` | **Conta-Gotas Rápido** |

---

## 4. Projeto, Seleção, Histórico & Animação

| Atalho | Ação |
| :---: | :--- |
| `Ctrl + N` / `Ctrl + S` / `Ctrl + O` | **Novo Projeto** / **Salvar `.pxforge`** / **Exportar, Galeria & Backup `.pxbackup`** |
| `Ctrl + Z` / `Ctrl + Y` | **Desfazer (Undo)** / **Refazer (Redo)** |
| `Ctrl + A` / `Ctrl + Shift + I` / `Ctrl + D` | **Selecionar Tudo** / **Inverter Seleção** / **Limpar Seleção** |
| `Ctrl + C` / `Ctrl + X` / `Ctrl + V` | **Copiar** / **Recortar** / **Colar** |
| `Enter` | **Play / Pause** da Animação |
| `,` / `.` | **Frame Anterior / Próximo** |
| `Alt + N` / `Alt + D` | **Novo Frame** / **Duplicar Frame** |
| `F1` ou `?` | Abrir **Central de Ajuda, Tutoriais & Testador de Atalhos** |

---

## 5. Gestos Multi-Toque no App Mobile (Android)

| Gesto | Ação |
| :--- | :--- |
| **Pinça (2 dedos)** | **Zoom Focal & Pan 2D** suave (`15%` a `3200%`) |
| **Toque Rápido (2 dedos)** | **Desfazer (Undo)** com resposta háptica |
| **Toque Rápido (3 dedos)** | **Refazer (Redo)** com resposta háptica |
| **Segurar & Deslizar (1 dedo)** | **Conta-Gotas Ao Vivo** com Lupa 9×9 (Canvas + Referência) |
| **Toque Duplo (Zoom / Pan)** | **Centralizar e Ajustar Quadro (Auto-Fit)** |
| **Barra Flutuante de Polegar** | Atalhos customizáveis + **Modo Canhoto** nas Opções do Estúdio |
