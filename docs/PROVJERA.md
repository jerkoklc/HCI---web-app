# Provjera nadogradnje

## Provedene provjere

- `npm test`: 16 testova prolazi. Obuhvaćaju postojeću pohranu, svih 12 dodjela,
  72 mjerenja i 36 SUS odgovora u privremenoj bazi, izvoz rangova, kontekst SUS-a,
  odbijanje duplikata s drukčijim sadržajem, ponovno otvaranje baze, adaptaciju,
  kalendar, početne podatke, sve kriterije složenog zadatka, vremenske granice,
  jednokratno završavanje mjerenja te oporavak reda za slanje nakon greške ili
  praznog periodičkog pokušaja.
- `npm run build`: produkcijski Vite build prolazi.
- U pregledniku je provedena cjelovita probna sesija P01 na portu 5180, uz zasebnu
  bazu `data/pilot-ui-check`: F → C → A, svih šest uspješnih mjerenja, tri SUS
  upitnika te završno rangiranje. To su automatizirane probne radnje, ne rezultati
  stvarnog ispitanika niti pokazatelj očekivanih vremena ljudi.
- F je koristio kalendar/statistiku; u C su odabrani prioritet/rokovi; A je dobio
  kalendar/prioritet. Ponovljena navigacija i ponovni odabir istog datuma nisu
  povećali adaptacijske brojeve iznad 3/3/1/1.
- Provjereni su dodavanje, preimenovanje i brisanje u zagrijavanju, mini kalendar,
  uređivanje iz kalendarskog widgeta i zasebnog visokog prioriteta, dodavanje nove
  obveze, prikaz statistike i uspjeh kroz različite navigacijske putove.
- Provjeren je nastavak nakon prekida između faza: nakon četiriju mjerenja otvoren
  je pripadajući SUS, a nakon šest mjerenja i tri SUS-a otvoreno završno rangiranje.
  Prethodni widgeti obnovljeni su iz spremljenih rezultata.
- Izravnim čitanjem probnog CSV-a potvrđeni su šest mjerenja, tri SUS-a te izbor
  rangiranja 2,3,1 → F=3, C=1, A=2 u wide i demografskom izvozu.
- Rezultati vremena, klikova, pogrešaka i SUS bodova nisu prikazani ispitaniku na
  prijelaznim zaslonima. Prije starta radni podaci su skriveni.
- U dodatnoj probnoj sesiji P02 provjeren je stvarni timeout: `vrijeme_s=30`,
  `stvarno_trajanje_s=30.025`, `isteklo=1`. Pogrešno označavanje, vraćanje tog
  označavanja i navigacija dali su tri klika i točno jednu pogrešku, s jednim
  događajem `pogreska=1`.
- Provjeren je reload tijekom aktivnog složenog zadatka i zatim njegovo ponavljanje:
  rezultat je spremljen s `valjano=0`, `napomena=ponovljeno_nakon_prekida` i očuvanim
  widgetima/brojevima korištenja. Provjeren je i prijelaz kalendara na prosinac 2026.
  te veljaču 2027.
- Vizualno je pregledan stolni prikaz pri efektivnoj širini 1280 px. Pokušaj
  promjene viewporta alatom nije promijenio efektivnu širinu; mobilne prijelome
  zato treba ručno provjeriti na stvarnom uskom prozoru/uređaju.

## Datoteke

| Datoteka | Svrha promjene |
| --- | --- |
| `src/main.jsx` | Prikazi, upoznavanje, interakcije, protokol, mjerenje, nastavak i lokalni izvoz |
| `src/study.js` | Zajednički skupovi podataka, adaptacija, datumi, provjera uspjeha i vremenske granice |
| `src/sync.js` | Trajni red slanja i koordinacija istodobnih zahtjeva |
| `src/styles.css` | Zajednički vizualni sustav, raspored uputa i prilagodba širini zaslona |
| `src/sus.jsx`, `src/sus.css` | Krajevi ljestvice, izgled, kontekst, ponovljeno slanje i skriveni bodovi |
| `server.js` | Novi metapodaci, provjera konteksta, ispravan rang, obnova događaja i sigurno CSV zapisivanje |
| `vite.config.js` | Ispravan preview proxy i zaseban API port za probni rad |
| `tests/storage.test.js` | Integracijski test cijelog eksperimentalnog skupa i izvoza |
| `tests/study.test.js`, `tests/sync.test.js` | Pravila eksperimenta, mjerenje i ponovljeno slanje |
| `README.md`, `docs/PROTOKOL.md`, `docs/PROVJERA.md` | Pokretanje, metodološke odluke i rezultati provjere |

Postojeća suradnikova izmjena `package-lock.json` nije dio ovih izmjena. Razvoj je
ostao na grani `ui-improvements`; nije napravljen push ni merge.

## Prije pilot-testiranja s ljudima

1. Koristiti isti zaslon, rezoluciju, zoom, preglednik i ulazni uređaj za svih 12
   ispitanika. Preporuka je stolni prikaz barem 1366 × 768 pri 100% zoomu. Promjena
   responsive rasporeda između ispitanika bila bi dodatna nekontrolirana varijabla.
2. S kolegom proći sva tri skupa zadataka i potvrditi razumljivost hrvatskih uputa,
   sličnu težinu te prikladnost granica 30/180 s. Automatizirani prolazak to ne može
   potvrditi. Provjeriti da moderator objašnjava simulirani datum 11. 1. 2027.
3. Pregledati informirani pristanak i istraživački postupak prema pravilima kolegija.
   Aplikacija nije zamjena za cjelovit dokument pristanka i dogovor s ispitanikom.
4. Odlučiti hoće li se balansirati J/S redoslijed. Prijedlog je u protokolu;
   promjena nije uključena. Odluku donijeti prije prikupljanja.
5. Na stvarnim uređajima provjeriti rad tipkovnicom, fokus obrasca, date/select
   kontrole i čitljivost trajno vidljivih uputa. Provjeriti i ponašanje nakon
   promjene zooma, bez promjene uvjeta usred istraživanja.
6. Probno zaustaviti mrežu/poslužitelj, obnoviti vezu, provjeriti nestanak upozorenja
   i jedinstven broj redaka. Zatvaranje preglednika tijekom aktivnog mjerenja nije
   pauza: obnovljeni pokušaj označava se nevaljanim za glavnu analizu.
7. Provjeriti stvarni produkcijski `npm start` i otvaranje SUS-a na svim uređajima;
   kada preglednik blokira popup, postoji izravna poveznica na upitnik.
8. U Jamovi ručno uvesti poslužiteljski long/wide CSV, provjeriti numeričke tipove,
   prazna polja, hrvatske znakove i izbor šest mjera/triju SUS rezultata.
   Jamovi nije pokrenut tijekom ove provjere.
9. Unaprijed dogovoriti tretman timeouta, neuspjeha i nevaljanih/ponovljenih pokušaja.
   Ne miješati stare protokole ni probne podatke s novim istraživačkim podacima.
10. Nakon stvarne sesije potvrditi 6 zadataka, 3 SUS odgovora i rangiranje na
    poslužitelju te napraviti sigurnosnu kopiju cijelog stvarnog direktorija baze.

Izvorni prikaz tjedne statistike temelji se na oznaci izvršeno i roku unutar
simuliranog tjedna, a ne zasebnom stvarnom vremenu izvršavanja zadatka. To je
dovoljno za unaprijed pripremljeni eksperiment; nije longitudinalna statistika.
Završne sličice prikazuju shemu odabranih widgeta, ne snimke stvarnih zaslona.
