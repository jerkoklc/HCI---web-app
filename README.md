# Day Planner HCI experiment

## Run locally

From the project directory, run:

```bash
npm install
npm run dev
```

Open the Vite address printed in the terminal (normally `http://localhost:5173`). The command starts both the frontend and local CSV API. Keep the server running during the study. For data shared between participants, all study devices must use the same host running this server; opening separate local servers on each device creates separate datasets.

Create and preview a production build with `npm run build` followed by `npm start`.

## Data handling

The server writes CSV files automatically to the ignored `data/` directory, while the browser also keeps a local copy and retries failed uploads. A visible warning appears if server synchronization fails. Do not stop or reset the study until that warning clears.

If a browser session is interrupted or its local state is cleared, enter the same participant code and choose **Nastavi prekinutu sesiju**. The app reloads saved server records and resumes at the first incomplete phase. A completed participant code cannot be started again; use the next unused code. Restarting the app does not clear the server CSV files.

The **Voditeljski izvoz podataka** screen contains links to the server's CSV files:

- `zadaci_long.csv`: raw task data (up to 72 rows; each participant, interface, and J/S complexity has a distinct row).
- `zadaci_po_sucelju.csv`: one row per participant and interface, with simple and complex task metrics in separate columns.
- `sus_odgovori.csv`: 36 raw SUS responses with all 10 answers and the score.
- `sus_prosjek_sudionika.csv`: interface scores and an overall mean that is filled only after all three interfaces are complete.
- `sudionici_wide.csv`: consolidated wide-format participant data for Jamovi.
- `participants/P01.csv` through `participants/P12.csv`: one Jamovi-wide participant file each.
- `dogadaji.csv`, `sudionici.csv`, `dodjele.csv`, and `rangiranja.csv`: interaction events, participant details, counterbalancing assignments, and final rankings.

The study files update as records arrive; partial participants remain partial rather than being fabricated. Back up the entire `data/` directory after data collection. The separate `PROBNO_sudionici_wide_12.csv` download contains fabricated data and must not be combined with study data. The local reset option clears browser data only and does not erase server CSV files.

The SUS questionnaire is a separate page and is completed once after each interface. Each participant should therefore have three SUS response rows.

## Nadogradnja protokola i sučelja (verzija 2)

Detalji mjerenja, adaptacije, novih CSV stupaca i ograničenja opisani su u
[metodološkom protokolu](docs/PROTOKOL.md). Rezultati provjera i popis koraka prije
pilot-testiranja nalaze se u [bilješkama provjere](docs/PROVJERA.md).

Pokrenite automatizirane provjere s `npm test`, a produkcijski build s `npm run build`.
Testovi koriste zasebne privremene direktorije, ne stvarni `data/`.

Za odvojeni probni rad u PowerShellu:

```powershell
$env:DAYPLANNER_DATA_DIR = Join-Path $PWD 'data/pilot-ui-check'
$env:API_PORT = '5181'
npm run dev -- --port 5180 --strictPort
```

Otvorite `http://localhost:5180`. Drugi port odvaja i podatke preglednika od glavne
sesije na portu 5173. Probne zapise iz `data/pilot-ui-check` ne uključujte u analizu.
Za stvarno istraživanje koristite novi terminal bez tih varijabli i `npm run dev`.
Poslužiteljski CSV izvoz je glavni izvor podataka; lokalni izvoz služi kao pomoćna
kopija podataka dostupnih tom pregledniku. Nakon dovršetka pričekajte da nestane
upozorenje o sinkronizaciji i provjerite poslužiteljski izvoz.

Postojeći CSV zapisi ostaju sačuvani. Novi zapisi imaju `protokol=2`; stari imaju
prazno polje. Nedovršene sesije starog protokola treba nastaviti izvornom verzijom
aplikacije. Novi protokol ne nastavlja njihova mjerenja kako ne bi pomiješao
različite početne uvjete i definicije pogrešaka.
