---
description: Padrão oficial de nomenclatura e release para o repositório Studio Pixel Art (commits, tags, GitHub Releases, assets e changelog).
---

# Regras do Repositório — Studio Pixel Art

## Nomenclatura Oficial (Obrigatória)
Use **sempre** o nome oficial **Studio Pixel Art** em todo conteúdo voltado ao repositório, histórico e distribuição — **nunca** use `PixelForge Studio` em commits, tags, releases, changelog ou nomes de executáveis públicos:

- **Commits Git:** inclua `Studio Pixel Art vX.Y.Z` nos commits de versão/release.
  - Exemplo: `feat(ui): Studio Pixel Art v3.0.0 — redesign completo Studio Clean (Desktop) e Pocket Clean (Android)`
- **Tags anotadas (`git tag -a`):** siga exatamente o padrão `Studio Pixel Art vX.Y.Z · <resumo curto>`.
  - Exemplo: `Studio Pixel Art v3.0.0 · Redesign completo Studio Clean e Pocket Clean (Desktop e Android)`
- **GitHub Releases (`vargasgustavo/Studio-Pixel-Art`):**
  - **Título:** `Studio Pixel Art vX.Y.Z · <resumo curto>`
  - **Descrição (body):** referencie sempre **Studio Pixel Art** (nunca `PixelForge Studio`).
- **Executáveis & Assets de Release (`executaveis/` e GitHub Release):** siga os prefixos documentados no `README.md`:
  - `Studio_Pixel_Art_Instalador_Setup_vX.Y.Z.exe` (instalador NSIS)
  - `Studio_Pixel_Art_Portatil_vX.Y.Z.exe` e alias `Studio_Pixel_Art_Portatil.exe`
  - `Studio_Pixel_Art_Instalador_vX.Y.Z.msi` (instalador MSI)
  - `Studio_Pixel_Art_Mobile_vX.Y.Z.apk` e alias `Studio_Pixel_Art_Mobile.apk`
  - `SHA256SUMS.txt`
- **CHANGELOG.md:** manter cabeçalho `# Changelog — Studio Pixel Art`.

> **Nota técnica:** identificadores internos de pacote/extensão já existentes (como `.pxforge`, `pixelforge-studio` em `package.json`/`Cargo.toml` ou chaves internas) não devem ser renomeados sem solicitação explícita para não quebrar compatibilidade de projetos salvos.
