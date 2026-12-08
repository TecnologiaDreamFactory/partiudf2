# Sessão 2026-12-07 — Ícone do app no Android (PWA)

> Correção do ícone distorcido/cortado na tela inicial do Android. Commit `8b774e2`.

---

## 1. Problema

Ao adicionar o PARTIU DF à tela inicial do Android, o ícone aparecia cortado, com fundo branco sem margem e com o **selo do navegador no canto** (sinal de que virou só um atalho, não um app instalado).

## 2. Causa

**Não era o favicon ser PNG em vez de `.ico`.** O Android não usa favicon para a tela inicial; usa os ícones do `manifest.json`. Os problemas eram:

1. `"sizes": "any"` em PNG — esse valor só vale para SVG. Sem PNG quadrado com tamanho declarado (192 e 512), o navegador não instala como PWA e cria só um atalho (daí o selo).
2. `logo2.png` (7195×2560) estava no manifest — não é quadrado, sai achatado.
3. `logo.png` vai de borda a borda e tem fundo transparente — a máscara do Android (círculo/squircle) corta tudo fora dos ~80% centrais, inclusive a bolinha do canto.

## 3. O que foi feito

Ícones gerados a partir do `logo.png` (Pillow), todos quadrados com fundo branco (os "furos" do logo são transparentes e ficam brancos):

| Arquivo | Tamanho | Logo ocupa | `purpose` |
|---|---|---|---|
| `apps/web/public/icon-192.png` | 192×192 | 84% | `any` |
| `apps/web/public/icon-512.png` | 512×512 | 84% | `any` |
| `apps/web/public/icon-maskable-512.png` | 512×512 | 58% | `maskable` |

- O maskable foi validado: nenhum pixel do logo fica fora do círculo seguro (raio de 40%).
- [manifest.json](../apps/web/public/manifest.json): lista os 3 ícones acima com `sizes` corretos; `logo2.png` removido.
- [layout.tsx](../apps/web/src/app/layout.tsx): `icons.apple` passou de `/logo.png` para `/icon-192.png`.
- `logo.png` continua existindo (usado por `Logo.tsx`, `VanLoader.tsx` e pelo favicon).

Para regerar os ícones se o logo mudar:

```python
from PIL import Image
logo = Image.open('logo.png').convert('RGBA')
def make(size, scale, name):
    bg = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    s = int(size * scale)
    o = (size - s) // 2
    bg.alpha_composite(logo.resize((s, s), Image.LANCZOS), (o, o))
    bg.convert('RGB').save(name, optimize=True)
make(192, 0.84, 'icon-192.png')
make(512, 0.84, 'icon-512.png')
make(512, 0.58, 'icon-maskable-512.png')  # cabe no círculo seguro do Android
```

## 4. Deploy e verificação

- Push direto na `main` → Vercel e GitHub Pages concluíram com sucesso.
- Em `https://partiudf.vercel.app`: `manifest.json` e os 3 ícones respondem 200 com o tipo certo; o HTML aponta para o manifest e para `apple-touch-icon` = `/icon-192.png`.
- Testado no celular: ícone correto após **apagar o atalho antigo e reinstalar** ("Instalar app"). O atalho antigo não se atualiza sozinho.

## 5. Pendências

- Favicon da aba ainda é o `logo.png` de 2560 px (funciona, mas é pesado).
