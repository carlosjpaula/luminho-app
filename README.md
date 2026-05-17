# 🦋 Luminho — Tutor Mágico

App web instalável (PWA) com voz, microfone, memória e personagem animado.

## 🚀 Como publicar (passo a passo)

### 1️⃣ Subir para o GitHub

1. Acesse [github.com/new](https://github.com/new)
2. Nome do repositório: `luminho-pwa`
3. Marque **Private** (se quiser uso só familiar) ou **Public**
4. Clique **Create repository**
5. Na tela que abre, clique em **"uploading an existing file"**
6. Arraste **todos os arquivos desta pasta** (exceto `node_modules` e `dist` — não precisa)
7. Clique **Commit changes**

### 2️⃣ Conectar ao Vercel

1. Acesse [vercel.com/new](https://vercel.com/new)
2. Clique **Import Git Repository**
3. Selecione `luminho-pwa`
4. Vercel detecta Vite automaticamente — **NÃO clique Deploy ainda!**

### 3️⃣ Adicionar a chave da API (essencial)

Antes de fazer o deploy, expanda **"Environment Variables"** e adicione:

| Nome                   | Valor                            |
| ---------------------- | -------------------------------- |
| `ANTHROPIC_API_KEY`    | Sua chave de console.anthropic.com |
| `ELEVENLABS_API_KEY`   | (opcional) Sua chave ElevenLabs  |

Depois clique **Deploy**.

### 4️⃣ Pronto!

Em 1 minuto você terá um link como `luminho-pwa.vercel.app`.

- Abra no celular/tablet
- No Safari/Chrome → menu → **"Adicionar à tela inicial"**
- Vira ícone como qualquer app
- Toda a família pode usar com o mesmo link

## 🔄 Como atualizar

Qualquer mudança que você fizer e enviar para o GitHub, o Vercel atualiza sozinho em 30 segundos.

## 💰 Custos

- **Vercel**: gratuito para uso pessoal
- **GitHub**: gratuito
- **Anthropic (Claude)**: ~R$ 5–15/mês para uso familiar normal
- **ElevenLabs**: 10.000 caracteres grátis/mês (suficiente para uso doméstico)

## 🆘 Problemas comuns

**"API key not configured"** → você esqueceu de adicionar a variável de ambiente no Vercel. Vá em Settings → Environment Variables, adicione, e clique em Redeploy.

**Voz não funciona no iPhone** → o Safari exige interação do usuário. Toque na borboleta para liberar o som.

**Microfone não funciona** → o navegador pede permissão. Aceite quando aparecer.
