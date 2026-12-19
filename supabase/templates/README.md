# E-mailové šablony (Supabase Auth)

Vložit v Supabase → **Authentication → Emails → Templates** (až bude nastavený vlastní SMTP přes Resend):

| Šablona v Supabase | Soubor | Předmět (Subject) |
|---|---|---|
| Confirm signup | `confirm.html` | Potvrď svůj e-mail – Zvedej! |
| Reset password | `recovery.html` | Obnova hesla – Zvedej! |
| Change email address | `email_change.html` | Potvrď nový e-mail – Zvedej! |

Proměnné `{{ .ConfirmationURL }}` a `{{ .NewEmail }}` doplní Supabase. Barvy: modrá `#11457E`, červená `#D7141A`.
