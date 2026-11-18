# PixelForge Studio Mobile (Flutter)

Clone mobile e tablet completo do **PixelForge Studio**, desenvolvido em **Flutter (Dart)** com suporte a **Android**, **iOS**, **Web** e **Windows**, mantendo **100% de compatibilidade com o formato nativo `.pxforge` (v1.0.0 com verificação CRC32)** da versão Desktop.

---

## Principais Recursos

1. **Motor Raster Determinístico Touch-First (`lib/core/pixel_buffer.dart`):**
   - Ferramentas completas: **Lápis**, **Borracha**, **Conta-gotas**, **Balde de Tinta (Flood Fill iterativo)**, **Linha (Bresenham)**, **Retângulo**, **Elipse** e **Mover**.
   - Pincel configurável (`1px`, `2px`, `4px`), formas em contorno ou preenchidas (`Full` / `Line`) e **Simetria em Tempo Real** (`NONE`, `HORIZONTAL`, `VERTICAL`, `BOTH`).
   - Transformações rápidas: **Flip Horizontal**, **Flip Vertical**, **Rotação 90°**, **Contorno Automático 1px (Outline)** e **Troca Global de Cor**.
   - **Quadro Quadriculado Alinhado `1:1`**: Cada quadrado do fundo xadrez corresponde exatamente a `1×1` pixel real do sprite em qualquer zoom, com **Expansão Dinâmica (`W×H`)** (ex.: começar em `50×50` e expandir para `75×75` preservando toda a arte desenhada, com suporte a `Undo/Redo`).

2. **Camadas, Paletas, Timeline e Onion Skinning (`lib/core/sprite_document.dart`):**
   - Múltiplas camadas com visibilidade, bloqueio, opacidade (`0..100%`) e composição alpha Porter-Duff *source-over*.
   - Timeline quadro a quadro com `Play/Pause`, `Novo Frame`, `Duplicar Frame`, duração em `ms` e **Onion Skinning** (frames anterior e posterior).
   - 4 paletas de estúdio integradas (`PixelForge Master 16`, `Cyber Neon 12`, `Fantasia Medieval 12`, `Portátil Clássico 4`).

3. **Creation Assistant v1 & Animation Assistant v1 Offline (`lib/core/assistants_engine.dart`):**
   - **Gerador Paramétrico de Silhueta**: `Humanoide`, `Criatura`, `Arma/Espada`, `Árvore` e `Item/Poção`.
   - **Diagnóstico e Auto-Correção**: Detecção e limpeza automática de pixels isolados (órfãos) e cantos serrilhados (*jaggies*).
   - **Sombreamento Geométrico Direcional**: Aplicação automática de luz e sombra sem suavização (*blur*).
   - **Templates de Ciclo de Animação**: `Walk`, `Idle`, `Run`, `Jump`, `Attack` e `Hit` (4 frames segmentados), inserção de quadros intermediários discretos (**In-Between**) e **Estabilização da Linha dos Pés**.

4. **Interoperabilidade `.pxforge` (PC ↔ Celular):**
   - Exporte ou importe projetos `.pxforge` com validação de integridade **CRC32 por Cel**, permitindo começar uma arte no celular e continuar no PC (ou vice-versa).

---

## Como Executar e Gerar o APK (Android)

```bash
cd mobile_flutter

# 1. Verificar análise estática e rodar os testes automatizados
flutter analyze
flutter test

# 2. Executar em um celular Android conectado ou emulador
flutter run

# 3. Gerar o instalador APK de distribuição para enviar aos amigos (Android)
flutter build apk --release
# O APK será gerado em: build/app/outputs/flutter-apk/app-release.apk
```
