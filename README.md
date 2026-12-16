# Regia Schermo

[Italiano](#italiano) · [English](#english)

## Italiano

Regia Schermo alterna su un unico schermo la diretta di Rai News 24 e gli impegni di un calendario Google, con una grafica pensata per essere letta da lontano. È adatta, per esempio, al monitor dell'atrio o della sala docenti.

### Cosa fa

- Alterna TV e calendario con le durate che scegli, usando quattro transizioni diverse.
- Mostra in grande l'impegno in corso o il prossimo, la linea della giornata e i quattro giorni successivi.
- Cambia colori durante il giorno, con un sole che segue l'orario.
- Se la diretta non è disponibile, lascia visibile il calendario e riprova da sola.
- Si comanda da un pannello: durate, cambio immediato, sorgente fissa, audio e calendari.

### Cosa serve

- Windows con Google Chrome o Microsoft Edge.
- Una connessione a Internet per la diretta e per aggiornare il calendario. La diretta è disponibile solo dall'Italia.

### Come si usa

1. Scarica [RegiaSchermo.exe](https://github.com/AI-Scuola/regia-schermo/releases/latest/download/RegiaSchermo.exe) e mettilo in una cartella tutta sua.
2. Fai doppio clic: si apre il pannello nel browser. Non serve installare altro. Se compare "PC protetto da Windows", scegli "Ulteriori informazioni" e poi "Esegui comunque": l'exe non ha una firma digitale.
3. Collega lo schermo esterno, premi Windows+P e scegli "Estendi".
4. Nel pannello premi "Apri a tutto schermo".
5. Imposta le durate e collega il calendario.

Per spegnere tutto, premi "Chiudi" nel pannello e poi chiudi la finestra nera di avvio.

### Collegare Google Calendar

1. Apri Google Calendar dal computer.
2. Passa sul nome del calendario, premi i tre puntini e scegli "Impostazioni e condivisione".
3. Sotto "Integra calendario" copia "Indirizzo segreto in formato iCal".
4. Incollalo nel pannello e premi "Collega calendario".

Puoi collegare più calendari. Gli impegni si aggiornano ogni 5 minuti. Finché non colleghi un calendario, lo schermo mostra impegni di esempio. Con un account scolastico l'amministratore può aver disattivato l'indirizzo segreto.

### Se qualcosa non va

- **Lo schermo si apre sul monitor sbagliato:** apri `http://localhost:4321/schermo` sul monitor giusto e premi F11.
- **Si vede solo il calendario:** controlla nel pannello che sia scelto "Alterna" e che il computer sia connesso a Internet.
- **Il pannello dice che la regia non è raggiungibile:** riavvia il programma.

### Dati e riservatezza

- Le impostazioni e gli indirizzi dei calendari restano nella cartella `dati/` accanto al programma, esclusa da Git. Non condividerla: chi ha l'indirizzo segreto può leggere il calendario.
- Il pannello risponde solo sul computer in cui è avviato.
- I titoli e i luoghi degli impegni sono visibili a chiunque guardi lo schermo. Usa un calendario senza dati personali di studenti, famiglie o personale.

### Diretta TV

Il software non contiene né registra trasmissioni: riproduce la diretta dai server Rai. Non è affiliato a Rai o Google. Prima di usarlo in un luogo aperto al pubblico, verifica se servono autorizzazioni.

### Per chi sviluppa

Senza exe: scarica [lo ZIP](https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip), installa [Node.js](https://nodejs.org) 20.16 o successivo e fai doppio clic su `Avvia Regia.bat`. Da terminale: `npm install`, poi `npm start` per avviare e `npm test` per i test. La porta predefinita è 4321 e si cambia con la variabile `PORT`.

`npm run exe` crea `dist/RegiaSchermo.exe` (Node.js 25.5 o successivo). Per pubblicare una nuova versione, aggiorna il numero in `package.json` e carica un tag, per esempio `v1.0.1`: GitHub compila l'exe e lo aggiunge alle Releases.

Dopo aver clonato il repo, un doppio clic su `Attiva sincronizzazione.bat` allinea ogni commit con GitHub e blocca i file che sembrano riservati.

Fa parte di [AI a Scuola](https://github.com/AI-Scuola/aiascuola), la raccolta di software per le scuole.

## English

Regia Schermo ("screen director") alternates the Rai News 24 live stream and the events of a Google calendar on a single screen, with graphics designed to be read from a distance. It suits, for example, a monitor in a school lobby or staff room. The interface is in Italian.

### What it does

- Alternates TV and calendar for the durations you choose, using four different transitions.
- Shows the current or next event in large type, the day's timeline and the following four days.
- Changes colours through the day, with a sun that follows the time.
- If the live stream is unavailable, keeps the calendar on screen and retries by itself.
- Is run from a control panel: durations, instant switch, fixed source, audio and calendars.

### Requirements

- Windows with Google Chrome or Microsoft Edge.
- An Internet connection for the live stream and calendar updates. The stream is only available from Italy.

### How to use it

1. Download [RegiaSchermo.exe](https://github.com/AI-Scuola/regia-schermo/releases/latest/download/RegiaSchermo.exe) and put it in a folder of its own.
2. Double-click it: the control panel opens in your browser. Nothing else needs installing. If "Windows protected your PC" appears, choose "More info", then "Run anyway": the exe is not digitally signed.
3. Connect the external screen, press Windows+P and choose "Extend".
4. In the panel, press "Apri a tutto schermo" (open full screen).
5. Set the durations ("Durata") and connect your calendar.

To shut everything down, press "Chiudi" (close) in the panel, then close the black launcher window.

### Connecting Google Calendar

1. Open Google Calendar on a computer.
2. Hover over the calendar's name, click the three dots and choose "Settings and sharing".
3. Under "Integrate calendar", copy "Secret address in iCal format".
4. Paste it into the panel and press "Collega calendario" (connect calendar).

You can connect more than one calendar. Events refresh every 5 minutes. Until you connect a calendar, the screen shows sample events. On a school account, the administrator may have disabled the secret address.

### Troubleshooting

- **The screen opens on the wrong monitor:** open `http://localhost:4321/schermo` on the right monitor and press F11.
- **Only the calendar is shown:** check that "Alterna" (alternate) is selected in the panel and that the computer is online.
- **The panel says the app cannot be reached:** start the program again.

### Data and privacy

- Settings and calendar addresses stay in the `dati/` folder next to the program, which Git ignores. Do not share it: anyone with the secret address can read the calendar.
- The panel only responds on the computer it runs on.
- Event titles and locations are visible to anyone looking at the screen. Use a calendar without personal data about students, families or staff.

### Live TV

The software neither contains nor records broadcasts: it plays the live stream from Rai's servers. It is not affiliated with Rai or Google. Before using it in a place open to the public, check whether you need authorisation.

### For developers

Without the exe: download [the ZIP](https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip), install [Node.js](https://nodejs.org) 20.16 or later and double-click `Avvia Regia.bat`. From a terminal: `npm install`, then `npm start` to launch and `npm test` for the tests. `npm run exe` builds `dist/RegiaSchermo.exe` (Node.js 25.5 or later); pushing a tag such as `v1.0.1` makes GitHub build and publish it. The default port is 4321; change it with the `PORT` variable.

After cloning, double-click `Attiva sincronizzazione.bat` to sync every commit with GitHub and block files that look confidential.

Part of [AI a Scuola](https://github.com/AI-Scuola/aiascuola), a collection of software for schools.
