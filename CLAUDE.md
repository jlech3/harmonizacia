# Harmonizácia — webová aplikácia na učenie harmonizácie slovenských ľudových piesní

## Používateľ a spôsob práce
- **Vždy odpovedaj po slovensky.**
- Používateľ je ľudový muzikant (hrá kontru na viole/husliach) a študent informatiky.
  Aplikácia sa týka **len ľudovej hudby** a musí byť čo najpresnejšia — nesmie „znieť zle".
- **Na otázku len vysvetli a počkaj.** Kód meň až na výslovný pokyn (aj keď otázka
  naznačuje chybu). Keď si nie si istý, opýtaj sa.
- **Commit a push len na požiadanie.** Commit správy po slovensky (bez diakritiky v prvom
  riadku je OK), na konci `Co-Authored-By: ...` podľa pokynov nástroja.
- Nič nesťahuj z internetu bez súhlasu (uveď zdroj, názov a veľkosť).
- **Píš zrozumiteľne pre začiatočníka** (texty v aplikácii aj odpovede). Nevysvetľuj harmóniu, keď
  sa pýta na hmaty alebo na ovládanie — chce hlavne funkčnú aplikáciu.
- Pri testovaní nemeň jeho piesne ani nastavenia: vytvor dočasnú pieseň a po teste ju zmaž.
- Zvuk nepočuješ — keď ide o zvuk, over aspoň meraním (časovanie, hlasitosť) a nechaj
  posúdenie na používateľovi. Neladiť zvuk naslepo v mnohých iteráciách.

## Spustenie
Čisté HTML + JavaScript, **bez buildu a bez závislostí** (Tone.js 14.8.49 je v `js/lib/Tone.js`).
```bash
python -m http.server 8000
```
Potom http://127.0.0.1:8000/ (index), knižnica `kniznica.html`. Po zmene JS/CSS treba v prehliadači
**Ctrl+Shift+R** (inak beží stará verzia z cache). Server beží len, kým beží terminál; adresa
127.0.0.1 funguje len na tom istom počítači. Stránky neotváraj cez `file://` — majú iné úložisko
piesní a nemusia fungovať.

Na novom počítači: `git clone https://github.com/jlech3/harmonizacia.git`, spustiť server, hotovo.
Pracuje sa vo vetve `main`. **Repozitár je verejný** — nedávaj doň osobné údaje ani skeny notovníkov.

## Štruktúra
Aplikácia má tri piliere, spoločné menu **Domov · Tréning · Piesne · Hmaty** (`js/nav.js`).
Každá vec je len na jednom mieste — ostatné stránky naň odkazujú (nič neduplikovať).

| Súbor | Čo robí |
|---|---|
| `index.html` + `js/hub.js` | Domov: rozcestník na tri piliere, náhľad hmatníka, posledné piesne |
| `trening.html` + `js/trening.js` | **Denný tréning**: tónina (D, G, C, a) a úroveň 1–5, denná zostava 12 úloh podľa roly, voľné cvičenia (Doplň akord, Čo príde ďalej, Počuj funkciu, Nájdi dvojhmat, Basový tón, Počuj prechod), Hraj so mnou, Postav basovú linku, lekcie; cvičenia s melódiou čakajú |
| `js/harmony.js` | `Harmony`: stupne v tónine, **šablóny z praxe** po úrovniach, lekcie, basové prechody (`passingOptions`), názvy tónov (`spellPc`) |
| `js/progress.js` | `Progress`: pokrok v localStorage (`harmonizacia.progress.v1`) — úroveň za 80 % z 20 odpovedí, váhy slabých položiek, séria dní |
| `docs/vyskum.md` | **zistenia zo štúdií** (Árendás, Pávai, Garaj, Richter, Miškovský, Vizeli) — z nich vychádza tréning |
| `kniznica.html` + `js/kniznica.js` | **Piesne**: zoznam, hľadanie, filter, mazanie |
| `piesen.html` + `js/piesen.js` | pieseň: hmaty basy/kontry ku každému akordu, prehrávanie spodkov, rola, nástroj; **tempo** (−/+ a posuvník 40–200, ukladá sa k piesni), hrajúci akord sa **sám drží na obrazovke**, **medzerník** = prehrať/zastaviť, klik na akord = **výber iného hmatu** (v role Basista vedie na Hmaty) |
| `editor.html` + `js/editor.js` | tvorba/úprava piesne: políčka po dobách, paleta akordov, výber úseku, nastavenia spodkov |
| `hmaty.html` + `js/hmaty.js` | **Hmaty** (príručka): akord tóniny alebo ľubovoľný → zloženie, dvojhmaty kontry (viola/husle, odporúčaný), bas na kontrabase s vysvetlením. URL `hmaty.html?chord=E7&key=a-mol` |
| `js/store.js` | `Store`: piesne v localStorage (`harmonizacia.songs.v1`), nastavenia `Store.prefs()/setPref()` (rola, nástroj — `harmonizacia.prefs.v1`), štýly spodkov, prízvuky, dĺžky |
| `js/audio.js` | `Sound`: zvuk (Tone.Sampler), `playNote/playChord` (hmaty), `playSlots` (spodky piesne, `STYLES`, voliteľne vlastná basová linka `bassPcs` a ručne vybrané hmaty `kontraFixed`) a `playChords` (postupy pre tréning — zvuk Kapela alebo syntetický „Klavír“) |
| `js/theory.js` | `Theory`: tóniny, akordy (`parseChord`), funkcie T/S/D, ďalšie stupne |
| `js/instruments.js`, `js/fingerboard.js` | ladenie nástrojov, hmaty v 1. polohe, kreslenie hmatníka |
| `js/kontra.js` | `Kontra.candidates / computeLine`: dvojhmaty kontry s minimálnym pohybom; `allCandidates` (ponuka na výber, C–G aj G–D), `gripKey` (identifikátor hmatu) |
| `js/bass.js` | `Bass.candidates / computeLine`: basový tón (základný, pri X7 tercia, pri dim zmenšená kvinta), minimálny posun ruky |
| `app.css` | dizajn celej aplikácie (tmavý) |

Staré tréneri (`kontras.html`, `basista.html`, `akordy.html`, `js/app.js`, `styles.css`) boli zrušené —
ich obsah je v Hmatoch a v Piesni (rola basista/kontráš).

Moduly sú IIFE a vystavujú globály (`Theory`, `Instruments`, `Fingerboard`, `Kontra`, `Bass`,
`Sound`, `Store`, `Harmony`, `Progress`). Globál zvuku sa **nesmie** volať `Audio` (koliduje s prehliadačom).

## Dátový model piesne
```js
{ id, title, key: 'a-mol', tempo: 100, timeSig: '2/4',
  accomp: 'estam'|'duvaj8'|'duvaj4'|'stvrte'|'osminy'|'valcik',
  artic: 'auto'|'staccato'|'tenuto'|'presah', accent: '1212'|'2222'|'2121'|'', lengths: 'kdxx'|'xxxx'|'',
  style, region, difficulty, videoUrl, bars: [{ chords: ['a', ''] }],
  grips: { viola: { '6': { chord: 'D7', grip: '0:6|1:5' } } }, // voliteľné, ručne vybrané hmaty
  createdAt, updatedAt }
```
- **Jedno políčko = jedna doba.** Počet políčok v takte: 2/4→2, 3/4→3, 4/4→4, 6/8→2.
- Prázdne políčko (`''`) = pokračuje predchádzajúci akord (akord v 1. políčku platí pre celý takt).
- `Store.slotChords(song, from, to)` = akord pre každú dobu (null pred prvým akordom).
- `grips[nástroj][doba]`: kľúč je prvá doba úseku, kým znie ten istý akord; `grip` = „struna:poltón|struna:poltón"
  (struny od 0 zdola). Keď sa akord na tom mieste zmení, výber sa ignoruje.
- **Zápis akordov** (`Theory.parseChord`): veľké písmeno = dur, malé = mol, `7` = malá septima, `0` = zmenšený;
  B = b♭, H = h; Es, As, Fis, Cis… Z notovníkov s anglickým zápisom: Cm → c, Gm → g, B♭ → B, E♭ → Es, B♭7 → B7.
- Piesne sú len v prehliadači (localStorage) — **neprenášajú sa cez git** ani medzi počítačmi. Prehliadač
  zabudovaný v aplikácii Claude si ich medzi reláciami nepamätá (takto sa raz stratila Pod úbočou).
  Dôležitú pieseň preto pridaj do `SAMPLES` v `js/store.js` — načíta sa pri prvom otvorení v prehliadači, kde
  ešte aplikácia nebežala. Inde pomôže `Store.exportJSON()` / `Store.importJSON(text)` v konzole (UI na to zatiaľ nie je).

## Kontra — pravidlá hmatov
- Kontra hrá dvojhmat na **dvoch susedných strunách, prednostne C–G**. Vyššie ide len, keď sa to dole nedá
  (z bežných akordov iba H dur a gis mol) alebo keď si to používateľ sám vyberie.
- Trojzvuk: tercia je povinná (+ kvinta alebo základný tón). Akord so 7: tercia + septima.
- Prsty: každý poltón má východiskový prst (`FINGER` v instruments.js). Ak by oba tóny vyšli na ten istý prst
  a spodná struna je o poltón ďalej, spodný tón berie susedný vyšší prst (`fingering` v kontra.js):
  D7 = C: Fis (4) + G: C (3), E7 = C: D (2) + G: Gis (1), B7 = C: D (2) + G: As (1).

## Spodky (rytmický sprievod) — podľa štúdie
Zdroj: J. Ambrózová, *Analýza rytmického sprievodu v ľudových hudbách na Slovensku*,
Musicologica Slovaca 2011 (príklady 1 a 2, prílohy B a C; D. Holý). Implementácia v `audio.js` (`STYLES`).
- **Es-tam (esta):** basa na dobu, kontra na ľahkú osminu medzi dobami. Artikulácia podľa
  tempa (`Store.resolveArtic`): <100 BPM presah, 100–169 staccato, ≥170 tenuto.
- **Osminový duvaj (V8):** basa a kontra hrajú spolu. Variant A = (1'2)(3'4): dve osminy
  v jednom ťahu, za nepárnou osminou pozastavenie sláčika, párna znie až po ďalšiu.
  Prízvuky 1212 (východiskový) / 2222 / 2121 (ťah 1)'(23)'(4). Dĺžky `kdxx`: v miernom tempe
  prvá osmina kratšia (~37:63 pri 100 BPM, s tempom sa vyrovnáva do 160 BPM), druhé
  poltaktie súmerné, poltaktia 12:13. `xxxx` = všetko rovnako.
- **Štvrťový duvaj (V4, „čardáš"):** štvrte viazané po dvoch (12)(34), prízvuk 2222 alebo 1212.
- Ďalej: štvrte neviazané, osminy neviazané, valčík (3/4).
- Sila prízvuku (`LEVEL` v audio.js): 0 = 0.3, 1 = 0.55, 2 = 0.95, 3 = 1.0.
- Pri spodkoch má sampler krátke doznievanie (`REL_SLOTS`), aby boli počuť dĺžky a pauzy;
  samostatný tón / akord v Hmatoch má dlhé (`REL_SINGLE`).

## Zvuk — stav a história
- Aktuálne: pôvodné nahrávky `samples/viola` a `samples/contrabass` cez `Tone.Sampler`;
  kontra znie ako celý dvojhmat (akord), basa jeden tón v 2. oktáve.
- **Zamietnuté** (znelo zle / falošne / nie ako viola): University of Iowa MIS samply a
  Philharmonia samply (aj s obálkou ťahu podľa krivky Holého — duvaj potom znel ako esta).
  Priečinky `samples/iowa`, `samples/ph` nie sú v gite a aplikácia ich nepoužíva.
- **Plán:** vlastné nahrávky používateľa (viola, prípadne basa) — súvislá hra s metronómom
  v slúchadlách, každý dvojhmat v štýloch esta / duvaj / čardáš v 2 tempách, WAV, A=440.
  Začať skúšobne len D dur a A7.

## Tréning — zásady (z pripomienok používateľa)
- **Pýtaj sa len na to, čo má jedinú správnu odpoveď.** „Čo príde ďalej" bez melódie závisí od piesne, preto
  sa pýta iba na rozvedenie akordu so 7 a na predposledný takt pred koncom frázy (`nextQuestions`);
  „Doplň akord" je úloha na ucho a berie len jednoznačné takty (`fillQuestions`).
- Otázka a odpovede musia byť vizuálne oddelené (odpovede predtým vyzerali ako ďalšie akordy postupu).
- Texty používajú konkrétne akordy zvolenej tóniny cez zástupné znaky (`{V7}`, `{V7:3}`, `{key}`, `Harmony.text`),
  nikdy nie názvy z inej tóniny ani nevysvetlené skratky.
- Zvuk sa smie spustiť až po kliknutí (`Sound.unlock()`), inak ho prehliadač zablokuje.

## Používateľ a jeho cieľ
Používateľ sa chce **sám naučiť harmonizovať** — aplikácia má byť ušitá jemu na mieru, sekundárne
slúži muzikantovi. Hmatník basy pozná celý; **dvojhmaty na viole veľmi nepozná**; na base mu chýba
počuť zmenu a funkciu akordu z melódie a robiť prechody (stupnicové, chromatické, príchod o poltón).
Najväčší problém: nevie, **na čo** akord zmeniť. Kapela hrá najčastejšie v **D dur, a mol, C dur, G dur**.
Chce to cvičiť formou **denného tréningu** (pár minút denne), nie dlhého kurzu.
Melódie piesní plánuje dodávať ako **fotky z notovníkov** → prepis do ABC zápisu (zobrazenie
napr. knižnicou abcjs), s kontrolou používateľom.

## Stav k 25. 12. 2026
Hotové a funkčné: tri piliere, tréning (6 cvičení, denná zostava, úrovne, hranie so spodkami, stavba basovej
linky), knižnica, editor, stránka piesne s výberom hmatov, príručka hmatov. Testy v projekte nie sú — overuje
sa ručne v prehliadači a cez `node --check`.

**Najbližšie:** používateľ chce aplikáciu „trochu prerobiť" — čo presne, ešte nepovedal; začni otázkou.

Otvorené otázky (bez odpovede, nerobiť bez pokynu):
- hrá ich kapela dominantu ako A dur alebo A7? (tréning zatiaľ používa A7);
- tlačidlo Opakovať na stránke piesne (pieseň sa teraz zahrá raz a zastaví sa);
- po zastavení hrá pieseň od začiatku, nie od miesta zastavenia.

## Ďalšie plány (zatiaľ nerobiť bez pokynu)
- melódie piesní (ABC z fotiek notovníkov) → cvičenia Kostrové tóny, Harmonizuj úsek, Prímáš naznačuje;
- skutočné klavírne samply (napr. Salamander) — len so súhlasom na stiahnutie;
- vlastné nahrávky violy a basy od používateľa;
- basová linka s prechodovými tónmi, kontra s plynulým vedením hlasov;
- export/import všetkých piesní v UI;
- názov aplikácie.
