# Chrome 30 Shortcuts

Extensão para o Google Chrome (Manifest V3) que substitui a Nova guia por uma página no visual da Nova guia padrão do Chrome, com até **30 atalhos** personalizáveis.

## Funcionalidades
- Visual da Nova guia do Chrome: logo, busca, grade de atalhos em discos com rótulo curto.
- Tema claro/escuro seguindo o sistema, ou fixo (botão **Personalizar**, canto inferior direito).
- Até 30 atalhos: adicionar, editar e remover (com **Desfazer**), reordenar arrastando ou com **Alt + Shift + ← / →**.
- Favicons resolvidos localmente pela API `_favicon` do Chrome (sem serviço externo), com cache e um globo neutro quando o site não tem ícone conhecido.
- Exportar/importar atalhos em JSON.
- Sincronização automática entre abas abertas.

## Permissões
| Permissão | Por quê |
|-----------|---------|
| `storage` | Guardar atalhos, tema e cache de ícones em `chrome.storage.local`. |
| `favicon` | Ler favicons do próprio Chrome (`/_favicon/`), sem requisições de rede. |

Nenhuma permissão de host, nenhum script de conteúdo, nenhum service worker.

## Estrutura
```
manifest.json
newtab.html
style.css
js/theme-init.js   tema e altura da grade antes da 1ª pintura (sem flash/CLS)
js/app.js          interface, diálogos, arrastar e soltar, busca
js/store.js        chrome.storage + migração da versão 1.0
js/icons.js        cadeia de favicons (_favicon → cache → globo)
js/url.js          normalização/validação de URLs (só http/https)
store/             imagem promocional da Chrome Web Store (não usada em tempo de execução)
```

## Instalar localmente
1. Baixe ou clone este repositório.
2. Abra `chrome://extensions/` e ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione esta pasta.

Requer Chrome 123 ou mais recente. Ao atualizar da 1.0, os atalhos salvos são migrados automaticamente.

## Ícones
Um site só tem favicon depois de ser visitado pelo menos uma vez neste perfil do Chrome. Até lá, o atalho mostra um globo neutro; o ícone real aparece na próxima abertura da Nova guia.
