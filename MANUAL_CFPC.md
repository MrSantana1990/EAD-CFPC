# Manual Técnico – Plataforma CFPC

## 1. Visão geral
A Plataforma CFPC é um ambiente de formação continuada para professores com trilhas específicas por modalidade (Básico, Avançado, Extensivo e Libras). O sistema entrega:
- Autenticação JWT com recuperação de senha por token temporário e limites de requisição.
- Perfis distintos (aluno, professor, admin) que habilitam abas e funcionalidades específicas na interface.
- Gestão completa de cursos, módulos, aulas (YouTube, Drive ou upload manual) e materiais de apoio.
- Player com acompanhamento de progresso por aula (90 % → concluída) e modais de feedback a cada conclusão.
- Controle financeiro com faturas, comprovantes, aprovação manual e bloqueio automático de acesso.
- Liberação de avaliação e certificado somente após as regras de progresso e situação financeira serem atendidas.

Arquitetura em camadas: **Express + PostgreSQL** para a API e **React 18 (Vite/Tailwind)** para o front. Uploads são salvos em disco (`storage/uploads`) e expostos por `/media`.

---

## 2. Tecnologias principais

| Camada/Área   | Tecnologias / Ferramentas                                                                                         |
|---------------|--------------------------------------------------------------------------------------------------------------------|
| Backend       | Node.js 18 (ESM), Express 5, pg, bcryptjs, jsonwebtoken, multer, dotenv                                             |
| Frontend      | React 18, Vite 6, TailwindCSS, lucide-react, shadcn/ui primitives                                                  |
| Scripts       | PowerShell (`scripts/start-dev.ps1`), Node (`scripts/seed.js`)                                                      |
| Banco         | PostgreSQL 14+                                                                                                     |
| Build & DX    | npm, concurrently, tailwind, postcss, tsx (para dev da API)                                                         |
| Design Kit    | Pasta `app/` + `components/` (shadcn) – protótipos de UI baseados em Next.js, não usados no bundle principal       |

---

## 3. Estrutura de diretórios

```
cfpc-demo/
├─ server.js                    # API Express principal
├─ scripts/
│  ├─ seed.js                   # Seed/normalização do banco
│  └─ start-dev.ps1             # Sobe API + web, com opção -SkipSeed
├─ src/
│  ├─ main.jsx                  # Entrada React (Vite)
│  ├─ styles.css                # Tailwind global
│  ├─ lib/                      # API client, branding, datas, progresso
│  ├─ ui/
│  │  ├─ App.jsx                # Shell com tabs (por perfil)
│  │  ├─ components/            # Login, Player, UploadField, BrandingStrip etc.
│  │  └─ pages/                 # Dashboard, Aluno, AdminCursos, AdminUsuarios, AdminFinanceiro, Professor…
│  └─ data/                     # JSONs fallback (quando API indisponível)
├─ public/                      # Assets estáticos (logos)
│  └─ assets/logos/             # PNG/SVG por modalidade
├─ storage/uploads/             # Uploads de aulas e comprovantes (criada dinamicamente)
├─ migrations/                  # SQLs idempotentes (ex.: 20251025_cfpc_features.sql)
├─ styles/                      # CSS adicionais (templates shadcn)
├─ app/ & components/           # Biblioteca shadcn (Next) reutilizada como referência visual
├─ package.json / package-lock.json
├─ .env / .env.example
└─ MANUAL_CFPC.md               # Este documento
```

> Nota: a pasta `app/` (Next.js) e `components/` (TSX) são parte do kit de componentes shadcn. Elas não participam do build Vite atual, mas servem de catálogo para futuros ajustes de UI.

---

## 4. Requisitos de ambiente

1. **Node.js 18+** (npm incluído).  
2. **PostgreSQL 14+** com banco criado (padrão `cfpc_db`).  
3. **Pasta `storage/uploads` gravável** – criada automaticamente, mas verifique permissões.  
4. Acesso à rede local quando quiser testar acesso via IP (Vite roda com `--host 0.0.0.0`).  
5. PowerShell disponível (para o script `start-dev.ps1`) em ambientes Windows.

---

## 5. Configuração do `.env`

Copie `.env.example` para `.env` e ajuste:

### Core
- `DATABASE_URL` – string de conexão Postgres (ex.: `postgresql://cfpc_user:123456@127.0.0.1:5432/cfpc_db`).
- `PORT` – porta da API (default 3000).
- `LOG_RETENTION_HOURS` – retenção de logs de navegação (default 24).

### Autenticação
- `JWT_SECRET` – obrigatório; chave usada para assinar tokens.
- `JWT_EXPIRES_IN` – validade do token (ex.: `7d`).
- `PASSWORD_RESET_TOKEN_TTL_MINUTES` – tempo de vida (min) do token de recuperação.
- `PASSWORD_RESET_REQUEST_LIMIT` – limite de requisições/hora por usuário.
- `PASSWORD_RESET_DEBUG` – `true` expõe o token no response (apenas dev).

### Uploads / mídia
- `MEDIA_PROVIDER` – hoje somente `local`.
- `MEDIA_DIR` – destino dos arquivos (default `./storage/uploads`).
- `MEDIA_MAX_FILE_SIZE` – limite em bytes (default ≈ 500 MB).

### Financeiro
- `PAYMENT_BLOCK_ENABLED` – habilita bloqueio automático (`true`/`false`).
- `PAYMENT_BLOCK_THRESHOLD` – número de faturas atrasadas para bloquear acesso.

### Frontend / CORS
- `FRONTEND_ORIGIN`, `CORS_ORIGIN` – origens permitidas (separe por vírgula).
- `VITE_API_URL` – URL da API usada pelo frontend.
- `VITE_COURSE_ID` – curso padrão carregado para alunos (default `1`).

---

## 6. Instalação e execução

1. **Instalar dependências**
   ```powershell
   npm install
   ```
2. **Configurar `.env`** conforme seção anterior.
3. **Preparar banco**
   - Rodar migrations manuais ou deixar o seed criar/atualizar as estruturas.
4. **Executar seed (opcional)**
   ```powershell
   npm run seed:db
   ```
   Limpa e repopula dados (cursos, usuários, pagamentos etc.). Use com cautela.

### Ambiente de desenvolvimento
Opção recomendada:
```powershell
powershell -File scripts/start-dev.ps1
```
Parâmetro `-SkipSeed` evita recriar dados.

Alternativas:
- `powershell -File scripts/start-dev.ps1 -SkipSeed` – API + web preservando banco.
- `npm run dev:full` – roda seed e inicia API + web (usa `concurrently`).
- `npm run dev:full:noseed` – inicia API + web sem seed (uso diário).
- Execução individual:
  - `npm run dev:api` – nodemon/tsx cuidam do server Express.
  - `npm run dev:web -- --host 0.0.0.0` – Vite acessível na rede local.

### Build / produção
```powershell
npm run build      # bundle Vite
npm run preview   # servir build localmente
```
Para produção: disponibilizar dist/ (frontend) + subir `node server.js` apontando para o Postgres real.

---

## 7. Backend (server.js)

### 7.1 Configuração geral
- Express com `express.json()`, CORS configurado dinamicamente via `FRONTEND_ORIGIN/CORS_ORIGIN`.
- Servidor estático `/media` apontando para `MEDIA_DIR`.
- Multer com geração de nome sanitizado (`timestamp-random-original.ext`) e limite baseado em `MEDIA_MAX_FILE_SIZE`.
- Pool PostgreSQL (`pg.Pool`) usando `DATABASE_URL`.
- Flags globais: `DEFAULT_COURSE_ID`, `PAYMENT_BLOCK_ENABLED`, `PAYMENT_BLOCK_THRESHOLD`.

### 7.2 Autenticação e sessão
- `POST /auth/login` – valida credenciais, retorna token + user normalizado.
- `GET /auth/me` – devolve usuário autenticado.
- Fluxo de reset: `POST /auth/forgot-password`, `POST /auth/reset-password`; tokens têm TTL e controle de reuse.
- Endpoints usam middleware `authenticate` (valida JWT e carrega usuário) e `authorize(...roles)` quando necessário.
- Logs por sessão: cabeçalhos `X-Session-Id` e `X-User-Id` ajudam a rastrear; `DELETE /sessions/:sessionId/logs` limpa histórico.

### 7.3 Gestão de usuários
- `GET /users`, `POST /users`, `PUT /users/:id`, `DELETE /users/:id` – administração completa (somente admin).
- Helpers: `getOrCreateTurma` cria turmas sob demanda preservando `DEFAULT_COURSE_ID`.
- Atualização de senha é opcional via payload.

### 7.4 Cursos, módulos, aulas e materiais
- `GET /my/course` – retorna curso filtrado por modalidade do usuário; aplica bloqueio financeiro e filtra módulos por status/liberação.
- `GET /courses`, `GET /courses/:id` – listagem administrativa.
- CRUD de módulos: `POST /courses/:courseId/modules`, `PUT /modules/:moduleId`, `DELETE /modules/:moduleId`.
- CRUD de aulas: `POST /modules/:moduleId/lessons`, `PUT /lessons/:lessonId`, `DELETE /lessons/:lessonId`.
- CRUD de materiais: `POST /modules/:moduleId/materials`, `PUT /materials/:materialId`, `DELETE /materials/:materialId`, upload em `/modules/:moduleId/materials/upload`.
- Validações específicas: YouTube aceita ID ou URL válida; Drive exige link compartilhável; Manual aceita URL/http(s) ou caminho `/media`.

### 7.5 Progresso
- Endpoint `GET /students/:userId/progress` retorna mapa `{moduleId: {lessonId: {segAssistidos, concluida}}}`.
- `POST /students/:userId/progress` faz UPSERT (`ON CONFLICT`) em `progress` com `seconds_watched`, `completed` e `updated_at`.
- Regra de bloqueio (`checkPaymentBlock`) conta faturas atrasadas (`atrasado` ou `pendente` vencido) e injeta `bloqueio` no payload `/my/course`.

### 7.6 Financeiro
- `GET /students/:userId/payments` – faturas + comprovantes do aluno.
- `GET /payments` – visão consolidada (admin).
- `POST /students/:userId/payments/:paymentId/receipts` – upload de comprovante (aluno).
- `POST /payments/:paymentId/settle` – baixa pagamento (admin).
- `POST /receipts/:receiptId/review` – aprova/recusa comprovante (admin).
- `buildPaymentsDataset` agrega resumo por aluno (total/pago/aberto, inadimplência).

### 7.7 Logs e manutenção
- `navigation_logs` é criada automaticamente (`ensureNavigationLogTable`).
- `scheduleLogCleanup` remove logs antigos com base em `LOG_RETENTION_HOURS`.
- Payloads de log são sanitizados (truncados caso excedam 2 KB).

---

## 8. Modelo de dados (PostgreSQL)

Principais tabelas:
- `users` – perfis (`aluno`, `professor`, `admin`), hash da senha (`bcrypt`), status, `course_level`, `turma_id`.
- `turmas` – turmas vinculadas a cursos.
- `courses` – metadados de cursos por trilha.
- `modules` – módulos com `status` (`publicado`/`rascunho`), ordem, liberação, nota mínima, URL de avaliação.
- `lessons` – aulas (`type`: `youtube`, `drive`, `manual`), `ref`, duração em segundos, ordem.
- `materials` – materiais associados ao módulo (tipo livre, título, URL/arquivo).
- `payments` – faturas com valor, vencimento, status, método e parcelo.
- `receipts` – comprovantes de pagamento (arquivo, status, obs aluno/admin).
- `progress` – acompanhamento de segundos assistidos/conclusão por aula.
- `password_reset_tokens` – tokens de recuperação com hash, expiração, uso.
- `navigation_logs` – auditoria das requisições (session/user, método, payload resumido).
- Estruturas planejadas (`reviews`, `exams`, `certificates`, etc.) já constam na migration para evolução futura.

---

## 9. Seeds e dados padrão

Arquivo `scripts/seed.js`:
- Garante estrutura mínima (cursos, turmas, módulos, aulas, materiais, pagamentos, receipts, progress, tokens).
- Usa `bcryptjs` para senhas.
- Ajusta `setval` em sequences após popular tabelas.
- Cria usuários de exemplo (senhas em texto):
  - `admin@cfpc.org / admin123`
  - `rodolfo@cfpc.com / Rod@2025`
  - `joao@cfpc.org / prof123`
  - `maria@cfpc.org / aluno123`
- Reinsere dados sempre que executado (operações `TRUNCATE`/`DELETE`), portanto utilize `-SkipSeed` em `start-dev.ps1` para preservar cadastros reais.

---

## 10. Frontend (React + Vite)

### 10.1 Estrutura principal
- `src/main.jsx` monta `<App />`.
- `src/ui/App.jsx` gerencia autenticação (localStorage), tabs por perfil, cabeçalho com modo imersivo, sessões (`sessionId`) e evento `cfpc:user-updated`.
- `src/lib/api.js` centraliza chamadas HTTP (usa `fetch`), adiciona cabeçalhos de sessão/user e faz fallback para `src/data/courses.json` se `/my/course` falhar.
- `src/lib/progress.js` trata requisições de progresso (GET/POST) com retry silencioso.
- `src/lib/branding.js` define cores/logos por modalidade e chips extras para admins (master).

### 10.2 Página Aluno (`src/ui/pages/Aluno.jsx`)
- Tabs internas “Minhas Aulas” / “Meus Pagamentos” (layout em coluna).
- Lista módulos com barra de progresso, status (bloqueado/concluído) e gating: módulo N+1 só desbloqueia quando N atinge 100 %.
- Player:
  - `Player` (novo)= monta instância por `lesson.id` (força desmontagem entre aulas).
  - Monitora `onTick` (a cada ~2 s ou 30 s) e `onComplete` (>=90 % YouTube / final HTML5).
  - Mostra HUD de progresso, tempos e atualiza `progress` local e backend.
  - Dispara modal “Parabéns” ao concluir aula e “Módulo completo” ao fechar todas as aulas; aluno pode seguir para próxima aula/módulo.
- Cartão “Certificado” habilita download apenas se:
  - Progresso geral = 100 %;
  - Bloqueio financeiro inativo (`PAYMENT_BLOCK_ENABLED`/threshold não atingido);
  - Nenhuma fatura pendente.
- Banner de bloqueio financeiro redireciona para aba de pagamentos.
- Aba “Meus Pagamentos”: lista faturas, status (Pago/Atrasado/Em aberto), uploads de comprovante com modal `UploadField`.

### 10.3 Admin & Professor
- `AdminUsuarios.jsx`: busca, filtros (perfil, turma, modalidade), criação/edição (senha opcional), gatilho `cfpc:user-updated`.
- `AdminCursos.jsx`: select de curso (`listCourses`), CRUD de módulos/aulas/materiais, validações de links, upload manual, ordenação `orderIndex`.
- `AdminFinanceiro.jsx`: visão consolidada de pagamentos, filtro por status/turma, aprovação/recusa de comprovantes, baixa de faturas.
- `Professor.jsx`: cards para acessar ferramentas de upload/avaliação (direciona para Admin).
- `Dashboard.jsx`: cartões introdutórios e links rápidos (dados mock).

### 10.4 Componentes compartilhados
- `Login.jsx` + `ForgotPasswordDialog.jsx` – fluxo de autenticação e reset (exibe token quando `PASSWORD_RESET_DEBUG=true`).
- `BrandingStrip.jsx` – brasão/logo e chips de modalidade conforme `resolveBranding`.
- `UploadField.jsx` – abstrai upload (via API), usado em comprovantes/materiais.
- `Tag.jsx`, `Pagination.jsx`, `Table.jsx`, etc. – utilidades de UI.

### 10.5 Kit shadcn (`app/`, `components/`, `hooks/`, `styles/`)
- Implementa design system padrão (accordion, dialog, toast etc.) em TS/Next.
- Atual bundle Vite ainda não integra diretamente esses arquivos, mas eles servem como referência/estoque de componentes para futuras migrações para Next 14 ou micro frontends.

### 10.6 Dados fallback
- `src/data/courses.json`, `src/data/modules.json`, `src/data/payments.json`, `src/data/turmas.json` – usados somente se a API estiver offline (garantem experiência demo).

---

## 11. Fluxo de progresso e certificado

1. Player envia `onTick` com `{elapsed, duration}`.  
2. `Aluno.jsx` calcula conclusão local (>=90 % ou fim) e chama `persistProgress`.
3. A cada conclusão, busca progresso atualizado (`fetchProgress`) para manter contagens e desbloquear módulos subsequentes.
4. Módulo é considerado concluído quando 100 % das aulas têm `concluida=true`.
5. Avaliação do módulo libera apenas após conclusão total (botão “Fazer avaliação”).
6. Certificado libera quando:
   - Todos os módulos disponíveis estão completos (`overallProgress === 100`).
   - `bloqueio` retornado pela API é falso.
   - Não existem faturas pendentes/atrasadas.
7. Modais:  
   - “Parabéns! Aula concluída” → opção de rever aula ou seguir para próxima.  
   - “Módulo completo” → destaque do título e sugestão de fazer avaliação.

---

## 12. Assets e uploads

- Logos esperadas em `public/assets/logos/` com os nomes:
  - `cfpc-logo.(png|svg)`, `ad-belem-campinas.(png|svg)`,
  - `modalidade-basico|avancado|extensivo|libras.(png|svg)`.
- Uploads de aulas/materiais/comprovantes ficam em `storage/uploads`.  
  - API cria pasta automaticamente.  
  - URLs retornadas iniciam com `/media/...`.
- Arquivos de placeholder (imagens, ícones) estão em `public/` e `dist/`.

---

## 13. Scripts e automações

| Comando                         | Descrição                                                                                   |
|---------------------------------|---------------------------------------------------------------------------------------------|
| `npm run dev:api`               | Sobe somente a API (tsx + nodemon).                                                         |
| `npm run dev:web -- --host 0.0.0.0` | Vite em modo dev acessível na rede local.                                              |
| `npm run dev:full`              | Seed + API + Web em paralelo (`concurrently`).                                              |
| `npm run dev:full:noseed`       | API + Web sem seed.                                                                         |
| `npm run seed:db`               | Repopula banco (idempotente, **destrutivo**).                                               |
| `npm run build` / `npm run preview` | Build e preview estático do frontend.                                                    |
| `powershell -File scripts/start-dev.ps1 [-SkipSeed]` | Script Windows que orquestra seed e abre duas janelas (API e Web). |

Logs recentes ficam em `server-output.log` / `server-error.log`.

---

## 14. Roteiro de QA recomendado

### 14.1 Preparação
1. Verificar `.env` (URLs, thresholds, JWT secret).
2. Garantir permissão de escrita em `storage/uploads`.
3. Executar `npm run seed:db` se precisar restaurar dados padrão.
4. Subir ambiente com `start-dev.ps1 -SkipSeed` ou `npm run dev:full`.
5. Validar logins base:  
   - `admin@cfpc.org / admin123`  
   - `joao@cfpc.org / prof123`  
   - `maria@cfpc.org / aluno123`

### 14.2 Fluxo Aluno
- Garantir que somente módulos publicados/liberados são visíveis.
- Reproduzir aula YouTube até >=90 % → confirmar barra da aula em 100 % e modal “Parabéns”.
- Acessar próxima aula via botão → player deve reiniciar sem tela branca.
- Completar todas as aulas do módulo → modal “Módulo completo” e avaliação libera.
- Testar bloqueio financeiro forçando pendências (ajustar status/vencimento no seed ou via Admin Financeiro).
- Enviar comprovante → checar se aparece em listagem e arquivo salvo em `/media`.
- Certificado: manter fatura em atraso ⇒ botão “Certificado bloqueado”; quitar/aprovar comprovantes ⇒ botão habilita.

### 14.3 Fluxo Professor
- Login como professor: tabs `Dashboard`, `Aluno`, `Professor`.
- Verificar cards com instrução de usar módulo “Cursos” (admin) para conteúdo oficial.
- Confirmar que progresso mostrado respeita aulas concluídas como aluno (somente leitura).

### 14.4 Fluxo Admin
- `AdminUsuarios`: criar aluno, editar modalidade/turma, alterar próprio perfil e conferir atualização imediata do branding (evento `cfpc:user-updated`).
- `AdminCursos`: criar módulo rascunho (não aparece para aluno), publicar, criar aulas YouTube/Drive/Manual, enviar material. Reordenar por `orderIndex`.
- `AdminFinanceiro`: aprovar/recusar comprovantes, marcar pagamento como quitado e verificar remoção do bloqueio para o aluno.
- Recuperação de senha: solicitar token (`PASSWORD_RESET_DEBUG=true`), redefinir e testar login.

### 14.5 Pós-testes
- Registrar evidências (IDs de faturas, comprovantes, módulos criados).
- Revisar logs em `navigation_logs` via banco se necessário.

---

## 15. Troubleshooting

| Sintoma / Observação                               | Causa provável / Ação                                                                                         |
|----------------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| Progresso de aula volta a 0 ao trocar de vídeo     | Verifique se API respondeu `200` em `POST /students/:id/progress`; se houver erro, console mostrará warning. |
| Barra de progresso > 100 %                         | Certifique-se de estar na versão atual do frontend (Player com clamp). Faça rebuild (`npm run build`).       |
| Aula bloqueada mesmo com faturas quitadas          | Recarregue progresso (logout/login). Se persistir, confirme `PAYMENT_BLOCK_THRESHOLD` e status das faturas.  |
| Upload falha                                       | Checar permissões da pasta `storage/uploads` e variável `MEDIA_MAX_FILE_SIZE`.                               |
| CORS bloqueando frontend                           | Adicione origens corretas em `FRONTEND_ORIGIN` / `CORS_ORIGIN` (vírgula). Reinicie a API após alterar `.env`.|
| Credenciais desaparecem após reinício              | Provavelmente seed rodou sem `-SkipSeed`. Use `start-dev.ps1 -SkipSeed` para preservar dados.                |
| Tokens de reset não chegam por e-mail              | Em dev usamos `PASSWORD_RESET_DEBUG=true` – token aparece no response/modal.                                 |
| README descreve fluxo mock                         | Use este manual; o README original ficou desatualizado após migração para backend real.                      |

---

## 16. Próximas evoluções sugeridas

1. Integrar oficialmente o design system (`app/`, `components/`) ao bundle Vite ou migrar para Next.js 14 (app router).
2. Implementar avaliações/certificados reais aproveitando tabelas já criadas (`reviews`, `exam_results`, `certificates`).
3. Automatizar testes (unitários e integração) para rotas críticas (auth, progresso, financeiro).
4. Criar painel administrativo para `navigation_logs` com filtros por sessão/data.
5. Suportar envio de notificações (e-mail/SMS) ao aprovar comprovantes ou liberar certificados.
6. Configurar CI/CD com build/test/lint automatizados (GitHub Actions).

---

## 17. Referências rápidas

- **Seeds:** `scripts/seed.js`
- **Scripts úteis:** ver Seção 13
- **Arquivos-chave:**
  - Backend: `server.js`, `scripts/seed.js`, `migrations/20251025_cfpc_features.sql`
  - Frontend: `src/ui/App.jsx`, `src/ui/pages/Aluno.jsx`, `src/ui/pages/AdminCursos.jsx`, `src/ui/components/Player.jsx`
  - Configuração: `.env`, `package.json`, `tailwind.config.js`
- **Credenciais padrão:** vide Seção 9

Com estas informações é possível preparar o ambiente, compreender os fluxos e evoluir a plataforma com segurança. Bons estudos e bom trabalho! 🎓
