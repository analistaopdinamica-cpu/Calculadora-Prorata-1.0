# Contexto do Projeto: Calculadora Pro Rata de Manutenção

## 🏗️ Arquitetura
O projeto é uma aplicação web moderna baseada em uma arquitetura de **Single Page Application (SPA)**, utilizando o framework **React** com o build tool **Vite**. A aplicação é focada em processamento no lado do cliente (client-side), especialmente para cálculos complexos e geração dinâmica de documentos PDF.

### Componentes Principais:
- **Frontend**: React 19 com Hooks (`useState`, `useMemo`, `useEffect`).
- **Estilização**: Tailwind CSS v4 para um design responsivo e utilitário.
- **Animações**: Framer Motion (`motion/react`) para transições suaves e interatividade.
- **Geração de PDF**: `jsPDF` para criação do documento e `pdf-lib` para manipulação de anexos PDF.
- **Ícones**: Lucide React.

## 💻 Linguagens
- **TypeScript**: Utilizado em todo o projeto para garantir tipagem estática, segurança de código e melhor experiência de desenvolvimento.
- **JSX/TSX**: Para definição da estrutura da interface do usuário.
- **CSS**: Tailwind CSS para estilização baseada em classes utilitárias.
- **HTML5**: Estrutura base da aplicação.

## 🗄️ Banco de Dados e Persistência
Atualmente, a aplicação opera principalmente no **lado do cliente (Client-Side)**.
- **Persistência Local**: Os dados são mantidos no estado do React durante a sessão.
- **Dependências de Backend**: O projeto possui `better-sqlite3` e `express` listados nas dependências, o que indica uma preparação para uma arquitetura **Full-Stack** com banco de dados **SQLite** local, caso seja necessário persistir dados de veículos, clientes ou históricos de relatórios no servidor.

## 📄 Funcionalidades de Destaque
- Cálculo automático de Pro Rata baseado em quilometragem (KM atual vs KM última troca vs Plano de Manutenção).
- Diferenciação entre itens de Desgaste Prematuro, Fora do Plano e Avaria.
- Geração de relatórios PDF detalhados com anexos de fotos e outros documentos PDF.
- Interface intuitiva com botões de alternância (toggles) e resumo geral dinâmico.
