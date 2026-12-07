# Contratos Temporários SAMU — Firebase + GitHub Pages (com LGPD)

| Página | Quem acessa | O que mostra |
|---|---|---|
| `admin.html` | **só o administrador** (e-mail + senha) | dados **completos**; cadastrar, editar, excluir, importar planilha |
| `index.html` | público | dados **mascarados**: nome (`Regina R. O.`), CPF (`***.916.001-**`), matrícula (`***511`); sem observações |

## Como funciona o mascaramento
O Firestore não tem "visões", então cada contrato é gravado em **duas coleções** (no mesmo lote, então ou grava as duas ou nenhuma):

* `contratos` — dados completos. **Somente o administrador** lê/escreve (regras do Firestore).
* `contratos_publico` — dados já mascarados. Qualquer um **lê**; só o administrador escreve.

O site público lê apenas `contratos_publico`; o dado completo nunca sai do banco para visitantes.
Funciona no plano gratuito (Spark), sem Cloud Functions.

## Passo a passo

### 1. Firebase (console.firebase.google.com)
1. Abra seu projeto (ou crie um). **Build → Firestore Database → Criar banco de dados** (modo produção; escolha a região, ex.: `southamerica-east1`).
2. **Build → Authentication → Começar → Método de login → E-mail/senha → Ativar**.
3. **Authentication → Usuários → Adicionar usuário**: seu e-mail e uma senha forte.
4. **Authentication → Configurações → Ações do usuário**: desmarque **"Ativar criação (cadastro)"** para ninguém mais criar contas.
5. **Firestore → Regras**: cole o conteúdo de `firestore.rules` (**troque `seu-email@exemplo.com` pelo e-mail do passo 3**) e clique **Publicar**.
6. **Configurações do projeto (engrenagem) → Seus apps → `</>` (Web)** → registre o app e copie o `firebaseConfig` para `site/config.js`.

### 2. Publicar no GitHub Pages
```bash
git init && git add . && git commit -m "Painel de contratos"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPO.git
git push -u origin main
```
No GitHub: **Settings → Pages → Source: GitHub Actions**. Endereços:
* Público: `https://SEU_USUARIO.github.io/SEU_REPO/`
* Restrito: `https://SEU_USUARIO.github.io/SEU_REPO/admin.html` (sem link na página pública)

Depois, no Firebase: **Authentication → Configurações → Domínios autorizados → Adicionar** `SEU_USUARIO.github.io`.

### 3. Alimentar
Abra `admin.html`, entre e clique em **📥 Importar planilha** (o .xlsx é lido no navegador e vai direto ao Firebase,
sem passar pelo GitHub). Depois use **+ Novo contrato / Editar / Excluir**. A importação **substitui** todos os registros.

## Observações
* O `firebaseConfig` pode ser público; a segurança está nas regras. Opcional: no Google Cloud Console →
  Credenciais, restrinja a chave de API ao domínio `SEU_USUARIO.github.io`.
* Nunca suba a planilha `.xlsx` para o GitHub (já está no `.gitignore`).
* **Edite sempre pela área restrita.** Alterar direto no console do Firebase não atualiza a cópia mascarada.
* Use senha forte e ative a verificação em duas etapas na sua conta Google.
* O que pode ser publicado é decisão do órgão: valide com o encarregado de dados (DPO)/jurídico.
  Para ocultar também o nome, ajuste `maskNome` em `site/admin.js` (e reimporte/salve os dados).
* Teste local: `cd site && python -m http.server 8000`.
