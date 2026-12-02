<p align="center">
  <img src="public/icon.png" alt="Ícone do PixelForge Studio" width="80">
</p>

# PixelForge Studio

Crie pixel art, dê movimento aos seus desenhos e prepare imagens para jogos 2D. O PixelForge Studio é um editor em português para **Windows e Android** que funciona offline.

[**Baixar a versão mais recente**][releases] · [Fazer o primeiro desenho](#seu-primeiro-desenho) · [Ver o editor em ação](#o-editor-em-ação)

![Modo Draw no Windows com a cena Fogueira no Vale, quatro camadas e uma paleta de cores](docs/screenshots/01-desenho.jpg)

## Baixar e abrir

Na [página da versão mais recente][releases], procure a seção **Assets** (arquivos para baixar) e escolha uma opção.

| Onde você vai usar | Qual arquivo baixar | Como abrir |
| --- | --- | --- |
| **Windows 11 (64 bits)** | **Instalador_Setup** (.exe) | Abra o arquivo e siga as etapas da instalação. |
| **Windows sem instalar** | **Portatil** (.exe) | Abra o arquivo baixado para iniciar o editor. |
| **Windows com instalador MSI** | **Instalador** (.msi) | Use se você precisa desse tipo de instalador. |
| **Android** | **Mobile** (.apk) | Baixe o arquivo no celular, toque nele e siga as instruções do Android. |

## Seu primeiro desenho

1. No Windows, clique em **Novo** e escolha uma tela pequena, como **32 × 32 pixels**.
2. No modo **Draw**, escolha uma cor no painel da direita. Use o **Lápis** para pintar um quadradinho por vez. Experimente desenhar uma estrela ou um coração.
3. Adicione uma **camada** para desenhar um detalhe por cima. Pense nela como uma folha transparente sobre o desenho. Use o ícone de olho para ocultar ou mostrar essa parte.
4. Use **Arquivos → Salvar Como** para criar um arquivo **.pxforge**. Assim você pode voltar depois e editar as camadas. Para compartilhar o desenho como imagem, escolha **Arquivos → Exportar Frame PNG**.

O exemplo **Fogueira no Vale** tem quatro camadas e quatro quadros. Baixe o projeto e abra em **Arquivos → Selecionar .pxforge**. Em **Animate**, clique em **Play** para ver a chama se mover. [Baixar Fogueira no Vale][demo]

## O editor em ação

As capturas mostram a versão 2.0.0 para Windows.

### Animar quadro a quadro

Cada quadro é uma imagem da animação. No modo **Animate**, adicione ou duplique um quadro na faixa inferior, mude alguns pixels e clique em **Play** para ver o movimento. O **Onion Skin** mostra os quadros vizinhos de forma transparente para ajudar você a comparar posições.

![Modo Animate com o segundo quadro da fogueira selecionado e quatro quadros na linha do tempo](docs/screenshots/02-animacao.jpg)

### Transformar uma imagem em pixel art

No painel **Imagem Real → Pixel Art**, escolha um arquivo **PNG, JPG ou WebP**. Ajuste a área que quer manter e compare a imagem original com a prévia. A imagem pode servir de guia para desenhar por cima ou virar uma camada editável. No modo **Assist**, também há ferramentas para criar silhuetas, aplicar contornos e revisar pixels isolados.

![Janela de recorte com a imagem original de um lado e o resultado em pixel art do outro](docs/screenshots/03-conversao.png)

### Salvar, compartilhar e levar para um jogo

- **.pxforge** guarda o projeto para continuar editando.
- **PNG** salva um quadro como imagem. **GIF** reúne os quadros em uma animação pronta para compartilhar.
- **Spritesheet + JSON** junta os quadros em uma única imagem e inclui um arquivo que indica onde cada quadro está. Há opções para Godot, Unity e Unreal.
- **Aseprite** permite importar e exportar arquivos de trabalho compatíveis.

![Opções no menu Arquivos para exportar uma folha de quadros, um GIF animado, uma sequência PNG ou um quadro avulso](docs/screenshots/04-exportacao.png)

## Ajuda e documentação

No Windows, abra **Ajuda** ou pressione **F1** para encontrar os tutoriais e o tour guiado.

[Manual do usuário](docs/USER_MANUAL.md) · [Atalhos de teclado](docs/SHORTCUTS.md) · [Notas das versões][all-releases]

<details>
<summary>Para quem quer desenvolver ou compilar o projeto</summary>

O editor para Windows usa Tauri, Rust e React. O aplicativo para Android usa Flutter. No Windows, use Node.js 22 ou 24, Rust, as ferramentas de compilação C++ do Visual Studio e o WebView2.

~~~bash
npm ci
npm run tauri:dev
~~~

Use **npm run dev** para visualizar a interface no navegador e **npm run tauri:build** para gerar os instaladores. [Aplicativo Android](mobile_flutter/) · [Arquitetura](ARCHITECTURE.md) · [Requisitos](REQUIREMENTS.md) · [Testes](TESTING.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Checksums](SHA256SUMS.txt).

</details>

[releases]: https://github.com/vargasgustavo/PixelArtForge-Studio/releases/latest
[all-releases]: https://github.com/vargasgustavo/PixelArtForge-Studio/releases
[demo]: assets/examples/fogueira_no_vale.pxforge?raw=true
