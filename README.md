# Velocity Rush 3D 🏎️

Rennspiel im Browser (Three.js, kostenlos): luxuriöse Garage mit Straße zur
breiten Rennstrecke (28 m), 8 frei erfundene Renn- und Luxusautos.
Standardstart als Fahrer mit Innenkamera: Countdown 3-2-1-„Los!“ abwarten,
dann selbst durch das automatische Garagentor über die beschilderte Straße
zur Rennstrecke fahren. Auch Beifahrer/hinten mit Chauffeur,
Innen-/Rückbank-/Außenkamera, Gegnerautos, Rundenzeiten, Minimap,
Touch-Steuerung.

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
- Laufen / Fahren: WASD oder Pfeiltasten
- Einsteigen: E · Aussteigen: X · Kamera: C · Reset auf Strecke: R
- Bremse: Leertaste · Boost: Shift
- Handy: Touch-Knöpfe + Menü-Knopf

## Ehrlich
Alle Autos sind prozedural aus 3D-Formen gebaut (keine echten Auto-Modelle
oder Marken, keine fremden Bilder). Sie sehen detailliert aus, sind aber
keine fotorealistischen Originalmodelle – dafür bräuchte man gekaufte/
lizenzierte 3D-Dateien.
