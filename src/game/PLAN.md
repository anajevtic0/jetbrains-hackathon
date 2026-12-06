# Air Slingshot — plan za granu `game`

## Aktuelni demo — runner sa rundom od oko 30 sekundi

Agent automatski trči kroz editor koda. Kratak dodir ili Space pokreće skok, a držanje u skoku kači agenta Air zrakom za čvor u dometu. Codex troši 0,9 tokena/s uz vezu i 6 tokena/s van veze. Runda se završava kada se rezervoar isprazni i tipično traje oko 30 sekundi; nema vremenskog odbrojavanja. PyCharm vraća do 12 tokena, CLion upija jedan udarac i čuva combo, IntelliJ IDEA povećava brzinu za 30% tokom dve sekunde, a WebStorm četiri sekunde privlači obližnje predmete. Čvorovi i predmeti daju nagradu jednom po rundi.

Preskočena prepreka donosi 50 poena. Air veza donosi 100 × combo, do ×10. Sudar bez štita oduzima 8–10 tokena i do 80–160 poena, zavisno od prepreke, i prekida combo. Donja putanja ima uspone i udoline. Za gornju putanju igrač pušta Air vezu iznad platforme, sleće i može ponovo da skoči sa nje. Token Cache i Air Shield su pristupačniji na donjoj putanji. Gornja putanja nudi i Git Stash, Context Pack, Breakpoint i Clean Build. Breakpoint usporava simulaciju i obračun potrošnje za 45% tokom 2,5 stvarne sekunde. Trajanje se meri za rezultat, a tokene treba balansirati tako da tipična runda traje oko 30 sekundi.

Codex ima osnovne statove, Claude sporije trči i skače više, a Gemini brže trči uz veću potrošnju. Stopa potrošnje oba režima prati izabranog agenta. Ušteda se poredi sa potrošnjom istog agenta van Air veze.

Dok drži kontrolu, agent se kreće po luku oko IDE čvora. Puštanje u zelenom segmentu daje jači izlet, a pogodak bliže centru segmenta povećava domet. Prozor traje oko 180 ms na prvom čvoru i 130 ms na sledećim. Ako igrač ponovo drži i zakači sledeći IDE pre sletanja, dobija dodatne poene za Air lanac. Sletanje, nezaštićen sudar ili promašen čvor prekida lanac.

Pokrenuti `node src/game/demo-server.mjs` i otvoriti lokalni port 4173. Za integraciju s timom dogovoriti ID staze `air-runner-v4`, trajanje, pravila za poene i predaju izabranog agenta iz Angulara. Etape ispod opisuju prvobitni prototip sa orbitama.

Markov deo je sve što se dešava od trenutka kada Angular preda Canvas i izabranog agenta do trenutka kada igra vrati rezultat. Prvi cilj je da igrač na telefonu dva puta zaredom uspešno pusti i ponovo zakači agenta. Tek tada podešavamo celu stazu i bodovanje. Etape prate [projektnu specifikaciju](../../air-slingshot-projektni-zadatak.md) i [podelu vlasništva](../../AGENTS.md).

## Etapa 1 — prvi igrivi prelaz (G2–G4)

1. **Simulacija.** U `src/game/` definisati tri probna čvora (IntelliJ → PyCharm → DataGrip), granice tunela, početnu poziciju i brzinu. Implementirati `createGame(track)`, `setHold(game, held)`, `step(game, dtSeconds)` i `getSnapshot(game)` u čistom TypeScriptu. Isti niz pritisaka u istim koracima mora dati iste pozicije na telefonu i laptopu.
2. **Hvatanje i puštanje.** Agent leti pravolinijski. Držanje malo pre dometa priprema hvatanje sledećeg aktivnog čvora. Po hvatanju agent kruži, a po puštanju nastavlja duž tangente brzinom u granicama staze. Isti proračun daje smer strelice i brzinu izleta. Spremnost za puštanje proveriti presekom tog zraka sa zonom hvatanja sledećeg čvora. Podešavanjem geometrije proširiti prvi zeleni prozor. Otpušteni čvor zatim potrošiti.
3. **Canvas i kontrole.** U posebnom delu modula povezati `requestAnimationFrame` sa akumulatorom fiksnih koraka simulacije. Crtati tunel, čvorove, agenta, crveni trag, plavi laser i strelicu sa oznakom za dobar izlet. Kamera ostavlja sledeći cilj u vidnom polju. Portretni telefon i tablet prikazuju iste koordinate sveta. Dodir sa hvatanjem pokazivača i Space upravljaju istim stanjem. Pri prekidu dodira očistiti držanje, pri gubitku aktivnosti pauzirati, a nastavak vezati za nov pritisak. Pri izlasku ukloniti slušaoce i zaustaviti animaciju.

**Ručna provera.** Dok Angular ekran nije povezan, koristiti mali lokalni Canvas primer u vlasničkom folderu. Držati malo pre IntelliJ-a, pustiti na oznaci za dobar izlet i ponovo držati pred PyCharmom. Ponoviti do DataGripa. Na laptopu izvesti oba prelaza preko Space, na telefonu dodirom. Proveriti i puštanje kada prst sklizne van Canvasa.

## Etapa 2 — cela solo runda (G1, G2, G5–G8)

| Korak | Implementacija | Kako znamo da radi |
| --- | --- | --- |
| Staza i oporavak | Fiksan raspored kroz tri IDE celine, čvorovi naizmenično gore i dole. Promašeni čvor ustupa mesto sledećem. Zid zadržava agenta u tunelu. Preopterećen čvor prvo treperi, zatim izbacuje agenta i traži nov pritisak. | Tipična runda traje oko 30 s, a staza omogućava da se igra nastavi do pražnjenja tokena. Posle preskakanja, udara ili izleta unazad i pri maloj brzini može se stići do novog čvora. |
| Poeni | Prvo hvatanje vredi 0. Naredni validan prelaz vredi 100. Zeleno puštanje pa hvatanje neposredno sledećeg čvora donosi ukupno `100 × combo`, od ×1 do ×10. Svaki čvor bodovati jednom i pamtiti najveći combo. | Tri uzastopna zelena prelaza daju ukupno 600. Loše puštanje, preskok, nezaštićen sudar i preopterećenje prekidaju niz. Sledeći uspešan zeleni niz kreće od ×1. |
| Tokeni i Token Cache | Početi sa 100 tokena. Let troši 6/s, orbita 0,9/s. Paket na fiksnoj poziciji daje 12 do ukupno 100, jednom po rundi. Posebno sabirati stvarno potrošene tokene. | Deset sekundi leta potroši 60 tokena, a deset sekundi orbite ukupno 9. Ponovni prolazak kroz pokupljeni paket nema efekta. |
| Trajanje, kraj i restart | Kratak uvod uz prvi čvor. Završiti kada se rezervoar isprazni; trajanje se beleži, ali nema vremenskog limita. Balansirati da tipična partija traje oko 30 s. Izračunati osnovnu `ušteda = round(100 × (1 − potrošeno / (6 × aktivneSekunde)))`; za demo izvesti `savingsPct = min(100, 3 × ušteda)` u opsegu 0–100. Ciljna osnovna prosečna ušteda je oko 15%. Predati rezultat jednom. | Čist let daje 0% uštede, a vreme u pauzi ne ulazi u obračun. Proveriti završetak zbog praznog rezervoara i da se posle restarta trajanje, tokeni, combo, čvorovi i paket vraćaju na početno stanje. |

## Etapa 3 — predaja podataka modulima `app` i `scores`

Dogovor o potpisima pokrenuti već uz tri probna čvora kako bi član za Angular odmah mogao da poveže Canvas. Sledeće stavke su **predlog timu** za mali zajednički PR. Trenutni [protokol](../protocol.ts) definiše samo `ScoreSubmission`.

- **Ulaz i životni ciklus.** Dogovoriti tip identifikatora agenta i opcioni argument pri kreiranju runde koji čuva poziv `createGame(track)`. Dogovoriti kako Angular predaje Canvas, prima snapshot i rezultat i poziva čišćenje pri izlasku.
- **Snapshot.** Dogovoriti fazu runde, kameru, poziciju agenta, čvorove i aktivnu kuku, smer i spremnost puštanja, aktivne pickupe, tokene, poene, combo i vreme sa eksplicitnom jedinicom. Angular koristi te podatke za prikaz, a fizičko stanje menja modul igre.
- **Završni rezultat.** Igra predaje `trackId`, `score`, `bestCombo`, `durationMs` i `savingsPct`. Sa članovima za aplikaciju i rezultate usaglasiti poznatu stazu i maksimalan moguć skor. Identitet runde, tabla, nadimak, čuvanje i slanje pripadaju ostatku aplikacije.

**Provera integracije.** Pokrenuti rundu sa izabranim agentom, završiti je bez mreže i odmah dobiti iste metrike na ekranu rezultata kao u završnom snapshotu. Pokrenuti drugu rundu i proveriti da jedan dodir izaziva jedno hvatanje i da prethodna runda više ne šalje rezultat.

## Etapa 4 — doterivanje za štand (G5, G8)

Kada osnovna runda bude stabilna, dodati Air Shield ispred DataGrip zone i crvene Halucinacije. Štit se pokupi jednom, troši na prvom pogotku i čuva combo. Sledeći pogodak bez štita prekida niz. Doterati kontrast i kratku instrukciju uz prvi čvor. Dati telefon nekome ko prvi put vidi igru i proveriti može li sam da izvede prvi prelaz. Na telefonu i tabletu proveriti i rotaciju, zaključavanje ekrana i nastavak novim dodirom.

## Provera pre PR-a

Za fiziku koristiti ciljane testove sa fiksnim korakom, posebno za smer tangente, redosled bodovanja, potrošnju pre dopune i jednokratni završetak. Pokrenuti `npm test -- --watch=false` i `npm run build`. Posle commita pregledati `git diff --name-only origin/master...HEAD`. Uz PR navesti izvedene ručne provere i otvorena pitanja za tim.

**Prvi sledeći prompt:** „Implementiraj etapu 1 iz `src/game/PLAN.md` na grani `game`. Na kraju pokaži kako da odigram oba prelaza.“
