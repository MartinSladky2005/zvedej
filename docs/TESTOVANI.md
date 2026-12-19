# Testování aplikace Zvedej! s kamarády

Návod pro testery. Každý scénář má kroky a co se má stát. Když se stane něco jiného, napiš to (viz konec dokumentu).

> **Než pozveš testery:** dokud není nastavený Resend (plán, kroky 8–11), Supabase posílá potvrzovací e-maily **jen členům týmu projektu**. Kamarádi by se tedy nezaregistrovali. Do té doby můžou zkoušet jen režim „Vyzkoušet bez účtu“.

## 0. Instalace na iPhone

1. V **Safari** otevři odkaz na aplikaci (zatím https://sladkymartin2005.github.io/zvedej/).
2. Klepni na **Sdílet** (čtverec se šipkou) → **Přidat na plochu** → **Přidat**.
3. Aplikaci spouštěj vždy z ikony na ploše, ne ze Safari (jinak nefungují upozornění).
4. Po každé aktualizaci aplikaci úplně zavři (přejetím nahoru v přepínači aplikací) a znovu otevři.

Android: otevři odkaz v Chrome → menu ⋮ → **Přidat na plochu / Instalovat aplikaci**.

## 1. Registrace a přihlášení

| # | Kroky | Očekávaný výsledek |
|---|---|---|
| 1.1 | Registrace dospělého: jméno, příjmení, datum narození (18+), e-mail, heslo **kratší než 8 znaků** | Chybová hláška, registrace neproběhne |
| 1.2 | Totéž s heslem 8+ znaků, souhlas s podmínkami | Hláška „zkontroluj e-mail“; přijde e-mail, odkaz účet potvrdí |
| 1.3 | Přihlášení potvrzeným účtem | Úvodní obrazovka, v Profilu tvé jméno |
| 1.4 | „Zapomenuté heslo“ → odkaz z e-mailu → nové heslo | Přihlásíš se novým heslem |
| 1.5 | Registrace **nezletilého** (13–14 let v ČR, 13–15 na Slovensku) | Aplikace požádá o e-mail rodiče; rodiči přijde e-mail s odkazem; po potvrzení rodičem jde účet plně používat |
| 1.6 | Registrace mladšího 13 let | Registrace odmítnuta s vysvětlením |
| 1.7 | „Vyzkoušet bez účtu“ (host) | Aplikace jde používat; nahrávání videa a chat chtějí účet |

## 2. Trénink a deník

| # | Kroky | Očekávaný výsledek |
|---|---|---|
| 2.1 | Záložka Trénink → nový trénink, přidej cviky a série, ulož | Trénink je v deníku se správným datem |
| 2.2 | Rychlý zápis | Záznam se uloží bez otevírání celého tréninku |
| 2.3 | Odpočet mezi sériemi, zamkni telefon | Po odpočtu přijde zvuk / upozornění |
| 2.4 | Pokrok (grafy), wellness, rutiny, plány | Data odpovídají zapsaným tréninkům |
| 2.5 | Zavři aplikaci a otevři znovu | Nic se neztratilo |

## 3. Trenér a svěřenec (potřeba 2 účty)

| # | Kroky | Očekávaný výsledek |
|---|---|---|
| 3.1 | Trenér: Tým → Pozvat; svěřenec odkaz přijme | Svěřenec je v týmu trenéra |
| 3.2 | Trenér přiřadí plán | Svěřenec plán vidí (a dostane upozornění) |
| 3.3 | Svěřenec zapíše trénink, přidá video nástupu | Trenér trénink i video vidí, může komentovat |
| 3.4 | Svěřenec vypne sdílení tělesné hmotnosti | Trenér hmotnost nevidí |
| 3.5 | Jedna strana vazbu zruší | Trenér už data svěřence nevidí |

## 4. Přátelé, chat, blokování (2 účty)

| # | Kroky | Očekávaný výsledek |
|---|---|---|
| 4.1 | Najdi kamaráda, pošli žádost, on ji přijme | Jste přátelé |
| 4.2 | Pošlete si zprávy | Zprávy chodí hned, přijde upozornění |
| 4.3 | Neveřejný profil bez videa ve výzvě: cizí uživatel (ne přítel, trenér ani protějšek v chatu) ho hledá | Profil nenajde / nevidí |
| 4.4 | Zablokuj uživatele | Nemůže ti psát ani tě najít |
| 4.5 | Nahlas zprávu | Hláška o přijetí nahlášení; správce ho vidí v Moderaci |

## 5. Výzva měsíce (videa)

| # | Kroky | Očekávaný výsledek |
|---|---|---|
| 5.1 | Výzva → Nahrát video (do 60 s) | Na webu „Zmenšuji video…“, pak „Nahrávám video…“; video se objeví ve výzvě i s náhledem |
| 5.2 | Druhé video ve stejném měsíci | Hláška „jedno video za měsíc“ |
| 5.3 | Lajkni cizí video, pak lajk zruš | Počet se mění |
| 5.4 | Nahlas video | Správce ho vidí v Moderaci |
| 5.5 | Správce video skryje | Video zmizí ze výzvy; původní odkaz na soubor přestane fungovat; autor dostane oznámení a může se odvolat |
| 5.6 | Smaž vlastní video | Video zmizí |

**Prosím zapiš:** model iPhonu, verzi iOS, délku a velikost videa a jak dlouho trvalo zmenšení a nahrání.

## 6. Ostatní

| # | Kroky | Očekávaný výsledek |
|---|---|---|
| 6.1 | Zprávy, kalendář, výsledky ČSV | Načtou se aktuální data |
| 6.2 | Nastavení → jazyk čeština / slovenština / angličtina | Celá aplikace se přepne |
| 6.3 | Nastavení → povol upozornění | iPhone se zeptá; pak chodí upozornění (zprávy, trenér) |
| 6.4 | Formulář „Nahlásit nezákonný obsah“ (bez přihlášení) | Odeslání projde, správce ho vidí |
| 6.5 | Export dat | Stáhne se soubor s tvými daty |
| 6.6 | Smazání účtu | Účet i videa zmizí, už se nepřihlásíš |

## Jak hlásit chyby

Pošli Martinovi:
1. číslo scénáře (např. 5.1),
2. co jsi udělal a co se stalo místo očekávaného,
3. snímek obrazovky,
4. telefon a verzi systému.

Nikdy neposílej svoje heslo.
