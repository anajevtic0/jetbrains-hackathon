# Air Slingshot
## Projektni zadatak za hakaton

### 1. Šta pravimo

Jednoigračku arkadu za telefone i tablete na JetBrains štandu. Igrač je mali AI agent, svetleća kapsula koja leti kroz stilizovan projekat. Drži ekran da se zakači Air laserom za IDE čvor, pa pusti kad putanja vodi ka sledećem čvoru. Dobri prelazi grade combo. Kad je agent povezan, sporije troši tokene.

Posetilac otvori igru preko QR koda ili uzme pripremljeni tablet, odigra rundu koja tipično traje oko 30 sekundi i odmah vidi rezultat. Runda se završava kada se potroše tokeni; trajanje se beleži za rezultat, ali nema odbrojavanja koje prekida igru. Zajednička rang-lista omogućava da se igrači takmiče u različito vreme. Igra i rezultat rade lokalno posle prvog online učitavanja. Za štand su dovoljni pripremljeni tableti i odštampan QR ka javnom HTTPS linku.

### 2. Tehnologije i arhitektura

| Deo | Tehnologija | Odgovornost |
|---|---|---|
| Frontend | **Angular + TypeScript + Canvas 2D**, Angular CLI | Angular vodi ekrane i komponente. Canvas 2D crta stazu i agenta unutar komponente igre. |
| Lokalna igra | **TypeScript** u browseru | Isti uređaj čita dodir, vrti fiziku i računa rezultat. `requestAnimationFrame` pokreće iscrtavanje, a simulacija koristi fiksni korak. |
| Offline | **Angular PWA (`@angular/service-worker`)** i **IndexedDB** | Service worker čuva fajlove aplikacije u kešu browsera. IndexedDB čuva lokalne rezultate, lični rekord i poslednju dostupnu rang-listu. |
| Backend | **Node.js 24 LTS + Express + TypeScript** | Primi završen rezultat, proveri format i vrati rang-listu preko HTTP-a. |
| Baza | **SQLite**, ugrađeni `node:sqlite` | Čuva rezultate na trajnom disku. Jedna serverska instanca je dovoljna za štand. |
| Razvoj | **WebStorm + Air**, Git i npm | Jedan repo, jedan `package.json`, zaključane zavisnosti, rad na odvojenim granama. |

```mermaid
flowchart TD
    A["Dodir na telefonu"] --> B["Fizika u browseru"]
    B --> C["Canvas i ekran rezultata"]
    B -->|Kraj runde| D["IndexedDB na uređaju"]
    D -->|Kad ima mreže| E["Express API"]
    E --> F["SQLite"]
    E -->|Top 10| C
```

U razvoju `ng serve` prosleđuje `/api` lokalnom Expressu preko proxy konfiguracije. Za demo Express služi Angular produkcioni build i API sa istog HTTPS domena. Jedan URL pokriva QR, igru, podatke i offline keš. Simulacija tokom runde radi bez HTTP zahteva, WebSocketa i AI poziva.

### 3. Pravila igre

| Oznaka | Zahtev |
|---|---|
| **G1 — Runda** | Počinje pritiskom na **Igraj**, uz kratak uvod uz prvi čvor. Završava se kada tokeni padnu na nulu; cilj je da tipična partija traje oko 30 sekundi. Trajanje se beleži za rezultat, ali nema vremenskog limita. Završetak snima rezultat jednom. **Igraj ponovo** vraća početno stanje bez čekanja na mrežu. |
| **G2 — Staza** | Jedna staza, ista za sve na tabli. Ide sleva nadesno kroz tri celine. IntelliJ uvodi hvatanje, PyCharm ponavlja prelaz, DataGrip uvodi prepreke. IDE čvorovi su naizmenično gore i dole. Prvi zeleni prozor je širi. Raspored i brzinu podesiti za tipičnu rundu od oko 30 sekundi, uz dovoljno staze za dobre prolaze i sakupljanje tokena. |
| **G3 — Let i hvatanje** | Agent kreće napred kroz tunel. U letu ostavlja crveni trag. Kad je prst spušten i sledeći aktivni čvor u dometu, plavi Air laser ga zakači i agent krene po kružnici. Držanje malo pre ulaska u domet radi kao priprema za hvatanje. Otpušteni čvor se više ne može koristiti. |
| **G4 — Puštanje** | Puštanje iz orbite nastavlja kretanje duž tangente, uz brzinu iz orbite ograničenu na opseg staze. Strelica crta isti smer koji će simulacija dati agentu. Pozeleni kad procenjena putanja može da dosegne sledeći čvor. Prvi prototip koristi pravolinijski let između čvorova, pa je dovoljan presek zraka sa zonom hvatanja ispred agenta. |
| **G5 — Greške i oporavak** | Loše puštanje resetuje combo. Ako agent prođe čvor van dometa, staza aktivira sledeći i propušteni prelaz se preskače. Zid zadržava agenta u tunelu i resetuje combo. Čvor pred preopterećenje treperi, potom izbacuje agenta. Za novo hvatanje posle preopterećenja potreban je nov pritisak. Održati mogućnost oporavka pri letu unazad ili skoro nultoj brzini. |
| **G6 — Poeni** | Prvo hvatanje u rundi služi za start. Svaki naredni validan prelaz daje 100 poena. Uspešan prelaz na neposredno sledeći čvor posle zelenog puštanja daje `100 × combo`, umesto osnovnih 100. Prvi takav prelaz je ×1, svaki sledeći povećava combo do ×10. Promašaj, sudar bez štita, preskočen čvor i preopterećenje prekidaju niz. Svaki čvor se boduje najviše jednom. |
| **G7 — Tokeni** | Rezervoar počinje sa 100. Agent troši 6 tokena/s u letu i 0,9 tokena/s kad je povezan, što je 85% manja potrošnja tokom veze. Na kraju izračunati osnovnu `ušteda = 1 − potrošeno / (6 × aktivno trajanje u sekundama)`, gde `potrošeno` predstavlja zbir stvarno obračunate potrošnje pre dodavanja paketa. Za demo prikazati `min(100, round(ušteda × 100) × 3)` kao procenat od 0 do 100; osnovni rezultat se prosečno očekuje oko 15%. |
| **G8 — Power-upovi** | **Token Cache** je zlatni paket na putanji između čvorova. Dodirom vraća 12 tokena, do najviše 100. **Air Shield** je plavi prsten pre zone sa crvenim Halucinacijama. Upija prvi pogodak Halucinacije i čuva combo. Svaki pickup postoji jednom po rundi, na unapred zadatoj poziciji i bez dodatne kontrole. Token Cache ide u osnovnu verziju, štit i Halucinacije u završno doterivanje. |

Jedan prelaz za prvi demo izgleda ovako. Agent uđe u domet IntelliJ-a → igrač drži → kuka se upali → strelica pozeleni ka PyCharmu → igrač pusti → u blizini PyCharma ponovo drži → dobije poene. Prvi ugao, smer rotacije, domet i udaljenost čvorova namestiti tako da je to izvodljivo i tastaturom i na telefonu.

### 4. Ekrani i kontrole

- **Početna.** Ime igre, dugmad **Igraj** i **Rekordi**, instrukcija **Drži da se zakačiš. Pusti da poletiš.** Pozadina može da animira jedan prelaz u petlji.
- **Igra.** Portretni prikaz je prvi prioritet na telefonu. Kamera prati agenta kroz tunel i ostavlja pregled prostora ispred njega. Na tabletu se koristi ista simulacija i skalira prikaz. Tokom igre prikazuju se tokeni, combo i poeni; trajanje se vidi na završnom rezultatu. Strelica, oblik lasera i tekstualni signali pomažu da se stanje razume i bez oslanjanja samo na boju.
- **Kontrola.** Cela zona igre prima dodir. `pointerdown` hvata prst, `pointerup` pušta, a `pointercancel` ili gubitak fokusa prekida držanje i pauzira rundu ako ekran više nije aktivan. Po povratku nastavi na jasan dodir uz očišćeno stanje kontrole. `Space` je ista kontrola za laptop i razvoj.
- **Završni ekran.** Skor, lični rekord na uređaju, maksimalni combo, oznaka **Ušteda tokena u igri**, status slanja, **Igraj ponovo** i **Rekordi**. Dva kratka linka vode na JetBrains Student Pack i JetBrains Air.
- **Rekordi.** Prikaz Top 10 za aktivnu tablu štanda. Ako mreža ne radi, prikazati poslednju sačuvanu tabelu sa oznakom **Poslednji dostupni rekordi**, ili reći da će rekordi biti dostupni kad se vrati veza.

### 5. Ugovor između delova

| Putanja u repou | Vlasnik | Ugovor |
|---|---|---|
| `src/game/` | **Marko** | Fizika, staza, Canvas iscrtavanje i kontrola držanja tokom runde. `createGame(track)`, `setHold(game, held)`, `step(game, dtSeconds)` i `getSnapshot(game)` čine osnovu ugovora. Snapshot daje fazu, kameru/poziciju, čvorove, aktivnu kuku, smer i spremnost puštanja, preostale tokene, poene, combo, vreme i aktivne pickupe. Završni snapshot daje metrike runde. |
| `src/app/`, osim `src/app/scores/` | **Član 2** | Angular komponente za početni ekran, izbor agenta, okvir igre, rezultat i rang-listu. Ekran igre poseduje Canvas element i životni ciklus komponente, a `src/game/` iscrtava sadržaj i obrađuje kontrolu tokom runde. Član 2 održava `ngsw-config.json` i lokalne assete. |
| `src/server/` i `src/app/scores/` | **Član 3** | Express, SQLite, API i klijentski modul za IndexedDB/sinhronizaciju. UI dobija završni skor odmah, nezavisno od statusa mreže. |
| `src/protocol.ts` | **Zajednički** | Tipovi za snapshot, payload i odgovor API-ja. Promena ugovora prvo ide na dogovor u timski chat. |

**API ugovor**

- `POST /api/scores` prima `runId`, `boardId`, `trackId`, `nickname`, `score`, `bestCombo`, `durationMs` i `savingsPct`. `runId` je UUID generisan jednom na uređaju i ostaje isti pri svakom pokušaju. Nadimak je generisan u aplikaciji, npr. `Kodee-2741`.
- Server prihvata poznat par table i staze, opseg rezultata te staze, combo 0–10, aktivno vreme od 1 do 50.000 ms i demo uštedu 0–100. Ključ baze je `runId`. Prvi upis vraća `201`, ponovljeni identični zahtev `200`, izmenjen sadržaj za isti ID `409`, a nevalidan zahtev `400`. Upis mora biti otporan na dva istovremena identična zahteva.
- `GET /api/leaderboard?boardId=booth-day-1` vraća do deset rundi sortirano po skoru opadajuće i vremenu upisa rastuće za isti skor. Server dodeljuje vreme upisa. `boardId` je unapred podešen za dan štanda. Rezultat sačuva svoj `boardId` i kada se pošalje kasnije.
- Rezultat je klijentski obračunat, uz osnovnu serversku proveru formata i granica, što je dovoljno za hakatonski demo.

**Offline ponašanje**

1. U Angular projektu pokrenuti `ng add @angular/pwa`. U `ngsw-config.json` podesiti da se svi fajlovi potrebni za igru preuzmu pri prvom online otvaranju, uključujući zvuk i podatke staze. Igra javlja **Spremno za offline** tek kada je keš spreman. Zahteve za rezultate aplikacija obrađuje preko svog modula za sinhronizaciju.
2. Na kraju runde aplikacija upiše rezultat u IndexedDB. Odmah prikaže poene. Slanje ide u pozadini dok je aplikacija otvorena. Rezultat ostaje na čekanju do potvrđenog `200` ili `201`.
3. Pri sledećem otvaranju, povratku veze ili ručnom osvežavanju rekorda ponovo probaj ono što čeka. Prekid veze, timeout i `5xx` zadržavaju rezultat u redu. `400` i `409` obeleži kao odbijene i prikaži status. Poslednju uspešno preuzetu rang-listu čuvaj lokalno odvojeno od rezultata.
4. Prvo učitavanje na novom telefonu zahteva internet. Pre otvaranja štanda na svakom tabletu otvoriti javni link, sačekati offline status i probati ponovno učitavanje u avionskom režimu.

### 6. Redosled rada

| Etapa | Šta se spaja | Kada je završena |
|---|---|---|
| **0. Zajednički start** | Angular CLI projekat, Express kostur, zajednički tipovi, komande `npm run dev`, `npm run build` i `npm start`. Odvojene grane `game`, `app` i `scores`. | Svako može da klonira repo, instalira zavisnosti i pokrene svoj deo. |
| **1. Prvi igrivi prelaz** | Tri čvora, placeholder grafika, orbitiranje i puštanje, `Space` i dodir. Član za API paralelno prihvata probni rezultat. | Igrač može da poveže IntelliJ → PyCharm → DataGrip na laptopu i telefonu. |
| **2. Cela solo runda** | Dovršiti stazu, potrošnju tokena, combo, Token Cache i završni ekran. | Tipična runda traje oko 30 sekundi i završava se kada se rezervoar isprazni; rezultat se odmah prikaže i runda može da se ponovi. |
| **3. Rang-lista i offline** | Povezati stvarni payload sa API-jem, IndexedDB red čekanja i produkcioni PWA build. Pripremiti HTTPS link. | Offline runda se odigra posle osvežavanja. Rezultat se kasnije pojavi na drugom uređaju tačno jednom. |
| **4. Priprema prezentacije** | Dodati štit i Halucinacije ako je osnovni demo stabilan. Doterati tutorial i kontrast. Proveriti QR, tablete, restart i linkove na rezultatu. | Osoba koja prvi put vidi igru može sama da pokrene rundu, napravi prvi prelaz i pročita rezultat. |

### 7. Provera pre demoa

- **Igra:** pogodi zeleni prozor, promaši ga, predugo drži, udari u zid, pokupi Token Cache i restartuj. Proveri pravila za poene, combo i reset. Ako su štit i Halucinacije uključeni, proveri da se štit potroši na prvom pogotku.
- **Uređaji:** jedan iPhone, jedan Android ili drugi raspoloživi telefon i barem jedan tablet. Dodir i puštanje rade i kad prst sklizne iz zone igre. Promena orijentacije i zaključavanje ekrana ne ostavljaju zaglavljenu kuku.
- **Offline:** na pravom tabletu otvori produkcioni HTTPS build → sačekaj offline status → avionski režim → osveži → odigraj → zatvori i ponovo otvori stranicu → vrati mrežu → proveri da se runda na listi pojavi jednom.
- **API:** pošalji isti `runId` dvaput, proveri validaciju i Top 10 sa izjednačenim skorom. Restartuj server i proveri da rang-lista i dalje postoji.
- **Štand:** oba tableta kreću sa početne stranice, odštampani QR radi i rezultat jasno označava da je procenat ušteda u igri. Za osnovni demo dovoljni su jedna staza, jedan pickup i jedna rang-lista.

## Prompt za Air

Dodajte ovu specifikaciju u zajednički repo kao `PROJECT_SPEC.md` ili je priložite sesiji. Za svaki prompt izaberite **jednu etapu** i priložite fajlove koji pripadaju tom delu.

### Glavni prompt

> Praviš Air Slingshot za JetBrains hakaton. Pročitaj priloženi `PROJECT_SPEC.md` i postojeće fajlove. Zadatak ti je etapa [broj i naziv], odgovornost [game / app / scores]. Prvo navedi koje postojeće fajlove koristiš i šta je najmanji kompletan korak koji ispunjava zahteve te etape. Zatim ga implementiraj samo u dodeljenim delovima repoa. Koristi ugovor iz `src/protocol.ts`. Ako tipu nedostaje polje, jasno prikaži predlog promene da tim može da ga spoji zajedno. Pokreni proveru, prijavi šta radi i napiši kako ručno da reprodukujem rezultat.

### Tri početna prompta za paralelni rad

**Marko — fizika**

> Pročitaj specifikaciju i implementiraj G2–G4 za tri probna čvora u `src/game/`. Napravi čistu TypeScript simulaciju sa fiksnim korakom, bez DOM zavisnosti u fizici. U istom folderu napravi Canvas iscrtavanje i upravljanje držanjem preko dodira i Space. Omogući da agent u letu uđe u domet, uhvati čvor dok drži dugme i izleti duž tangente kad igrač pusti. Vrati snapshot sa pozicijom, aktivnom kukom i smerom izleta. Pokaži mi kako da proverim oba prelaza između tri čvora.

**Član 2 — frontend**

> Napravi početni ekran, izbor agenta i Angular okvir igre u `src/app/`. Komponenta treba da poseduje responzivni Canvas element i da pozove modul iz `src/game/` za iscrtavanje i kontrolu. Za prvi korak koristi probni snapshot prema dogovorenom tipu. Prikaži rezultat i navigaciju, pa pokaži kako da isprobam prolaz sa probnim podacima na telefonu. Kad engine bude spreman, zameni probne podatke stvarnim snapshotom.

**Član 3 — API i offline rezultati**

> U `src/server/` napravi Express i SQLite za `POST /api/scores` i `GET /api/leaderboard`. Koristi format i statuse iz specifikacije, pa proveri ponovljeni upis istog `runId`, sortiranje i trajnost posle restarta. Kad API prođe, u posebnoj izmeni dodaj modul u `src/app/scores/` sa lokalnim čuvanjem završenih rundi i ponovnim slanjem sa istim ID-jem.

## Kako predstavljamo igru

„Igraš kao AI agent koji sam pronalazi put kroz projekat. Kad ga kroz Air povežeš sa IDE-om, odmah vidiš razliku u kretanju i potrošnji. Veština je da praviš prelaze u nizu i dođeš do vrha rang-liste.“

Na demou prvo odigrajte nekoliko prelaza na tabletu, zatim pokažite rezultat i offline ponašanje. Za vezu sa razvojem otvorite jednu stvarnu sesiju iz Air-a i pokažite mali, pregledan diff koji je završio u igri.

### Referentna uputstva

- [Angular CLI](https://angular.dev/tools/cli)
- [Node.js 24 – SQLite](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html)
- [Angular – Getting started with service workers](https://angular.dev/ecosystem/service-workers/getting-started)
- [MDN – IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [MDN – Offline and background operation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation)
- [JetBrains Air – Quickstart](https://www.jetbrains.com/help/air/air-in-ides-quickstart.html)
- [JetBrains Student Pack](https://www.jetbrains.com/academy/student-pack/) i [JetBrains Air u IDE-u](https://www.jetbrains.com/air/ides/)
