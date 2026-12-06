# Air Slingshot · Uputstva za slike

Otvori [uputstvo.md](uputstvo.md) za kompletne promptove. Svaki prompt koristi samo odeljak sa istim brojem u ovom fajlu. Putanje u tabeli vode do originalnih PNG-ova u folderu `src/game/design/references/`. Ako Air ne može da prikaže sliku iz projekta, priloži baš taj PNG uz poruku.

| Prompt | Uputstvo | Slike koje treba otvoriti |
| --- | --- | --- |
| 0 · Pregled postojeće igre | [P0](#p0) | Po potrebi, screenshotovi trenutnog demoa sa porta 4173 |
| 1 · Vizuelna osnova | [P1](#p1) | [gameplay-target.png](references/gameplay-target.png), [original-concept-board.png](references/original-concept-board.png) |
| 2 · Grad i parallax | [P2](#p2) | [background-distant-city.png](references/background-distant-city.png), [background-city.png](references/background-city.png) |
| 3 · Teren, prepreke i predmeti | [P3](#p3) | [background-city.png](references/background-city.png), [obstacles-pickups.png](references/obstacles-pickups.png), [gameplay-target.png](references/gameplay-target.png) |
| 4 · Agenti i animacije | [P4](#p4) | [gameplay-target.png](references/gameplay-target.png) |
| 5 · Air veza i IDE čvorovi | [P5](#p5) | [ide-nodes.png](references/ide-nodes.png), [gameplay-target.png](references/gameplay-target.png) |
| 6 · Demo HUD i završna provera | [P6](#p6) | [gameplay-target.png](references/gameplay-target.png) |
| 7 · Kockasti krovovi, viseće platforme i provalije | [P7](#p7) | [gameplay-target.png](references/gameplay-target.png), [background-city.png](references/background-city.png) |
| 8 · Tajming hvatanja, svetlo, 16:9 i sporiji tempo | [P8](#p8) | [gameplay-target.png](references/gameplay-target.png), [obstacles-pickups.png](references/obstacles-pickups.png) |

Pet slika je iz zelene serije „Pixel Hacker“, a `original-concept-board.png` je prvobitna tabla sa više stilova. Glavna scena `gameplay-target.png` određuje izgled i vizuelnu hijerarhiju. Ostali PNG-ovi daju reference za pojedinačne delove. Stvarne dimenzije, položaje, stanja i tajming preuzmi iz koda na grani `game`. Za prikaz u igri izradi zasebne pločice, slojeve ili frejmove prilagođene skali platna.

## P0

Pregledaj trenutno stanje igre. Ako praviš snimke za poređenje, zabeleži početak, vezu sa zelenim prozorom za puštanje, sudar ili niske tokene i kraj runde. Za svaki snimak zapiši agenta, veličinu prikaza i stanje u rundi. Zelene slike ulaze u rad od P1.

## P1

- **`gameplay-target.png`** · Gledaj celu scenu. Prenesi odnos tamne plavozelene pozadine, jarke limeta ivice krova, cijan Air veze, ružičasto-crvenih prepreka i zlatnih tokena. Svetli robot i aktivni čvor moraju se izdvajati od grada.
- **`original-concept-board.png`** · Koristi samo donju zelenu traku. Sa nje uzmi odnos veličine robota, platformi i čvorova i ritam tamnih fasada sa malim toplim svetlima.

## P2

- **`background-distant-city.png`** · Gornji i srednji deo daju nebo, izmaglicu, udaljene siluete i mrežaste obrise brda. Smanji sjaj horizonta u blizini igrivog terena i IDE čvorova.
- **`background-city.png`** · Iz dela iznad limeta ivice uzmi bliže industrijske fasade, prozore, mostove i antene. Krov sa donjeg dela koristi se u P3.

## P3

- **`background-city.png`** · Donja zona je uzor za zelenu ivicu, metalne ploče, rešetke, cevi i debljinu krova. Primeni materijale duž stvarnih kosina i postojećih platformi.
- **`obstacles-pickups.png`** · Gornji red je uzor za siluete šiljaka, drugi za bube, treći za barijere, donji za kućišta i piktograme predmeta. Sa lista uzmi oblike postojećih objekata i preboji ih po stvarnoj ulozi. Štit i magnet na tabli pokazuju simbole. Iscrtavanje prati postojeći predmet ili aktivnu moć prema stanju igre.
- **`gameplay-target.png`** · Ružičasto-crveni šiljci i buba, zlatni token i limeta krov pokazuju konačan kontrast. Razlikuj šiljke, bube i barijere i po silueti.

## P4

- **`gameplay-target.png`** · Gledaj svetlog robota sa terminalskom glavom u donjoj levoj polovini. Uzmi oblik glave, lice na ekranu, boju kućišta i pozu sa rukom ka čvoru. Za Codex, Claude i Gemini nacrtaj zasebne frejmove prema promptu. Zelena serija nema zaseban list frejmova za agente.

## P5

- **`ide-nodes.png`** · Prenesi čvrsta metalna kućišta, odsečene uglove i kratke svetlosne akcente. Sadržaj ekrana i oznake dolaze iz postojećih IDE SVG-ova, inicijala i `idePowers`.
- **`gameplay-target.png`** · Gledaj aktivan WebStorm čvor i cijan vezu do robota. Koristi jasan kontrast između aktivnog i udaljenog čvora. Zeleni segment oko aktivnog čvora je uzor za prozor puštanja. Njegov položaj i širinu računaj iz stvarnog tajminga igre. Isprekidanu krivu između IDE oznaka ostavi u konceptu.

## P6

- **`gameplay-target.png`** · Gornji red je referenca za zbijen raspored vremena, tokena, poena i komboa, iskošene ivice panela i čitljive cifre. Prikaži postojeće srpske oznake, žive vrednosti iz snapshota i dostupne demo komande. Ikonica pauze u gornjem desnom uglu je deo koncepta. Ponašanje pauze i dugmadi prati postojeći demo.

## P7

- **`gameplay-target.png`** · Gledaj donju polovinu. Prenesi debele pravougaone blokove krova, svetlu liniju po gornjoj ivici i podignuta mesta za doskok. Između viših krovova ostavi tamne vertikalne otvore kroz koje igrač može da padne na niži, vidljiv deo staze.
- **`background-city.png`** · Sa donjeg krova uzmi kockastu podelu na industrijske ploče, okomite završetke, rešetke, cevi i mala svetla. Na visećim platformama ponovi isti materijal i obeleži samo njihove igrive gornje ivice.

## P8

- **`gameplay-target.png`** · Koristi kadar u kom je robot povezan sa WebStormom kao referencu za osvetljenu scenu. Prenesi razliku između svetle ivice krova, cijan veze, crvenih opasnosti i zlatnog tokena. Raspored šiljaka prilagodi stvarnoj putanji zamaha, sa čistim prostorom ispod IDE čvora.
- **`obstacles-pickups.png`** · Koristi donji red kao uzor za jasne siluete i piktograme. Zadrži boje i stvarne efekte iz `itemStyles` i `idePowers`, tako da se predmeti razlikuju i kad scena počne da tamni.
