# Day Planner — protokol verzije 2

## Dizajn i usporedivost

Zadržano je 12 ispitanika, tri sučelja (F, C, A), dvije složenosti (J, S) i šest
permutacija redoslijeda sučelja, svaka za dva ispitanika. Postojeća dodjela M1–M3
određuje skup zadataka neovisno o odabiru widgeta. Zadaci se ne prilagođavaju
widgetima. Sve varijante dijele navigaciju, komponente i osnovne mogućnosti.

Tijekom upoznavanja sve varijante imaju iste osnovne Dashboard kartice bez dodatnih
widgeta. Tijekom mjerenja svaka ima točno dva dodatna widgeta:

- F: kalendar i statistika.
- C: dva widgeta koja odabere ispitanik.
- A: dva widgeta s najvećim brojem različitih smislenih radnji.

U aplikaciji se koristi simulirani radni datum **11. siječnja 2027.** i tjedan
11.–17. siječnja. Datum nije vezan uz stvarni dan istraživanja. Svaki skup ima
15 početnih zadataka, tri obveze na ciljanom datumu te dvije današnje obveze, od
kojih je jedna izvršena. Skupovi zadržavaju različite nazive, ciljane datume i
4/5/6 izvršenih obveza. To smanjuje pamćenje identičnog odgovora, ali usporedivu
težinu ipak treba potvrditi pilot-testom.

Svaki mjereni zadatak počinje na Dashboardu s novom kopijom svog početnog skupa,
zadanim filtrima, današnjim datumom i zatvorenim obrascem. Promjene iz upoznavanja
ili prethodnog mjerenja ne prenose se dalje. Prije početka prikazuju se upute;
podaci su skriveni, a navigacija i radnje zaključane i za tipkovnicu.

## Upoznavanje i adaptacija

Osam aktivnosti obuhvaća pregled 12. siječnja, označavanje ciljane obveze kao
izvršene, pregled detalja njezina roka, pregled ciljanog datuma, izvršavanje
„Vježbati prezentaciju”, otvaranje popisa izvršenih zadataka u statistici, pregled
današnjeg datuma te izvršavanje „Rezervirati termin”. Ispitanik vidi cilj i napredak,
a može odabrati bilo koji prikaz koji omogućava traženu radnju.

Broje se sljedeće smislene radnje tijekom upoznavanja, u svim varijantama:

| Funkcionalnost | Jedinica korištenja |
| --- | --- |
| Kalendar | Prvi odabir pojedinog datuma i prikaz njegovih obveza |
| Visoki prioritet | Prvo označavanje pojedinog zadatka visokog prioriteta kao izvršenog |
| Rokovi | Prvo otvaranje detalja pojedinog postojećeg zadatka, gdje je prikazan rok |
| Statistika | Prvo otvaranje popisa izvršenih zadataka tog tjedna |

Ponavljanje iste kombinacije funkcionalnosti i stavke ne povećava rezultat.
Otvaranje navigacijske stavke samo po sebi ne utječe na adaptaciju. Otvaranje
detalja zadatka iz bilo kojeg prikaza računa se jednako; put nije uvjet.

Odabir se sortira silazno prema broju radnji. Kod jednakog broja koristi se stalan
redoslijed: kalendar, visoki prioritet, rokovi, statistika. Raspored se utvrđuje
nakon upoznavanja i ostaje nepromijenjen u oba mjerena zadatka.

**Ograničenje interpretacije:** propisani scenarij obično daje rezultate 3, 3, 1, 1
i odabir kalendara te visokog prioriteta. Dodatne različite radnje mogu promijeniti
taj rezultat. Istraživanje stoga ispituje adaptaciju na kontrolirani kratkoročni
obrazac korištenja, a ne naučene dugoročne individualne navike. Ne treba zaključivati
da je algoritam personaliziran kroz stvarno višednevno korištenje.

## Mjerenje i kriteriji

Vrijeme počinje aktivacijom gumba „Započni zadatak”, uz `performance.now()`.
Jednostavni zadatak traje najviše 30 s, složeni najviše 180 s. Jednostavni završava
odmah kada je točno ciljani početni zadatak označen izvršenim. Nema umjetne odgode.
Provjera vremenskog ograničenja provodi se i prije radnji, tako da zakašnjela radnja
ne može biti uspjeh čak i ako je interval timera kasnio. Rezultat se finalizira
samo jednom; naknadni callbackovi ga ne prepisuju.

Složeni zadatak završava potvrdom odgovora samo ako vrijedi sve sljedeće:

1. Ciljani datum pregledan je tijekom tog mjerenja, u kalendaru ili widgetu.
2. Izvorna ciljna obveza i dalje postoji s rokom 18. siječnja i nepromijenjenim
   nazivom, kategorijom Faks, visokim prioritetom te statusom neizvršeno.
3. Postoji točno jedan traženi novi zadatak, s ispravnim nazivom, kategorijom,
   prioritetom, datumom i statusom neizvršeno.
4. Odgovor o izvršenim obvezama odgovara početnom tjednom broju.
5. Ostale obveze ostale su nepromijenjene i nema dodatnih zadataka.

Provjerava se konačno stanje, ne zastavice da se neka radnja ranije dogodila.
Brisanje dodanog zadatka ili vraćanje ciljanog roka poništava ispunjen kriterij.

**Klik** je DOM `click` događaj na gumbu, inputu, selectu, textareau ili poveznici
dok traje mjerenje. Uključuje aktivaciju gumba tipkovnicom ako preglednik generira
`click`, kao i završni klik koji ostvaruje uspjeh. Ne broje se početni gumb,
pozadina/tekst, scroll, pojedini pritisci tipki ni zatvaranje pomoćne obavijesti.
Programatsko fokusiranje obrasca nije klik. Izbor native opcija u selectu ovisi o
pregledniku; svi ispitanici trebaju koristiti isti preglednik i ulazni uređaj.
To je mjera aktivacija kontrola, ne fizičkih pritisaka miša u cijelom OS-u.

**Pogreška** je jedna konkretna neispravna radnja: pogrešno označavanje zadatka,
spremanje netočnih parametara, brisanje početne/tražene obveze ili neispravna
potvrda složenog zadatka. Jedna potvrda bilježi najviše jednu pogrešku, ne zasebnu
za svaki neispunjeni uvjet. Navigacija i pregled bilo kojeg prikaza nisu pogreška.
Spremanje bez promjene i vraćanje izvornih podataka nakon pogreške ne dodaju novu
pogrešku. Brisanje pogrešno dodanog viška također je korektivna radnja.
Ponovni netočan pokušaj nakon prethodnog pokušaja jest nova pogreška.

Neispravni podaci ostaju vidljivi i mogu se ispraviti. Obavezna polja obrasca imaju
HTML validaciju; blokiran prazni unos ne sprema se i ne predstavlja semantičku
pogrešku u ovoj mjeri. Povratna poruka ne otkriva vrijeme ni broj pogrešaka.

`vrijeme_s` sadrži stvarno vrijeme uspjeha ili granicu pri timeoutu. `isteklo=1`
razlikuje cenzurirano mjerenje; `stvarno_trajanje_s` bilježi i stvarni interval do
obrade timera. Timeout ne smije se analizirati kao običan uspješan zadatak od
30/180 s. Pravilo obrade neuspjeha unaprijed odrediti u planu analize.

Sakrivanje kartice tijekom mjerenja bilježi prekid i označava mjerenje nevaljanim.
Timer se ne pauzira. Pri obnovi sesije započeti zadatak bez konačnog rezultata
ponavlja se od početnog stanja, a nastavak se označava nevaljanim za glavnu analizu
(`ponovljeno_nakon_prekida`), jer prethodno izlaganje zadatku mijenja uvjete.
Ne rekonstruira se izgubljeno vrijeme. Konačnu odluku o isključenju donosi voditelj.

## SUS, rangiranje i nastavak

Sačuvano je svih 10 SUS tvrdnji i bodovanje: neparne tvrdnje odgovor − 1, parne
5 − odgovor, ukupno × 2,5. Krajevi ljestvice su opisani. SUS se sprema jednom nakon
oba zadatka pojedinog sučelja, uz šifru, sučelje, poziciju i skup. Bodovi se ne
prikazuju ispitaniku. Ponavljanje neuspjelog slanja zadržava isti sadržaj i vrijeme
zapisa; već spremljen upitnik može se prepoznati nakon ponovnog otvaranja.

Rangiranje sadrži sučelje na prvom, drugom i trećem mjestu. Pri izvozu se ta lista
pretvara u rang svakog sučelja. Primjer: redoslijed FCA i izbor 2,3,1 daju C=1,
A=2, F=3. Poslužitelj zahtijeva šest mjerenja, tri SUS odgovora i tri različita
ranga prije spremanja.

Obnova prvo sinkronizira lokalni red, potom učitava poslužiteljske podatke. Obnavlja
se prvi nedovršen uvjet, sa spremljenim widgetima i brojevima korištenja. Prekinuto
upoznavanje bez konačnog odabira ponavlja se. Konačni rezultati su nepromjenjivi:
identično ponovno slanje prihvaća se, drukčiji rezultat za isti ključ odbija se.
Nedovršena mjerenja starog protokola ne nastavljaju se protokolom 2; dovršiti ih
izvornom verzijom aplikacije. Izvoz starih rezultata i završno rangiranje dovršene
stare sesije ostaju podržani.

## Podaci i kompatibilnost

Postojeći stupci i datoteke sačuvani su. Nove kolone dodaju se na kraj:

| Datoteka | Novi stupci |
| --- | --- |
| `zadaci_long.csv` | `protokol`, `koristenje` (JSON četiri broja), `stvarno_trajanje_s` |
| `sus_odgovori.csv` | `protokol` |
| `sudionici_wide.csv`, `participants/Pxx.csv` | `isteklo_F_J`…`isteklo_A_S`, `valjano_F_J`…`valjano_A_S`, `protokol_F/C/A` |

U `dogadaji.csv` događaj `widget_odabir` u polju `element` sadrži JSON s izborom,
brojevima korištenja i protokolom. Događaji korištenja, pregleda datuma, mutacija,
starta, kraja i prekida omogućuju provjeru tijeka. Samo semantički događaj neispravne
radnje ima `pogreska=1`; zasebni klik za istu radnju nema tu oznaku.

Prazan `protokol` znači stariji zapis, ne verziju 2. Stari zapisi ne dobivaju
izmišljene vrijednosti novih stupaca. Wide format zadržava prazna nedovršena polja.
Za Jamovi koristiti poslužiteljski CSV; metapodatak `koristenje` može se ignorirati
u glavnoj numeričkoj analizi. Lokalne CSV kopije sadrže samo podatke tog preglednika.
SUS prosjek popunjava se tek kada postoje sva tri rezultata.

Za probni rad koristiti zaseban `DAYPLANNER_DATA_DIR` i port preglednika; samo
druga šifra Pxx na stvarnom poslužitelju nije razdvajanje probnih i stvarnih podataka.
Lažni `PROBNO_sudionici_wide_12.csv` namijenjen je samo vježbi analize.

## Prijedlog balansiranja složenosti — nije primijenjen

Trenutno je zadržan izvorni redoslijed J → S unutar svakog sučelja. Time je
složenost djelomično povezana s redoslijedom i učenjem; to navesti kao ograničenje.

Prijedlog za potvrdu prije prikupljanja podataka: za dva ispitanika sa svakom od
šest permutacija sučelja jednom dodijeliti J → S, drugom S → J, jednako kroz sva
tri sučelja. Time svako sučelje ima šest ispitanika po redoslijedu složenosti.
To zahtijeva verziju protokola, novu pohranjenu dodjelu složenosti i izmjenu obnove
sesije. Ne uključivati usred prikupljanja niti mijenjati postojeće dodjele bez
izričite potvrde voditelja. Ova nadogradnja to balansiranje ne uključuje.
