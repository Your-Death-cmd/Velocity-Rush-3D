# Velocity Rush 3D 🌆✈️⚓

Kein Rennen mehr – eine große, begehbare und befahrbare 3D-Welt im Browser
(Three.js, kostenlos):

- **Stadt** mit Straßen, Häusern, Geschäften, Bäumen, Lampen und fahrenden Autos
- **Marktplatz** mit Brunnen, Marktständen, Bänken, Fahnen und Rathaus mit Uhrturm
- **Palast** mit Säulenfront, Kuppel, Treppe, Statuen und Garten
- **Mein Haus** zum Reingehen: Wohnzimmer mit Sofa, Decken und Kissen, TV mit
  Fernbedienung (Power, 6 Programme, Lautstärke, Stumm; Taste T), Kamin,
  Bücherregal, Küche, Esstisch, Schlafzimmer mit Bett, gemusterter Decke und
  Kissen, Schreibtisch mit PC und Badezimmer
- **Luxus-Garage direkt neben dem Haus** (Steinweg dazwischen, Seiteneingang)
  mit 6 Renn-/Luxusautos zum Einsteigen und Fahren
- **Seehafen** am Meer mit Bergen, Containerschiffen, Schlepper, Segelbooten,
  zwei Kränen, Containerstapeln, Lagerhäusern, Pier, Möwen und Leuchtturm
  mit drehendem Lichtstrahl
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
- Auto: W/S Gas/Bremse, A/D lenken, Leertaste Handbremse
- Flugzeug: W/S Schub, A/D rollen, Pfeil hoch/runter Nase, G Fahrwerk
- Handy: Touch-Knöpfe + Menü mit Schnellreise

## Ehrlich
Alles ist prozedural aus 3D-Formen und eigenen Texturen gebaut (keine echten
Marken, keine fremden Bilder oder Modelle). Die Welt ist detailliert, aber
nicht fotorealistisch wie ein Spiel mit gekauften 3D-Modellen.
