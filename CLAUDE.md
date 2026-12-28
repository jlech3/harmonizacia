# Undertone — webová aplikácia na učenie sprievodu slovenských ľudových piesní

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
Spoločné menu **Domov · Piesne · Hmaty** a prepínač svetlého/tmavého vzhľadu (`js/ui.js`).
Každá vec je len na jednom mieste (nič neduplikovať).

| Súbor | Čo robí |
|---|---|
| `index.html` + `js/hub.js` | Domov: nadpis, odkaz na piesne, ukážka hmatu (a, d, E7) |
| `kniznica.html` + `js/kniznica.js` | **Piesne**: karty, hľadanie bez diakritiky, mazanie hneď s tlačidlom „Vrátiť" (10 s) |
| `piesen.html` + `js/piesen.js` | **Pieseň**: jeden hmatník; karta stojí, prsty sa posunú po svojej strune a názov sa prelne, ďalší hmat je naznačený čiarkovane (posúvanie celých rámikov ťahalo oči, zrušené). Klik na hmat = iný hmat (uloží sa sám), klik na akord = skok, medzerník = prehrať/zastaviť. Viola/Husle/Basa, tempo ±5, Duvaj/Čardáš/Estam |
| `editor.html` + `js/editor.js` | **Upraviť**: políčka po dobách (píše sa priamo alebo z palety), ťahanie cez takty → Opakovať / Iný koniec / Zmazať, Ctrl+Z, typ duvaja/čardáša; ukladá sa samo |
| `hmaty.html` + `js/hmaty.js` | **Hmaty**: akord tóniny alebo napísaný → zloženie, všetky hmaty, zvuk. URL `hmaty.html?chord=E7&key=a-mol` |
| `js/theme.js` | svetlý/tmavý vzhľad (`harmonizacia.theme.v1`), načítava sa v `<head>`; kým si nevyberie, platí nastavenie systému |
| `js/ui.js` | menu, `UI.draw` (prekreslí len to, čo sa zmenilo — kvôli kurzoru a plynulým prstom), `UI.actions` (`data-do` / `data-v`) |
| `js/store.js` | `Store`: piesne (`harmonizacia.songs.v1`), nastavenia (`harmonizacia.prefs.v1`), štýly spodkov, `writtenChords` (akord v každom políčku), `playOrder` (poradie taktov s opakovaniami) |
| `js/lines.js` | `Lines`: z piesne doby v poradí hrania, hmaty kontry a basy vrátane ručne vybraných, prehratie, značky opakovania — to isté vidno aj počuť |
| `js/audio.js` | `Sound`: `playGrip` (jeden hmat), `playSlots` (spodky, `STYLES`) |
| `js/theory.js` | `Theory`: tóniny, druhy akordov (`KINDS`), `parseChord`, `clean`, `suggest` |
| `js/instruments.js`, `js/fingerboard.js` | ladenie a prsty v 1. polohe; hmatník ako SVG text |
| `js/kontra.js` | `Kontra`: dvojhmaty s minimálnym pohybom, `allCandidates` (ponuka), `gripKey` |
| `js/bass.js` | `Bass`: basový tón podľa postupu, `places` (Hmaty), `choices` (prepínanie klikom) |
| `app.css` | vzhľad celej aplikácie, farby ako premenné (svetlé a tmavé) |
| `img/` | logo (U ťahom sláka, „rozžeravený"): `znak.svg` do menu, `ikona.svg` na kartu prehliadača, `logo.svg` veľké |
| `docs/vyskum.md` | zistenia zo štúdií (Árendás, Pávai, Garaj, Richter, Miškovský, Vizeli) |

Tréning bol zrušený 26. 12. 2026 (ostal v histórii gitu); jeho nápad do budúcna je sluchové cvičenie.

Moduly sú IIFE a vystavujú globály (`Theory`, `Instruments`, `Fingerboard`, `Kontra`, `Bass`,
`Sound`, `Store`, `Lines`, `UI`, `Theme`). Globál zvuku sa **nesmie** volať `Audio` (koliduje s prehliadačom).

## Dátový model piesne
```js
{ id, title, key: 'a-mol', tempo: 100, timeSig: '2/4',
  accomp: 'estam'|'duvaj8'|'duvaj4'|'stvrte'|'osminy'|'valcik',
  artic: 'auto'|'staccato'|'tenuto'|'presah', accent: '1212'|'2222'|'2121'|'', lengths: 'kdxx'|'xxxx'|'',
  styles: { duvaj8: { accent, lengths, artic } },  // čo si pieseň pamätá pre každý štýl
  bars: [{ chords: ['a', ''], k2: true }],          // k2 = takt patrí do 2. konca
  reps: [{ a: 14, b: 25, v: 25 }],                  // opakovanie: prvý takt, posledný, začiatok 1. konca (alebo null)
  grips: { viola: { '6': { chord: 'D7', grip: '0:6|1:5' } },   // voliteľné, ručne vybrané hmaty
           kontrabas: { '6': { chord: 'D7', grip: '9' } } },   // pri base výška tónu (pitch class)
  style, region, difficulty, videoUrl, createdAt, updatedAt }  // style…videoUrl sa už neukazujú, ale zachovávajú
```
- **Jedno políčko = jedna doba.** Počet políčok v takte: 2/4→2, 3/4→3, 4/4→4, 6/8→2.
- Prázdne políčko (`''`) = pokračuje predchádzajúci akord (akord v 1. políčku platí pre celý takt).
- `Store.writtenChords(song)` = akord pre každé zapísané políčko (null pred prvým akordom); 2. koniec nadväzuje na takt pred 1. koncom.
- `grips[nástroj][doba]`: kľúč je prvá doba úseku, kým znie ten istý akord; `grip` = „struna:poltón|struna:poltón"
  (struny od 0 zdola). Keď sa akord na tom mieste zmení, výber sa ignoruje.
- **Zápis akordov** (`Theory.parseChord`): píše sa naším zápisom aj zápisom z nôt (Gm6, Adim, C#dim, Fmaj7), ukladá a ukazuje
  sa náš: veľké písmeno = dur, malé = mol, `7` = malá septima, `6` = sexta, `0` = zmenšený, `+` = zväčšený;
  B = b♭, H = h; Es, As, Fis, Cis… Z notovníkov s anglickým zápisom: Cm → c, Gm → g, B♭ → B, E♭ → Es, B♭7 → B7.
- Piesne sú len v prehliadači (localStorage) — **neprenášajú sa cez git** ani medzi počítačmi. Prehliadač
  zabudovaný v aplikácii Claude si ich medzi reláciami nepamätá (takto sa raz stratila Pod úbočou).
  Dôležitú pieseň preto pridaj do `SAMPLES` v `js/store.js` — načíta sa pri prvom otvorení v prehliadači, kde
  ešte aplikácia nebežala; ak má pribudnúť aj inde, pridaj jej názov do `LATER` (doplní sa raz). Inak pomôže `Store.exportJSON()` / `Store.importJSON(text)` v konzole (UI na to zatiaľ nie je).

## Kontra — pravidlá hmatov
- Kontra hrá dvojhmat na **dvoch susedných strunách, prednostne C–G**. Vyššie ide len, keď sa to dole nedá
  (z bežných akordov iba H dur a gis mol) alebo keď si to používateľ sám vyberie.
- Trojzvuk: tercia je povinná (+ kvinta alebo základný tón). Akord so 7: tercia + septima.
- Prsty: každý poltón má východiskový prst (`FINGER` v instruments.js). Ak by oba tóny vyšli na ten istý prst
  a spodná struna je o poltón ďalej, spodný tón berie susedný vyšší prst (`fingering` v kontra.js):
  D7 = C: Fis (4) + G: C (3), E7 = C: D (2) + G: Gis (1), B7 = C: D (2) + G: As (1).

## Basa — pravidlá tónu
- Obyčajný akord → základný tón, dur 7 → tercia (D7 → Fis).
- Zmenšený, mol so 6 alebo 7, dur so 6, maj7: rozhoduje **postup** — tón akordu, ktorý leží ako krok (tón alebo poltón)
  medzi predošlým a nasledujúcim basovým tónom, inak základný. Kontrola: g A0 g6 H0 c Cis0 D Dis0 E0 D7 g → G A B H C Cis D Dis E Fis G;
  g g7 c c7 c6 Fis0 g → G F C B A Fis G; E A0 D → E Es D.
- Klikom na hmat si používateľ vyberie iný tón akordu.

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

## Vzhľad a ovládanie — zásady (z pripomienok používateľa)
- Minimalistické, zaoblené, málo textu; každý prvok musí mať dôvod. Nič krikľavé. Hmat s akordom je najčitateľnejší.
- Čo najmenej klikania: všetko sa počíta a ukladá samo na pozadí, bez potvrdzovania.
- Opakované akordy nie sú šedé a všetky akordy v piesni sú rovnako veľké.
- Na hmatníku violy a huslí sú žlté čiary = durový hmat; tóny majú vždy tie isté farby podľa roly.
- Pri „Obmedziť pohyb" v systéme sú animácie vypnuté — nič sa nesmie skrývať iba animáciou (staré názvy akordov sa tak prekrývali).
- Zvuk sa smie spustiť až po kliknutí, inak ho prehliadač zablokuje.
- Návrhy sa najprv kreslia v Claude Design, potom sa kódujú.

## Používateľ a jeho cieľ
Používateľ sa chce **sám naučiť harmonizovať** — aplikácia má byť ušitá jemu na mieru, sekundárne
slúži muzikantovi. Hmatník basy pozná celý; **dvojhmaty na viole veľmi nepozná**; na base mu chýba
počuť zmenu a funkciu akordu z melódie a robiť prechody (stupnicové, chromatické, príchod o poltón).
Najväčší problém: nevie, **na čo** akord zmeniť. Kapela hrá najčastejšie v **D dur, a mol, C dur, G dur**.
Denný tréning v aplikácii vyskúšal a zrušil ho — nedával mu zmysel.
Melódie piesní plánuje dodávať ako **fotky z notovníkov** → prepis do ABC zápisu (zobrazenie
napr. knižnicou abcjs), s kontrolou používateľom.

## Stav k 26. 12. 2026
Celá aplikácia prerobená podľa návrhov z Claude Design (Domov, Piesne, Pieseň, Upraviť, Hmaty), svetlá aj tmavá.
Testy v projekte nie sú — overuje sa ručne v prehliadači. Zvuk (spodky, nahrávky) sa nemenil.

Čaká na používateľa: vyskúšať na nástroji hmaty nových druhov akordov (6, maj7, dim7, +, sus4) a basu podľa postupu.

Otvorené otázky (bez odpovede, nerobiť bez pokynu):
- vlastné tempo pre každý štýl piesne;
- chýbajú mu žáner, región, náročnosť a odkaz na video? (z aplikácie zmizli, v uložených piesňach ostali).

## Ďalšie plány (zatiaľ nerobiť bez pokynu)
- melódie piesní (ABC z fotiek notovníkov);
- sluchové cvičenie: aplikácia zahrá akord, používateľ spozná, aký je;
- vlastné nahrávky violy a basy od používateľa;
- basová linka s prechodovými tónmi, kontra s plynulým vedením hlasov;
- export/import všetkých piesní v UI;
- premenovanie repozitára a zverejnenie cez GitHub Pages (názov appky je od 26. 12. 2026 Undertone; kľúče v localStorage ostávajú `harmonizacia.*`, inak by sa stratili uložené piesne).
