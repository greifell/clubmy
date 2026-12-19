# ClubMy Ofertas — app Android

App nativo (Expo / React Native) do ClubMy. Usa os mesmos dados do site:
encartes em `https://www.clubmy.com.br/data/offers-vtex.json`, ofertas da API
`https://api.clubmy.com.br/offers` e a busca na hora (`?search=`).

As regras de categoria e de preço por litro (`src/lib/offers.ts`,
`src/lib/unit-price.ts`) são cópias das do site (`frontend/src/lib`). Ao mudar
uma, mude a outra.

## Rodar no celular durante o desenvolvimento

```bash
cd mobile
npm install
npx expo start          # abra com o app Expo Go no Android
```

## Gerar o app (EAS Build, na nuvem da Expo, plano gratuito)

```bash
npx eas-cli login                                        # conta gratuita em expo.dev
npx eas-cli build -p android --profile preview           # APK para instalar e testar
npx eas-cli build -p android --profile production        # AAB para a Google Play
npx eas-cli submit -p android --profile production       # envia para a trilha "internal"
```

Antes de cada nova versão na loja, aumente `android.versionCode` (e `version`)
em `app.json`.

- Pacote Android: `br.com.clubmy.ofertas`
- Política de privacidade: https://www.clubmy.com.br/privacidade
