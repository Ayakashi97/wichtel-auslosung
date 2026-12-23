# Changelog

## 1.3.2

- Tooltips werden nicht mehr abgeschnitten, weder in Dialogen und Fenstern noch am Bildschirmrand
- „Regeln“ und „Versand“ passen auf dem Handy wieder in die Breite, Icons bleiben dabei immer in ihrer Zeile

## 1.3.1

- Einheitliche Bestätigungsdialoge statt Browser-Popups. Neu auch beim Auslosen, beim Versand an alle, beim Ersetzen
  eines Ziehungs-Links, bei Ausschlüssen, beim Audit-Recht, beim Aktivieren und beim Setzen fremder Passwörter
- Geschenk-Zettel druckt kleiner (72 × 40 mm) und sitzt oben mittig auf A4

## 1.3.0

- Geschenk-Zettel: Nach dem Aufdecken bekommt jede Person einen fertigen Zettel mit dem Namen der beschenkten Person
  und kann ihn direkt drucken (90 × 50 mm, zum Ausschneiden). Wer schenkt, steht nicht darauf.

## 1.2.2

- Mehrere Personen können dieselbe Handynummer haben. Bisher hat die eine die andere überschrieben. Ohne passende
  E-Mail zählt jetzt Nummer **und** Name.
- Ziehungs-Link: Der Name erscheint erst nach dem Aufdecken-Knopf. Link-Vorschauen von Messengern verraten nichts mehr
  und zählen nicht mehr als „geöffnet“.
- Wurde eine Ziehung schon aufgedeckt, bleibt das auch nach einem neuen Link sichtbar.
- Bearbeiten einer Person überschreibt keine Wünsche mehr, die sie inzwischen selbst eingetragen hat.
- Das Passwort eines Audit-Admins kann nur setzen, wer selbst Audit-Recht hat.
- Login-Sperre gilt pro Konto und lässt sich nicht mehr über gefälschte Header umgehen. Sie gilt auch für Setup-Code,
  Audit-Passwort und Passwortwechsel.

## 1.2.1

- Auslosung zeigt vorher an, wie viele Paare aus der Historie berücksichtigt werden – und warnt, wenn das Vorjahr
  noch nicht ausgelost ist, kein Vorjahr gewählt ist oder die Personen im Vorjahr nicht wiedererkannt werden.
- Nach dem Losen steht da, ob mit oder ohne Historie gelost wurde (bisher hieß es immer „ohne Wiederholung“).
- Warnung beim Neu-Auslosen, wenn ein Folge-Event diese Zuordnung schon als Vorjahr genutzt hat.

## 1.2.0

- Statusliste: Wunsch-Link und Ziehungs-Link pro Person mit einem Klick kopieren.
- Wunsch-Links bleiben stabil: erneutes Kopieren oder Senden liefert denselben Link (verschlüsselt gespeichert).
  Für Personen, die vor 1.2.0 eingeladen wurden, entsteht beim nächsten Kopieren einmalig ein neuer Link.
- Ziehungs-Link kopieren erzeugt bewusst einen neuen Link und macht den alten ungültig (mit Rückfrage).
- Ergebnisliste nach dem Versand: zusätzlich „Nur Link kopieren“.
- Warnung im Versand-Tab, wenn `public_url` fehlt.
- Budget 0 wird als „ohne Vorgabe“ angezeigt statt „0,00 €“.
- Neue Events: Nachrichtenvorlage weist darauf hin, dass die Wünsche auf der Seite stehen.
- Handy-Ansicht: Statusliste, Badges und Navigation umbrechen sauber.
- GitHub Actions auf aktuelle Versionen.

## 1.1.1

- Fehlermeldungen in Formularen sind wieder sichtbar (z. B. Person ohne E-Mail und Handynummer) und werden ins Bild gescrollt.
- Eingaben bleiben bei einem Fehler erhalten.
- „Kopieren“ funktioniert jetzt auch über http:// (ohne HTTPS); kopiert wird die ganze Nachricht mit Link.
- Manueller Versand auch für Personen ohne Handynummer (Text kopieren, wa.me nur mit Nummer).

## 1.1.0

- Wahrscheinlichkeiten pro Event einstellbar (nach Alter, Mehrfach-Vorkommen, Vorjahr strikt).
- Neue Events übernehmen Regeln und Vorlagen vom Vorjahres-Event.

## 1.0.0

- Erste Version: Events mit Vorjahres-Kette, Blind Draw mit verschlüsselten Zuordnungen, Audit-Modus mit Log,
  gewichtete Auslosung mit Historie, Versand per E-Mail, WhatsApp Cloud API oder wa.me-Link, persönliche Links.
