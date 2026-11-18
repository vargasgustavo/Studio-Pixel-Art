# ADR 0003 — Formato Nativo `.pxforge` Versionado e Escrita Atômica

- **Status:** Aceito
- **Data:** 2026-11-16
- **Fase:** Fase 0

## Contexto
Os projetos do usuário são o ativo mais crítico da aplicação. O formato nativo precisa preservar camadas, frames, durações, cels independentes, transparência RGBA, paletas e tags de animação, além de resistir a falhas durante o salvamento.

## Decisão
1. Definir o formato nativo `.pxforge` com `schemaVersion: "1.0.0"`, contendo manifesto estruturado (`manifest.json`), metadados dos documentos, paletas e dados dos `Cels` codificados sem perda.
2. Validar o schema na leitura usando **Zod** (na fronteira TypeScript) e **Serde** (na fronteira Rust).
3. Realizar salvamento sempre de maneira **atômica**: gravar em arquivo temporário `.pxforge.tmp` no mesmo diretório, sincronizar os blocos em disco (`sync_all`) e executar `rename` atômico sobre o arquivo de destino.
4. Aplicar limites defensivos na abertura: rejeitar entradas com `..` (*path traversal*), arquivos acima do limite seguro de descompressão e versões de schema incompatíveis sem migrador.

## Consequências
- **Positivas:** Proteção contra perda silenciosa ou corrupção de projetos existentes; facilidade de evolução com migrações de versão (`v1.0.0` → `v1.1.0`).
- **Negativas / Cuidados:** Requer espaço livre temporário equivalente a uma cópia do arquivo no momento do salvamento.
