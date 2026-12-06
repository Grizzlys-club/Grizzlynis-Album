# Grizzlys Stickeralbum 2026/27 – Web-App

Das digitale Stickeralbum der Grizzlys (Unihockey am Greifensee) als Webseite, 1:1 wie die iPhone-App:
Intro, Halle, Album mit Umblättern, Päckli öffnen (Karte für Karte), Einkleben, Fehlende/Doppelte,
Tauschen mit anderen Mitgliedern, Challenges, Tagesquiz, Glücksrad, Codes, Rangliste, Traumteam, Urkunde.

**Adresse:** https://grizzlys-club.github.io/Grizzlynis-Album/

## So ist es geschützt

| Schutz | Wie |
|---|---|
| Niemand sieht etwas ohne Freigabe | Neue Konten sind «wartend». Bilder, Namen und Spielfunktionen gibt die Datenbank erst frei, wenn der Admin das Konto freigegeben hat (Row Level Security, geprüft mit 68 Tests in `tests/security_test.py`). |
| Keine Fotos oder Namen im Code | Die Sticker, Albumseiten und Namen liegen **nur** in Supabase (Server in Zürich), nie in diesem Repo. `.gitignore` sperrt Bilder und die Namensdatei. |
| Bilder nur für Freigegebene | Privater Speicher-Bucket `album`. Bilder werden mit der Anmeldung als Blob geladen. Es gibt keine öffentlichen Bild-Links. |
| Admin doppelt gesichert | Admin ist nur `barutti52@outlook.com`, und nur mit **Zwei-Faktor** (Authenticator-App). Ohne zweiten Faktor lehnt die Datenbank jede Admin-Aktion ab. |
| Kein Schummeln | Päckli, Quiz, Glücksrad, Codes, Challenges und Tausch werden auf dem Server ausgewertet. Quiz-Lösungen verlassen den Server nie. |
| Sperren und Löschen | Der Admin sperrt ein Konto mit einem Klick, danach sieht es sofort nichts mehr. Löschen entfernt das Konto samt Sammlung. |
| Protokoll | Jede Freigabe, Sperre, Löschung und jeder neue Code wird mit Zeit und Admin protokolliert. |
| Webseite | Strenge Content-Security-Policy (kein fremder Code, Verbindungen nur zu Supabase), kein Einbetten in fremde Seiten, `noindex` für Suchmaschinen. Kein fremdes JavaScript, auch keine Bibliotheken. |
| Wenig Daten | Im Album stehen nur Vorname + Initiale. Wasserzeichen mit dem Namen des Betrachters in der Grossansicht. |

Das bleibt trotzdem: Wer freigegeben ist, kann einen Screenshot machen. Gib deshalb nur Personen frei, die du kennst.

## Für den Admin

1. Auf der Webseite mit `barutti52@outlook.com` anmelden (Code kommt per E-Mail).
2. Beim ersten Mal den **zweiten Faktor** einrichten: QR-Code mit der Passwörter-App vom iPhone, Google Authenticator
   oder Microsoft Authenticator scannen, dann den 6-stelligen Code eingeben.
3. **Mehr → Admin**:
   - **Anfragen:** Hier stehen neue Konten mit Name, Team, Rolle und Nachricht. *Freigeben* oder *Sperren*.
   - **Mitglieder:** Freigegebene oder gesperrte Konten verwalten, löschen.
   - **Codes:** Codes für Extra-Päckli anlegen (z. B. für Matches oder das Trainingscamp), mit maximaler Nutzung.
   - **Bilder:** Alle Bilder aus dem Ordner «Grizzlys Album Bilder» auf einmal auswählen und hochladen.
   - **Protokoll:** Wer hat wann was gemacht.

Sticker 011 (Louis G.) hat noch kein Bild. Wenn es da ist: als `011.jpg` (341×471 Pixel) unter *Bilder* hochladen und im
Supabase SQL Editor `update public.stickers set has_image = true where id = 11;` ausführen.

## Aufbau

```
docs/                 Webseite (GitHub Pages)
  js/sb.js            eigener, schlanker Supabase-Client (Auth, RPC, Speicher)
  js/app.js           Start, Anmeldung, Freigabe, Halle, Navigation
  js/album.js         Album mit Umblättern und Einkleben
  js/packs.js         Päckli öffnen
  js/screens.js       Sticker, Tauschen, Challenges, Quiz, Glücksrad, Rangliste, Traumteam, Urkunde, Mehr
  js/admin.js         Admin-Bereich
supabase/001_schema.sql   Datenbank, Sicherheitsregeln, alle Server-Funktionen
supabase/003_quiz.sql     Quizfragen (eigene Fragen einfach anhängen)
tests/                    Sicherheits- und End-to-End-Tests gegen eine lokale Postgres-Datenbank
```

Die Namen der Kinder (`002_stickers_PRIVAT.sql`) sind absichtlich nicht im Repo.

## Tests

```
python3 tests/security_test.py "-h <host> -p <port> -U postgres -d <db>"
```
Die Tests spielen anonyme Besucher, wartende, freigegebene und gesperrte Konten sowie den Admin mit und ohne
Zwei-Faktor durch und prüfen, dass niemand etwas sieht oder ändert, was er nicht darf.
