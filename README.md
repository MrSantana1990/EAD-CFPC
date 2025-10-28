# CFPC – Plataforma (Demo)

Plataforma EAD institucional para o **CFPC – Curso de Formação de Professores de Criança**.

## 🚀 Como Rodar Localmente

### Pré-requisitos
- Node.js 18+ instalado
- npm ou yarn

### Instalação

1. Extraia o arquivo `cfpc-demo.zip`
2. Navegue até a pasta do projeto:
\`\`\`bash
cd cfpc-demo
\`\`\`

3. Instale as dependências:
\`\`\`bash
npm install
\`\`\`

4. Inicie o servidor de desenvolvimento:
\`\`\`bash
npm run dev
\`\`\`

5. Acesse no navegador: `http://localhost:5173`

## 📦 Build para Produção

Para gerar os arquivos otimizados para produção:

\`\`\`bash
npm run build
\`\`\`

Os arquivos serão gerados na pasta `dist/`.

Para testar o build localmente:

\`\`\`bash
npm run preview
\`\`\`

## 🌐 Deploy (Hostinger / Contabo)

### Opção 1: Upload Manual

1. Execute `npm run build`
2. Faça upload do conteúdo da pasta `dist/` para o servidor
3. Configure o Nginx/Apache para servir os arquivos estáticos
4. Certifique-se de que todas as rotas apontem para `index.html` (SPA)

### Exemplo de configuração Nginx:

\`\`\`nginx
server {
    listen 80;
    server_name seu-dominio.com;
    root /var/www/cfpc-demo;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
\`\`\`

## 🔧 Estrutura do Projeto

\`\`\`
cfpc-demo/
├── src/
│   ├── main.jsx              # Ponto de entrada
│   ├── styles.css            # Estilos globais (Tailwind)
│   ├── lib/
│   │   └── api.js            # Camada de API (mock → FastAPI)
│   ├── data/
│   │   ├── modules.json      # Dados dos módulos
│   │   └── payments.json     # Dados de pagamentos
│   └── ui/
│       ├── App.jsx           # Componente principal
│       └── pages/            # Páginas da aplicação
│           ├── Dashboard.jsx
│           ├── Aluno.jsx
│           ├── Professor.jsx
│           ├── Admin.jsx
│           └── Pagamentos.jsx
├── package.json
├── vite.config.js
├── tailwind.config.js
└── README.md
\`\`\`

## ✅ Funcionalidades Implementadas

- ✅ **Dashboard**: Resumo do progresso do aluno e status financeiro
- ✅ **Área do Aluno**: Player de vídeo YouTube, download de materiais, avaliações
- ✅ **Área do Professor**: Upload de conteúdo e criação de avaliações (mock)
- ✅ **Painel Admin**: Gerenciamento de módulos e dashboard financeiro
- ✅ **Pagamentos**: Visualização de faturas e simulação de pagamentos (PIX/Boleto)

## 🔌 Integração com FastAPI (Futuro)

Atualmente, o projeto usa dados mock localizados em `src/data/*.json`.

Para integrar com o backend FastAPI:

1. Abra o arquivo `src/lib/api.js`
2. Substitua as funções mock por chamadas reais à API:

\`\`\`javascript
// Exemplo de integração futura
export async function getModules() {
  const response = await fetch('https://api.cfpc.com.br/modules')
  return response.json()
}

export async function getPayments() {
  const response = await fetch('https://api.cfpc.com.br/payments')
  return response.json()
}
\`\`\`

3. Adicione autenticação JWT conforme necessário:

\`\`\`javascript
const token = localStorage.getItem('authToken')
const response = await fetch('https://api.cfpc.com.br/modules', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
})
\`\`\`

## 🎨 Personalização

### Cores

As cores principais podem ser alteradas em `tailwind.config.js`:

\`\`\`javascript
colors: {
  primary: '#0e7490',  // Teal-700
  accent: '#f59e0b',   // Amber-500
}
\`\`\`

### Dados Mock

Edite os arquivos em `src/data/` para alterar os dados de demonstração.

## 📝 Tecnologias Utilizadas

- **React 18** - Framework UI
- **Vite** - Build tool
- **Tailwind CSS** - Estilização
- **JavaScript** - Linguagem (sem TypeScript)

## 📄 Licença

Este é um projeto de demonstração para o CFPC.

---

**Desenvolvido para demonstração institucional do CFPC**
