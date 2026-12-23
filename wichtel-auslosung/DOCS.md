# Wichtel-Auslosung

Wichteln auslosen, ohne dass die Organisation weiß, wer wen beschenkt.

## Erster Start

1. Add-on starten und das **Log** öffnen. Dort steht ein 8-stelliger **Setup-Code**.
2. **Web-UI öffnen** (`http://<home-assistant>:3000`), Code eingeben und den ersten Admin anlegen.
   Dieser Admin hat das Audit-Recht.

## Ablauf

1. **Event anlegen**: Name, Jahr, Budget und das **Vorjahres-Event**. Die Events bilden eine Kette
   (2026 → 2025 → 2024 …). Die Teilnehmenden lassen sich direkt aus dem Vorjahr übernehmen.
2. **Teilnehmende** pflegen oder als CSV/JSON importieren. Spalten: `name, email, phone, household, budget, wishlist, notes`.
   Handynummern wie `0171 …` werden als `+49…` gespeichert. Personen werden über die E-Mail (sonst über Handynummer
   und Name) über die Jahre wiedererkannt. Eine Nummer darf also mehreren Personen gehören.
3. **Regeln**: gleicher Haushalt zieht sich nie, weitere Ausschlüsse, optional „keine 2er-Paare“ oder „ein großer Kreis“.
4. **Wünsche sammeln** (etwa eine Woche vorher): Im Tab *Versand → 1 · Wünsche sammeln* bekommt jede Person einen
   eigenen Link `…/r/w/<token>`. Dort trägt sie Wünsche und Tipps ein und kann sie jederzeit ändern.
5. **Auslosen**. Die Zuordnungen werden mit AES-256-GCM verschlüsselt gespeichert und sind für Admins verborgen.
6. **Auslosung verschicken** (*Versand → 2*): per E-Mail, WhatsApp Cloud API oder wa.me-Link. Die Nachricht enthält
   **nie** den gezogenen Namen, sondern einen persönlichen Link `…/r/<token>`. Dort stehen die gezogene Person und ihre
   aktuellen Wünsche und Tipps. Ändert jemand später noch seine Wünsche, sieht der Schenkende das sofort.

## Historie & Wahrscheinlichkeiten

Unter *Regeln → Wahrscheinlichkeiten* stellst du pro Event ein, wie stark frühere Paare vermieden werden
(100 % = normale Chance). Neue Events übernehmen die Werte vom Vorjahres-Event.

| Einstellung | Standard | Bedeutung |
|---|---|---|
| Vorjahres-Paare strikt vermeiden | an | Nur wenn unvermeidbar, dann so wenige wie möglich, mit Warnung |
| Paar im Vorjahr | 1 % | gilt nur, wenn „strikt“ aus ist |
| vor 2 / 3 / 4 / 5+ Jahren | 25 / 63 / 81 / 91 % | je länger her, desto normaler |
| Je weiteres Vorkommen × | 50 % | Paar mehrfach gezogen → zusätzlich seltener |

Es zählt das jüngste Vorkommen eines Paares. Beispiel: vor 2 und vor 4 Jahren gezogen → 25 % × 50 % = 12,5 %.
Wie weit die Kette zurückreicht, legst du unter *Regeln → Historie* fest (Standard: alle).
Unter *Auslosung → Algorithmus testen* simulierst du 1.000 Ziehungen mit deinen Einstellungen.

## Persönliche Links von außen erreichbar machen

Die Teilnehmenden öffnen ihre Links (Wünsche `/r/w/…` und Ziehung `/r/…`) meist von unterwegs. Gib über deinen
Reverse-Proxy (Nginx Proxy Manager, Cloudflare Tunnel …) **nur den Pfad `/r/`** frei. Der Admin-Bereich bleibt im Heimnetz.
Die Link-Seite lädt keine weiteren Dateien, eine Freigabe von `/r/` reicht.

Trage die öffentliche Adresse unter **Konfiguration → public_url** ein, z. B. `https://wichteln.example.com`.
Ohne Eintrag wird die Adresse verwendet, unter der du das Admin-UI geöffnet hast. Das funktioniert dann nur im Heimnetz.

Beispiel Nginx Proxy Manager (Custom Location):

```
location /r/ { proxy_pass http://<home-assistant>:3000; }
location /   { return 404; }
```

Der Link zeigt zuerst nur einen Knopf zum Aufdecken. So verrät die Link-Vorschau eines Messengers nichts. Beim ersten
Aufdecken merkt sich die App den Zeitpunkt, später steht dort „zuerst am … aufgedeckt“. Das gilt auch, wenn du einer
Person einen neuen Link schickst: Hat vorher jemand mitgelesen, sieht sie es. Ein neuer Link ersetzt den alten.

### Geschenk-Zettel

Unter dem aufgedeckten Namen steht ein Zettel im einheitlichen Stil: Event, „Für <Name>“ und „Von deinem Wichtel“.
Der Drucker-Knopf druckt nur diesen Zettel (72 × 40 mm, oben mittig auf A4, mit Schnittlinie). Wer schenkt, steht nicht darauf.

## Audit-Modus

Admins mit **Audit-Recht** können im Tab *Audit* nach erneuter Passworteingabe die Zuordnungen einsehen,
z. B. wenn jemand den Link verloren hat. Der Modus endet automatisch nach `audit_mode_minutes`.
Solange er aktiv ist, zeigt ein rotes Banner „AUDIT-MODUS AKTIV“. Jede Einsicht wird mit Zeit, Admin und Event
protokolliert, und das Log lässt sich nicht ändern oder löschen. Ist der Admin selbst Teilnehmer, erscheint eine
zusätzliche Warnung und ein Vermerk im Log.

## Rollen

Es gibt eine Rolle: **Admin**. Alle Admins verwalten Events und Admins. Das **Audit-Recht** ist ein Zusatzrecht.
Vergeben oder entziehen darf es nur, wer es selbst hat. Eigene Rechte kann niemand selbst ändern, und der letzte
aktive Admin lässt sich nicht deaktivieren.

## E-Mail

`smtp_host`, `smtp_port`, `smtp_user`, `smtp_password` und `smtp_from` setzen. Port 587 nutzt STARTTLS.
Für Port 465 `smtp_secure` einschalten. Resend, Brevo, Mailbox.org usw. funktionieren über SMTP.

## WhatsApp

- **Manuell / wa.me** (ohne Einrichtung): erzeugt pro Person die fertige Nachricht zum Kopieren – für jeden Messenger.
  Mit Handynummer gibt es zusätzlich einen Button, der WhatsApp mit dem Text öffnet. Du verschickst selbst, es gibt
  kein Ban-Risiko. Kopieren klappt auch über `http://` (ohne HTTPS).
- **WhatsApp Cloud API** (optional): braucht ein Meta-Business-Konto, `whatsapp_token`, `whatsapp_phone_number_id`
  und ein **freigegebenes Message-Template**. Ohne Template stellt Meta keine Nachrichten zu, die du selbst
  beginnst. Das Template braucht genau vier Body-Parameter in dieser Reihenfolge:
  `{{1}}` Name, `{{2}}` Event, `{{3}}` Budget, `{{4}}` Link. Für die Wunsch-Einladung brauchst du ein zweites
  Template mit denselben Parametern (`whatsapp_wish_template_name`).

## Daten & Backup

- Datenbank: `/data/wichteln.db`, Schlüssel: `/data/encryption.key`. Beide sind im HA-Backup enthalten,
  das Add-on wird dafür kurz gestoppt.
- **Ohne den Schlüssel sind alte Ziehungen unlesbar und die Historie geht verloren.** Wer DB und Schlüssel getrennt
  aufbewahren will, setzt `encryption_key` (`openssl rand -base64 32`) und notiert ihn sicher.
