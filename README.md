# Piano da scrivania

Una tastiera di carta a grandezza reale, il telefono che guarda le dita, il suono in cuffia.

## Con la tastiera del computer
Scegli «Tastiera del computer» in alto. Le mani stanno affiancate come quando scrivi: la sinistra su Q W E R T (dal Do sotto il Do centrale), la destra da Y in poi (dal Do centrale). F, G e H sono le tre note tra le due mani. I tasti neri sono nella fila dei numeri, la barra spaziatrice è il pedale. Con Chrome ed Edge le lettere seguono la disposizione impostata in Windows.
Insegna note, ritmo e dita, ma non le distanze di un piano vero: per quelle c'è la tastiera di carta.

## Tutto dal telefono
Apri https://paol01.github.io/Virtual-Piano/ con Chrome sul telefono e tienilo in orizzontale di fronte a te, oltre la tastiera, con lo schermo verso di te. Le immagini restano sul telefono.

## Come si usa sul PC
1. Apri `Piano da scrivania.html` con **Chrome o Edge** (doppio clic). Non serve installare nulla né internet.
2. **Stampa**: fogli A4 in orizzontale, scala 100%. La riga di controllo deve misurare 10 cm.
3. **Telecamera**: collega il telefono da Impostazioni di Windows, Bluetooth e dispositivi, Dispositivi mobili, «Usa come fotocamera connessa». Mettilo oltre la tastiera, a circa 40 cm di altezza e 25 cm di distanza (3 ottave).
   Tieni una mano sulla tastiera come per suonare: l'immagine si raddrizza da sola. Altrimenti usa «Gira» e «Specchia».
4. **Allinea**: trascina A, B, C e D sugli angoli stampati.
5. **Suona**: inizia da «Aspetta me», lezione 1.

## Se qualcosa non va
- Note che non partono: alza la sensibilità. Note che partono da sole: abbassala, oppure usa un microfono appoggiato al tavolo.
- Tasto accanto a quello giusto: rifai l'allineamento. Basta spostare di poco il telefono o il foglio per sbagliare.
- Suono in ritardo: usa cuffie con il filo (il Bluetooth aggiunge ritardo) e più luce.

## Limiti
La carta non ha peso né corsa: insegna note, lettura, ritmo, diteggiatura e distanze, non la forza delle dita né il tocco. Il dito va alzato un paio di centimetri prima di ogni nota.

## Per chi modifica il codice
`npm install`, poi `node build.mjs` ricrea il file in `dist/`. Prove: `node --test test/core.test.mjs test/lessons.test.mjs`.
`assets/hand_landmarker.task` è il modello MediaPipe Hand Landmarker di Google.

Suoni: Salamander Grand Piano V3 di Alexander Holm, CC BY 3.0, accorciati e convertiti in mono. Riconoscimento delle mani: MediaPipe, Apache 2.0. Caratteri: Gabarito e Atkinson Hyperlegible Next, SIL OFL 1.1.
