# Unmatched Draft Advisor — Netlify

## Deck Tracker

Card data lives in `src/data/decks.json` (same idea as `maps.json`), and the images live in
`public/decks/<hero-slug>/`. A script keeps the two in sync, so you normally only drop images in a folder:

1. Create `public/decks/<hero-slug>/` using the hero slug (`hellboy`, `baba-yaga`, `the-genie`, `houdini`, ...).
2. Add the card images. With `npm run dev` running, new cards appear without a restart; otherwise run `npm run decks`
   (it also runs automatically before `npm run build`).
3. Open `src/data/decks.json` to set the details. The script never overwrites your edits.

```json
"hellboy": {
  "characters": [
    { "id": "hellboy", "name": "Hellboy" },
    { "id": "lobster-johnson", "name": "Lobster Johnson" }
  ],
  "cards": [
    { "id": "excalibur", "name": "Excalibur", "file": "excalibur.jpg",
      "type": "attack", "copies": 1, "value": 6, "owner": "hellboy" }
  ]
}
```

- `type`: `attack`, `versatile`, `defense` or `scheme`. `copies`: how many copies are in the deck.
- `value`: the big number in the top-left corner of the card (0 or more). Scheme cards have no value, so leave it out.
- `owner`: which character the card belongs to (`any` for cards usable by every character). The tracker shows
  **Character** filter chips (All / Any / Hellboy / Lobster Johnson) as soon as a deck has more than one owner,
  plus **Type** filters and a **Hide played** toggle.
- Cards are shown by type in this order: all Attack, then all Versatile, then all Defense, then all Scheme. Inside a
  type they are sorted by `value`, highest first (6 4 2 1 0), regardless of which character owns the card. Cards
  with the same value, and cards without a value (schemes, or not filled in yet), are sorted alphabetically, and
  cards without a value come after the valued ones.
- New images get defaults (`versatile`, 1 copy, owner `any`, no value). To set them straight away, use the optional
  filename shortcut `card-name--type--copies--v<value>--owner.jpg`, e.g. `rocket-punch--attack--2--v4--lobster-johnson.jpg`.
  The sync prints a note when a deck has non-scheme cards that still have no `value`.
- Images that no longer exist are removed from the JSON. The sync prints a note for everything it added or removed.
- A folder name that differs slightly from the slug (for example `hell-boy`) is matched automatically, but rename it
  to the slug to avoid the note.

## Random Hero Generator

1. Otvori **Random Hero Generator** pored **Random Map Generatora**. Upiši naziv i klikni **Add Tier**.
2. Klikni slike heroja da ih dodaš u aktivni tier ili ukloniš iz njega. **Active tier** menja tier iz kog izvlačiš.
3. Izaberi **Spin the Wheel** ili **Hero Roulette** i pokreni izvlačenje. Oba režima dele istoriju aktivnog tiera. Svaki preostali heroj ima jednaku šansu, a animacija prikazuje unapred izvučenog pobednika.
4. **Reset Draw** briše istoriju samo aktivnog tiera i vraća sve njegove trenutne članove u izvlačenje. Tierovi i istorija čuvaju se u lokalnom skladištu pregledača.

Za lokalno pokretanje raspakuj ZIP i u folderu projekta pokreni `npm ci` i `npm run dev`. Za Netlify Drop možeš odmah da upotrebiš folder `dist/` iz ZIP-a.

## Hero vs Available Pool

U Matchup Exploreru izaberi zasebnu opciju **Hero vs Available Pool**, zatim heroja iz dropdowna. Tabela prikazuje Opponent, dinamičku kolonu `<selected hero> WR`, Opponent WR i Games. Protivnici su trenutno selektovani Available Heroes iz rostera, bez izabranog heroja i banova iz aktivnog simulatora (pre-ban, opponent ban i self-ban). Dropdown prikazuje samo heroje iz trenutnog Available Heroes poola, bez banovanih. Ako izabrani heroj više nije u poolu, prikaz se vraća na izbor heroja.

Rezultati koriste postojeći dvosmerni CSV indeks: Hero B perspektiva dobija preostale pobede, a Opponent WR je 100 minus WR izabranog heroja. Sortiranje je po neobrađenom WR opadajuće; nedostajući rezultati su poslednji i prikazuju N/A u obe WR kolone i Games. Promene rostera, banovi, Undo i Reset Draft osvežavaju pool. Izlazak iz simulatora resetuje njegove banove kao i sam simulator.

Select All i sve prethodne funkcije su zadržane. ZIP uključuje kompletan izvorni projekat, podatke, slike i spreman `dist/` build; `node_modules` nije uključen.

Provera ove verzije: `npm test` — 23/23 uspešno; `npm run build` — uspešno. `npm run lint` prijavljuje pet postojećih grešaka u neizmenjenim UI fajlovima (badge, button, card, dialog, input); izmenjeni fajlovi prolaze ESLint proveru.

## Pokretanje i build
Node.js 22.12+ (preporuka: Node 22 LTS).

    npm install
    npm test
    npm run build
    npm run preview

## Prvi deploy
Najlakše: raspakuj unmatched-netlify-dist.zip i prevuci raspakovani dist folder u Netlify Drop. U njemu mora biti index.html direktno na prvom nivou. Drop ne izvršava build.

Za Git deploy: postavi izvorni projekat u svoj repozitorijum, poveži ga sa Netlify, build komanda je npm run build, publish folder dist. netlify.toml već sadrži podešavanja. Fajlovi public/_headers i public/_redirects ulaze u dist i važe i za Drop i za Git deploy. SPA fallback ne prepisuje postojeće statičke fajlove.

## Buduće ažuriranje podataka
Samo vlasnik sa pristupom Netlify nalogu/repozitorijumu objavljuje promene:
1. Ubaci nove CSV fajlove u public/data, pod originalnim imenima (hero-variant-matchups-unmatched.csv, hero-variant-win-rates-unmatched.csv) bez preimenovanja; ako postoje i stara imena (hero-matchups-unmatched.csv, hero-win-rates-unmatched.csv), "variant" fajlovi imaju prednost, pa stare obriši ili prepiši. Zadrži tačna imena, CSV kolone i format postojećih datoteka.
2. Pokreni npm run build (preporučeno i npm test).
3. Za Drop objavi ceo nov dist folder na ISTOM Netlify sajtu; za Git deploy commit/push pokreće novi build.
4. Posle završenog deploya osveži stranicu. Već otvorena stranica zadržava podatke u memoriji do ponovnog učitavanja.

CSV se učitava iz BASE_URL + data/ uz fetch cache: no-store. Za /data/* isključeni su browser i Netlify CDN cache; index.html se revalidira. CSV se ne čuva u localStorage; lokalno se čuva samo korisnikov roster. Statički sajt ne može da prepiše objavljene fajlove: svaka izmena CSV-a zahteva novi deploy. Posetioci mogu da čitaju javni CSV, ali nema javnog upload interfejsa ili backenda.

## Funkcije
Roster, Draft Simulator sa pre-banovima, preporukama i WR, generator mapa, Overall Statistics i Matchup Explorer su zadržani. Zaseban Draft/Pre-ban ekran i javna CSV upload dugmad su uklonjeni. Statistika aktivnog drafta ostaje u simulatoru.

- 4 heroja: po dva pre-bana, snake 1–2–2–2–1, opponent ban i self ban, završni 2v2. Potrebno najmanje 12 heroja u rosteru.
- 5 heroja: po dva pre-bana, snake 1–2–2–2–2–1, opponent ban i self ban, završni 3v3. Potrebno najmanje 14 heroja.
- 6 heroja: ručni pre-banovi pre početka, mora ostati najmanje 12 heroja, 12 naizmeničnih pickova, završni 6v6.

Undo i Reset Draft ostaju dostupni. Preporuke koriste postojeće formule i postojeće Overall WR fallback ponašanje.



## Matchup ratings (final project update)

Small colour-and-text badges appear in Hero vs Hero, Hero vs Available Pool (selected hero WR only), simulator matchup details, and opponent details in Statistics. The Close matchups view has one Balanced range header; low-sample results remain Unknown. A collapsed legend in Matchup Explorer explains every category. Aggregate WR and roster cards are unchanged.

Ratings use unrounded WR: Counter >75%; Favoured >60–75%; Slightly Favoured >55–60%; Balanced 45–55%; Slightly Losing 40–<45%; Losing 25–<40%; Nightmare <25%. Missing data or fewer than 4 games produces Unknown. Recorded WR and Games remain visible for small samples; missing data remains N/A. These are descriptive result bands, not guarantees.

Validation: 26/26 tests pass; production build passes; ESLint passes for all changed/new files. Browser visual verification was unavailable because the embedded browser could not reach the local app.

## Ban Advisor i novi dizajn

- **Ban Advisor** (`src/lib/banAdvisor.js`, `src/components/DraftUi.jsx`): u fazama Opponent Ban i Self Ban prikazuje se najbolja preporuka sa obrazloženjem (koliko je heroj opasan po tvoj tim, koga najviše pogađa, projektovani worst-case WR posle bana, razlika u odnosu na prosek alternativa i pouzdanost podataka), plus rang ostalih opcija. Rangiranje i dalje dolazi iz postojećeg maximin proračuna (`recommendOpponentBans` / `recommendSelfBans`); novi modul samo dodaje objašnjenja.
- Kada je na potezu protivnik, panel prikazuje njegov verovatan izbor, a ispod se beleži šta je stvarno izabrao.
- **Stepper faza** (Pre-bans → Picks → Opponent ban → Self ban → Final) i baner "Your turn / Opponent's turn".
- **Paleta boja** je centralizovana u `src/index.css` (`@theme`, zinc skala je prebojena u plavo-ljubičastu). Za druge boje promeni samo te hex vrednosti.

## Pages and addresses

The app uses React Router. Every page has its own address, so links can be bookmarked and shared and the browser's Back button works:

| Address | Page |
| --- | --- |
| `/` | Roster |
| `/draft` | Draft Simulator |
| `/tools/maps`, `/tools/matchups`, `/tools/heroes`, `/tools/deck-tracker` | Random generators and Deck Tracker (they keep their state while you visit another page) |
| `/game/heroes`, `/game/heroes/<hero-slug>` | Hero list and hero page |
| `/game/maps`, `/game/maps/<map-id>` | Map list and map page |
| `/game/sets`, `/game/sets/<set-id>` | Set list and set page |

List filters live in the address (`/game/heroes?q=alice&attack=ranged`). Menu entries are defined in `src/lib/navigation.js`; pages are loaded on demand.

## Sidekick portraits

Put a portrait in `public/sidekicks/` named after the sidekick: `bess.jpg`. When a hero has several figures of the same sidekick, number them: `culper-spy-1.jpg`, `culper-spy-2.jpg`, ... and all of them are shown as overlapping circles. `src/data/sidekickImages.json` is generated automatically by `npm run dev` / `npm run build` (or `npm run sidekicks`). Names that cannot be derived from the sidekick's name are listed in `src/lib/sidekicks.js`.

## Hero background

In `src/data/heroes.json` the `color` field of a hero is either a single color (`"#714d81"`, a gradient is made from it) or a complete CSS
gradient used as it is, e.g. `"linear-gradient(90deg, rgb(216, 56, 32) 0%, rgb(119, 31, 18) 100%)"`. It styles the card on the heroes list
and the header of the hero page.

## Varijante heroja u CSV-u
Matchup CSV ima kolone `Hero A Parent Slug` i `Hero B Parent Slug`, a win-rate CSV `Parent Hero` i `Parent Slug`. Heroj sa popunjenim parent slugom je varijanta (npr. Yennefer i Triss su varijante heroja Yennefer & Triss, Buffy Giles i Buffy Xander varijante heroja Buffy). Aplikacija:
- sama sabira varijante u roditelja (Yennefer & Triss, Buffy), pa roster, draft, ban i generatori i dalje rade sa roditeljima;
- u Matchups prozoru (Hero vs Hero, Close matchups, 2 vs 2) nudi i varijante posebno i roditelja;
- u Statistics > Overall prikazuje varijante i roditelja.
Stari CSV format (bez parent kolona) i dalje radi.

## Hero Tiers (Tools > Hero Tiers, /tools/tiers)
Dve liste (Include i Exclude) sa kartama heroja. Klikom izabereš heroje, a strelice između lista ih prebacuju. Izaberi generator (dugmad, ispod je opis), unesi broj igrača (igrači × 2 heroja) i broj tierova pa Generate. Heroji se biraju samo iz Include liste; Exclude zamenjuje banned listu iz originalne aplikacije.

Prepisano iz *unmatched-draft-scorer* (Python) bez izmene logike: Sale's, Komarica's, Fair-enough, MBMP, Land of Unknown i Pure random generator, bodovanje (tiers/linear) i podela na tierove (Upper/Middle/Lower Tier ili Tier 1..n, heroji abecedno, ostatak ide u više tierove). Opcije: *Order by strength* i *Copy names* po tieru. Kod: src/lib/draftScoring.js, src/lib/draftGenerators.js, testovi tests/draftGenerators.test.mjs. Nema ekvivalenta za „mandatory“ heroje iz originala.

**Math Mode:** dugme *See math* (gore desno) traži lozinku `Unmatched <3`. Otključava poene i rang listu u rezultatu i tabove: *Draft Scorer* (ručni roster), *Scoring* (izmena tier bodovanja, linearnog bodovanja, broja pokušaja generatora), *Matchups* (ručna izmena win rate-a i broja partija za par heroja) i *Distribution* (koliko često svaki generator bira svakog heroja iz Include liste). Podešavanja i custom matchupi važe samo dok je math mode uključen. Lozinka je samo kapija u pregledaču, ne prava zaštita.
