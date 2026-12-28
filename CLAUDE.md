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
| `piesen.html` + `js/piesen.js` | **Pieseň**: jeden hmatník; karta stojí, prsty sa posunú po svojej strune a názov sa prelne, ďalší hmat je naznačený čiarkovane (posúvanie celých rámikov ťahalo oči, zrušené). Klik na hmat = iný hmat (uloží sa sám), klik na akord = skok, medzerník = prehrať/zastaviť. **Slučka** (tlačidlo so šípkami): klik na prvý a posledný takt → idú dookola bez značiek opakovania, klik mimo = nová slučka, pamätá si ju pieseň. Viola/Husle/Basa, tempo ±5, **tónina** (výber pri názve, „Späť na…“), Duvaj/Dupľa/Čardáš/Estam/Hupavý |
| `editor.html` + `js/editor.js` | **Upraviť**: políčka po dobách (píše sa priamo alebo z palety), ťahanie cez takty → Opakovať / Iný koniec / Zmazať, Ctrl+Z, spodky a dĺžka tónu estamu; ukladá sa samo. Pieseň zo `SAMPLES`, ktorá sa líši od pôvodnej, má „Vrátiť pôvodné akordy“ (`Store.original`) |
| `hmaty.html` + `js/hmaty.js` | **Hmaty**: akord tóniny alebo napísaný → zloženie, všetky hmaty, zvuk. URL `hmaty.html?chord=E7&key=a-mol` |
| `js/theme.js` | svetlý/tmavý vzhľad (`harmonizacia.theme.v1`), načítava sa v `<head>`; kým si nevyberie, platí nastavenie systému |
| `js/ui.js` | menu, `UI.draw` (prekreslí len to, čo sa zmenilo — kvôli kurzoru a plynulým prstom), `UI.actions` (`data-do` / `data-v`) |
| `js/store.js` | `Store`: piesne (`harmonizacia.songs.v1`), nastavenia (`harmonizacia.prefs.v1`), štýly spodkov, `writtenChords` (akord v každom políčku), `playOrder` (poradie taktov s opakovaniami) |
| `js/lines.js` | `Lines`: z piesne doby v poradí hrania, hmaty kontry a basy vrátane ručne vybraných, prehratie, značky opakovania — to isté vidno aj počuť |
| `js/audio.js` | `Sound`: `playGrip` (jeden hmat), `playSlots` (spodky): `STYLES` → `plan` (ťahy sláčika) → `bow` (zahrá ťah); vyladené hodnoty v `TUNE` |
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
{ id, title, key: 'a-mol',
  playKey: 'g-mol',                                // voliteľné: tónina, v ktorej sa hrá; bars a key ostávajú pôvodné
  tempo: 100, timeSig: '2/4',
  accomp: 'duvaj8'|'dupla'|'duvaj4'|'estam'|'hupavy'|'valcik'|'stvrte'|'osminy',   // duvaj8 = Duvaj, duvaj4 = Čardáš
  artic: 'auto'|'staccato'|'tenuto'|'tempo',       // len estam a valčík; auto = krátko
  styles: { estam: { artic } },                    // čo si pieseň pamätá pre každý štýl
  bars: [{ chords: ['a', ''], k2: true }],          // k2 = takt patrí do 2. konca
  reps: [{ a: 14, b: 25, v: 25 }],                  // opakovanie: prvý takt, posledný, začiatok 1. konca (alebo null)
  grips: { viola: { '6': { chord: 'D7', grip: '0:6|1:5' } },   // voliteľné, ručne vybrané hmaty
           kontrabas: { '6': { chord: 'D7', grip: '1:0' } } }, // pri base „struna:poltón" (staršie: len pitch class)
  loop: { a: 0, b: 3, on: true },                  // slučka na učenie (takty od 0); Upraviť ju posúva s taktmi
  style, region, difficulty, videoUrl, createdAt, updatedAt }  // style…videoUrl sa už neukazujú, ale zachovávajú
```
- **Jedno políčko = jedna doba.** Počet políčok v takte: 2/4→2, 3/4→3, 4/4→4, 6/8→2.
- **Transpozícia:** `Lines.inKey(song)` vráti pieseň preladenú do `playKey` (`Theory.transpose`); zápis sa nemení a Upraviť
  pracuje vždy v pôvodnej tónine. Hmaty vybrané v inej tónine sú v `grips` pod `viola@g-mol`; vybrané basové tóny
  z pôvodnej sa posunú, hmaty kontry vyberie aplikácia nanovo.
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
- Klikom na hmat sa prechádzajú miesta: najprv bežný tón na všetkých strunách (g: prázdna G, E 3, D 5), potom ostatné tóny akordu.
- Basa znie v tej výške, ktorá je na hmatníku (prázdna G = G2, G na E strune = G1).

## Spodky (rytmický sprievod) — podľa štúdií, vyladené používateľom
Zdroje: J. Ambrózová, Musicologica Slovaca 2011 (prílohy A–C), Musicologica 1/2021 (Telgárt); D. Holý. Viac v `docs/vyskum.md`.
Implementácia v `audio.js`. **Hodnoty v `TUNE` schválil používateľ sluchom 28. 12. 2026 — nemeniť bez neho** (valčík, štvrte a osminy zatiaľ neposúdil).
- Päť samostatných spodkov, bez nastavovania prízvuku: **Duvaj, Dupľa, Čardáš, Estam, Hupavý** (+ Valčík v 3/4).
- **Duvaj** (`duvaj8`; v literatúre dvojitý, delený, osminový): dve osminy na ťah bez zastavenia, všetky rovnaké (2222, xxxx).
- **Dupľa** (`dupla`; názov od používateľa, Podpoľanie): (1'2)(3'4), sláčik sa za nepárnou osminou zastaví (45 ms), párna
  o 7 dB silnejšia, prvá osmina kratšia (37:63 pri 100 BPM, do 160 BPM sa vyrovná).
- **Čardáš** (`duvaj4`; v literatúre jednoduchý, štvrťový duvaj): dve doby na ťah, každá pritlačená (+4 dB), medzi nimi
  nikdy nie je ticho, druhá o 1,5 dB silnejšia a o 15 ms skôr.
- **Estam**: basa na dobu, kontra na ľahkú osminu. Dĺžka tónu Krátko (predvolené) / Naplno / Podľa tempa (`Store.resolveArtic`).
- **Hupavý** (`hupavy`, Horehronie): krivka hlasitosti nameraná z nahrávky používateľa (sólo kontra, tempo 86): krátky úder na dobu,
  ticho (do −28 dB), v 45 % doby tichšie „a" (−10 dB), ktoré sa bez prerušenia vleje do ďalšieho úderu. Smer sláčika z nahrávky
  nevidno; štúdia o Telgárte má otočenie na „a". Basa len na doby (odhad, na nahrávke nehrá).
- V čardáši, duvaji a dupli hrá basa ten istý rytmus ako kontra. Štvrte a Osminy majú len staré piesne.
- `zivost` = drobné náhodné odchýlky (do ±6 ms a ±1 dB pri 100 %), preto dva takty nie sú nikdy rovnaké.
- Staršie piesne: duvaj s prízvukom 1212 sa berie ako Dupľa (`Store.accompOf`), inak Duvaj.

## Zvuk — stav a história
- Nahrávky `samples/viola` a `samples/contrabass`. Jeden hmat hrá `Tone.Sampler`; spodky hrá `bow`: jedna nahrávka
  znie cez celý ťah a hlasitosť sa v nej mení podľa oscilogramov hráčov. Každá nahrávka sa pri načítaní zmeria
  (`measure`), aby boli tóny rovnako hlasné a nastúpili hneď (nahrávky nabiehajú 90–1480 ms).
- Zmeny zvuku najprv na **dočasnej skúšobnej stránke** s posuvníkmi (necommitovať), do aplikácie až po schválení.
  Bez počúvania sa dá merať cez `OfflineAudioContext`: `Sound.plan`, `Sound.bow`, `Sound.makeBus`.
- **Zamietnuté** (znelo zle / falošne / nie ako viola): University of Iowa MIS samply a Philharmonia samply.
  Priečinky `samples/iowa`, `samples/ph` nie sú v gite a aplikácia ich nepoužíva.
- **Plán:** vlastné nahrávky používateľa (viola, prípadne basa) — súvislá hra s metronómom
  v slúchadlách, každý dvojhmat v štýloch esta / duvaj / čardáš v 2 tempách, WAV, A=440.
  Začať skúšobne len D dur a A7. Zlepšia farbu tónu, ktorú samotný rytmus nezmení.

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
Testy v projekte nie sú — overuje sa ručne v prehliadači. 28. 12. 2026 dostali spodky nový zvuk (ťahy sláčika) a pribudla Dupľa.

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
