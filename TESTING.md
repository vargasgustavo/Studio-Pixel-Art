# Estratégia e Execução de Testes — PixelForge Studio

Consulte o documento completo de estratégia de testes em [`docs/testing/test-strategy.md`](./docs/testing/test-strategy.md).

## Comandos de Validação

```bash
# 1. Verificação estrita de tipos TypeScript
npm run typecheck

# 2. Linting do código Frontend / Core
npm run lint

# 3. Testes unitários e de integração (Vitest + React Testing Library)
npm run test

# 4. Testes unitários do Backend Nativo em Rust
cargo test --manifest-path src-tauri/Cargo.toml

# 5. Build de produção Frontend
npm run build
```
