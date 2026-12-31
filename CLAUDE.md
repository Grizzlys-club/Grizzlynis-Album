# Grizzlys Stickeralbum: Anleitung für Claude

Antworte immer auf **Deutsch**. Der Besitzer schreibt schnell und mit Tippfehlern: Sinn erfassen, nicht nachfragen, wenn es klar ist.
Live: https://grizzlys-club.github.io/Grizzlynis-Album/ (GitHub Pages aus `docs/`, Branch `main`) · Server: Supabase, Projekt `egiilpfhqpbjtzrskkho`.

## Nie verletzen
- **Dieses Repo ist öffentlich.** Kinderfotos und Kindernamen kommen nie hinein. Bilder liegen nur im privaten Supabase-Bucket `album`, Namen nur in der Datenbank und lokal in `private/` (gitignored).
- Vor jedem Commit prüfen, es darf nichts erscheinen: `git diff --cached | grep "^+" | grep -Ff private/namen.txt` (bekannt und erlaubt: der Quiz-Text «Farben hat»).
- `.gitignore` sperrt Bilder absichtlich. Nur selbst gerenderte Bilder ohne Personen mit `git add -f` aufnehmen. Danach `diff <(cd docs && find . -type f | sort) <(git ls-files docs | sed 's#^docs/#./#' | sort)`: muss leer sein.
- Nie den Supabase-Secret-Key oder das DB-Passwort anfassen, nie Passwörter, Codes oder Schlüssel eintippen. Das macht der Besitzer selbst.
- Admin-Aktionen nur mit 2FA. Neue Konten brauchen eine Freigabe. Das Skill-Video wird nie hochgeladen.
- RudelCheck: nur Foto, Name und Team, nichts anderes ansehen (keine E-Mails, keine Geburtsdaten, nie `/api/personen`), und vorher Bescheid sagen.
- Gesichter und Kleider echter Personen nicht verändern. Nur frei lizenzierte Sachen, keine fremden Marken.
- Spielstände, Konten und Funktionen nie löschen oder ändern, ausser es wird verlangt.

## Wünsche des Besitzers
- Fertiges direkt live stellen. Am Schluss kurz sagen, was neu ist und was er selbst tun muss.
- Realistisch, professionell, übersichtlich. Keine sichtbaren Emojis (Icons aus `icons.js`), nichts abgeschnitten, Text auf jedem Hintergrund lesbar.
- Flüssig geht vor scharf, aber scharf, wann immer es geht (`tune()` in `gl.js`).
- Shop: 30 bis 150 Coins, das Krasseste bis 300, Super-Spezial-Päckli 750. Normale Päckli im Shop: 1 für 100, 3 für 270, höchstens 5 pro Tag (`shop_packs_day`). Keine Event-Päckli im Shop. Titel sind nie käuflich.
- **Kein Tippspiel** (seit 31.12.2026 abgeschaltet, Regeln von swiss unihockey). Nicht wieder einbauen. Der Matchtag mit Spielplan und Siegprämie bleibt.
- Startseite schlank halten: Album, Päckli, drei Tagesaufgaben, nächstes Spiel. Alle Spiele sind nur unter «Spiele».
- Event-Seiten erscheinen erst, wenn das Event beginnt (`eventsOn`, `showEvents()`).
- Coins fair und nicht zu viele. Keine Trainer-Funktionen, kein Sticker der Woche.

- Update-Modus: jedes Einschalten zählt die Version um eins hoch (2.1, 2.2 …). Neuigkeiten dazu in `whatsnew.js` unter `NEWS`.
- Online-Penalty: ohne Pfosten, der Goalie hält nur genau die Ecke, in die er springt. Nur wer trifft, jubelt.

## Aufbau
- 3D-Spiele: Kamera immer über `st.lens(...)` setzen (keine gezogenen Ränder, passt auf jedes Format), Finger über `st.ray/ndc/px`, Schüsse über `flick()` in `games3d.js`. Nie `innerWidth/innerHeight` zum Zielen.
- `docs/js`: Vanilla ES-Module ohne Build und ohne Bibliotheken ausser three.js, strenge CSP in `index.html`. Neue Importe als `./x.js?v=1` schreiben.
- `docs/css/layout.css` wird zuletzt geladen: neue Styles dort unten anhängen.
- `supabase/NNN_*.sql`: Migrationen, alle bis **038** sind live, **039** ist bereit. Nächste = **040**, auch in `tools/dev/reihenfolge.txt` eintragen.
- Server-Funktionen: `security definer set search_path = ''`, zuerst `private.require_approved()`, Einstellungen über `private.num/flag` aus `private.app_settings`, Coins nur über `private.move_coins`. Bestehende Funktionen mit `private.patch(...)` ändern (am Anfang anlegen, am Ende löschen, Vorlage in 034). Danach Rechte wie am Ende von 034 setzen.
- Cron live: grz_morning, grz_weekly, grz_matches, grz_extra.

## Testen
Braucht Postgres 16, Python mit `playwright` und `Pillow`, Google Chrome und den Ordner `private/` (bekommt der Besitzer als ZIP, nicht im Repo).
```
bash tools/dev/builddb.sh                          # vor jedem Test neu
python3 tests/v2_test.py                           # ebenso security_test.py, ausbau_test.py
bash tools/dev/suites.sh shop_ui sweep features    # Oberfläche, immer nur ein Lauf gleichzeitig (Port 8765)
python3 tools/dev/dev.py schritte.py handy         # Bilder machen: login(); closeall(); nav('shop'); shot('x')
```
Lint: `tools/dev/eslint.config.mjs` mit `eslint` und `globals`; 0 Fehler, rund 52 Warnungen sind normal.

## Veröffentlichen
1. `bash tools/dev/bump.sh`, testen, committen (Namen prüfen, siehe oben).
2. Bei einer Migration zuerst eine Sicherung: neues Schema `backup_vN` mit Kopien der Tabellen, Row Level Security an (v9 ist die letzte). Dann die Migration im Supabase-SQL-Editor ausführen. Der Besitzer meldet sich dort selbst an.
3. Zahlen vorher und nachher vergleichen (Sticker, Profile, Coins).
4. Auf `main` pushen, rund eine Minute warten, live die Version und die Konsole prüfen.
