# Regia Schermo

[Italiano](#italiano) · [English](#english)

## Italiano

Regia Schermo alterna su un unico schermo la diretta di Rai News 24 e gli impegni di un calendario scritto in Google Fogli, con una grafica pensata per essere letta da lontano. È adatta, per esempio, al monitor dell'atrio o della sala docenti.

### Cosa fa

- Alterna TV e calendario con le durate che scegli, usando quattro transizioni diverse.
- Mostra in grande l'impegno in corso o il prossimo, la linea della giornata e i quattro giorni successivi.
- Mette in grande gli impegni di oggi, con quello in corso in evidenza, e a lato, più discreti, quelli di domani.
- Se la diretta non è disponibile, lascia visibile il calendario e riprova da sola.
- Si comanda da un pannello: durate, cambio immediato, sorgente fissa, audio e calendario.

### Cosa serve

- Windows con Google Chrome o Microsoft Edge.
- Una connessione a Internet per la diretta e per aggiornare il calendario. La diretta è disponibile solo dall'Italia.

### Installazione da terminale

Non servono permessi di amministratore. Apri PowerShell dal menu Start, incolla questi comandi e premi Invio:

```powershell
New-Item -ItemType Directory -Force "$HOME\RegiaSchermo\node"
cd "$HOME\RegiaSchermo"
curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
tar.exe -xf app.zip --strip-components=1
curl.exe --ssl-no-revoke -fL -o node.zip https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip
tar.exe -xf node.zip -C node --strip-components=1
Remove-Item app.zip, node.zip
```

`--ssl-no-revoke` serve sulle reti che bloccano il controllo dei certificati revocati, dove altrimenti il download si ferma. Il certificato del sito viene comunque verificato.

Programma e Node.js finiscono nella cartella `RegiaSchermo` del tuo utente. Per avviare:

```powershell
& "$HOME\RegiaSchermo\Avvia Regia.bat"
```

Per avere un'icona sul desktop, una volta sola:

```powershell
$l = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Regia Schermo.lnk'); $l.TargetPath = "$HOME\RegiaSchermo\Avvia Regia.bat"; $l.Save()
```

Per aggiornare, chiudi il programma e usa questi comandi. Le impostazioni restano:

```powershell
cd "$HOME\RegiaSchermo"
curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
tar.exe -xf app.zip --strip-components=1
Remove-Item app.zip
```

Per disinstallare, cancella la cartella `RegiaSchermo`.

### Come si usa

1. Avvia il programma: si apre il pannello nel browser.
2. Collega lo schermo esterno, premi Windows+P e scegli "Estendi".
3. Nel pannello premi "Apri a tutto schermo".
4. Imposta le durate e collega il calendario.

Per spegnere tutto, premi "Chiudi" nel pannello e poi chiudi la finestra nera di avvio.

### Collegare il foglio

1. Chi gestisce il foglio apre "Condividi" e imposta "Chiunque abbia il link: Visualizzatore".
2. Apri il foglio sulla scheda del calendario e copia l'indirizzo dalla barra del browser.
3. Incollalo nel pannello e premi "Collega foglio".

L'app legge soltanto, ogni 5 minuti, e non modifica mai il foglio. Se il foglio non si può condividere, scaricalo in formato CSV e carica la copia dal pannello: in quel caso non si aggiorna da sola. Finché non colleghi nulla, lo schermo mostra impegni di esempio.

Il foglio deve avere, per ogni mese, una riga con anno e nome del mese, una con i giorni da lunedì a domenica e poi, per ogni settimana, una riga con i numeri e una con gli impegni. Più impegni nella stessa casella vanno separati da un a capo e un trattino, per esempio: `- Corso di scacchi, aula 12, ore 14:10 - 16:00`.

### Se qualcosa non va

- **Lo schermo si apre sul monitor sbagliato:** apri `http://localhost:4321/schermo` sul monitor giusto e premi F11.
- **Si vede solo il calendario:** controlla nel pannello che sia scelto "Alterna" e che il computer sia connesso a Internet.
- **Il pannello dice che la regia non è raggiungibile:** riavvia il programma.

### Versione web

Se non puoi installare il programma, apri [Regia Schermo nel browser](https://ai-scuola.github.io/regia-schermo/) con Chrome o Edge: non si installa nulla.

1. Collega lo schermo esterno, premi Windows+P e scegli "Estendi".
2. Premi "Apri lo schermo" e, se serve, trascina la finestra sullo schermo esterno.
3. Nella finestra di RaiPlay avvia la diretta, regola il volume e premi F11.
4. Torna al pannello e premi "Avvia l'alternanza". Dopo 10 secondi compare il calendario: se il browser lo blocca, consenti i popup per questo sito.

La versione web trasmette Rai News 24. Rai non consente di mostrarla dentro altri siti, quindi il pannello apre la pagina ufficiale di RaiPlay sullo schermo e, quando tocca al calendario, gli apre sopra una finestra che poi chiude. Per questo:

- nella finestra di RaiPlay la diretta, il volume e lo schermo intero (F11) si avviano a mano;
- vanno consentiti i popup per questo sito, e il pannello deve restare aperto;
- il calendario ha in alto la barra della finestra, e l'audio della diretta continua anche mentre lo si vede;
- a ogni cambio la finestra va in primo piano: meglio non usare il computer per altro.

In alternativa si può scegliere dal pannello una diretta di YouTube, per esempio Euronews in italiano: lì un solo schermo intero contiene tutto e l'audio si regola dal pannello, ma YouTube può inserire pubblicità, che dopo pochi secondi viene coperta dal calendario.

Impostazioni, link e copia del foglio restano nel browser in uso. Il browser si collega a RaiPlay o YouTube per la diretta e a Google per il foglio; a computer riavviato bisogna riaprire e avviare lo schermo.

### Dati e riservatezza

- Le impostazioni, il link e l'ultima copia del foglio restano nella cartella `dati/` accanto al programma, esclusa da Git. Non condividerla.
- Con la condivisione tramite link, chiunque abbia il link vede tutto il foglio, non solo oggi e domani.
- Il pannello risponde solo sul computer in cui è avviato.
- I titoli e i luoghi degli impegni sono visibili a chiunque guardi lo schermo. Usa un calendario senza dati personali di studenti, famiglie o personale.

### Diretta TV

Il software non contiene né registra trasmissioni: riproduce la diretta dai server Rai. Non è affiliato a Rai o Google. Prima di usarlo in un luogo aperto al pubblico, verifica se servono autorizzazioni.

### Per chi sviluppa

Con [Node.js](https://nodejs.org) 20.16 o successivo già installato bastano `npm start` per avviare e `npm test` per i test, senza `npm install`. La porta predefinita è 4321 e si cambia con la variabile `PORT`.

`npm install` e `npm run exe` creano `dist/RegiaSchermo.exe` (Node.js 25.5 o successivo), che Windows può bloccare perché non ha una firma digitale. Per pubblicare una nuova versione, aggiorna il numero in `package.json` e carica un tag, per esempio `v1.0.1`: GitHub compila l'exe e lo aggiunge alle Releases.

Dopo aver clonato il repo, un doppio clic su `Attiva sincronizzazione.bat` allinea ogni commit con GitHub e blocca i file che sembrano riservati.

Fa parte di [AI a Scuola](https://github.com/AI-Scuola/aiascuola), la raccolta di software per le scuole.

## English

Regia Schermo ("screen director") alternates the Rai News 24 live stream and the events of a calendar kept in Google Sheets on a single screen, with graphics designed to be read from a distance. It suits, for example, a monitor in a school lobby or staff room. The interface is in Italian.

### What it does

- Alternates TV and calendar for the durations you choose, using four different transitions.
- Shows the current or next event in large type, the day's timeline and the following four days.
- Shows today's events large, highlighting the one in progress, with tomorrow's in a quieter side column.
- If the live stream is unavailable, keeps the calendar on screen and retries by itself.
- Is run from a control panel: durations, instant switch, fixed source, audio and calendar.

### Requirements

- Windows with Google Chrome or Microsoft Edge.
- An Internet connection for the live stream and calendar updates. The stream is only available from Italy.

### Installing from the terminal

Administrator rights are not needed. Open PowerShell from the Start menu, paste these commands and press Enter:

```powershell
New-Item -ItemType Directory -Force "$HOME\RegiaSchermo\node"
cd "$HOME\RegiaSchermo"
curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
tar.exe -xf app.zip --strip-components=1
curl.exe --ssl-no-revoke -fL -o node.zip https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip
tar.exe -xf node.zip -C node --strip-components=1
Remove-Item app.zip, node.zip
```

`--ssl-no-revoke` is needed on networks that block the check for revoked certificates, where the download would otherwise stop. The site's certificate is still verified.

The program and Node.js go into the `RegiaSchermo` folder of your user. To start:

```powershell
& "$HOME\RegiaSchermo\Avvia Regia.bat"
```

To get a desktop icon, only once:

```powershell
$l = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Regia Schermo.lnk'); $l.TargetPath = "$HOME\RegiaSchermo\Avvia Regia.bat"; $l.Save()
```

To update, close the program and use these commands. Your settings are kept:

```powershell
cd "$HOME\RegiaSchermo"
curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
tar.exe -xf app.zip --strip-components=1
Remove-Item app.zip
```

To uninstall, delete the `RegiaSchermo` folder.

### How to use it

1. Start the program: the control panel opens in your browser.
2. Connect the external screen, press Windows+P and choose "Extend".
3. In the panel, press "Apri a tutto schermo" (open full screen).
4. Set the durations ("Durata") and connect your calendar.

To shut everything down, press "Chiudi" (close) in the panel, then close the black launcher window.

### Connecting the sheet

1. Whoever manages the sheet opens "Share" and sets "Anyone with the link: Viewer".
2. Open the sheet on the calendar tab and copy the address from the browser bar.
3. Paste it into the panel and press "Collega foglio" (connect sheet).

The app only reads the sheet, every 5 minutes, and never changes it. If the sheet cannot be shared, download it as CSV and upload the copy from the panel; a copy does not update by itself. Until you connect something, the screen shows sample events.

For each month the sheet needs a row with the year and the Italian month name, a row with the weekdays from Monday to Sunday and then, for each week, a row of day numbers and a row of events. Separate several events in one cell with a line break and a dash, for example: `- Corso di scacchi, aula 12, ore 14:10 - 16:00`.

### Troubleshooting

- **The screen opens on the wrong monitor:** open `http://localhost:4321/schermo` on the right monitor and press F11.
- **Only the calendar is shown:** check that "Alterna" (alternate) is selected in the panel and that the computer is online.
- **The panel says the app cannot be reached:** start the program again.

### Web version

If you cannot install the program, open [Regia Schermo in the browser](https://ai-scuola.github.io/regia-schermo/) with Chrome or Edge: nothing to install.

1. Connect the external screen, press Windows+P and choose "Extend".
2. Press "Apri lo schermo" (open the screen) and, if needed, drag the window to the external screen.
3. In the RaiPlay window start the stream, set the volume and press F11.
4. Go back to the panel and press "Avvia l'alternanza" (start alternating). The calendar appears after 10 seconds: if the browser blocks it, allow pop-ups for this site.

The web version plays Rai News 24. Rai does not allow it to be shown inside other sites, so the panel opens the official RaiPlay page on the screen and, when it is the calendar's turn, opens a window on top of it and then closes it. For this reason:

- in the RaiPlay window you start the stream, the volume and full screen (F11) by hand;
- pop-ups must be allowed for this site, and the panel must stay open;
- the calendar has a window title bar at the top, and the stream's audio continues while the calendar is shown;
- each switch brings a window to the front: avoid using the computer for anything else.

Alternatively you can choose a YouTube live stream in the panel, such as Euronews in Italian: there a single full screen holds everything and the audio is set from the panel, but YouTube may insert adverts, which the calendar covers after a few seconds.

Settings, the link and the copy of the sheet stay in the browser you use. The browser connects to RaiPlay or YouTube for the stream and to Google for the sheet; after restarting the computer you need to open and start the screen again.

### Data and privacy

- Settings, the link and the last copy of the sheet stay in the `dati/` folder next to the program, which Git ignores. Do not share it.
- With link sharing, anyone who has the link can see the whole sheet, not just today and tomorrow.
- The panel only responds on the computer it runs on.
- Event titles and locations are visible to anyone looking at the screen. Use a calendar without personal data about students, families or staff.

### Live TV

The software neither contains nor records broadcasts: it plays the live stream from Rai's servers. It is not affiliated with Rai or Google. Before using it in a place open to the public, check whether you need authorisation.

### For developers

With [Node.js](https://nodejs.org) 20.16 or later already installed, `npm start` launches the program and `npm test` runs the tests, with no `npm install`. `npm install` and `npm run exe` build `dist/RegiaSchermo.exe` (Node.js 25.5 or later), which Windows may block because it is not signed; pushing a tag such as `v1.0.1` makes GitHub build and publish it. The default port is 4321; change it with the `PORT` variable.

After cloning, double-click `Attiva sincronizzazione.bat` to sync every commit with GitHub and block files that look confidential.

Part of [AI a Scuola](https://github.com/AI-Scuola/aiascuola), a collection of software for schools.
