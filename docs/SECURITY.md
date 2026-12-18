# Zvedej – bezpečnost

Co aplikace řeší sama a co je potřeba zapnout v Supabase a Cloudflare po založení projektu.

## Hotovo v aplikaci

| Oblast | Jak |
| --- | --- |
| Data na sdíleném telefonu | Při odhlášení a smazání účtu se z telefonu smažou tréninky, rozpracovaný trénink, neodeslané změny i regenerace (`src/lib/localData.ts`). Na serveru zůstávají. |
| Upozornění | Klepnutí na upozornění otevře jen vnitřní obrazovku aplikace, nikdy cizí adresu (`src/lib/safePath.ts`). |
| Webová verze (CSP) | Skripty, styly, písma a service worker jen z vlastní domény; připojení jen k Supabase a Cloudflare Turnstile (`public/index.html`). |
| Přístup k datům | RLS na všech tabulkách, citlivé údaje v oddělené tabulce, soukromá videa pro trenéra přes podepsané odkazy. |
| Nahrávání | Velikost a typ souborů hlídá úložiště (fotky 5 MB, videa 80 MB, jen obrázky / videa), soubory jen do vlastní složky, nejvýš 20 videí za 24 hodin (`20261211000000_security.sql`). |
| Formulář DSA | Nejvýš 30 oznámení za hodinu celkem a 5 z jednoho e-mailu; se zapnutou CAPTCHA se token ověřuje na serveru (edge funkce `submit-report`). |
| CAPTCHA | Cloudflare Turnstile u registrace, přihlášení, hosta, obnovy hesla a formuláře DSA – zapne se nastavením klíče (viz níže). |
| Závislosti | `npm audit`: kritická zranitelnost opravena; zbylé střední jsou ve vývojových nástrojích (eslint) a v parseru CSS uvnitř `react-native-svg`, který nezpracovává cizí vstup. |

## Zapnout po založení projektu

### 1. CAPTCHA (Cloudflare Turnstile)
1. dash.cloudflare.com → Turnstile → Add widget. Hostname: `martinsladky2005.github.io` (a vlastní doména, pokud bude). Režim: Managed.
2. Do EAS / `.env` přidej `EXPO_PUBLIC_TURNSTILE_SITE_KEY=<site key>`.
3. Supabase → Authentication → Attack Protection → Enable Captcha protection → Turnstile → vlož **secret key**.
4. Supabase → Edge Functions: nasaď `submit-report` a nastav secret `TURNSTILE_SECRET=<secret key>`.
5. Až CAPTCHA běží, zakaž odesílání formuláře DSA bez ní (SQL Editor):
   ```sql
   revoke execute on function public.submit_public_report(text, text, text, text, text, boolean) from anon, authenticated;
   ```

### 2. Přihlašování (Supabase → Authentication)
- **Password security**: minimální délka 8, zapnout „Leaked password protection“ (kontrola uniklých hesel).
- **Rate limits**: ponechat výchozí, e-maily posílat přes vlastní SMTP (Resend), ne přes vestavěnou službu.
- **Multi-factor**: zapnout TOTP a **správci** (účet s `is_admin`) si ho nastaví v aplikaci autentizátoru.
- **Sessions**: zapnout „Detect and revoke potentially compromised refresh tokens“.
- **URL Configuration**: Site URL a Redirect URLs jen na adresu webu a schéma aplikace `zvedej://`.

### 3. Kontrola zabezpečení
- Supabase → Advisors → **Security Advisor** a **Performance Advisor** spustit po každé migraci a opravit vše červené.
- Klíč `service_role` nikdy nedávat do aplikace ani do GitHubu – jen do secrets edge funkcí.

### 4. Zálohy a obnova
- Automatické denní zálohy s obnovou z administrace mají v Supabase placené plány (ověř aktuální ceník). Do spuštění pro veřejnost doporučeno **Pro plán**, jinak aspoň týdenní ruční export:
  ```bash
  npx supabase db dump --db-url "$DATABASE_URL" -f zaloha-$(date +%F).sql
  ```
  Zálohy ukládej šifrovaně mimo Supabase (např. na disk s heslem).
- Jednou za čtvrt roku vyzkoušej obnovu do testovacího projektu.

### 5. Únik dat (GDPR čl. 33)
1. Okamžitě zneplatni klíče (Supabase → Settings → API → Roll keys) a odhlaš všechny relace.
2. Zjisti rozsah (Logs, Advisors), zapiš časovou osu.
3. Do **72 hodin** nahlas ÚOOÚ (www.uoou.cz), při vysokém riziku informuj i dotčené uživatele.

### 6. Pravidelně
- Měsíčně `npm audit` a `npx expo install --check`, aktualizovat opravné verze.
- Denně projít Nastavení → Správa (nahlášení, odvolání).
