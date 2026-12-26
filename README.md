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


## Random Hero Generator: nalepljena imena
U kartici *Tier Heroes* postoji polje za lepljenje imena heroja (jedno po redu, može i sa zarezom ili brojevima). Klik na *Add pasted heroes* dodaje ih u aktivni tier, pa se pojave u wheel-u; imena koja nisu pronađena ostaju u polju. Ručno biranje karata radi kao i do sada. Imena iz *Copy names* u Hero Tiers se mogu direktno nalepiti.

## Swiss Tournament (Tools > Swiss Tournament, /tools/swiss)
Grupe sadrže turnire. Za svaki turnir: ime, igrači (jedno ime po redu) i broj rundi (prazno = automatski, ceil(log2(igrača)); najviše n−1 rundi, odnosno n kod neparnog broja igrača).

- **Runde:** runda 1 je nasumična, svaka sledeća uparuje igrače sa sličnim brojem poena, a ko je već igrao međusobno ne može ponovo (ni ručno). Neparan broj igrača: najniže rangirani igrač koji još nije imao bye dobija bye (1 poen). *Next round* je moguć kad su svi rezultati unešeni. *Pair again* ponovo uparuje rundu bez rezultata, *Delete round* briše poslednju rundu.
- **Ručno uparivanje:** *Edit pairings* – izbor igrača u mestu zamenjuje ga sa onim ko je sedeo tu; pokušaj revanša se odbija. Izmenjeni mečevi gube rezultat.
- **Rezultat meča:** klik na pobednika (nema remija); u detaljima heroji oba igrača, mapa i HP sa kojim je pobednik završio. Rezultate moguće je menjati u svakoj rundi.
- **Poeni:** pobeda 2, poraz 1, bye 0 (nema remija) (menja se po turniru u *Players & settings*).
- **Bye playoff (neparan broj igrača):** runda u kojoj je igrač dobio bye ne računa se ni kao pobeda ni kao poeni dok traju regularne runde. Posle poslednje runde dugme *Start bye playoff* upari igrače koji su imali bye međusobno (ako ih je neparno, jedan opet dobija bye). Rezultat tog meča zamenjuje bye: tek kad se odigra, tabela je konačna. Bye poeni (0.5) ostaju samo za bye koji nije zamenjen mečem (jedini igrač sa bye-om, ili višak u playoffu).
- **Unos već odigranih turnira:** kod kreiranja štikliraj *Entering a tournament that was already played* (ili *Allow rematches* u podešavanjima): dozvoljava revanše i bilo koji broj rundi. Parove u svakoj rundi možeš ručno menjati (provera uzima u obzir i ostale runde).
- **Tie-breakeri** (Players & settings, redosled i uključivanje): Buchholz, Sonneborn-Berger, Head-to-head, Wins (svaki se uključuje/isključuje i redosled se menja). HP se i dalje beleži po meču, ali nije tie-breaker.
- **Standings:** po turniru (i posle svake runde) i ukupni za grupu (poeni, broj odigranih partija, W-L). Igrači se spajaju po imenu.
- **Čuvanje:** automatski u pregledaču (localStorage). *Export group data* / *Import group data* (u svakoj grupi) prave i učitavaju JSON samo te grupe; uvoz dodaje samo mečeve i turnire kojih još nema i nikad ništa ne prepisuje (opšti backup svih grupa je uklonjen); po turniru se izvoze *Games CSV* i *Standings CSV* (otvaraju se u Excelu).
- Kod: src/lib/swiss/engine.js (pravila i uparivanje), store.js (podaci, čuvanje, CSV), src/components/swiss/, testovi tests/swiss.test.mjs.

### Swiss: završetak turnira i poznati igrači
- **Finish tournament** (gore desno u turniru; dvostruki klik za potvrdu) je moguć kad su svi rezultati uneseni. Završen turnir je „Finished“: njegova tabela je konačna (bye poeni se računaju čak i ako bye playoff nije odigran). Do tada je status „Ready to finish“. *Reopen tournament* vraća turnir u izmenu. Dok je završen, ne mogu se dodavati nove runde.
- **Igrači koji su već igrali:** pri kreiranju turnira ispod polja za igrače stoje imena svih koji su u bilo kom turniru (bilo koja grupa) odigrali bar jedan meč. Klik dodaje/uklanja ime u polju, a *Add this group's players* i *Add all* dodaju više njih odjednom. Igrač koji je imao samo bye ne računa se.

### Swiss: OMW% i izjednačena mesta
Novi tie-breaker **Opponent Match Win % (OMW%)**: prosečan procenat pobeda protivnika (svaki najmanje 33%, bye se ne računa); nagrađuje igrače koji su igrali jače protivnike. Podrazumevani redosled za nove turnire: Points (uvek prvi), Wins, Buchholz, Head-to-head (svaki se uključuje/isključuje i pomera; OMW%, Sonneborn-Berger i ostali su isključeni dok ih ne upališ). Opcioni: Wins, Buchholz cut 1, HP left. Igrači koji su jednaki po poenima i svim uključenim tie-breakerima dele mesto (oznaka „=“); uključi još tie-breakera da ih razdvojiš. 

### Swiss: ukupna tabela grupe (glavna tabela)
U „Columns and tie-breakers of this table“ (otvoreno samo od sebe kad neki igrači dele mesto) su dve odvojene stvari:
- **Columns shown:** šta vidiš u tabeli (W-L, Pts, Played, Win %, Wins, OMW%, Buchholz, Buchholz cut 1, Sonneborn-Berger, H2H, HP left). Win % se računa sam (pobede / partije) i samo se prikazuje, nikad ne rangira. Pts se može sakriti, ali poeni su svejedno uvek prvi kriterijum. Skrivanje kolone ne menja poredak.
- **Tie-breakers:** isti kao u turniru (OMW%, Buchholz, Sonneborn-Berger, Buchholz cut 1, Head-to-head, Wins, HP left), računaju se preko svih turnira grupe (igrači se spajaju po imenu). Štikliraš koje želiš i menjaš redosled strelicama; podrazumevano Wins, Buchholz, Head-to-head. Tie-breaker radi i kad mu je kolona skrivena, a kolona se može videti i kad nije tie-breaker.
Igrači jednaki po bodovima i svim uključenim tie-breakerima dele mesto („=“). Win %, Played i MPW nisu tie-breakeri: pri jednakim poenima (pobeda 2, poraz 1) Win % i Wins daju isti redosled, a Played ga obrće, pa bi samo prvi od njih ikad odlučivao. Sačuvane grupe se prevode (MPW postaje Wins, Win % i Played se brišu iz tie-breakera, a kolone ostaju prikazane).

### Swiss: online čuvanje (Firebase)
Bez podešavanja podaci ostaju samo u browseru (kao do sada). Sa Firebase-om se čuvaju online: **svako ko otvori sajt vidi iste podatke, a menjati i snimati može samo admin** (e-mail + lozinka). Radi sa Netlify-jem jer je sve u browseru (REST pozivi ka Firebase-u, bez dodatnih paketa i bez Netlify promenljivih), pa važi i za Netlify Drop.

Podešavanje (jednom, besplatan Spark plan je dovoljan):
1. https://console.firebase.google.com → *Add project*.
2. *Build → Firestore Database → Create database* (bilo koja lokacija, production mode).
3. *Build → Authentication → Get started → Sign-in method → Email/Password → Enable*. Zatim *Users → Add user* sa svojim e-mailom i lozinkom (to je admin).
4. *Firestore → Rules*, zameni sve ovim (stavi svoj e-mail) i *Publish*:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /swiss/main {
         allow read: if true;
         allow write: if request.auth != null && request.auth.token.email == "TVOJ@EMAIL.COM";
       }
     }
   }
   ```
5. *Project settings (zupčanik) → General → Your apps → Web app (</>)* → registruj app; iz `firebaseConfig` prepiši `apiKey` i `projectId` u fajl `.env.local` pored `package.json` (primer je u `.env.example`):
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_PROJECT_ID=...
   ```
   `.env.local` ne ide na GitHub i ne briše se kad zameniš fajlove projekta. Ti podaci nisu tajna, zaštitu daju pravila iz koraka 4.
6. Ako sajt gradi Netlify iz GitHub-a: *Site configuration → Environment variables → Add a variable*, dodaj `VITE_FIREBASE_API_KEY` i `VITE_FIREBASE_PROJECT_ID` sa istim vrednostima, pa *Deploys → Trigger deploy → Clear cache and deploy site* (`.env.local` ne ide na GitHub, pa Netlify ključeve mora da dobije ovako). Ako praviš build lokalno i šalješ ga ručno (Netlify Drop), dovoljan je `.env.local`.

Korišćenje: u Swiss alatu se pojavi traka „Online storage“. Prijavi se kao admin; od tada se svaka izmena sama snima online (status „Saved online.“). Ostali posetioci vide podatke samo za čitanje (unos bez prijave se ne snima). Prva prijava šalje podatke iz tvog browsera online ako ih tamo još nema; ako ih ima, pita koje podatke zadržati. Lokalno čuvanje i Export/Import backup ostaju kao rezervna kopija. Podaci su jedan dokument (limit oko 1 MB, dovoljno za stotine turnira); ako dva uređaja menjaju istovremeno, pobeđuje poslednje snimanje.

### Swiss: Points kao uključivi kriterijum
Red „Points“ u listi tie-breakera (i u turniru i u overall tabeli) ima štikliranje. Uključen je uvek prvi kriterijum. Isključen: poeni se ne koriste za poredak i rangiraju samo uključeni tie-breakeri. Novi turniri imaju bye = 0 poena (menja se u *Players & settings*; već napravljeni turniri zadržavaju svoje vrednosti).

### Swiss: bye playoff kao opcija
Po turniru (u formi za novi turnir i u *Players & settings*) postoji štikliranje **Bye playoff at the end**, podrazumevano uključeno. Uključeno: kao do sada, igrači koji su imali bye igraju međusobno posle poslednje runde i njihova partija zamenjuje bye. Isključeno: playoff runda se ne nudi, konačni standings se preračunavaju odmah čim su odigrane sve regularne runde, a svaki bye nosi bye poene iz podešavanja (podrazumevano 0). Opcija se ne može isključiti dok playoff runda već postoji (prvo je obriši).

### Swiss: partije van turnira (tab „Matches“)
U grupi postoji tab **Matches** za partije između dva igrača koje nisu deo nijednog turnira. Upišeš datum, Player 1 i Player 2 (predlažu se poznata imena, a može i novo), klikneš na ime pobednika, pa po želji heroje, mapu, HP pobednika i HP gubitnika. Čim klikneš „Add game“ partija se upisuje u **overall standings** te grupe, koji se prikazuje odmah ispod forme (isto je i u tabu „Overall standings“), pa služi kao konačna tabela. Partije se mogu menjati i brisati, a „Games CSV“ ih izvozi.
- Poeni za te partije se podešavaju u „Points for these games“ (podrazumevano pobeda 2, poraz 1); turniri zadržavaju poene svog turnira.
- Partija se računa kao i svaka druga: W-L, Played, Win %, Wins, HP, a i Buchholz, OMW%, Sonneborn-Berger i H2H uzimaju u obzir te protivnike. Igrači se spajaju po imenu sa turnirima.
- Swiss turniri su ostali isti; ovo je potpuno nezavisno od njih i čuva se u istoj grupi (JSON backup i Firebase to prenose).

### Swiss: Matches tab (mečevi van turnira)
- **Unos meča:** igrač 1 / igrač 2 su select sa pretragom (poznati igrači grupe); ako ime ne postoji, ponudi se „Add new player“. Pobednik se bira klikom na ime. **HP** pobednika i gubitnika su selecti od **−15 do +20** (isto i u rundama turnira).
- **Prikaz meča:** mali avatari heroja, pobednik zeleno sa **žutim trofejom** pored HP-a.
- **Klik na igrača** u tabeli (Overall standings, i u Matches tabu) otvara dialog sa svim njegovim mečevima (van turnira i iz turnira): za mečeve van turnira Edit i Delete, za turnirske partije izmena heroja, mape i HP-a (rezultat i parovi se menjaju u samom turniru). U dialogu je i **Rename**: ime se menja u svim turnirima i mečevima grupe; spajanje sa postojećim imenom je dozvoljeno osim ako bi igrač igrao sam protiv sebe ili dvaput u istom turniru.
- Kod: `src/components/swiss/PlayerDialog.jsx`, `MatchForm.jsx`, `matchParts.jsx`; funkcije `renamePlayer`, `playerGames`, `setPairingDetails` u `src/lib/swiss/store.js`.

## Hero Tiers: polja za unos
*Players*, *Heroes per player* i *Tiers* su slobodna polja za cele brojeve: možeš ih potpuno obrisati i upisati novu vrednost (dok je polje prazno, važi poslednja ispravna vrednost, a kad napustiš polje vraća se na nju). Broj heroja u ekipi je Players × Heroes per player (podrazumevano 2).

## Swiss: Matches tab i One-day tournament
- Matches tab prikazuje sve partije grupe: samostalne i one iz turnira grupe (turnirske imaju oznaku "Turnir · Runda n" i mogu da se menjaju preko "Edit details").
- Na početnoj strani Swiss-a postoji "One-day tournament": turnir izvan grupa koji se ne čuva nigde (ni u browseru ni online).

## Igrači, redosled partija i One-day turniri
- Matches i dijalog igrača: partije su sortirane po vremenu unosa (najnovije prvo), ne po datumu partije. Starije partije bez vremena unosa koriste datum partije.
- Početna strana Swiss-a ima panel **Players**: igrači se dodaju, menjaju (ime se menja svuda) i brišu sa liste bez ijednog turnira. Čuvaju se u istom dokumentu kao grupe (`swiss/main`) i nude se u formama za partije i turnire.
- **One-day tournaments** se čuvaju u browseru i, kad je online storage uključen, u zasebnoj Firestore kolekciji `swissOneDay` (dokument `main`). Lista na početnoj strani omogućava ponovno otvaranje, uključujući Final standings. Pravila u Firebase konzoli treba dopuniti:
  ```
  match /swissOneDay/{doc} { allow read: if true; allow write: if request.auth != null; }
  ```
  (isti uslov za upis kao za `swiss/{doc}`).
- One-day turnir se može zasebno izvesti (Export this tournament) i uvesti (Import one-day tournament) kao JSON fajl.
- /tools/swiss/ ima tri sekcije (tabovi): Groups, Players, One-day tournaments. Players prikazuje i broj partija i dugme da se svi koji su igrali dodaju na listu.
- Ne-komponentni exporti (npr. pillColor, usePopover, useQueryState, download, useAppData) su prebačeni u zasebne .js fajlove zbog pravila react-refresh/only-export-components.
- Swiss na telefonu: partije (Matches i dijalog igrača) se slažu u kartice, standings su kartice ispod 768px, tabela na većim ekranima.
- Hero Tiers: Include i Exclude imaju izbor sortiranja (podrazumevano, ime A-Z / Z-A, set najstariji / najnoviji prvo).
- Hero Tiers: lista Mandatory (levo od Include). Heroji iz nje su uvek u draftu, a ostala mesta generator popunjava iz Include liste. Radi za sve generatore i Distribution panel.
- Swiss bez prijave (kad je online storage uključen): vide se samo grupe, overall standings grupe i dijalog igrača. Sva dugmad za izmenu, brisanje, dodavanje, export i import, kao i sekcije Players i One-day, vidljivi su samo adminu prijavljenom preko Firebase-a. Posetioci vide grupe, Matches (samo pregled) i Overall standings.
- One-day turniri su javni: svi ih vide i koriste (kreiranje, izmene, export/import), podaci se čuvaju u browseru; admin ih dodatno čuva online (kolekcija swissOneDay), a posetioci online turnire samo čitaju.
- Igrač je jedna osoba svuda: promena imena (iz dijaloga igrača ili iz taba Players) menja ime u svim grupama, na listi Players i u svim one-day turnirima. Svako novo ime upisano u partiju ili turnir automatski dolazi na listu Players.
- Brisanje igrača iz Players uklanja samo ime sa liste; sve partije i turniri ostaju, a ime se ne vraća na listu samo od sebe (čuva se u removedPlayers, ulazi u export). Ako igrač ponovo igra novu partiju ili turnir, vraća se na listu.

## Matchup Explorer: 3 vs 3 and image pickers
- Matchup Explorer has a new "3 vs 3" mode (Hero A–F, all 9 cross matchups), same as 2 vs 2.
- Every hero/map select now uses `ImagePicker` (`src/components/ImagePicker.jsx`) showing the hero avatar or a map thumbnail next to the name (Swiss forms, tournament boards, player dialog, Explorer). Generator set pickers show avatars/thumbnails too.

## Position (P1 / P2) in games
Every game (outside tournaments and in tournaments) can store which player played position 1 or 2 (`posA`, the position of the first player; the other player always has the other one). Entry: P1/P2 buttons next to each hero (picking one sets the opponent's automatically; click again to clear). Shown as a small P1/P2 badge next to the player name in Matches and in the player dialog; included in both CSV exports.

## Export / import of one tournament
Players & settings → Export has "Export tournament (JSON)" (all data of that tournament) and "Import tournament (JSON)". The Tournaments tab of a group has "Import tournament (JSON)" too, so a deleted tournament can be restored: it is added back to its group (the group is created again if it was deleted), and a tournament with the same id is replaced. The general backup export/import is unchanged.

## Online storage: separate linked collections
The admin's data is saved in Firestore in separate collections (the app still works on one combined object; `src/lib/swiss/splitStore.js` splits and joins it):
- `swissGroups/{groupId}` – the group (games outside tournaments, settings) and `tournamentIds`, the order of its tournaments
- `swissTournaments/{id}` – one tournament, with `groupId` pointing to its group
- `swissPlayers/{id}` – one saved player
- `swissMeta/main` – names removed from the players list on purpose
- `swissOneDay/main` – one-day tournaments (unchanged)
Only documents that changed are written; removed ones are deleted. If the collections are empty, the old single document `swiss/main` is still read (and the next admin save fills the collections; the old document is left as it is).
Firestore rules (read for everyone, write for the signed-in admin):
```
match /swissGroups/{doc} { allow read: if true; allow write: if request.auth != null; }
match /swissTournaments/{doc} { allow read: if true; allow write: if request.auth != null; }
match /swissPlayers/{doc} { allow read: if true; allow write: if request.auth != null; }
match /swissMeta/{doc} { allow read: if true; allow write: if request.auth != null; }
```
The overall standings are always computed from the group's tournaments, so importing or deleting a tournament updates them at once.

## Export / import of players
Players tab: "Export players (JSON)" saves the saved-players list; "Import players (JSON)" adds the names that are not on the list yet (the full backup contains the players too).

## Decks: automatic value and characters
`npm run decks` (also run before every build) adds every new card image to `src/data/decks.json` with `"value": 0` (schemes have no value) — set the real number there, or put it in the file name (`name--attack--2--v4.jpg`). Every hero in decks.json also has a `characters` list: the hero first (named from heroes.json) and, for a new deck, its sidekick as a starting point. Edit it to write who the heroes and sidekicks are; a card's `owner` is one of these ids (or `any`).
Order in decks.json: heroes and cards keep the order they already have; a new hero is added at the end of the file and a new card at the end of its hero's `cards` (so the newest is always at the bottom).

## Awards tab (admin only)
In a group, the "Awards" tab (visible to signed-in admins only; everybody when there is no online storage) reads the group without changing it, so the overall standings stay as they are:
- Points of every player, with a toggle for the no-show bonus: a player who missed at least one tournament of the group gets 1 extra point per 4 wins (all his wins in the group). Columns: Played, Missed, Bonus, Total.
- Per player, how many tournaments ended 4-0, 3-1, 2-2, 1-3 and 0-4 (other results are counted in "Other"). Both tables follow the data live.
Code: `src/lib/swiss/awards.js`, `src/components/swiss/AwardsTab.jsx`.
Awards and games outside tournaments: all games of a group with the same date count as one tournament ("tournament day"): whoever played that day was there, and their wins-losses that day give the 4-0 / 3-1 / … result. The Awards tab lists these days and lets the admin untick a date that was not a tournament (`skipDates` of the group).

## Brzina učitavanja (male slike i keširanje)

- Velike slike (karte heroja ~760 px, avatari 400 px, mape ~1300 px) se u listama i pickerima prikazuju kao sličice od 24–60 px. Zato `python scripts/make_thumbs.py` pravi male kopije (`card-back-thumbs`, `avatars-sm`, `maps-sm`) i fajl `src/data/thumbs.json` sa spiskom šta postoji. Aplikacija koristi malu kopiju kad postoji, a original kad ne postoji. **Pokreni skriptu kad dodaš novog heroja ili mapu** (treba Pillow: `pip install pillow`). Bez Pythona: `npm install --save-dev sharp`, pa `node scripts/make_thumbs.mjs` (isto radi); pravi samo ono što fali.
- `public/_headers`: fajlovi iz `/assets` se keširaju godinu dana (imaju hash u imenu), slike nedelju dana, a CSV podaci se proveravaju pri svakom učitavanju (kratak odgovor 304 ako se nisu promenili), pa novi CSV važi odmah.
- Slike špilova se učitavaju tek kad se približe ekranu (`loading="lazy"`).

## Heroes: tabovi Deck i Ability

Na stranici heroja (Heroes → heroj) postoje dva taba. **Deck** pokazuje sve karte heroja iz `public/decks` (podaci iz `decks.json`), sortirane po tipu pa po vrednosti, a u gornjem desnom uglu svake karte je broj kopija. **Ability** pokazuje sposobnost i sidekick-a. Heroj bez špila otvara Ability. Slike sidekick-a se pronalaze po imenu (tačke i apostrofi se ignorišu: „B.P.R.D. Agents" → `bprd-agent-1.jpg`, `bprd-agent-2.jpg`, ...), bez ikakvih aliasa; typo se ispravlja u `heroes.json` ili preimenovanjem fajla.

## Maps: udaljenosti i centri

Na stranici svake mape (svih 37) prelazak mišem (ili tap) preko kruga prikazuje broj poteza do svakog drugog polja; ponovni klik/tap
zaključava izabrano polje. Prekidač **Moves / Ranged** menja vrstu udaljenosti (ranged = potezi do najbližeg polja iste zone),
a prekidači **Melee center** i **Ranged center** pale (pulsirajući prsten) polja centra.

- Podaci: `src/data/mapSpaces.json` (koordinate krugova u originalnoj slici table, susedstva, zone, jednosmerni potezi, prolazi),
  preuzeti sa surpy.be/maps; svi krugovi imaju poluprečnik 63, pa oznake leže tačno na štampanim krugovima (SVG preko slike).
- Računanje: `src/lib/mapSpaces.js` (BFS, melee center = polja sa najmanjom najvećom udaljenošću, ranged center = polja iz kojih je
  svaka zona najbliža). `tests/mapSpaces.test.mjs` proverava da se centri poklapaju sa objavljenima i sa `matchupMaps.json`.
- Obrisano kao nepotrebno: `src/lib/mapGraph.js`, `src/data/mapGraphs.json`, `src/data/mapGraphOverrides.json`, `scripts/map-coordinates.html`, `tests/mapGraph.test.mjs`.

## Tokeni heroja (Ability tab)

Heroji sa tokenima (Abe Sapien: Intuition, Rosie the Riveter: upgrade tokeni) dobijaju ispod opisa abilityja tokene koji se klikom
okreću (3D rotacija) između active i inactive strane. **Reset** vraća početno stanje, dugme sa strelicama uvećava/smanjuje tokene,
stanje se pamti dok je tab otvoren.

- Konfiguracija: `src/data/heroTokens.json`, po slug-u heroja niz `tokens` (redosled prikaza) sa poljima `name`, `image`
  (putanja u `public/tokens/` bez ekstenzije), `start` (`active`/`inactive`), opciono `copies` (broj istih tokena) i `twoSided: false`
  (jedna slika, inactive strana je zatamnjena kopija). Opciono `resetWhenAllActive: true` (Rosie: kad su svi aktivni, dugme „deactivate all“).
- Slike: `public/tokens/<slug>/<naziv>-active.webp` i `<naziv>-inactive.webp` (ili samo `<naziv>.webp` za `twoSided: false`).
- Novi heroj sa tokenima: ubaci slike, dodaj blok u JSON; `tests/heroTokens.test.mjs` proverava slug, polja i da slike postoje.
- Token sa dve ravnopravne strane (Hellboy: Occult Detective / Anung Un Rama, uvek je jedna strana gore, nema „inactive“): umesto
  `image` navedi `faces` (dve putanje bez ekstenzije), opciono `faceNames`, `ext` (podrazumevano `webp`; npr. `png`, `jpg`) i `start` (`0` = prva strana gore):
  `{ "name": "Hellboy Special Ability", "faces": ["hellboy/occult-detective", "hellboy/anung-un-rama"], "faceNames": ["Occult Detective", "Anung Un Rama"], "ext": "png", "start": 0 }`
- `reset: false` skriva dugme Reset za tog heroja (Hellboy).
- Token koji se samo prikazuje (George Washington: Ruse), bez okretanja i bez stanja: `{ "name": "Ruse", "image": "george-washington/ruse", "static": true }`
  (opciono `ext`, `copies`). Ako heroj ima samo ovakve tokene, dugme Reset se ne prikazuje; dugme za uvećanje važi za sve.
- Veličina pojedinog tokena: opciono `"scale"` (1 = podrazumevano; `0.7` = 30% manji, `1.3` = 30% veći), važi za sve vrste tokena.
- Tokeni u krugu / zvezdi (Beowulf: Rage, Ghost Rider: Hellfire): na nivou heroja `"ring": true` (ili `{ "gap": 2.5, "width": 43.6 }`). Svaki token je klin čiji je vrh u sredini;
  tokeni se okreću oko sredine za 360° / broj tokena. Širina klina se sama računa iz proporcija slike (`width` je u % prečnika kruga, samo ako treba ručno),
  `gap` je mali razmak od sredine. Veličina celog kruga: `"scale"` na nivou heroja. Za token sa `copies` početni `start` može biti broj (koliko prvih kopija je aktivno).
- Ring: `"ring": { "rotate": 180 }` okreće svaki klin oko sopstvene sredine (180 = vrh klina ide napolje, široki deo je u sredini kruga; Ghost Rider).

## Play-in / Play-off (Swiss, tab "Play-in / Play-off")
- Poseban tab pored Groups / Players / One-day. Svi ga vide, menja samo admin. Partije ovde nikad ne ulaze u overall standings.
- Event se pravi od dve grupe (igrači i mesta se uzimaju iz `groupStandings`), a zatim se sve podešava u tabu Settings: veličina play-offa (4/8/16/32), play-in uključen/isključen (mesta pre kraja kvote grupe), broj pobeda za play-in / play-off / finale, ukrštanje prvog kola (crosswise kao na slici, sides = leva strana jedna grupa a desna druga, ili ručno), igrači (izmena imena, mesta, prebacivanje u drugu grupu, dodavanje, brisanje).
- Meč: prvo veliko dugme 🏆 za pobednika, zatim heroj / pozicija / mapa / HP i Confirm. Svaki igrač može da navede do 3 heroja; heroj koji je pobedio u partiji se ne može ponovo koristiti u istom meču.
- Izmene su draft (čuva se u browseru) dok se ne klikne Save changes / Discard changes. Save upisuje u browser i, kad je online storage uključen, u zasebnu Firestore kolekciju `swissPlayoff` (dokument `main`). Export / Import (JSON) postoji za ceo tab i za jedan event.
- Pravila u Firebase konzoli treba dopuniti:
  ```
  match /swissPlayoff/{doc} { allow read: if true; allow write: if request.auth != null; }
  ```
- Kod: `src/lib/swiss/knockout.js` (pravila), `playoffStore.js` (čuvanje, export/import), `src/components/swiss/Playoff*.jsx`, `usePlayoff.js`; testovi u `tests/knockout.test.mjs`.

## Communities (Swiss)
- Na vrhu Swiss-a su dva taba: **Communities** i **One-day tournaments**. Community je zaseban svet: u njemu su tabovi Groups, Players i Play-in / Play-off. Grupe, igrači i play-off eventi pripadaju communityju; za play-in / play-off se biraju samo grupe iz tog communityja. Admin pravi, preimenuje i briše community (brisanje uklanja njegove grupe, igrače i play-off evente), posetioci ih samo gledaju.
- Postojeći podaci (grupe bez communityja) se pri učitavanju automatski stavljaju u jedan community, "Main community" (može se preimenovati).
- Podaci: `data.communities` + `communityId` na grupi, igraču i play-off eventu. Ostatak aplikacije radi nad "pogledom" na jedan community (`communityView` / `applyCommunity` u `store.js`).
- Firestore: nova kolekcija `swissCommunities/{id}`; grupe, igrači i `swissPlayoff` dokument nose `communityId`. Pravilo:
  ```
  match /swissCommunities/{doc} { allow read: if true; allow write: if request.auth != null; }
  ```

### Community settings and final result
- Each community has a **Settings** tab (admin): name, creation date, and the *least number of tournaments both groups must have* before a play-in / play-off can be started (0 = no requirement). The "Start the play-in" button stays disabled, with an explanation, until both groups reach it.
- Communities are created with a creation date and listed below the create form.
- When a play-off is completely finished (including the 3rd-place match) a **Final result** tab shows the podium (1st middle, 2nd left, 3rd right) and everybody else by the round they went out in.

### Steps of a play-in / play-off event
1. **Overview** – both groups side by side (from the overall standings): who goes straight to the play-off, who plays the play-in, who is out. The admin confirms the line-up (changing players/settings before the start asks for a new confirmation).
2. **Play-in** – opens after that confirmation. When all games are played the admin confirms the play-in result.
3. **Play-off** – opens after the play-in result is confirmed (without a play-in: right after the line-up confirmation).

Play-in per group: in the Overview (before the line-up is confirmed) or in Settings you choose which group plays the play-in. The other group sends its first places straight to the play-off; if neither group plays it, the event goes directly to the play-off.

### Community export / import
Settings tab of a community → **Export community (JSON)**: one file with its groups, tournaments, games, players and play-in / play-off events. The same Settings tab has **Import community (JSON)**: after a confirmation the groups, players and play-in / play-off events of that community are replaced by the ones from the file (its name, date and settings stay). To bring a community into a new one, create it first, then import the file in its Settings tab.

### Play-in / play-off files

In the event's **Settings** tab, the *Import / export* panel has four buttons: export and import the play-in, export and import the play-off. A file holds one stage with all its games. Importing replaces that stage in the event; the players are matched by id, then by name, and the import stops with a message if one is missing. The *Who plays the play-in?* boxes in the Overview tab show only while *Play-in* is ticked in Settings.
