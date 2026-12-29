# Regia Schermo

**Autori / Authors:** Enrico Bassi e Liceo Norberto Rosa

[Italiano](#italiano) · [English](#english)

## Italiano

Regia Schermo alterna su un unico schermo la diretta di Rai News 24 e gli impegni di un calendario scritto in Google Fogli, con una grafica pensata per essere letta da lontano. È adatta, per esempio, al monitor dell'atrio o della sala docenti.

### Cosa fa

- Alterna TV e calendario con le durate che scegli, usando quattro transizioni diverse.
- Mette in grande gli impegni di oggi, con quello in corso in evidenza, e a lato, più discreti, quelli di domani.
- Se la diretta non è disponibile, lascia visibile il calendario e riprova da sola.
- Si comanda da un pannello: durate, cambio immediato, sorgente fissa, audio e calendario.

### Cosa serve

- Windows con Google Chrome o Microsoft Edge.
- Una connessione a Internet per la diretta e per aggiornare il calendario. La diretta è disponibile solo dall'Italia.

### Installazione da terminale

Puoi installare dove vuoi, anche su una chiavetta, e non servono permessi di amministratore. Evita solo le cartelle di sistema, come `Programmi`.

In Esplora file apri la cartella che preferisci, scrivi `powershell` nella barra dell'indirizzo e premi Invio. Nella finestra che si apre incolla questi comandi:

```powershell
New-Item -ItemType Directory -Force RegiaSchermo\node
cd RegiaSchermo
curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
tar.exe -xf app.zip --strip-components=1
curl.exe --ssl-no-revoke -fL -o node.zip https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip
tar.exe -xf node.zip -C node --strip-components=1
Remove-Item app.zip, node.zip
```

`--ssl-no-revoke` serve sulle reti che bloccano il controllo dei certificati revocati, dove altrimenti il download si ferma. Il certificato del sito viene comunque verificato.

Programma e Node.js finiscono in una nuova cartella `RegiaSchermo`. Per avviare, nella stessa finestra:

```powershell
.\node\node.exe server.js --apri
```

Per avere un'icona sul desktop, apri PowerShell dentro `RegiaSchermo` allo stesso modo e incolla:

```powershell
if (Test-Path node\node.exe) { $l = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Regia Schermo.lnk'); $l.TargetPath = "$PWD\node\node.exe"; $l.Arguments = 'server.js --apri'; $l.WorkingDirectory = "$PWD"; $l.Save() } else { 'Cartella sbagliata: apri PowerShell dentro RegiaSchermo' }
```

L'icona avvia direttamente Node.js, che ha una firma digitale: usala al posto di `Avvia Regia.bat`, che il Controllo intelligente delle app di Windows può bloccare.

Se sposti o rinomini la cartella il programma funziona ancora: ripeti solo il comando dell'icona, che ricorda il vecchio posto.

Per aggiornare, chiudi il programma, apri PowerShell dentro `RegiaSchermo` e incolla. Le impostazioni restano:

```powershell
if (Test-Path server.js) {
  curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
  tar.exe -xf app.zip --strip-components=1
  Remove-Item app.zip
} else { 'Cartella sbagliata: apri PowerShell dentro RegiaSchermo' }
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
- **Rai News 24 non parte:** il pannello scrive il motivo sotto il conto alla rovescia. Se la rete della scuola blocca `mediapolis.rai.it` o `akamaized.net`, chi la gestisce deve consentirli.
- **Il pannello dice che la regia non è raggiungibile:** riavvia il programma.

### Dati e riservatezza

- Le impostazioni, il link e l'ultima copia del foglio restano nella cartella `dati/` accanto al programma, esclusa da Git. Non condividerla.
- Con la condivisione tramite link, chiunque abbia il link vede tutto il foglio, non solo oggi e domani.
- Il pannello risponde solo sul computer in cui è avviato.
- I titoli e i luoghi degli impegni sono visibili a chiunque guardi lo schermo. Usa un calendario senza dati personali di studenti, famiglie o personale.

### Diretta TV

Il software non contiene né registra trasmissioni: riproduce la diretta dai server Rai. Non è affiliato a Rai o Google. Prima di usarlo in un luogo aperto al pubblico, verifica se servono autorizzazioni.

### Per chi sviluppa

Con [Node.js](https://nodejs.org) 20.16 o successivo già installato bastano `npm start` per avviare e `npm test` per i test, senza `npm install`. La porta predefinita è 4321 e si cambia con la variabile `PORT`.

L'installazione scarica sempre il ramo `main`: ogni modifica caricata lì è subito disponibile a chi installa o aggiorna.

Dopo aver clonato il repo, un doppio clic su `Attiva sincronizzazione.bat` allinea ogni commit con GitHub e blocca i file che sembrano riservati.

Fa parte di [AI a Scuola](https://github.com/AI-Scuola/aiascuola), la raccolta di software per le scuole.

## English

Regia Schermo ("screen director") alternates the Rai News 24 live stream and the events of a calendar kept in Google Sheets on a single screen, with graphics designed to be read from a distance. It suits, for example, a monitor in a school lobby or staff room. The interface is in Italian.

### What it does

- Alternates TV and calendar for the durations you choose, using four different transitions.
- Shows today's events large, highlighting the one in progress, with tomorrow's in a quieter side column.
- If the live stream is unavailable, keeps the calendar on screen and retries by itself.
- Is run from a control panel: durations, instant switch, fixed source, audio and calendar.

### Requirements

- Windows with Google Chrome or Microsoft Edge.
- An Internet connection for the live stream and calendar updates. The stream is only available from Italy.

### Installing from the terminal

You can install it wherever you like, even on a USB stick, and administrator rights are not needed. Just avoid system folders such as `Program Files`.

In File Explorer open the folder you prefer, type `powershell` in the address bar and press Enter. In the window that opens, paste these commands:

```powershell
New-Item -ItemType Directory -Force RegiaSchermo\node
cd RegiaSchermo
curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
tar.exe -xf app.zip --strip-components=1
curl.exe --ssl-no-revoke -fL -o node.zip https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip
tar.exe -xf node.zip -C node --strip-components=1
Remove-Item app.zip, node.zip
```

`--ssl-no-revoke` is needed on networks that block the check for revoked certificates, where the download would otherwise stop. The site's certificate is still verified.

The program and Node.js go into a new `RegiaSchermo` folder. To start, in the same window:

```powershell
.\node\node.exe server.js --apri
```

To get a desktop icon, open PowerShell inside `RegiaSchermo` in the same way and paste:

```powershell
if (Test-Path node\node.exe) { $l = (New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Regia Schermo.lnk'); $l.TargetPath = "$PWD\node\node.exe"; $l.Arguments = 'server.js --apri'; $l.WorkingDirectory = "$PWD"; $l.Save() } else { 'Wrong folder: open PowerShell inside RegiaSchermo' }
```

The icon starts Node.js directly, which is digitally signed: use it instead of `Avvia Regia.bat`, which Windows Smart App Control may block.

If you move or rename the folder the program still works: just repeat the icon command, which remembers the old location.

To update, close the program, open PowerShell inside `RegiaSchermo` and paste. Your settings are kept:

```powershell
if (Test-Path server.js) {
  curl.exe --ssl-no-revoke -fL -o app.zip https://github.com/AI-Scuola/regia-schermo/archive/refs/heads/main.zip
  tar.exe -xf app.zip --strip-components=1
  Remove-Item app.zip
} else { 'Wrong folder: open PowerShell inside RegiaSchermo' }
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
- **Rai News 24 does not start:** the panel shows the reason below the countdown. If the school network blocks `mediapolis.rai.it` or `akamaized.net`, whoever manages it must allow them.
- **The panel says the app cannot be reached:** start the program again.

### Data and privacy

- Settings, the link and the last copy of the sheet stay in the `dati/` folder next to the program, which Git ignores. Do not share it.
- With link sharing, anyone who has the link can see the whole sheet, not just today and tomorrow.
- The panel only responds on the computer it runs on.
- Event titles and locations are visible to anyone looking at the screen. Use a calendar without personal data about students, families or staff.

### Live TV

The software neither contains nor records broadcasts: it plays the live stream from Rai's servers. It is not affiliated with Rai or Google. Before using it in a place open to the public, check whether you need authorisation.

### For developers

With [Node.js](https://nodejs.org) 20.16 or later already installed, `npm start` launches the program and `npm test` runs the tests, with no `npm install`. The installation always downloads the `main` branch, so every change pushed there is immediately available to anyone installing or updating. The default port is 4321; change it with the `PORT` variable.

After cloning, double-click `Attiva sincronizzazione.bat` to sync every commit with GitHub and block files that look confidential.

Part of [AI a Scuola](https://github.com/AI-Scuola/aiascuola), a collection of software for schools.

## Licenza e crediti

Copyright © 2026 Enrico Bassi e Liceo Norberto Rosa.

Regia Schermo è software libero, distribuito con licenza [EUPL-1.2](LICENSE) (European Union Public Licence): puoi usarlo, modificarlo e ridistribuirlo. Se distribuisci una versione modificata, o la fai usare ad altri in rete, devi renderne disponibile il codice con la stessa licenza o con una compatibile. Il programma è fornito senza garanzie. Il testo ufficiale in italiano è su [Joinup](https://joinup.ec.europa.eu/collection/eupl/eupl-text-eupl-12).

La licenza non riguarda il logo del Liceo Norberto Rosa, né i componenti di terzi, che mantengono le proprie:

- [hls.js](https://github.com/video-dev/hls.js) (Apache-2.0), testo in `public/hls-LICENZA.txt`.
- Carattere Titillium Web: SIL Open Font License, testo in `public/font/LICENZA-OFL.txt`.
- I marchi Rai e Google appartengono ai rispettivi titolari.

### License and credits

Copyright © 2026 Enrico Bassi e Liceo Norberto Rosa.

Regia Schermo is free software, released under the [EUPL-1.2](LICENSE). The licence does not cover the Liceo Norberto Rosa logo or third-party components, which keep their own licences (listed above).
