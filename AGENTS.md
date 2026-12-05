# Air Slingshot — uputstvo za sve AI agente i članove tima

Pročitaj ovaj fajl i `air-slingshot-projektni-zadatak.md` pre rada. Ako stariji tekst specifikacije drugačije deli vlasništvo nad fajlovima, važi podela ispod, koju je tim naknadno dogovorio. Jedan repo i jedan `package.json` koriste sva tri člana.

## Šta gradimo

Mobilnu arkadnu igru za JetBrains štand. Igrač drži dodir ili Space da zakači AI agenta za IDE čvor, pušta ga da odleti prema sledećem čvoru, sakuplja poene i štedi tokene. Angular vodi ekrane, TypeScript i Canvas 2D vode rundu, a Express sa SQLite čuva zajedničku rang-listu. Detaljna pravila G1–G8, API i faze rada nalaze se u specifikaciji.

## Vlasništvo nad kodom

| Grana / osoba | Fajlovi | Odgovornost |
| --- | --- | --- |
| `game` / Marko | `src/game/**` | Simulacija, staza, Canvas iscrtavanje i kontrole tokom runde. API modula uključuje `createGame(track)`, `setHold(game, held)`, `step(game, dtSeconds)`, `getSnapshot(game)`. Fizika ostaje nezavisna od DOM-a. |
| `app` / član 2 | `src/app/**`, osim `src/app/scores/**`; `src/app/app.*`, rute, `src/styles.css`, `public/**`, `ngsw-config.json` | Početni ekran, izbor agenta, navigacija, okvir za Canvas, rezultat, rang-lista i PWA prikaz. Angular ekran predaje Canvas modulu igre i prikazuje njegov snapshot i završni rezultat. |
| `scores` / član 3 | `src/server/**`, `src/app/scores/**` | Express API, SQLite, IndexedDB, red za slanje rezultata i dohvat rang-liste. UI dobija završni rezultat odmah i status sinhronizacije naknadno. |

Izbor agenta pripada `app` delu. Dogovorena vrednost se predaje igri pri kreiranju runde. Igra vraća podatke za prikaz rezultata, a `scores` modul ih trajno čuva i šalje. Dok interfejs nije spojen, svaki deo može da koristi privremeni lokalni primer unutar svog vlasničkog foldera.

Zajednički fajlovi su `src/protocol.ts`, `package.json`, `package-lock.json`, `angular.json`, `tsconfig*.json`, `proxy.conf.json`, `README.md` i ovaj dokument. Predlog izmene zajedničkog ugovora prvo podeli sa timom. Jedna osoba zatim uvodi dogovorenu izmenu u posebnom, malom PR-u, pa ostali preuzimaju novu osnovu. Dodavanje zavisnosti takođe radi jedna osoba u tom koraku. Nemoj da AI agent menja tuđ vlasnički folder bez dogovora.

## Trenutno stanje i pokretanje

- Node.js 24, najmanje 24.15, i npm. `.nvmrc` bira Node 24. `node:sqlite` je ugrađen u Node.
- `npm ci`, pa `npm run dev`. Angular je na `http://localhost:4200/`, Express na `http://127.0.0.1:3000/`. Angular prosleđuje `/api` Expressu.
- `GET /api/health` vraća `{"status":"ok"}` kad Express i SQLite rade.
- `npm run build`, pa `npm start` služi produkcioni Angular build i API sa porta 3000. Za promene u serveru ponovo pokreni proces.
- `node_modules/`, `dist/` i `.local/` ostaju lokalni. SQLite fajl je `.local/scores.sqlite`.
- Trenutno je u aplikaciji Angular početni ekran. API za rezultate, prava igra i offline tok još nisu implementirani. Paket za Angular service worker je instaliran, PWA konfiguracija se dodaje u svojoj etapi.

## Rad na tri računara

1. Zajednički start treba prvo da bude commitovan i objavljen na `master`. Svako potom uradi `git pull --ff-only`, `npm ci` i proveri `npm run dev`.
2. Svako pravi svoju granu iz istog `master`: `git switch -c game`, `git switch -c app` ili `git switch -c scores`. Svako radi na svojoj kopiji repoa. Ne raditi direktno na `master`.
3. Za veću funkcionalnost napravi commit ili više manjih commitova, objavi svoju granu i otvori PR ka `master`. Pre PR-a proveri `git diff --name-only origin/master...HEAD` i `npm run build`. Pokreni odgovarajuće provere za deo koji si menjao.
4. Posle spajanja PR-a drugi članovi povuku `master` u svoje grane pre sledećeg rada. Ako dve grane menjaju zajednički fajl, prvo spojiti mali PR sa zajedničkim ugovorom, pa ga preuzeti u ostale grane.

Odvojeni folderi smanjuju Git konflikte. Zajednički tipovi i rani probni prolaz od početnog ekrana do rezultata omogućavaju da se neslaganje interfejsa otkrije pre velikih PR-ova.

## Granice integracije

- `src/protocol.ts` trenutno sadrži `ScoreSubmission` sa poljima `runId`, `boardId`, `trackId`, `nickname`, `score`, `bestCombo`, `durationMs` i `savingsPct`. Ostali tipovi za snapshot, izbor agenta, kraj runde i API odgovore treba da se dogovore pre korišćenja između foldera.
- `src/game/` treba da izveze jasan ulaz za Angular: kreiranje runde, upravljanje držanjem, fiksni korak simulacije, snapshot, Canvas prikaz i čišćenje animacije/kontrola pri napuštanju ekrana. Angular poseduje element `<canvas>` i životni ciklus ekrana, dok `game` poseduje sve što se na njemu crta i kako se tokom runde reaguje na dodir i Space.
- `src/app/scores/**` prima završenu rundu od UI-ja, čuva je u IndexedDB i šalje `POST /api/scores` sa istim `runId` pri svakom pokušaju. `GET /api/leaderboard` vraća Top 10 za `boardId`. Detaljna validacija i statusi su u specifikaciji.
- Pri integraciji ne menjaj format podataka samo u jednom delu. Uskladi `protocol.ts`, pozivaoca i primaoca u dogovorenom malom PR-u.

## Zadatak za novu AI sesiju

Reci agentu koja je njegova grana i etapa iz specifikacije. Traži da prvo pročita `AGENTS.md`, specifikaciju i postojeći kod, da radi u svom vlasničkom folderu, da navede svaki predlog izmene zajedničkog ugovora, pa da prikaže šta je implementirano i kako se ručno proverava. Codex, Junie i Antigravity koriste isti dogovor bez obzira na alat.
