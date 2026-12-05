# Air Slingshot

Angular i TypeScript za igru u browseru, Express i SQLite za API. Pravila igre, faze rada i podela odgovornosti su u [specifikaciji](air-slingshot-projektni-zadatak.md).

Svi članovi i AI agenti prvo čitaju [AGENTS.md](AGENTS.md), koji definiše vlasništvo nad folderima, ugovore između delova i rad sa granama.

## Lokalni razvoj

Potreban je Node.js 24 (najmanje 24.15) sa npm-om. SQLite dolazi uz Node kroz `node:sqlite`. Ako koristiš nvm, `nvm install` i `nvm use` učitavaju verziju iz `.nvmrc`.

```sh
npm ci
npm run dev
```

- Otvori [aplikaciju](http://localhost:4200/). Angular automatski osvežava stranicu pri izmeni fajlova.
- [Provera API-ja](http://localhost:4200/api/health) prolazi kroz Angular proxy do Expressa na `127.0.0.1:3000` i vraća `{"status":"ok"}` kad server može da izvrši SQLite upit.
- Express koristi lokalni fajl `.local/scores.sqlite`, koji se kreira pri prvom pokretanju i ignorisan je u Gitu. Postavi `DB_PATH` za drugu putanju.
- `npm run dev:app` i `npm run dev:api` pokreću samo jedan deo. Posle izmene serverskog koda ponovo pokreni Express. `npm test -- --watch=false` pokreće Angular testove jednom.

U WebStormu otvori koren repozitorijuma i u podešavanjima za Node.js izaberi Node 24. Iste npm komande možeš pokrenuti iz terminala u IDE-u.

## Lokalno pokretanje produkcionog builda

Zaustavi razvojni proces ako već koristi port 3000, zatim pokreni:

```sh
npm run build
npm start
```

[Otvori produkcioni build](http://127.0.0.1:3000/). Express služi Angular i API sa iste adrese. Za `npm start` možeš promeniti port promenljivom `PORT`. Podrazumevana adresa servera je `127.0.0.1`; može se promeniti preko `HOST`.

## Gde se radi

- `src/game/` je Markov deo za simulaciju, Canvas iscrtavanje i kontrolu runde.
- `src/app/` sadrži Angular ekrane, osim `src/app/scores/`, koji pripada članu za rezultate. `src/server/` je Express kostur sa SQLite konekcijom.
- `src/protocol.ts` definiše zajednički tip za slanje rezultata.

Trenutno se prikazuje početni Angular ekran. Igra, API za rezultate i offline ponašanje razvijaju se po etapama iz specifikacije. Paket `@angular/service-worker` je instaliran za PWA etapu.
