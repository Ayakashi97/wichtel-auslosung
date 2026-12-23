# Design.md

Wiederverwendbare Designbeschreibung, abgeleitet aus der Wichtel-Auslosung. Zum Kopieren in neue Projekte gedacht:
als Regelwerk für Menschen und als Vorgabe für KI-Assistenten.

**In einem Satz:** eine ruhige, native Oberfläche im Stil der Apple-Systemeinstellungen, mit Systemschrift, Karten auf
grauem Grund, einer Akzentfarbe und runden Icon-Buttons.

**Technik der Vorlage:** React/Next.js, Tailwind CSS 4, lucide-react. Die Werte gelten auch ohne diesen Stack.

Beim Übernehmen anpassen: Markenfarbe, App-Symbol und die Beispieltexte. Alles andere kann bleiben.

---

## 1. Grundsätze

1. **Inhalt vor Dekoration.** Hierarchie entsteht durch Schriftgröße, Gewicht und Abstand, nicht durch Farbe oder Rahmen.
2. **Eine Akzentfarbe.** Blau heißt „hier kannst du etwas tun“. Rot, Grün und Orange tragen nur Bedeutung.
3. **Buttons sind Icons.** Der Text steht im Tooltip und im `aria-label`. Es gibt keine Text-Buttons.
4. **Hell und Dunkel gleichwertig.** Beide folgen automatisch dem System, es gibt keinen Umschalter.
5. **Plattform zuerst.** `<dialog>`, Popover, `<details>` und Systemschrift statt eigener Nachbauten.
6. **Folgen erklären.** Vor jeder heiklen Aktion steht in einem Satz, was danach anders ist.

### Nicht verwenden

- Farbverläufe, Glow, Glas-Effekte auf Karten, dekorative Schatten
- Emojis in der Oberfläche
- mehrere Akzentfarben oder bunte Icon-Kacheln
- Karten in Karten, Rahmen um jedes Element
- Werbetexte wie „Willkommen zurück!“ oder „Leistungsstark und intuitiv“
- Browser-Popups (`alert`, `confirm`, `prompt`)
- Webfonts, solange es keinen Markengrund gibt

---

## 2. Farben

Farben werden nur über diese Variablen benutzt, nie als fester Wert in einer Komponente.

| Token | Hell | Dunkel | Verwendung |
|---|---|---|---|
| `bg` | `#f2f2f7` | `#000000` | Seite, Hintergrund großer Fenster |
| `card` | `#ffffff` | `#1c1c1e` | Karten, Rückfragen, Tooltip |
| `fill` | `rgba(118,118,128,.12)` | `rgba(118,118,128,.24)` | Eingabefelder, neutrale Buttons, Badges |
| `separator` | `rgba(60,60,67,.18)` | `rgba(84,84,88,.6)` | Haarlinien |
| `label` | `#000000` | `#ffffff` | Haupttext |
| `label-2` | `rgba(60,60,67,.6)` | `rgba(235,235,245,.6)` | Nebentext, Feldnamen |
| `label-3` | `rgba(60,60,67,.3)` | `rgba(235,235,245,.3)` | Platzhalter, Pfeile, Inaktives |
| `accent` | `#007aff` | `#0a84ff` | Aktionen, Links, Fokus |
| `red` | `#ff3b30` | `#ff453a` | Löschen, Fehler |
| `green` | `#34c759` | `#30d158` | Erfolg, Schalter an |
| `orange` | `#ff9500` | `#ff9f0a` | Warnung |
| `sidebar` | `rgba(246,246,248,.8)` | `rgba(28,28,30,.8)` | Navigation, mit `backdrop-blur` |

**Markenfarbe:** `#c62f2f`. Sie erscheint nur im App-Symbol, auf Seiten für Gäste und im Druck, nie auf Buttons.

**Flächen in Statusfarbe:** Farbe mit 10 bis 15 % Deckkraft. In Bannern bleibt der Text in `label`, nur das Icon ist farbig.

### Lesbarkeit: in neuen Projekten verbessern

Die Statusfarben sind Apple-Systemfarben und als **kleine Schrift im hellen Modus zu blass**. Gemessen auf Weiß:
Grün und Orange 2,2 : 1, Rot 3,6 : 1, Blau 4,0 : 1, `label-2` 3,4 : 1. Der Richtwert WCAG AA verlangt 4,5 : 1.
Die Vorlage hat diese Schwäche noch. Für neue Projekte deshalb eigene Textfarben ergänzen:

| Token | Hell | Dunkel |
|---|---|---|
| `accent-text` | `#0058b8` | `#4da3ff` |
| `red-text` | `#b3201a` | `#ff6961` |
| `green-text` | `#1a6e30` | `#30d158` |
| `orange-text` | `#8a4b00` | `#ff9f0a` |
| `label-2` | `rgba(60,60,67,.75)` | unverändert |

Diese Töne erreichen auf Seite, Karte und Badge mindestens 4,5 : 1. Für Icons und Flächen bleiben die Farben aus der
ersten Tabelle.

### Zum Kopieren (Tailwind CSS 4)

```css
@import 'tailwindcss';

:root {
  --bg: #f2f2f7;
  --card: #ffffff;
  --fill: rgba(118, 118, 128, 0.12);
  --separator: rgba(60, 60, 67, 0.18);
  --label: #000000;
  --label-2: rgba(60, 60, 67, 0.75);
  --label-3: rgba(60, 60, 67, 0.3);
  --accent: #007aff;
  --red: #ff3b30;
  --green: #34c759;
  --orange: #ff9500;
  --accent-text: #0058b8;
  --red-text: #b3201a;
  --green-text: #1a6e30;
  --orange-text: #8a4b00;
  --sidebar: rgba(246, 246, 248, 0.8);
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #000000;
    --card: #1c1c1e;
    --fill: rgba(118, 118, 128, 0.24);
    --separator: rgba(84, 84, 88, 0.6);
    --label: #ffffff;
    --label-2: rgba(235, 235, 245, 0.6);
    --label-3: rgba(235, 235, 245, 0.3);
    --accent: #0a84ff;
    --red: #ff453a;
    --green: #30d158;
    --orange: #ff9f0a;
    --accent-text: #4da3ff;
    --red-text: #ff6961;
    --green-text: #30d158;
    --orange-text: #ff9f0a;
    --sidebar: rgba(28, 28, 30, 0.8);
  }
}

@theme inline {
  --color-bg: var(--bg);
  --color-card: var(--card);
  --color-fill: var(--fill);
  --color-separator: var(--separator);
  --color-label: var(--label);
  --color-label-2: var(--label-2);
  --color-label-3: var(--label-3);
  --color-accent: var(--accent);
  --color-red: var(--red);
  --color-green: var(--green);
  --color-orange: var(--orange);
  --color-accent-text: var(--accent-text);
  --color-red-text: var(--red-text);
  --color-green-text: var(--green-text);
  --color-orange-text: var(--orange-text);
  --color-sidebar: var(--sidebar);
  --font-sans: -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, 'Segoe UI', Roboto, sans-serif;
}

html {
  color-scheme: light dark;
}

body {
  background: var(--bg);
  color: var(--label);
  font-family: var(--font-sans);
  font-size: 15px;
  letter-spacing: -0.01em;
  -webkit-font-smoothing: antialiased;
}

:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--accent) 55%, transparent);
  outline-offset: 2px;
}

input,
textarea,
select {
  font: inherit;
}
```

---

## 3. Schrift

Systemschrift, Grundgröße 15 px.

| Rolle | Größe | Gewicht | Hinweis |
|---|---|---|---|
| Seitentitel | 28 px, ab 640 px Breite 34 px | 700 | enge Laufweite, einzeilig mit Auslassung |
| Titel in Karte oder Fenster | 17 px | 600 | |
| Text | 15 px | 400 | Namen in Listen 500 |
| Hinweis, Erklärung | 14 px | 400 | |
| Nebentext, Feldname | 13 px | 400 / 500 | `label-2` |
| Abschnittstitel | 13 px | 500 | Großbuchstaben, leicht gesperrt, `label-2` |
| Badge, Tooltip | 12 px | 500 | kleinste erlaubte Größe |

- Zahlen in Tabellen, Zählern und Countdowns mit `tabular-nums`.
- Eingabefelder auf Touch-Geräten mit mindestens 16 px, sonst zoomt iOS beim Antippen hinein. Die Vorlage nutzt 15 px.

---

## 4. Abstände, Radien, Ebenen

**Raster:** 4 px. Übliche Schritte: 4, 8, 12, 16, 24, 32.

| Stelle | Wert |
|---|---|
| Seitenrand | 16 px, ab 640 px Breite 32 px |
| Zwischen Abschnitten | 32 px |
| Karte innen | 16 px |
| Listenzeile | mindestens 44 px hoch, 16 px seitlich |
| Zwischen Buttons | 8 px, in Rückfragen 32 px |
| Zwischen Formularfeldern | 12 px |

| Element | Radius |
|---|---|
| Buttons, Badges | voll rund |
| Eingabefelder, Meldungen, Navigationspunkte | 8 px |
| Listenkarten, Banner | 12 px |
| Fenster, Übersichtskarten | 16 px |
| Tooltip | 6 px |

**Schatten** gibt es nur bei Dingen, die wirklich schweben: Fenster, Tooltip, Toast. Karten heben sich allein durch die
Flächenfarbe ab.

---

## 5. Aufbau der Seite

- **Ab 768 px:** feste Seitenleiste links, 240 px breit, durchscheinend. Oben das App-Symbol, in der Mitte die
  Navigation, unten Konto und Abmelden.
- **Darunter:** dieselbe Leiste liegt als schmale Zeile oben und zeigt nur Icons.
- **Inhalt:** eine Spalte, höchstens 896 px breit, zentriert.
- **Seitenkopf:** links Titel und Unterzeile, rechts die Aktionen der ganzen Seite.
- **Unterbereiche:** segmentierte Auswahl unter dem Kopf. Der aktive Bereich steht in der URL (`?tab=…`), damit Links und
  Neuladen funktionieren.
- **Anmeldung und Einrichtung:** eine zentrierte Karte, höchstens 384 px breit, darüber Symbol und Titel.

---

## 6. Komponenten

### Icon-Button

| Eigenschaft | Wert |
|---|---|
| Form | Kreis |
| Größe | klein 32, normal 36, groß 44 px. Auf Touch-Geräten immer 44 px (`pointer: coarse`) |
| Icon | lucide, 18 px, Linienstil |
| Gesperrt | 40 % Deckkraft |
| Lädt | drehendes Icon, Button gesperrt, `aria-busy` |

| Variante | Aussehen | Einsatz |
|---|---|---|
| `primary` | blau gefüllt, weißes Icon | die wichtigste Aktion eines Bereichs, höchstens eine |
| `plain` | grau gefüllt, blaues Icon | alles Übliche |
| `danger` | grau gefüllt, rotes Icon | löschen, entziehen, verwerfen |
| `ghost` | ohne Fläche, graues Icon | schließen, abmelden |

```tsx
<button type="button" aria-label={label} data-tip={label} className={iconButtonClass(variant, size)}>
  {icon}
</button>
```

**Feste Icon-Bedeutung:** gleiche Aktion, gleiches Icon.

| Aktion | lucide | Aktion | lucide |
|---|---|---|---|
| Hinzufügen | `Plus`, Person: `UserPlus` | Vorschau | `Eye` |
| Bearbeiten | `Pencil` | Senden | `Send` |
| Speichern, bestätigen | `Check` | Kopieren | `Copy` |
| Löschen, entfernen | `Trash2` | Link | `Link` |
| Abbrechen, schließen | `X` | Importieren | `Upload` |
| Verwerfen | `Undo2` | Passwort | `KeyRound` |
| Erneut ausführen | `RefreshCw` | Gesperrt | `Lock` |

### Tooltip

Pflicht für jeden Icon-Button, weil er sonst nicht verständlich ist.

- Erscheint nach 350 ms bei Hover und bei Tastaturfokus, verschwindet bei Klick, Scrollen und Esc.
- 6 px unter dem Button, zentriert. Reicht der Platz nicht, steht er darüber. 8 px Abstand zum Bildschirmrand.
- **Ein gemeinsamer Tooltip für die ganze App, als Popover in der obersten Ebene.** Ein Tooltip per `::after` am Button
  wird von Fenstern, Karten und Scrollbereichen abgeschnitten.
- Wechselt der Text unter dem Zeiger, etwa „Kopieren“ zu „Kopiert“, aktualisiert er sich sofort.
- Er ist `aria-hidden`, denn der Text steht bereits im `aria-label`.

### Karte und Liste

- Abschnittstitel über der Karte, Erklärung darunter in 13 px, Aktionen rechts neben dem Titel.
- Zeilen trennt eine Haarlinie von 0,5 px, links um 16 px eingerückt.
- Zeilenaufbau: Name mit Badges, darunter Nebentext mit „ · “ als Trenner, rechts die Aktionen.
- **Icons bleiben immer rechts in der ersten Zeile, neben dem Namen.** Auf dem Handy rutschen nur Badges und Nebentext
  darunter und nutzen dann die volle Breite.
- Leere Liste: ein kurzer Satz und der nächste Schritt. „Noch keine Events. Lege oben rechts das erste an.“

### Badge

Pille, 12 px, Gewicht 500, Statusfarbe mit 15 % Fläche. Grau: offen. Blau: in Arbeit. Grün: erledigt. Orange: besondere
Rechte oder Warnung. Rot: Fehler oder gesperrt. Es steht immer ein Wort dabei, nie nur die Farbe.

### Formular

- Feldname über dem Feld, 13 px. Hinweis darunter, 12 px. Der Platzhalter ersetzt nie den Feldnamen.
- Felder grau gefüllt ohne Rahmen, bei Fokus ein blauer Ring.
- Speichern unten rechts.
- Schalter für Ja/Nein, segmentierte Auswahl bei zwei bis vier Möglichkeiten, sonst Auswahlliste.
- Fehler erscheinen rot hinterlegt direkt im Formular (`role="alert"`), ins Bild gescrollt. **Eingaben bleiben dabei
  erhalten.**

### Fenster (Sheet)

Für Formulare, die zu einer Seite gehören.

- Natives `<dialog>` mit `showModal()`, höchstens 560 px breit, 16 px Radius, Hintergrund `bg`.
- Titel links, Schließen rechts. Der Inhalt scrollt ab 75 % der Bildschirmhöhe.
- Der Inhalt wird erst beim Öffnen erzeugt, damit jedes Formular frisch startet.
- Schließt nach Erfolg von selbst und bleibt bei Fehlern offen.

### Rückfrage

Kleiner Dialog, höchstens 340 px, zentriert, Fläche `card`. Frage, ein bis zwei Sätze zu den Folgen, zwei große
Icon-Buttons. „Abbrechen“ steht links und hat den Fokus, Esc bricht ab. `role="alertdialog"`.

| Situation | Absicherung |
|---|---|
| Speichern, Kopieren, Abmelden | keine Rückfrage |
| Etwas löschen, versenden, sperren, Rechte ändern, Link ersetzen | Rückfrage |
| Viele Daten unwiderruflich löschen | Fenster, in dem der Name eingetippt wird |

**Wortlaut:** Die Frage nennt Aktion und Objekt („Anna entfernen?“, nicht „Sind Sie sicher?“). Der Text nennt die Folge
und, falls möglich, den Rückweg. Bei Sammelaktionen steht die Anzahl dabei.

> **Jetzt auslosen?**
> 8 Teilnehmende werden ausgelost. Danach sind Teilnehmende und Regeln gesperrt, bis du die Auslosung verwirfst.

**Stolperfallen:** `returnValue` vor jedem Öffnen leeren, sonst gilt Esc als letzte Bestätigung. Liegt die Rückfrage in
einem Fenster, das `close`-Ereignis stoppen, sonst schließt sich das Fenster mit.

### Banner und Toast

- **Banner** oben im Inhalt für Zustände, die bleiben: Icon, fetter Kern, Erklärung mit Lösung.
- **Toast** unten mittig, 5 Sekunden, nur für Fehler von Aktionen ohne eigenes Formular.
- **Kritischer Modus** (etwa Einsicht in vertrauliche Daten): rote Leiste ganz oben, mit Restzeit und Ausstieg.

---

## 7. Bewegung

- Übergänge 120 bis 200 ms, `ease-out`.
- Fenster blenden ein, kommen 12 px von unten und wachsen von 98 auf 100 %.
- Hover ändert nur Helligkeit oder Fläche, nie Größe oder Position.
- Bei `prefers-reduced-motion` entfallen diese Animationen.

```css
dialog::backdrop {
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(2px);
}
dialog[open] {
  animation: sheet-in 0.2s ease-out;
}
@keyframes sheet-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
}
@media (prefers-reduced-motion: reduce) {
  dialog[open] {
    animation: none;
  }
}
```

---

## 8. Sprache

- Deutsch, du-Form, kurze Sätze, Satzschreibung.
- Aktionen als Verb: „Person hinzufügen“, „Regeln speichern“.
- Fehler sagen, was los ist und was hilft: „E-Mail ist schon vergeben.“ statt „Ungültige Eingabe“.
- Ein Begriff pro Sache, in der ganzen App.
- Zahlen, Daten und Beträge im deutschen Format: 25,00 € und 23.12.2026, 15:53.
- Neutrale Formen: „Teilnehmende“, „die Person“.

---

## 9. Barrierefreiheit

- Alles ist per Tastatur bedienbar, der Fokusring bleibt sichtbar.
- Jeder Icon-Button hat ein `aria-label`. Schmuck-Icons sind `aria-hidden`.
- Trefferfläche auf Touch-Geräten mindestens 44 × 44 px.
- Farbe ist nie der einzige Hinweis.
- Meldungen mit `role="status"`, Fehler mit `role="alert"`.
- Aktiver Navigationspunkt mit `aria-current="page"`.
- Kontrast: Text mindestens 4,5 : 1, Icons und Bedienelemente mindestens 3 : 1.

---

## 10. Handy

- Geprüft wird bei 375 px Breite. Die Seite scrollt nie seitlich.
- **Icon-Buttons brechen nie in eine neue Zeile um.** Sie behalten ihre Größe (`shrink-0`), der Inhalt daneben gibt nach
  (`min-w-0 flex-1`): Text bricht um, Auswahllisten schrumpfen, Beschriftungen bleiben kurz.
- Für Listenzeilen ein Raster statt `flex-wrap`: `grid-cols-[minmax(0,1fr)_auto]`. Zeile 1 enthält Name und Icons, Zeile 2
  Badges und Nebentext über beide Spalten.
- `flex-wrap` nur für Badges und Text, nie für Reihen mit Buttons.
- Passen die Icons nicht neben den Namen, sind es zu viele: Aktionen in ein Fenster zusammenlegen.
- Mehrspaltige Formulare werden einspaltig.
- Eine zu breite segmentierte Auswahl scrollt in sich.

---

## 11. Seiten für Gäste und Druck

**Gastseiten** (persönliche Links ohne Anmeldung) sind eine einzelne, zentrierte Spalte ohne Navigation. Sie laden keine
externen Dateien. Vertrauliches erscheint erst nach einem Tipp, damit Link-Vorschauen nichts verraten.

**Druck** ist immer hell, auch im Dunkelmodus:

- Weiß, Text `#1a1a1a`, Nebentext `#5e5e5e`, Markenfarbe nur für Kopfzeile und Symbol.
- Maße in Millimetern, `@page { size: A4 portrait; margin: 0 }`. Ohne Seitenrand druckt der Browser in der Regel keine
  Adresse mit, der Abstand kommt aus dem Layout.
- Zum Ausschneiden: gestrichelte Linie, 1 px, `#b3b3b3`. Beispiel Geschenk-Zettel: 72 × 40 mm, oben mittig, 20 mm vom
  Rand.
- Lange Namen werden kleiner gesetzt, nie abgeschnitten.

---

## 12. App-Symbol

Quadrat 64 × 64 mit Radius 14, Fläche in Markenfarbe, darauf ein weißes Liniensymbol mit Strichstärke 4 und runden
Enden. Kein Verlauf, kein Text.

---

## 13. Prüfliste vor dem Veröffentlichen

- [ ] Hell und Dunkel angesehen
- [ ] Bei 375 px kein seitliches Scrollen und kein Icon-Button in einer eigenen Zeile
- [ ] Jeder Icon-Button hat Tooltip und `aria-label`, kein Tooltip ist abgeschnitten, auch nicht in Fenstern
- [ ] Höchstens eine blaue Hauptaktion pro Bereich
- [ ] Jede heikle Aktion hat eine Rückfrage, „Abbrechen“ und Esc ändern nichts
- [ ] Fehlerfall ausprobiert: Meldung sichtbar, Eingaben noch da
- [ ] Leere Listen und sehr lange Namen angesehen
- [ ] Einmal nur mit der Tastatur bedient
- [ ] Kopieren auch ohne HTTPS getestet, falls die App im Heimnetz läuft

---

## 14. Kurzfassung für KI-Assistenten

```text
Halte dich an Design.md. Das Wichtigste:
- Stil der Apple-Systemeinstellungen: Systemschrift, graue Seite, weiße Karten, Haarlinien. Hell und Dunkel automatisch.
- Farben nur über die Tokens. Eine Akzentfarbe (Blau). Rot, Grün und Orange nur mit Bedeutung.
- Buttons sind immer runde Icons (lucide) mit aria-label und Tooltip, nie Text.
- Tooltip, Fenster und Rückfragen liegen in der obersten Ebene (Popover, <dialog>). Keine Browser-Popups.
- Icon-Buttons brechen auf dem Handy nie in eine neue Zeile um, der Inhalt daneben gibt nach.
- Vor heiklen Aktionen eine Rückfrage mit konkreter Folge. „Abbrechen“ hat den Fokus.
- Keine Verläufe, Emojis, Glow-Effekte, Werbetexte oder Karten in Karten.
- Deutsch, du-Form, kurze Sätze. Fehlermeldungen nennen die Lösung.
- Vor dem Abschluss die Prüfliste in Abschnitt 13 durchgehen.
```
