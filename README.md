# Velocity Rush 3D 🌆✈️⚓

Kein Rennen mehr – eine große, begehbare und befahrbare 3D-Welt im Browser
(Three.js, kostenlos):

- **Stadt** mit Straßen, Häusern, Geschäften, Bäumen, Lampen und fahrenden Autos
- **Marktplatz** mit Brunnen, Marktständen, Bänken, Fahnen und Rathaus mit Uhrturm
- **Palast** mit Säulenfront, Kuppel, Treppe, Statuen und Garten
- **Mein Haus, größer mit 2 Stockwerken** zum Reingehen: Erdgeschoss mit
  Wohnzimmer (Sofa, Decken, Kissen, TV mit Fernbedienung, Taste T), Kamin,
  Bücherregal, Küche, Esstisch, Schlafzimmer und Bad; Treppe links hoch ins
  Obergeschoss mit 2. Schlafzimmer, Spielzimmer, Bad 2 und Balkon
- **Luxus-Garage direkt neben dem Haus** (Steinweg dazwischen, Seiteneingang)
  mit 6 Renn-/Luxusautos zum Einsteigen und Fahren
- **Seehafen** am Meer mit Bergen, Containerschiffen, Schlepper, Segelbooten,
  zwei Kränen, Containerstapeln, Lagerhäusern, Pier, Möwen und Leuchtturm
  mit drehendem Lichtstrahl – **Boot fahren**: am Pier mit E einsteigen,
  WASD fahren, C Steuerstand-Kamera, X am Pier aussteigen
- **Geld & Shop**: Geld verdienen mit Aufgaben (Orte besuchen, Auto/Boot/
  Flugzeug fahren, Münzen sammeln, TV benutzen) und goldenen Münzen;
  im Shop (B) Autos, Möbel, Kleidung und Extras kaufen – wird im Browser
  gespeichert (localStorage)
- **Bürgersteig + Bordstein** an allen Straßen, Zebrastreifen an Kreuzungen
- **1.-Person-Ansicht** zu Fuß mit Taste V (Maus ziehen = umsehen)
- **Flughafen** mit Terminal, Tower, Hangars, Startbahn und vielen Flugzeugen
  (Propellerflugzeuge, Verkehrsflugzeuge, Jets) – alle fliegbar, mit
  Cockpit-Ansicht, Instrumenten, Steuerhorn und Fahrwerk (G)

## Lokal starten
```bash
npm start
# http://localhost:3000
```

## Auf Render (kostenlos)
1. Neues **Web Service** aus diesem Repo erstellen.
2. Build Command: `npm install` (keine Abhängigkeiten nötig)
3. Start Command: `npm start`
4. Kostenlosen Plan wählen. Der Port kommt aus `process.env.PORT`.

## Steuerung
- Zu Fuß: WASD laufen, Shift rennen, Leertaste springen, Maus ziehen = umsehen
- Einsteigen: E · Aussteigen: X · Kamera/Cockpit: C · TV-Fernbedienung: T
- 1.-Person-Ansicht: V · Shop: B · Boot: W/S Gas, A/D lenken
- Auto: W/S Gas/Bremse, A/D lenken, Leertaste Handbremse
- Flugzeug: W/S Schub, A/D rollen, Pfeil hoch/runter Nase, G Fahrwerk
- Handy: Touch-Knöpfe + Menü mit Schnellreise

## Ehrlich
Alles ist prozedural aus 3D-Formen und eigenen Texturen gebaut (keine echten
Marken, keine fremden Bilder oder Modelle). Die Welt ist detailliert, aber
nicht fotorealistisch wie ein Spiel mit gekauften 3D-Modellen.

## PC im Haus & Look ändern
- Am Schreibtisch im Schlafzimmer (oder oben im Spielzimmer) mit **E/P** den PC benutzen, oder Menü-Knopf „💻 PC im Haus“.
- Beim ersten Mal eigenes Passwort setzen (wird nur als Hash lokal gespeichert), danach Anmelden wie an einem echten PC: Desktop mit Icons, Taskleiste, Uhr, Einstellungen (Passwort ändern/sperren).
- **🧱 BlockWelt**: eigenes Block-Spiel – Blöcke setzen/abbauen (Klick/Rechtsklick), Figur läuft und springt, Welt wird gespeichert.
- **🏃 Obby**: 3 Parcours-Level mit Lava, Checkpoints und Ziel-Fahne (+50 € pro Level).
- **🧑 Look ändern (L)**: Haut, Haarfarbe, Frisur/Kappe, Shirt, Hose, Schuhe – mit Vorschau, Zufalls-Look, gespeichert, sofort an der 3D-Figur und in den PC-Spielen sichtbar.

## Profile, Anleitung, Palast innen, Polizei (neu)
- **👤 Profile** (Startbildschirm + Menü): Registrieren/Anmelden mit Name + Passwort
  (nur Hash lokal gespeichert). Jedes Profil hat eigenes Geld, Autos, Möbel,
  Kleidung, Look, Aufgaben, PC-Passwort und BlockWelt. Alter Spielstand = „Gast“.
- **👑 slingshot_bwai** ist das Standard-Profil und hat schon alles:
  99.999 €, alle 15 Shop-Sachen (Autos, Möbel, Outfits, Extras), alle Aufgaben
  geschafft, Gold-Outfit/Look. Das Profil hat ein von Vincent gewähltes
  Passwort (nur als Hash im Code); ohne Anmeldung startet die Welt nicht.
- **❓ Anleitung (H)**: große Hilfe im Spiel (Start, Laufen, Orte, Fahrzeuge,
  Haus, Geld/Shop, Polizei, Profile) – auch vom Startbildschirm.
- **🏰 Palast innen begehbar**: große Tür offen, Thronsaal mit Thron, rotem
  Teppich, Kronleuchtern und Wachen; Bankettsaal mit langer Tafel;
  Königszimmer mit Baldachin-Bett; Bibliothek (linker Flügel) und
  Schatzkammer mit Goldhaufen, Truhen und Krone (rechter Flügel).
  Neue Aufgabe: „Gehe in den Palast rein“ (+150 €).
- **🏠 2. Stock schöner**: Flur-Läufer, Treppen-Teppich + Bilder, Deckenlampen,
  Schlafzimmer mit Teppich/Nachttischlampen, Spielzimmer mit Sitzsäcken,
  Schach-Tisch, Arcade-Automat und Postern, Bad mit Handtüchern,
  Balkon mit Tisch, Stühlen, Sonnenschirm und Blumenkasten.
- **🚨 Auto klauen + Polizei (gewaltfrei)**: Fremde/geparkte/Stadt-Autos mit
  **E klauen** → 2 Sterne ⭐, Polizeiautos mit Blaulicht + Sirene verfolgen dich,
  Sterne steigen bis 5. Entkommen: weit weg + verstecken, Sterne sinken.
  Verhaftet: Polizei nah (bis 16 m) und du langsam/stehend – auch langsam
  weiterfahren zählt, roter Verhaftungs-Balken im HUD füllt sich in ~1 s.
  Eigene Garage-/Shop-Autos geben keine Sterne und sind immer erlaubt.

## Billard, Baden, Familie, Türen (neu)
- **🎱 Billard spielen**: Tisch im Billardzimmer (2. Stock), mit **E** starten.
  **A/D** zielen (Ziel-Linie + Queue), **W/S** Kraft, **Leertaste/E** stoßen,
  **R** neu aufbauen, **X** aufhören. Echte Kugel-Physik mit Banden, Stößen
  und 6 Taschen; jede versenkte Kugel +20 €, alle 10 +100 € Bonus.
- **🏊 Baden gehen**: Schwimmbad am Seehafen (Schnellreise 🏊, Becken mit
  Bahnen, Leiter, Sprungbrett, Rutsche, Liegen), Strand/Meer, Badewannen
  im Haus und Whirlpool auf dem Balkon. **E** ins Wasser, **WASD** schwimmen,
  **Shift** schneller, **Leertaste** tauchen, **X** raus. Spritz-Ringe + Schwimm-Pose.
- **👨‍👩‍👧‍👦 Familie**: Mama, Papa, Schwester und Bruder wohnen im Haus, laufen
  herum und haben Namensschilder + Sprechblasen. **E** = reden (mit Herzen ❤️),
  **F** = sie folgen dir überallhin (auch ins Wasser, öffnen Türen), nochmal
  **F** = sie bleiben zu Hause.
- **🚪 Türen mit Q**: Alle Haustüren öffnen/schließen (Haustür, Schlafzimmer,
  Bad, oben Schlafzimmer/Bad 2/Billardzimmer/Gästezimmer, Balkontür,
  Garagen-Tür). Geschlossene Türen blockieren wirklich.
- **🏠 2. Stock in Zimmer unterteilt**: Wände + Türen für Spielzimmer,
  Billardzimmer, Gästezimmer (mit Bett/Schreibtisch), Schlafzimmer, Bad 2
  und Flur an der Treppe, mit Zimmer-Schildern.

## Gefängnis, Handschellen, Ausbruch (neu)
- **🔒 Gefängnis** westlich der Stadt (Schnellreise 🔒, Straße z=-60): hohe
  Mauern mit Wachtürmen, großes Gitter-Tor, Hof mit Sportplatz und Bänken,
  Zellenblock mit **4 Zellen** (Gitter, Bett mit Decke, WC, Waschbecken,
  Tisch, Fenster mit Gitter), Mitgefangene Ben und Max, Wächter-Büro.
- **🚔 Verhaftung**: Erwischt dich die Polizei, legt der Polizist dir
  **Handschellen** an (sichtbar an den Händen), du sitzt auf der **Rückbank**
  im Polizeiauto (Polizist fährt vorne, **C** = Rückbank-Ansicht, Blaulicht
  + Sirene) und fährst über die Straßen zum Gefängnis. Dort bringt er dich
  durchs Tor in **Zelle 2 – lebenslang!** (HUD-Anzeige 🔒 LEBENSLANG).
  Schnellreise/PC/Billard/Schwimmen/Familie gehen als Gefangener nicht.
- **🛏️ Zellenbett**: Mit **E** ins Bett legen und wieder aufstehen.
- **🔑 Ausbruch**: Der **Wächter** patrouilliert im Korridor, Schlüssel
  sichtbar am Gürtel. Stell dich ans Gitter, warte, bis er an deiner Zelle
  steht und wegschaut, und nimm den Schlüssel mit **E**. Dann Zellentür,
  Korridortür und Gefängnis-Tor mit **E** aufschließen und rauslaufen.
  Sieht der Wächter dich draußen, jagt er dich – erwischt er dich, geht es
  zurück in die Zelle und der Schlüssel ist weg. Draußen vor dem Tor:
  Handschellen ab, frei! Neue Aufgabe „Brich aus dem Gefängnis aus“ (+250 €).

## Gefängnis realistischer (neu)
- **Stacheldraht** (Spiralen + Spanndrähte) auf allen Mauern, Maschendraht-Zaun,
  Warnschilder, **11 Kameras** mit blinkendem rotem Licht, die sich drehen,
  **4 Wachtürme** mit Turmwachen, Geländer und drehenden Suchscheinwerfern.
- **Viele Wachen**: Haupt-Wächter mit Schlüssel im Korridor plus Hofwache
  (Patrouille), Kantinen-, Dusch-, Besuchs- und Torwache, Eingangskontrolle
  mit Metalldetektor und Wachhäuschen.
- **Zellen-Details**: Etagenbett mit Leiter, Regal mit Büchern, Foto, Spiegel,
  Handtuch, Eimer, Schuhe, orange Kleidung, Essenklappe, Zellennummer,
  Lüftung und Rohre. Korridor mit Uhr, Regeln, Zählappell-Linie und Lautsprecher.
- **🍽️ Kantine** (Westbau): Ausgabetheke mit Essen, Koch, Tische mit Tabletts,
  Gefangene beim Essen – mit **E** essen (Aufgabe +60 €).
- **🚿 Duschen** (Westbau): 6 Duschen mit Wasser und Dampf, Bänke, Spinde,
  Handtücher – mit **E** duschen (Aufgabe +60 €).
- **👨‍👩‍👧 Besuchsraum** (Ostbau): 4 Kabinen mit Glas-Trennwand und Telefonen,
  Mama, Papa, Schwester und Oma zu Besuch, Wartebereich, Schließfächer und
  Kontrolle – mit **E** durchs Glas reden (Aufgabe +80 €).
- **Hof**: Laufbahn, Klimmzugstange, Hanteln, Fußballtor, Tribüne, Gartenbeete,
  Werkzeugschuppen, Wäscheleine und Gefangene beim Hofgang.

## Zeitlimit, größeres Gefängnis, Basketball (neu)
- **⏱️ Zeitlimit 30 Minuten pro Tag**: Oben im HUD steht die übrige Spielzeit.
  Nach 30 Minuten kommt ein Code-Fenster; mit dem richtigen Code (nur als
  Hash im Code, nie Klartext) geht es den Rest vom Tag weiter. Neuer Tag =
  wieder 30 Minuten. Spielzeit wird im Browser gespeichert (localStorage),
  Pause im Hintergrund-Tab zählt nicht.
- **🏠 Alle Häuser größer**: Stadt-Häuser, Geschäfte und Rathaus ca. 35 %
  breiter/tiefer und 30 % höher, Hafen-Häuser größer, eigenes Haus mit
  höherem Dach + Gauben.
- **🔒 Gefängnis größer**: Neuer großer Süd-Hof (z −36..24) mit höheren
  Mauern, Stacheldraht, Wachtürmen, Zellenblock B, Sport/Werkstatt,
  Laufbahn, Ess-Tischen und **Basketball-Platz** – Gefängnis mehr als
  doppelt so tief wie vorher.
- **⏳ 10 Minuten kein Ausbruch**: Nach der Verhaftung läuft ein Countdown
  im HUD; Schlüssel nehmen geht erst danach. In der Zeit am Zellengitter
  **E = Hofgang**: 🍽️ in Kantine/im Hof essen (hinsetzen, mit Inhaftierten)
  und 🏀 **Basketball** mit Ben, Max, Tom und Ali spielen (E am Platz,
  WASD laufen, E/Leertaste werfen wenn der Ziel-Balken in der Mitte ist,
  90-Sekunden-Spiel, Korb = +2 Punkte/+10 €, Sieg = +100 €, X aufhören).
  E an der Korridortür = zurück in die Zelle für die Schlüssel-Chance.
- **👮 Wächter verfolgt beim Hofgang nicht**: Hofgang, Essen und Basketball
  sind erlaubt – Haupt-Wächter und Hof-/Kantinenwachen bleiben dann stehen
  und schauen nur zu. Gejagt wird nur bei Ausbruch (Schlüssel in der Zelle
  am Gitter geklaut und draußen gesehen). Ein E beim Hofgang in Wächter-Nähe
  klaut auch nicht mehr versehentlich den Schlüssel.
- **🚨 Hochsicherheit nach mehr als 10 Versuchen (gewaltfrei)**: Jeder
  Schlüssel-Klau zählt als Ausbruch-Versuch in diesem Gefängnis-Besuch,
  Zähler oben im Gefängnis-HUD („Versuche X/10“, Warnung bei 10 und beim
  11. Versuch). Scheitert der 11. Versuch (Wächter erwischt dich), gibt es
  eine schwere Strafe **ohne Gewalt**: **Hochsicherheits-Zelle**
  (Extra-Gitter vor Zelle 2, rote Warnlichter, Schild, Fußfessel),
  **1000 € Geldstrafe** (nie unter 0 €) und **20 Minuten** kein Ausbruch
  statt 10. Hofgang, Essen und Basketball bleiben erlaubt und der Wächter
  verfolgt dabei nicht. Jeder weitere gescheiterte Versuch: erneut
  Geldstrafe + 20 Minuten. Neuer Gefängnis-Besuch = Zähler wieder 0/10.

## Tennisplatz in der Stadt
- **🎾 Tennisplatz** im Südwesten der Stadt (Schnellreise 🎾 Tennisplatz,
  Stadtblock x −110..−70, z 76..104 statt Haus): blauer Hartplatz mit
  grünem Spielfeld, allen Linien, Netz, Zaun mit Eingang im Süden,
  Schiedsrichter-Stuhl, Bänken, Flutlicht, Fans und Ballkorb.
  (Die frühere Wand der besten Spieler wurde entfernt.)
- **Spielbar gegen den Tennis-Bot**: Am Eingang/innen **E** = Spiel starten.
  Der Tennis-Bot schlägt auf, **WASD** laufen (Shift = schnell),
  **E/Leertaste** schlagen, wenn der Ball nah ist (nah dran = starker
  Eckball). Jeder eigene Punkt +10 €, erster mit **5 Punkten** gewinnt,
  Sieg +100 €. **X** = aufhören. Aufgabe „Gewinne einen Punkt gegen den
  Tennis-Bot“ (+80 €).

## Multiplayer & Sprechen mit L (2026-12-26, Cache `20261226b`)
- **🌐 Das ganze Spiel ist Multiplayer**: Alle, die die Seite offen haben,
  sind in derselben Welt und **sehen sich gegenseitig** – als Figuren mit
  Namensschild und eigenem Look, im Auto/Flugzeug/Boot als Fahrzeug.
  Oben im HUD steht die **Online-Zahl**. Verbindung über den eigenen
  Node-Server (`/ws`, WebSocket ohne Pakete, Render Free), Position/Modus/
  Fahrzeug werden 10×/s synchronisiert, andere Spieler werden weich
  interpoliert (Lauf-Animation, Schwimm-Pose, Schnellreise-Sprung).
- **💬 Taste L** (oder 💬-Knopf im Menü / Touch-Knopf) öffnet den Chat:
  Nachricht schreiben, Enter = senden. Nachrichten erscheinen im Chat
  und als **Sprechblase über der Figur**. Look ändern ist jetzt **O**.
- **🎤 Voice-Chat**: Knopf im Chat drücken + Mikrofon erlauben, dann
  wirklich miteinander sprechen (WebRTC, STUN kostenlos). Nur wer den
  Knopf drückt, ist zu hören; 🎤 am Namensschild zeigt, wer spricht.
- Server-Schutz: max. 50 Spieler, Namens-/Textlängen, Chat-Rate-Limit,
  einfache Wortfilterung, Positions-Clamping, tote Verbindungen werden
  aufgeräumt. `GET /health` zeigt Spielerzahl.

## Tablet-Optimierung (2026-12-26, Cache `20261226a`)
- Touch-Layout jetzt für alle Touch-Geräte bis 1400px (vorher nur ≤820px,
  Tablets im Querformat bekamen Desktop-Layout ohne Touch-Knöpfe).
- Große Knöpfe: links Steuerkreuz ▲▼◀▶, rechts E (84px), ⤒ Springen/Werfen/
  Schlagen, 🏃 Rennen, 🚪 Q Tür, 🎥 C Kamera, X Aussteigen; im Flugzeug
  zusätzlich Nase ▲▼ + G Fahrwerk. 1 Finger ziehen = umsehen, 2 Finger = Pinch-Zoom.
- Layout quer/hoch getrennt (Hochformat: Logo aus, größeres Sichtfeld FOV 72,
  Knöpfe 72–92px), Safe-Area-Abstände, Menü als Drawer (☰), Schnellreise
  schließt das Menü, Nachricht/Prompt mittig über den Knöpfen, Startkarte scrollt.
- Performance: PixelRatio-Cap 1.5 (große Displays 1.35) statt 2, Schatten
  1024 statt 2048, Anisotropie 2, HUD/Minimap nur 10×/s, adaptive Auflösung
  (senkt PixelRatio bei Ruckeln bis 1.0, hebt sie bei flüssigem Lauf wieder an).

## Mehrere Städte, Karte & Realismus (2026-12-26, Cache `20261226c`)
- **🏙️ 4 Städte in einer Welt**: 🌆 Hauptstadt (0,0; Palast/Flughafen/
  Seehafen/Gefängnis), ⛰️ Bergstadt (−560,−430), ☀️ Sonnenstadt
  (640,−430), 🚢 Hafenstadt (660,360). Jede neue Stadt: Straßennetz,
  Marktplatz mit Brunnen + Ständen, Geschäfte, Park mit Teich,
  Stadtschilder, Lampen, Bäume, geparkte Autos (klauen geht).
  Autobahnen verbinden alle Städte (hinfahren/hinfliegen geht auch).
- **🗺️ Karte**: **Minimap oben rechts anklicken** oder Taste **M** →
  große Karte mit allen Städten. **Stadt anklicken** = zum Marktplatz
  reisen, **🏠 anklicken** = zum eigenen Haus in dieser Stadt.
  Auch Buttons im Menü (🏙️ Städte & Karte) und unter der Karte.
  Im Gefängnis/auf der Rückbank ist Reisen verboten.
- **👑 slingshot_bwai hat in JEDER Stadt ein Haus**: Hauptstadt wie
  bisher (großes 2-stöckiges Haus), in Berg-/Sonnen-/Hafenstadt je ein
  begehbares Haus mit goldenem Dach, „👑 slingshot_bwai“-Schild, offener
  Tür, Sofa/TV/Bett/Tisch/Küche, Garten und Weg zur Straße
  (Südost-Block, Haus-Marker 🏠 auf der Karte). Aufgaben +150 € je Stadt.
- **🌐 Multiplayer unverändert**: alle Städte dieselbe Welt, Position
  wird laufend gesendet (Server-Clamping ±900 deckt alle Städte ab),
  L = Chat/Voice überall.
- **🎨 Realistischer (prozedural, kostenlos)**: ACES-Film-Tonemapping,
  Himmel-Farbverlauf + Sonnenscheibe, Umgebungs-Reflexionen
  (Sky-CubeMap) auf Auto-Klarlack/Glas/Wasser, schärfere weiche
  Schatten (engerer Schattenbereich folgt dem Spieler, Bias gegen
  Flackern), Texturen in doppelter Auflösung mit Feinkorn +
  Anisotropie, feinere Kachelung, Fensterrahmen, Dachkanten,
  Fallrohre, Klima-Geräte, Balkone, Fensterläden, Bäume mit Ästen und
  Blattwerk-Varianten, tausende Grasbüschel + Blumen (InstancedMesh).
  Tablet-Performance bleibt: adaptive Auflösung + Touch-Layout wie gehabt.
