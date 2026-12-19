This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Projekt Zvedej – pravidla od majitele

- **Komunikuj česky.** Odpovědi, popisy změn i texty v aplikaci (cs/sk/en překlady v `src/lib/i18n.ts`).
- **Všechny změny commitni a pushni rovnou do `main`** (majitel to výslovně povolil). Push do main spustí `.github/workflows/deploy-web.yml`, který web nasadí na GitHub Pages: https://sladkymartin2005.github.io/zvedej/. Nasazení ověříš tak, že `git log -1 --format=%s origin/gh-pages` obsahuje `Deploy <krátký sha>`.
- **Nenavrhuj Figmu.** Návrhy vzhledu dělej jako HTML makety vyrenderované přes Playwright do PNG (ukládají se do `docs/navrhy/`) a pošli je jako obrázek.
- **Majitel používá webovou verzi (PWA) přidanou na plochu iPhonu.** Vše musí fungovat v Safari na iOS. Po nasazení se změna projeví po zavření a znovuotevření aplikace.
- Při návrzích vzhledu raději nabídni víc variant a nech majitele vybrat, než abys hádal. Aplikace je světlá (bílá) s barvami české vlajky (modrá `#11457E`, červená `#D7141A`).

## Backend

- Supabase projekt „Zvedej!“ (id `garpwfoocaolslxargee`). Migrace v `supabase/migrations/`, edge funkce v `supabase/functions/`.
- Správci aplikace (`profiles.is_admin = true`): Martin Sladký a Martin Vejvoda. Správce může ve výzvě skrýt video (`admin_remove_video`).
- Web Push: VAPID klíče jsou v Supabase Vault. Soukromý klíč nikdy nečti, nevypisuj ani nepřenášej.

## Ověření před pushnutím

1. `npx tsc --noEmit`
2. `npx expo lint` (pozor na pravidla react-hooks/set-state-in-effect a react-hooks/refs)
3. `npx jest`
4. U změn vzhledu screenshot přes Playwright (viewport 390×844):
   - `CI=1 npx expo start --web --port 8099`
   - demo přihlášení: „Vyzkoušet bez účtu (demo)“ → „Souhlasím“ → „Přeskočit“
   - záložky: `[role=tab][aria-label="Profil"]:visible`

`expo start` upravuje `tsconfig.json`, po ukončení serveru proto spusť `git checkout tsconfig.json` (a server ukonči přes `pkill -f "expo start"`).
