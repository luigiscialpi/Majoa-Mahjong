# Prove su dispositivo — Majoa Mahjong

> **Stato: DRAFT.** Elenco delle prove che non si possono fare in chat (`docs/decisioni-tecniche.md`, regola 8). Ogni prova ha passi, esito atteso e un modo per farla con `adb`, così la può eseguire una persona o un'IA che abbia un emulatore o un dispositivo collegato. Dove una prova è stata fatta, qui si scrive su che dispositivo e quando; dove non è stata fatta resta «Da fare». Ogni patch con interfaccia aggiunge qui le sue prove.

## Come eseguire le prove con adb

Pacchetto: `it.luigiscialpi.majoa`. Serve un dispositivo o un emulatore Android con `adb devices` che lo mostra, e una build di sviluppo (`npm run android`) o `--no-dev`. Le build di sviluppo sono debuggabili, quindi `run-as` funziona.

- **Avvio e arresto:** `adb shell monkey -p it.luigiscialpi.majoa -c android.intent.category.LAUNCHER 1`; `adb shell am force-stop it.luigiscialpi.majoa`.
- **Log:** `adb logcat -c` prima della prova, poi `adb logcat -d -s ReactNativeJS AndroidRuntime ExpoModulesCore` e `adb logcat -b crash -d`.
- **Schermata:** `adb exec-out screencap -p > /tmp/prova.png`.
- **Albero della schermata:** `adb shell uiautomator dump /sdcard/ui.xml && adb pull /sdcard/ui.xml /tmp/ui.xml`. Il `testID` dei componenti compare come `resource-id`, l'`accessibilityLabel` come `content-desc`; i `bounds` danno il punto da toccare con `adb shell input tap X Y` (centro del rettangolo).
- **Dati salvati:** `adb exec-out run-as it.luigiscialpi.majoa cat files/SQLite/majoa.db > /tmp/majoa.db`, poi `sqlite3 /tmp/majoa.db "select slot, json from save"` (righe `progress` e `game`). Per mettere un documento di prova: `adb shell run-as it.luigiscialpi.majoa sh -c 'cat > files/SQLite/majoa.db' < prova.db` a app chiusa.
- **Limite:** i record dei livelli hanno una firma del contenuto (`docs/salvataggi.md`); un documento di progressi scritto a mano senza firme vale solo per la prova di migrazione dal formato 1.

## Prove da fare

### P1. Barra di navigazione in basso (patch 0194)
Da fare. Su telefono con navigazione a gesti, con tre pulsanti e su emulatore di tablet.
1. Aprire l'app: la mappa mostra la barra con «Mappa», «Giochi», «Album» e «Impostazioni», in questo ordine.
2. Toccare «Impostazioni»: si apre senza pulsante Indietro; toccare «Mappa»: si torna.
3. Guardare lo spazio tra l'ultimo contenuto e la barra, sia nella mappa sia nelle impostazioni: nessuno spazio vuoto in più (la barra prende il margine inferiore, `TabScreen` lo toglie alle schermate).
4. Avviare un livello: la barra non c'è e la partita è a tutto schermo; uscendo si torna alla mappa con la barra.
Atteso: nessuna sovrapposizione con la barra di sistema. Automatizzabile: sì (dump dei `resource-id` `tab-map` e `tab-settings`, tocco, screenshot).

### P2. Migrazione dei progressi (formati 1, 2 e 3 verso il 4)
Da fare. Con un database vero, anche precedente alle firme.
1. Con l'app chiusa, mettere in `majoa.db` un documento `progress` di versione 1 (poi 2 e 3), con qualche livello vinto.
2. Aprire l'app: la mappa mostra le stelle già ottenute e nessun errore.
3. Vincere un livello, chiudere e leggere `majoa.db`: il documento ha `version` 4, `giftCards` e `puzzles` (`{}`).
Atteso: nessuna perdita di stelle, ✨ né regali già aperti. Automatizzabile: sì, tutta.

### P3. Carta del regalo d'isola
Da fare, finché non c'è la schermata Album si legge solo dal database.
1. Aprire un'isola con regalo (l'Isola degli animali, poi le isole di tema).
2. Leggere `progress`: `giftCards` ha una carta nuova dell'album di quel tema (`dogs…`, `cats…` e così via per Animali; `sweets…`, `art…` per le isole di tema).
3. Ripetere con lo stesso salvataggio: la carta è la stessa (seme dell'isola).
Atteso: a collezione completa nessuna carta, solo ✨. Automatizzabile: parziale (serve arrivare all'apertura dell'isola giocando).

### P4. Percorso fino al livello 20, anticipazione e isola 2
Da fare. Giocare o far giocare i livelli fino al 20.
1. Finire il livello 20: compare l'anticipazione del livello speciale (Tris) dell'isola dopo.
2. Aprire l'isola 2: regalo ✨ e mappa con i numeri giusti.
3. Il Tris al primo posto dell'isola 2 si apre con la spiegazione prima del livello; con la spunta «Non mostrare più» non ricompare, e dalle Impostazioni si ripristina.
Automatizzabile: parziale (la partita va giocata con tocchi sulle tessere).

### P5. Sala dei Tris dell'originale
Da fare. Dopo il primo Tris vinto la scheda compare in fondo alla mappa; i dieci Tris (91–100) si giocano a gruppi di 3. Automatizzabile: parziale.

### P6. Errore `NullPointerException` su `NativeDatabase.prepareAsync`
Da fare. Intermittente, già descritto in `docs/salvataggi.md`.
1. `adb logcat -c`, poi 20 volte di fila: `am force-stop`, avvio, attesa 3 s, `adb logcat -b crash -d` (salvare lo stack se compare).
2. Ripetere in build di sviluppo e `--no-dev`, e con Fast Refresh acceso.
Atteso: nessun arresto; se compare, conservare lo stack completo e la versione di `expo-sqlite`. Automatizzabile: sì, tutta.

### P7. Funzioni già costruite ma non ancora provate sul dispositivo
Da fare, una riga ciascuna: difficoltà nelle Impostazioni (sei profili, punti ●○ e nota sulla Modalità comoda), daltonismo e alto contrasto in partita, evidenzia-uguali acceso di base e spegnibile, lingue IT/EN/FR dalla mappa, audio e vibrazione. Esito atteso: come nelle tabelle di `docs/resa-visiva.md`. Automatizzabile: parziale (screenshot da confrontare a occhio).

### P8. Memory (patch 0201)
Difetto B1, visto il 6 dic 2026 su Samsung Galaxy A36 (`SM_A366B`, Android 17, commit `aca5bed`) in Memory Facile: le carte girate restavano bianche anche ai giri successivi (circa 1,4 s a 60 fps, fino al rigiro), senza errori in `ReactNativeJS` né nei crash; le caselle date del Sudoku non lo mostravano. Causa: su Android Fabric una vista con `overflow: 'hidden'` e senza `borderWidth` ritaglia i figli (`NaN` nei `BorderInsets`), e `cardUp` non aveva il `borderWidth`. Corretto in `023814d` (con la miniatura `flat` per Memory) e, per le altre viste con `overflow: 'hidden'`, nella 0224 (P16). Riprovato il 7 dic 2026 sul Galaxy A36 (commit `eeab3c1`): il bianco è sparito in Facile, Medio e Difficile, sia al primo giro sia al rigiro della stessa carta, con 142-208 colori distinti nel ritaglio di una carta girata (prima solo il crema `#fbf6e6`).
Parziale: passo 7 provato il 7 dic 2026 su Samsung Galaxy A36 (`SM_A366B`, Android 17, commit `eeab3c1`); restano da fare i passi 1–6. Si apre dalla scheda Giochi (P9) o, per automatizzare, con il link: `adb shell am start -a android.intent.action.VIEW -d "majoa://puzzle?id=memory&difficulty=easy" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito (`progress.coins`). Griglie: facile 3×4, medio 4×4, difficile 4×5; carte larghe circa 70-100 dp, senza uscire dallo schermo.
2. Due carte uguali restano girate, due diverse si rigirano dopo circa 0,8 s e nel frattempo le altre carte non si girano; «Tentativi» sale a ogni coppia girata.
3. Aiuto: mostra tutte le carte per circa 1,5 s, ne restano 3, 2, 1, 0; dopo il terzo compare «Non ci sono più aiuti»; con un aiuto usato compare «con aiuto: massimo 2 ★».
4. Vittoria: dopo circa 0,7 s compare «Bravo!» con le stelle (3 fino a metà coppie di errori, 2 fino a un numero di errori uguale alle coppie, poi 1) e «+2 ✨» solo alla prima vittoria della coppia gioco e difficoltà; `progress.puzzles` ha la chiave `memory:easy` con le stelle migliori.
5. Uscita: con il tasto ‹ o con il tasto Indietro di sistema, prima di ogni tentativo la ✨ torna (anche con una carta girata); dopo un tentativo no.
6. Senza ✨: con `coins` a 0 nel database (documento v4 `{"version":4,"levels":{},"coins":0,"giftsOpened":[],"giftCards":[],"puzzles":{}}`) compare l'avviso e nessuna carta.
7. Le carte girate mostrano il disegno dell'animale al centro su fondo crema, senza bianco, a ogni giro (prima carta, seconda e rigirate) in Facile, Medio e Difficile (difetto B1, sotto).
Atteso: nessuna perdita di ✨ chiudendo l'app a metà (il costo è già scritto). Automatizzabile: in gran parte (`resource-id` `memory-card-N`, `memory-hint`, `memory-back`, `memory-attempts`; per trovare le coppie serve lo screenshot o l'aiuto, perché i disegni sono immagini).

### P9. Scheda Giochi (patch 0203)
Parziale: passi 1–2 provati il 6 dic 2026 su Samsung Galaxy A36 (`SM_A366B`, Android 17, commit `f26c973`) e passi 4–5 (0 ✨, titolo in inglese) con il commit `aca5bed`; resta il passo 3 (giocare e tornare con le stelle aggiornate, visto solo in parte in P14) e il francese del passo 5.
1. Toccare «Giochi» nella barra: titolo «Giochi», le ✨ a destra, sotto il titolo il sottotitolo centrato in azzurro chiaro («Spendi le monete per giocare: un rompicapo costa 1 moneta…»), dieci righe con i nomi dell'originale (Memory, Pezzo mancante, Sudoku degli animali, Puzzle scorrevole, Labirinto, Trova le differenze, Smista i barattoli, Collega le coppie, Cerca parole, Unisci i puntini).
2. Memory, Pezzo mancante, Sudoku, Puzzle scorrevole, Labirinto, Trova le differenze, Smista i barattoli e Collega le coppie hanno i pulsanti «Facile», «Medio» e «Difficile», ognuno con le stelle migliori (☆☆☆ se mai vinto); gli altri due (Cerca parole, Unisci i puntini) dicono «In arrivo» e non rispondono al tocco. Il Labirinto (patch 0241), Trova le differenze (patch 0243) Smista i barattoli (patch 0245) e Collega le coppie (patch 0249) sono nella scheda e non sono ancora provati sul telefono (P23, P24, P25 e P26).
3. Toccare «Facile»: si apre Memory 3×4 e le ✨ calano di 1; vincere e tornare indietro: sulla scheda le stelle e le ✨ sono aggiornate.
4. Con 0 ✨ (documento v4 con `coins` a 0, come in P8) i pulsanti sono grigi e non aprono niente; toccandone uno suona «blocked» con la vibrazione di avvertimento e il sottotitolo diventa per 2,6 s la riga rossa «Monete insufficienti. Guadagna stelle e raccogli tessere d'oro.», poi torna quello di prima (toccando ancora, i 2,6 s ricominciano dall'ultimo tocco); con 1 ✨ si apre e il sottotitolo non cambia.
5. Cambiare la lingua dalla mappa (IT, EN, FR): titolo e nomi cambiano («Games», «Jeux»).
Atteso: la scheda resta nella barra anche dopo aver giocato, e la riga rossa non sposta le righe sotto (sostituisce il sottotitolo). Automatizzabile: sì (`resource-id` `tab-games`, `games-sub` per il sottotitolo e la riga rossa, `games-memory-easy|medium|hard`, `games-missingPiece-easy|medium|hard`, `games-sudoku-easy|medium|hard`, `games-sliding-easy|medium|hard`, `games-maze-easy|medium|hard`, `games-differences-easy|medium|hard`, `games-jars-easy|medium|hard`, `games-links-easy|medium|hard`, `games-<rompicapo>-<difficoltà>-stars`, `games-coins`).

### P10. Sudoku degli animali (patch 0207)
Da fare. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d "majoa://puzzle?id=sudoku&difficulty=easy" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito. La cornice (indietro, titolo, ✨, errori, aiuto) è la stessa di Memory (P8).
2. La griglia 4×4 ha 6, 8 o 10 caselle vuote (facile, medio, difficile); le caselle vuote sono crema chiaro e quelle date beige più scuro, e non si scelgono; sotto ci sono i quattro animali e la gomma ⌫ (aspetto dettagliato in P19). Griglia e animali stanno nello schermo, anche su un telefono stretto (se non ci stanno scorre).
3. Si sceglie una casella vuota (anello arancione di 4 dp) e poi un animale: quello giusto entra e la casella resta scelta; uno sbagliato non entra, «Errori» sale e l'anello della casella diventa rosso per circa 0,45 s. La gomma svuota una casella.
4. Aiuto: riempie una casella sbagliata o vuota a caso e toglie la scelta; ne restano 2, 1, 0; dopo il terzo compare «Non ci sono più aiuti»; con un aiuto usato compare «con aiuto: massimo 2 ★».
5. Vittoria: dopo circa 0,4 s compare «Bravo!»: 3 stelle senza errori, 2 con uno o due errori, 1 con più errori (al massimo 2 con un aiuto), e «+2 ✨» solo alla prima vittoria della coppia; `progress.puzzles` ha la chiave `sudoku:easy` (o `medium`, `hard`) con le stelle migliori.
6. Uscita: con ‹ o con il tasto Indietro di sistema la ✨ torna solo se non si è messo né tolto nessun animale (scegliere una casella o usare l'aiuto non conta); dopo un animale, anche sbagliato, no.
7. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessuna griglia.
Atteso: nessuna perdita di ✨ chiudendo l'app a metà. Automatizzabile: in gran parte (`resource-id` `sudoku-cell-N`, `sudoku-pick-N`, `sudoku-erase`, `sudoku-errors`, `sudoku-hint`, `sudoku-back`, `sudoku-coins`; per sapere quale animale è giusto serve lo screenshot o l'aiuto).

### P11. Puzzle scorrevole (patch 0211)
Da fare. È la prova più importante di questa patch: il disegno dei pezzi (ritaglio dell'animale con Skia) non si vede nei test. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d "majoa://puzzle?id=sliding&difficulty=easy" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito. La cornice è la stessa di Memory (P8).
2. In alto a sinistra c'è il modello, l'animale intero con la scritta «Il disegno da ricomporre»; sotto la tavola quadrata (al massimo circa 360 dp) con 3×3, 4×4 o 5×5 pezzi, ognuno con il suo numero in un angolo; il pezzo vuoto non ha numero e mostra lo sfondo scuro.
3. Ogni pezzo mostra la porzione giusta dell'animale: a tavola risolta i pezzi devono ricomporre il disegno senza sbavature né spostamenti rispetto al modello (con una sottile fessura tra un pezzo e l'altro).
4. Un pezzo accanto al vuoto, in orizzontale o in verticale, scorre nel vuoto; uno lontano non fa niente; a capo riga non conta come accanto. «Mosse» sale a ogni scorrimento.
5. Aiuto: evidenzia con un bordo il primo pezzo non al suo posto e la casella dove va, con il messaggio «Metti a posto il pezzo N»; il bordo sparisce alla mossa successiva; dopo tre aiuti compare «Non ci sono più aiuti»; con un aiuto usato compare «con aiuto: massimo 2 ★».
6. Vittoria: dopo circa 0,35 s compare «Bravo!»; le stelle sono 3 fino al 60% dei passi di mescolamento (42, 90 o 156 mosse), 2 fino al 120% (84, 180 o 312), 1 oltre, al massimo 2 con un aiuto; «+2 ✨» solo alla prima vittoria della coppia; `progress.puzzles` ha `sliding:easy` (o `medium`, `hard`).
7. Uscita: con ‹ o con il tasto Indietro di sistema la ✨ torna solo se non si è mosso nessun pezzo (un tocco inutile o un aiuto non contano).
8. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessuna tavola.
Atteso: nessuna perdita di ✨ chiudendo l'app a metà. Automatizzabile: in gran parte (`resource-id` `sliding-cell-N`, `sliding-hint`, `sliding-moves`, `sliding-back`, `sliding-coins`, `sliding-note`); i numeri dei pezzi sono testo nell'albero (`uiautomator dump`), quindi chi esegue la prova può leggere la tavola e risolverla con una ricerca in ampiezza (al massimo 31 mosse in 3×3); la correttezza del ritaglio si vede solo con lo screenshot.

### P12. Scheda Album (patch 0213)
Parziale: il passo 3 (carte di disegno piatte, senza sbavature agli angoli) verificato da Luigi sul telefono dopo la 0227, senza screenshot e senza altro dettaglio; restano da fare gli altri passi. Le finestre «Nuova carta» ci sono dalla 0215 (P13).
1. Toccare «Album» nella barra: titolo «Album», il totale «n/111 carte», sei schede (Animali, Dolci, Arte, Scienza, Mare, Fiori) ognuna con il suo conto (per esempio «0/41»), «Animali» scelta all'apertura.
2. «Animali» mostra cinque categorie (Cani, Gatti, Pappagalli, Pappagallini, Zoo) con 41 carte in tutto; ogni album di tema mostra 14 carte in un'unica griglia. Le carte mancanti sono sagome scure con «???».
3. Le carte ottenute mostrano il loro disegno su sfondo crema; le tre mascotte (Collie e Shetland tra i cani, la Siamese a pelo lungo tra i gatti) mostrano la loro illustrazione. Il disegno dell'animale è piatto e centrato sul crema, come nelle carte di Memory, senza il rilievo della faccia di una tessera: gli angoli sono quelli della carta, senza crema che spunta ai lati né doppia cornice. Difetto visto il 7 dic 2026 sul Galaxy A36 (`dogs0`, `cats0`): la faccia con il rilievo ha gli angoli di circa 27 dp e la carta di 9; corretto nella 0227. Le mascotte restano com'erano e vanno confrontate con i disegni.
4. Le carte tornano giuste: dopo aver vinto livelli o aperto un'isola (P3) il conto delle schede cresce secondo le formule (una carta ogni 5 stelle dell'isola più i boss per gli album di tema, una ogni 8 stelle per «Animali», più la carta del regalo).
5. A un album completo compare «Bravo, il tuo album è completo!».
6. Cambiare la lingua (IT, EN, FR): titolo e nomi delle schede cambiano; la griglia sta nello schermo e scorre in verticale.
Atteso: l'album si aggiorna tornando sulla scheda dopo aver giocato. Automatizzabile: in gran parte (`resource-id` `tab-album`, `album-tab-<album>`, `album-tab-<album>-count`, `album-total`, `album-count`, `album-card-<id>`, `album-mascot-<id>`); il disegno si vede solo con lo screenshot.

### P13. Finestre «Nuova carta» (patch 0215)
Da fare.
1. Vincere un livello che fa superare una soglia dell'album (per «Animali» ogni 8 stelle in tutto, per un'isola di tema ogni 5 stelle dell'isola o un boss vinto): sopra la scheda di vittoria compare «Nuova carta!» con la carta al posto della mascotte, la categoria o l'album (per esempio «Cani» o «Dolci») e il nome sotto; «Evviva!» chiude la finestra e la scheda di vittoria resta.
2. Con più carte nuove (anche il regalo di un'isola appena aperta) le finestre arrivano una per carta, prima quelle guadagnate giocando e poi quelle dei regali, e ogni «Evviva!» passa alla successiva.
3. Le mascotte (Collie, Shetland, Siamese a pelo lungo) mostrano la loro illustrazione e il loro nome; i disegni il nome nella lingua attiva.
4. La carta mostrata è quella che poi si trova nell'Album (P12).
5. Senza carte nuove non compare niente.
Atteso: il disegno è piatto e centrato sul crema, senza sbavature agli angoli né doppia cornice (come in P12), e le finestre non restano bloccate. Automatizzabile: in parte (`resource-id` `gift-title`, `gift-body`, `gift-ok`, `new-card-mascot`; il disegno si vede solo con lo screenshot).

### P14. Pezzo mancante (patch 0219)
Completa: passi 1–8 provati il 6 dic 2026 su Samsung Galaxy A36 (`SM_A366B`, Android 17, commit `f26c973`) e passo 9 (0 ✨) con il commit `aca5bed`. Come per il Puzzle scorrevole (P11), la prova che conta è il disegno, che con Skia non si vede nei test: il ritaglio di ogni risposta e il buco del disegno grande. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d "majoa://puzzle?id=missingPiece&difficulty=easy" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito. La cornice è la stessa di Memory (P8); compare «Domanda 1/3» (4 in Medio, 5 in Difficile).
2. In alto il disegno grande: un animale con un quadrato viola dal bordo tratteggiato chiaro e un «?» al centro, largo il 70% dello schermo (al massimo circa 260 dp). Sotto le risposte: 2 in Facile, 4 in Medio (due colonne) e 6 in Difficile (tre colonne), larghe al massimo circa 340 dp in tutto.
3. Ogni risposta mostra una parte di un animale, ingrandita fino a riempire il riquadro; quella giusta deve essere esattamente ciò che manca nel buco (stessi colori e stesso tratto, senza bordi tagliati né spostamenti), le altre sono lo stesso punto di animali di colore diverso.
4. Risposta giusta: bordo verde di 4 dp e, dopo circa 0,65 s, la domanda dopo; nel frattempo le altre risposte e l'Aiuto non rispondono.
5. Risposta sbagliata: bordo rosso per circa 0,45 s e la domanda resta; toccare di nuovo lo stesso pezzo conta un altro errore; la risposta scuote e suona (P15).
6. Aiuto: spegne una risposta sbagliata a caso (quasi trasparente, non più toccabile) con il messaggio «È stata tolta una risposta sbagliata»; nella domanda dopo tornano tutte attive; dopo tre aiuti compare «Non ci sono più aiuti»; con un aiuto usato compare «con aiuto: massimo 2 ★»; in Facile, tolta l'unica sbagliata, un altro aiuto non fa niente e non si consuma.
7. Vittoria: dopo l'ultima giusta passano circa 0,65 s e altri 0,3 s prima di «Bravo!»; le stelle sono 3 senza errori, 2 con uno o due, 1 con più di due, al massimo 2 con un aiuto; «+2 ✨» solo alla prima vittoria della coppia; `progress.puzzles` ha `missingPiece:easy` (o `medium`, `hard`).
8. Uscita: con ‹ o con il tasto Indietro di sistema la ✨ torna solo se non si è toccata nessuna risposta (un aiuto non conta).
9. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessun disegno.
Atteso: nessuna perdita di ✨ chiudendo l'app a metà e il «?» ben leggibile al centro del buco. Automatizzabile: in parte (`resource-id` `missingPiece-option-N`, `missingPiece-question`, `missingPiece-hint`, `missingPiece-back`, `missingPiece-coins`, `missingPiece-note`); per sapere quale risposta è giusta serve lo screenshot, oppure in Facile un Aiuto, che toglie l'unica sbagliata e lascia la giusta (con il tetto di 2 stelle); la correttezza del ritaglio si vede solo con lo screenshot.

### P15. Suoni, vibrazioni e scossa dei rompicapi (patch 0221 e 0222)
Parziale: passo 7 (Impostazioni spente) verificato il 6 dic 2026 su Samsung Galaxy A36 (`SM_A366B`, Android 17, commit `f26c973`); i passi 1–6 sono stati poi verificati da Luigi sul telefono, senza altro dettaglio; resta da fare il passo 8 sul telefono con suono e vibrazione accesi nelle Impostazioni e il volume da metà in su. Si sente e si sente sotto le dita: non si automatizza, e nei test suono, vibrazione e scossa sono simulati.
1. Apertura: all'apertura di ogni rompicapio (P9) suona `start` una volta sola e non vibra; senza ✨ non parte e non suona.
2. Memory: ogni carta girata fa `select` con una vibrazione leggera; la seconda uguale aggiunge `match_1` e la seconda diversa `blocked` con la vibrazione di avvertimento, più marcata; nelle carte già girate, durante l'attesa e sulle trovate c'è silenzio; l'Aiuto fa `select`, il quarto fa `blocked` con «Non ci sono più aiuti per questo rompicapo».
3. Pezzo mancante: la giusta fa `match_1`; la sbagliata fa `blocked` e la sola risposta toccata scuote a destra e a sinistra di circa 5 px per 0,4 s mentre lampeggia in rosso, senza spostare le altre; toccando di nuovo lo stesso pezzo suona e scuote ancora; nella pausa dopo una giusta e sulle risposte spente dall'Aiuto c'è silenzio.
4. Sudoku: casella vuota `select`, casella data silenzio, animale giusto `match_1`, sbagliato `blocked` con l'anello rosso e nessuna scossa, cancellare silenzio, Aiuto come in Memory.
5. Puzzle scorrevole: pezzo mosso `select`; una casella non accanto al vuoto, o il vuoto stesso, `blocked` con la vibrazione di avvertimento; Aiuto come in Memory.
6. Riduzione del movimento di sistema (su Android «Rimuovi animazioni» tra le impostazioni di accessibilità): nel Pezzo mancante la scossa non c'è, il suono e il lampeggio sì.
7. Impostazioni spente: spegnere Suono e Vibrazione, aprire una partita dalla mappa e poi un rompicapio: nessun suono e nessuna vibrazione; tornando nelle Impostazioni gli interruttori sono ancora spenti; riaccendere il suono e riaprire un rompicapio: suona. Prima della 0222 aprire una partita riaccendeva suono e vibrazione (visto solo nei test, mai sul dispositivo).
8. Tavola: la tessera rifiutata scuote come prima (circa 0,42 s, ±5 px), ora costruita sulla sequenza condivisa `shake.ts`.
Atteso: la seconda carta di Memory non fa vibrazioni sovrapposte e il tocco di una difficoltà senza ✨ in «Giochi» suona `blocked` con la vibrazione di avvertimento e mostra per 2,6 s la riga rossa (P9, passo 4).

### P16. Viste con `overflow: 'hidden'` (patch 0224)
Quasi completa: passi 1–3 e 5–6 provati il 7 dic 2026 su Samsung Galaxy A36 (`SM_A366B`, Android 17, commit `eeab3c1`, con la 0224 già applicata), tutti con esito positivo; del passo 4 solo il medaglione in Impostazioni (Collie, Shetland, Siamese a pelo lungo), non la finestra regalo. Non si sa se prima della 0224 quelle viste fossero davvero rotte: nessuna prova è stata fatta sul codice di prima. Dopo il difetto B1 di Memory (P8): su Android Fabric una vista con `overflow: 'hidden'` e senza `borderWidth` ritaglia i figli. La 0224 dà un `borderWidth` esplicito (0) a tutte le viste che lo avevano omesso e un test di Jest impedisce di reintrodurre lo schema. Si guarda, con uno screenshot, che dentro ogni vista si veda ciò che c'è:
1. Sudoku (P10): i quattro tasti degli animali in basso mostrano il disegno su fondo crema, non bianco, e il tasto ⌫ mostra il simbolo.
2. Puzzle scorrevole (P11): ogni pezzo ha il suo numero in un angolo, leggibile su un'etichetta scura.
3. Scheda Album (P12): le carte possedute mostrano il disegno su fondo crema (corretto in `023814d`).
4. Mascotte (finestra regalo e Impostazioni): il medaglione mostra la mascotte, non un cerchio vuoto.
5. In partita: gli avvisi di testo mostrano il testo, su fondo scuro con gli angoli arrotondati.
6. Memory (P8, passo 7): le carte girate mostrano il disegno.
Atteso: nessuna di queste viste appare vuota o bianca. Automatizzabile: no (serve guardare lo screenshot).

### P17. Fondo di cartone del Pezzo mancante (patch 0229)
Verificata da Luigi sul telefono, senza screenshot e senza altro dettaglio: nessuna anomalia. Era da guardare con uno screenshot per ogni difficoltà: il gradiente, l'ombra e gli angoli non si vedono nei test, perché Skia non gira in Jest. Si apre come in P14.
1. Il disegno grande sta su un fondo crema sfumato, più chiaro in alto a sinistra e più scuro e dorato in basso a destra, con gli angoli arrotondati (raggio 16) e sotto un'ombra scura piena di circa 6 dp, senza sfocatura e non tagliata.
2. Ogni risposta ha lo stesso fondo sfumato (raggio 14) con un'ombra piena di circa 4 dp sotto; in Difficile, con sei risposte su tre colonne, le ombre non toccano le risposte della riga sotto e non vengono tagliate in fondo allo schermo.
3. Il gradiente compare subito: se per un attimo si vede il crema piatto (`#fffdf3`) e poi la sfumatura, dillo, con quanti fotogrammi dura.
4. L'anello verde o rosso di 4 dp resta sopra il fondo e visibile; la risposta sbagliata scuote insieme alla sua ombra; l'Aiuto sbiadisce la risposta tolta insieme alla sua ombra (non resta un'ombra scura da sola).
5. Il log: `adb logcat -d -s ReactNativeJS` non ha righe `[cardboard]` (errore di disegno o immagine non decodificata); se ci sono, riportale intere.
Atteso: nessun riquadro vuoto, bianco o con il solo crema piatto a lungo. Automatizzabile: il log sì, l'aspetto no (serve lo screenshot); i `resource-id` sono quelli di P14.

### P18. Fondo di cartone del Puzzle scorrevole (patch 0231)
Da fare, con uno screenshot per ogni difficoltà: gradiente, ombre e angoli non si vedono nei test, perché Skia non gira in Jest. Si apre come in P11.
1. Ogni pezzo sta su una cartolina di cartone: fondo crema sfumato, più chiaro in alto a sinistra e più scuro e dorato in basso a destra, con gli angoli arrotondati (raggio 8) e sotto un'ombra scura piena di circa 3 dp che si vede nell'intervallo tra le righe; il disegno è ritagliato negli angoli arrotondati, senza spigoli che sporgano.
2. La casella vuota è un riquadro scuro traslucido, senza sfumatura né ombra, e si sposta con il vuoto a ogni mossa.
3. Sotto la tavola non c'è più il vassoio scuro traslucido; l'ombra dell'ultima riga non è tagliata in fondo.
4. Il modello in alto è un solo riquadro di cartone con il disegno intero: angoli più larghi (raggio 12), un piccolo margine intorno al disegno e un'ombra di circa 3 dp.
5. Il numero del pezzo (etichetta scura in alto a sinistra), l'anello dell'Aiuto (raggio 8, sopra la cartolina) e il tocco su ogni casella funzionano come prima. L'intervallo tra i pezzi è ora di 4 dp, come nell'originale (`.slg{gap:4px}`), prima era 2.
6. `adb logcat -d -s ReactNativeJS` non ha righe di errore di Skia.
Atteso: nessuna cartolina vuota, bianca o tagliata. Automatizzabile: l'aspetto no (serve lo screenshot); i `resource-id` sono quelli di P11 (`sliding-cell-N`, `sliding-hint`) più `sliding-board` per il contenitore della tavola.

### P19. Fondo di cartone del Sudoku (patch 0233)
Da fare, con uno screenshot per ogni difficoltà: gradiente, ombre, anelli e angoli non si vedono nei test, perché Skia non gira in Jest. Si apre come in P10.
1. La griglia sta su un pannello giallo chiaro a tinta unita (`#fff7dd`, senza sfumatura), con gli angoli arrotondati (raggio 14) e sotto un'ombra scura piena di circa 5 dp, non tagliata.
2. Le caselle vuote sono crema chiaro (`#fffdf3`), quelle date beige più scuro (`#f1e5c0`), tutte con un anello interno sottile beige (circa 1,5 dp) e gli angoli arrotondati (raggio 8). Gli animali sono disegni piatti e centrati, con un piccolo margine: niente rilievo di tessera, niente crema che spunta agli angoli, niente doppia cornice.
3. La casella scelta ha un anello arancione di 4 dp; la casella non cambia misura e il disegno non si sposta. Con un animale sbagliato l'anello diventa rosso di 4 dp per circa 0,45 s e poi torna arancione; la casella non si riempie di rosso.
4. Sotto, i quattro tasti con gli animali stanno su un cartone sfumato (raggio 14, ombra piena di circa 4 dp) e la gomma ⌫ ha il simbolo bruno (`#7a5a20`), grande; le ombre non sono tagliate e i cinque tasti stanno su una riga.
5. Le misure sono quelle di prima: caselle più alte che larghe, intervallo di 6 dp, tasti larghi 52 (l'originale ha caselle quadrate, intervallo di 4 e tasti di 64 × 72: se serve allinearle, dillo).
6. `adb logcat -d -s ReactNativeJS` non ha righe `[cardboard]`.
Atteso: nessuna casella o tasto vuoto, bianco o tagliato. Automatizzabile: il log sì, l'aspetto no (serve lo screenshot); i `resource-id` sono quelli di P10 più `sudoku-ring-N` per l'anello di ogni casella.

### P20. Fondo di cartone di Memory (patch 0235)
Da fare, con uno screenshot per ogni difficoltà: gradiente, ombre e angoli non si vedono nei test, perché Skia non gira in Jest. Si apre come in P8.
1. Le carte coperte sono di cartone viola sfumato, più chiaro in alto a sinistra (`#6d5cc9`) e più scuro in basso a destra (`#3e2f8e`), con gli angoli arrotondati (raggio 12), un'ombra scura piena di circa 4 dp sotto e un «?» bianco al centro. Non c'è più il fondo scuro traslucido con il bordo bianco.
2. Le carte girate sono di cartone crema sfumato con il disegno dell'animale piatto e centrato, con un piccolo margine (circa 3 dp); il disegno compare sempre, a ogni giro e in ogni difficoltà (difetto B1 di P8).
3. Il passaggio dal dorso alla faccia: dimmi se si vede per un attimo il crema piatto prima della sfumatura, o il bianco, e se succede solo la prima volta che si gira una carta di quella misura.
4. La coppia trovata resta crema ma diventa trasparente (45%) e senza ombra; prima era appena attenuata (90%).
5. Le ombre non sono tagliate: in Difficile (4 × 5) non toccano la riga sotto e l'ultima riga ha la sua ombra intera in fondo.
6. Due carte diverse si rigirano dopo circa 0,8 s e tornano viola, con la loro ombra.
7. `adb logcat -d -s ReactNativeJS` non ha righe `[cardboard]`.
Misure: la carta ha rapporto 54/42 (circa 1,29) contro il 3/4 (1,33) dell'originale, quindi è un po' più corta; l'intervallo è di 8 dp come nell'originale.
Atteso: nessuna carta vuota, bianca o tagliata. Automatizzabile: il log sì, l'aspetto no (serve lo screenshot); i `resource-id` sono quelli di P8.

### P21. Fondo di cartone dell'Album (patch 0237)
Da fare, con uno screenshot: gradiente, ombre e angoli non si vedono nei test, perché Skia non gira in Jest. Si apre come in P12.
1. Ogni carta ottenuta sta su un cartone crema sfumato, più chiaro in alto a sinistra e più scuro e dorato in basso a destra, con gli angoli arrotondati (raggio 14) e sotto un'ombra scura piena di circa 4 dp; il disegno è piatto e centrato, con un margine intorno (6 dp per lato e sopra, 8 sotto).
2. Le carte ancora da ottenere sono di cartone grigio-azzurro sfumato, della stessa forma, con «???» bruno scuro al centro. Non hanno la silhouette dell'animale né il nome sotto: nell'originale ci sono (differenza nota).
3. Le ombre non sono tagliate e non toccano la riga sotto (l'intervallo è di 8 dp); l'ultima riga di ogni sezione ha la sua ombra intera e scorrendo la pagina non vengono tagliate.
4. Le mascotte (Collie e Shetland tra i cani, la Siamese a pelo lungo tra i gatti) mostrano la loro illustrazione dentro la carta, con il margine e senza sbavature agli angoli.
5. `adb logcat -d -s ReactNativeJS` non ha righe `[cardboard]`.
Atteso: nessuna carta vuota, bianca o tagliata. Automatizzabile: il log sì, l'aspetto no (serve lo screenshot); i `resource-id` sono quelli di P12 (`album-card-<id>`, `album-mascot-<id>`).

### P22. Cartone della finestra «Nuova carta» (patch 0237)
Da fare, con uno screenshot per una carta di disegno e uno per una mascotte. Si apre come in P13.
1. La carta nella finestra sta su un cartone crema sfumato con 4 dp di margine attorno al disegno, gli angoli arrotondati (raggio 14) e sotto un'ombra scura piena di circa 4 dp; sotto la carta ci sono 6 dp prima del testo, quindi l'ombra non tocca il titolo.
2. Il disegno è piatto e centrato, come in P13; la mascotte ha lo stesso margine.
3. Con più carte di fila, quella dopo ha il suo cartone e la sua ombra.
4. `adb logcat -d -s ReactNativeJS` non ha righe `[cardboard]`.
Differenze note: la carta è di 92 × 116 dp contro i 96 × 128 dell'originale e l'ombra è al 35% invece del 30%.
Atteso: nessun riquadro vuoto, bianco o tagliato. Automatizzabile: il log sì, l'aspetto no; i `resource-id` sono quelli di P13 più `new-card-frame` e `new-card-art`.

### P23. Labirinto (patch 0241)
Da fare: il Labirinto non è ancora stato provato sul telefono. Le regole sono coperte dai test (`src/domain/mazePuzzle.test.ts`, con i valori letti dall'HTML dell'originale), ma la schermata no: i muri come bordo, l'anello dell'aiuto, la miniatura dell'animale e i cartoni di pannello e frecce si vedono solo con uno screenshot. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d \"majoa://puzzle?id=maze&difficulty=easy\" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito. La cornice è la stessa di Memory (P8): ‹, ✨, «Mosse: 0» e il pulsante «Aiuto (3)».
2. Il labirinto è 5 × 5 in Facile, 7 × 7 in Medio, 9 × 9 in Difficile, su un pannello di cartone crema `#fff7dd` (raggio 10, ombra scura di 5 dp sotto, margine 6). L'animale sta nella casella in alto a sinistra, su fondo `#ffe7c2`, piatto e a circa l'84% della casella; la stella ⭐ sta in quella in basso a destra, su fondo `#fff3b0`. Le altre caselle sono `#fffdf3`.
3. I muri sono linee marroni `#6b4a2a` di 3 dp: due caselle accanto con un muro in mezzo ne mostrano due, quindi il muro appare più spesso di quello al bordo del pannello; dove si passa non c'è nessuna linea. Dalla casella dell'animale si deve poter arrivare alla stella (il labirinto è sempre risolvibile) e l'animale non esce mai dal pannello.
4. Le frecce: quattro cartoni avorio in fila sotto il pannello, in ordine ↑ ← → ↓, ognuno di 60 × 50 dp con l'ombra piena di 4 dp (`#b49a5e`) e il simbolo di 24. Toccarne una senza muro in mezzo sposta l'animale di una casella, suona «select» e il contatore sale di 1; con un muro o il bordo davanti suona «blocked» (P15) e il contatore resta com'è.
5. Toccare una casella: se è accanto a quella dell'animale e senza muro in mezzo, l'animale ci va (una mossa); se è lontana, in diagonale, con un muro in mezzo o è quella dell'animale, non succede niente e suona «blocked». Tornare indietro conta come una mossa.
6. Aiuto: accende le prossime 4 caselle del percorso giusto con un bordo giallo `#ffe27a` di 4 dp dentro la casella, per 3 s oppure fino alla mossa dopo, e mostra «Segui le caselle luminose»; il bordo sta a 2 dp dal bordo esterno della casella, quindi sopra 1 dp del muro (come l'`outline` con offset −2 dell'originale), e non esce mai dalla casella. Dopo tre aiuti compare «Non ci sono più aiuti per questo rompicapo»; con un aiuto usato compare «con aiuto: massimo 2 ★».
7. Vittoria: appena l'animale entra nella casella della stella passano circa 0,35 s e compare «Bravo!»; le stelle sono 3 se le mosse sono al massimo 1,3 volte il percorso più breve, 2 fino al doppio, 1 oltre, e al massimo 2 con un aiuto (con il percorso più breve di 8 mosse, 3 stelle fino a 10 mosse e 2 fino a 16; l'aiuto mostra il percorso giusto, quindi per le 3 stelle bisogna andare senza). «+2 ✨» solo alla prima vittoria della coppia, poi la scritta della rivincita; `progress.puzzles` ha `maze:easy` (o `medium`, `hard`) con la stella migliore, e non scende rigiocando.
8. Rimborso: con ‹ o con il tasto Indietro di sistema la ✨ torna solo se non si è fatta nessuna mossa (un aiuto non conta); dopo la prima mossa riuscita no, e le mosse contro un muro non contano.
9. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessun labirinto.
Differenze note dall'originale: l'anello dell'aiuto è un bordo interno (l'originale usa `outline`); la stella è il glifo ⭐ come testo, disegnato dal font delle emoji del dispositivo; le frecce sono cartoni `Cardboard` e non bottoni HTML; la casella dell'animale è una miniatura piatta all'84%. Da guardare: premendo una freccia l'app non la abbassa di 3 dp come l'originale (`button:active`).
Atteso: nessuna casella bianca o tagliata, muri e anello dell'aiuto senza sbavature agli angoli, nessun avviso `[cardboard]` nel log (`adb logcat -d -s ReactNativeJS`). Automatizzabile: in parte (`resource-id` `maze-cell-N` con N da 0 a lato² − 1 (la stella è l'ultima), `maze-arrow-up|left|right|down`, `maze-moves`, `maze-hint-N` per le caselle accese, `maze-hint`, `maze-back`, `maze-coins`, `maze-note`, `maze-win`); i muri e il percorso si leggono solo con lo screenshot, ma con un solo Aiuto si vedono le 4 caselle da seguire.

### P24. Trova le differenze (patch 0243)
Da fare: Trova le differenze non è ancora stato provato sul telefono. Le regole sono coperte dai test (`src/domain/differencesPuzzle.test.ts`, con i valori letti dall'HTML dell'originale) e le misure da `src/ui/differencesGeometry.test.ts`, ma la schermata no: le due griglie, il colore ruotato, le sagome più piccole e gli anelli si vedono solo con uno screenshot. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d \"majoa://puzzle?id=differences&difficulty=easy\" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito. La cornice è quella di Memory (P8): ‹, ✨, «Trovate: 0/3» (0/4 in Medio, 0/5 in Difficile) e «Aiuto (3)».
2. Dall'alto: la frase azzurra «Tocca la differenza nel disegno in basso», la griglia di riferimento, una freccia ▼ gialla e la griglia da toccare. Le griglie sono 3 × 2 in Facile, 3 × 3 in Medio, 4 × 3 in Difficile; ogni animale sta in un cartone crema (raggio 10, ombra di 3 dp sotto) alto 1,18 volte la larghezza, con la stessa larghezza nelle due griglie. Da guardare: in Difficile le due griglie e la frase stanno intere nello schermo senza scorrere (l'originale dimensiona le caselle perché ci stiano).
3. La seconda griglia è uguale alla prima tranne 3, 4 o 5 caselle (Facile, Medio, Difficile), ognuna cambiata in un modo diverso: un altro animale; il colore ruotato (`hue-rotate(150deg) saturate(1.5)`); un oggetto in più (🎀 ⭐ 🎩 💎 🌸) in alto a destra, di 22; l'animale più piccolo (60%); la casella vuota. In Facile ne escono 3 dei 5 tipi, in Difficile tutti. Il colore ruotato è l'unica parte che usa un filtro di Skia e non si è mai vista disegnata: controllare che l'animale cambi colore e non diventi nero, bianco o trasparente.
4. Un tocco su una differenza: anello verde interno di 4 dp, «Trovate: 1/3», suono «match_1» con vibrazione leggera (P15). Toccarla ancora non fa niente.
5. Un tocco su un animale uguale: anello rosso interno per 0,45 s, la casella scuote (come P15), suono «blocked» con la vibrazione di avviso, «Trovate» non cambia. Ogni tocco su un animale uguale conta un errore, anche se è lo stesso già rosso; due animali sbagliati si spengono ognuno al suo momento.
6. Aiuto: la prima differenza non trovata si circonda di un anello giallo `#ffe27a` di 4 dp, a 2 dp dal bordo, per 3 s; compare «Guarda la casella che lampeggia · con aiuto: massimo 2 ★». Chiederlo ancora rimette i 3 s; dopo tre aiuti compare «Non ci sono più aiuti per questo rompicapo». L'ordine delle differenze è sorteggiato, non è quello di lettura.
7. Vittoria: 0,5 s dopo l'ultima differenza compare «Bravo!»; le stelle sono 3 senza errori, 2 con uno o due, 1 con di più, e al massimo 2 con un aiuto. «+2 ✨» solo alla prima vittoria della coppia; `progress.puzzles` ha `differences:easy` (o `medium`, `hard`) con la stella migliore.
8. Rimborso: con ‹ o con il tasto Indietro di sistema la ✨ torna solo se non si è toccato nessun animale non ancora trovato (un aiuto non conta); dopo il primo tocco, giusto o sbagliato, no.
9. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessuna griglia.
Differenze note dall'originale: l'anello dell'aiuto è un bordo interno e non pulsa (l'originale usa `outline` e `pz`, una luminosità di 1,4 per 0,5 s, quattro volte); il colore ruotato è una `ColorMatrix` di Skia con la matrice della specifica dei filtri CSS, disegnata una sola volta nell'immagine della miniatura; l'animale è una miniatura piatta in un cartone `Cardboard`; il sorteggio usa il seme della partita e non `Math.random`.
Atteso: nessuna casella bianca o tagliata, anelli senza sbavature agli angoli, nessun avviso `[cardboard]` nel log (`adb logcat -d -s ReactNativeJS`). Automatizzabile: in parte (`resource-id` `differences-cell-N` per la seconda griglia e `differences-ref-N` per la prima, con N da 0 in ordine di riga; `differences-ring-N` solo sulle caselle verdi o rosse, `differences-hint-N` sulla casella dell'aiuto, `differences-badge-N` sugli oggetti in più, `differences-found`, `differences-hint`, `differences-back`, `differences-coins`, `differences-note`, `differences-win`); quali caselle siano le differenze si legge solo con lo screenshot, ma con un solo Aiuto se ne vede una.

### P25. Smista i barattoli (patch 0245)
Da fare: Smista i barattoli non è ancora stato provato sul telefono. Le regole e il solutore dell'aiuto sono coperti dai test (`src/domain/jarsPuzzle.test.ts`, con i valori letti dall'HTML dell'originale e `jarsSolve` dell'originale eseguito come oracolo) e le misure da `src/ui/jarsGeometry.test.ts`, ma la schermata no: i barattoli trasparenti, i dischi ovali, gli anelli e il pulsante si vedono solo con uno screenshot. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d \"majoa://puzzle?id=jars&difficulty=easy\" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1 e `majoa.db` lo mostra subito. La cornice è quella di Memory (P8): ‹, ✨, «Mosse: 0» e «Aiuto (3)»; sotto i barattoli il pulsante «↩️ Annulla» (160 × 62, avorio con l'ombra piena di 4).
2. I barattoli sono 5 in Facile (3 specie), 6 in Medio (4) e 8 in Difficile (6): due in più delle specie, vuoti all'inizio. Ognuno è 66 × 216, bianco al 18% con il bordo bianco al 60% di 3 dp e gli angoli di 12 sopra e 24 sotto; gli animali si impilano dal basso, ognuno in un disco di cartone crema ovale (50 × 36) con l'animale piatto sopra, senza che un animale esca dal barattolo. In una riga stanno al più 380 dp: in Medio 5 + 1, in Difficile 5 + 3. Da guardare: il disco è un'ellisse (`borderRadius: '50%'`); se sul telefono appare come una pillola o un rettangolo, è il difetto da annotare.
3. Scegliere: il tocco su un barattolo con degli animali lo alza di 10 dp e ne rende giallo `#ffe27a` il bordo, suona «select» con vibrazione leggera e dice «Ora tocca il barattolo dove mettere l'animale in cima» per 2,2 s. Un barattolo vuoto non si sceglie: «Questo barattolo è vuoto: tocca prima un barattolo con degli animali» per 2,2 s, senza suono. Toccare ancora lo stesso barattolo lo riabbassa, senza suono né mossa.
4. Spostare: il secondo tocco porta l'animale in cima nel barattolo scelto se ci sta (meno di 5 animali) ed è vuoto o ha in cima lo stesso animale: suona «match_1» con vibrazione leggera, «Mosse» sale di 1 e il messaggio sparisce. Su un barattolo pieno (anche se l'animale sarebbe uguale) suona «blocked» con la vibrazione di avviso e dice «Questo barattolo è pieno» per 2,6 s; su un animale diverso suona «blocked» e dice «L'animale in cima è diverso: scegli un barattolo vuoto o con lo stesso animale» per 2,6 s. In ogni caso la scelta finisce; un tocco rifiutato non è una mossa.
5. Annulla: toglie l'ultima mossa, anche più volte fino all'inizio, e suona «undo» con vibrazione leggera. «Mosse» non scende: annullare costa una mossa, come nell'originale. Senza mosse non fa niente e non suona. Se si sceglie un barattolo e poi si annulla la mossa che ne aveva messo l'unico animale, il tocco successivo toglie la scelta e dice che il barattolo è vuoto (l'originale in quel caso spostava un valore inesistente).
6. Aiuto: cerca una soluzione e mostra la prima mossa: due barattoli con un anello giallo `#ffe27a` di 4 dp, fuori dal barattolo a 2 dp, per 3,2 s, e il messaggio «Sposta il barattolo A nel barattolo B» (numerati da 1, da sinistra a destra e a righe). Consuma un aiuto; chiederlo ancora rimette i 3,2 s. Se in 60000 stati non trova soluzione dice «Da qui non trovo soluzioni: usa Annulla per tornare indietro» e consuma l'aiuto lo stesso. Dopo tre aiuti suona «blocked» e dice «Non ci sono più aiuti per questo rompicapo». Dopo un aiuto la cornice aggiunge a ogni messaggio «· con aiuto: massimo 2 ★». Da guardare: in Difficile il tocco su Aiuto non deve bloccare l'app (la ricerca gira sul thread dell'app; in Node su 25 partite intere al massimo 8 ms).
7. Vittoria: con ogni barattolo vuoto o con 4 animali uguali, 0,4 s dopo l'ultima mossa compare «Bravo!». Le stelle contano le mosse rispetto alla soluzione che il solutore trova sulla partita (dalla patch 0247; il riferimento non si vede a schermo): fino a 1,3 volte 3 stelle, fino a 2,2 volte 2, oltre 1; con un aiuto al massimo 2. Nelle prove la soluzione è in mediana di 5, 6 e 10 mosse in Facile, Medio e Difficile: per le 3 stelle in mediana bastano 6, 7 e 13 mosse al massimo, per le 2 stelle 11, 13 e 22. Da guardare: se le 3 stelle sono troppo strette nelle partite più corte (con una soluzione di 3 mosse ne servono esattamente 3, e annulla conta come mossa). L'apertura di una partita in Difficile non deve bloccare l'app (la ricerca gira sul thread dell'app; in Node al massimo 52 ms su 1000 partite). «+2 ✨» solo alla prima vittoria della coppia; `progress.puzzles` ha `jars:easy` (o `medium`, `hard`) con la stella migliore.
8. Rimborso: con ‹ o con il tasto Indietro di sistema la ✨ torna solo se non si è fatta nessuna mossa; scegliere un barattolo, un tocco rifiutato, un aiuto o un annulla a vuoto non contano; dopo una mossa, anche se annullata, no.
9. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessun barattolo.
Differenze note dall'originale: l'anello dell'aiuto è un bordo fuori dal barattolo e non pulsa (l'originale usa `outline` e `pz`); il barattolo scelto sale subito, senza i 0,12 s di `transition`; il disco è un'ellisse di cartone con l'animale piatto sopra; i messaggi sono quelli dell'originale e la cornice aggiunge il tetto delle 2 stelle dopo un aiuto; il sorteggio usa il seme della partita; la selezione svuotata dall'annulla è gestita come al punto 5. Il suono «undo» ha la vibrazione leggera, come l'annulla della partita.
Atteso: nessun barattolo bianco o tagliato, i dischi tutti dentro i barattoli, nessun avviso `[cardboard]` nel log (`adb logcat -d -s ReactNativeJS`). Automatizzabile: in parte (`resource-id` `jars-jar-N` con N da 0 in ordine di lettura, `jars-ball-N-I` per l'animale I (da 0, dal basso) del barattolo N, `jars-hint-N` sui barattoli dell'aiuto, `jars-slot-N` per quello alzato, `jars-undo`, `jars-moves`, `jars-hint`, `jars-back`, `jars-coins`, `jars-note`, `jars-win`); quale animale sia in un disco si legge solo con lo screenshot, ma con un solo Aiuto si leggono i due barattoli da usare.

### P26. Collega le coppie (patch 0249)
Da fare: Collega le coppie non è ancora stato provato sul telefono, ed è il primo rompicapo che si gioca trascinando. Le regole sono confrontate nei test con `buildPairs` dell'originale eseguito su un DOM finto (`src/domain/linksPuzzle.test.ts`), ma il gesto vero (`react-native-gesture-handler`) e il disegno non girano nei test. Si apre dalla scheda Giochi (P9) o con il link `adb shell am start -a android.intent.action.VIEW -d \"majoa://puzzle?id=links&difficulty=easy\" it.luigiscialpi.majoa` (anche `medium` e `hard`).
1. Il costo: all'apertura le ✨ calano di 1. La cornice è quella di Memory (P8): ‹, ✨, «Collegate: 0/3» (4 in Medio, 5 in Difficile) e «Aiuto (3)». Ogni tanto la partita ha una coppia in meno (sotto l'1,1% delle partite), come nell'originale.
2. La griglia è 4 × 4, 5 × 5 o 6 × 6 su un pannello di cartone crema (raggio 12, ombra di 5) con sotto «Trascina il dito da un animale al suo gemello». Ogni coppia ha lo stesso animale nelle due caselle, con un anello di 3 dp del suo colore (rosa, azzurro, verde, arancio, viola).
3. Trascinare: dal dito su un animale il tracciato colora le caselle (il colore al 40%) e mette un pallino ● al passaggio; si estende solo alla casella accanto, libera, e non passa sugli animali delle altre coppie. Tornando sulla casella di prima si accorcia. Da guardare: il trascinamento segue il dito senza ritardi e senza saltare caselle andando veloce; il gesto parte anche se il dito si ferma subito; il gesto «indietro» del sistema dal bordo non lo disturba.
4. Alzando il dito sul gemello la coppia è collegata, con «match_1» e vibrazione leggera, e «Collegate» sale. Altrove il tracciato sparisce, suona «blocked» con la vibrazione di avviso e conta un errore. Anche toccare un animale senza trascinare conta un errore. Toccando un animale di una coppia già collegata il suo tracciato si cancella.
5. Aiuto: collega la prima coppia non collegata con il tracciato della soluzione, cancellando quelli che passano di lì (senza contare errori), e dice «È stata collegata una coppia · con aiuto: massimo 2 ★» per 3,2 s. Dopo tre aiuti «blocked» e «Non ci sono più aiuti per questo rompicapo».
6. Vittoria: tutte le coppie collegate, 0,4 s dopo compare «Bravo!»; 3 stelle fino a 1 errore, 2 fino a 4, 1 oltre; con un aiuto al massimo 2. «+2 ✨» solo alla prima vittoria; `progress.puzzles` ha `links:easy` (o `medium`, `hard`).
7. Rimborso: con ‹ o Indietro la ✨ torna solo se non si è toccato nessun animale (un aiuto non conta).
8. Senza ✨ (documento v4 con `coins` a 0, come in P8) compare l'avviso e nessuna griglia.
Differenze note dall'originale: un secondo dito non comincia un altro tracciato; l'aiuto chiesto durante un trascinamento lo annulla (l'originale lasciava caselle occupate); il sorteggio usa il seme della partita.
Atteso: nessuna casella bianca o tagliata, anelli e animali centrati. Automatizzabile: sì per il trascinamento con `adb shell input swipe` (una linea sola), no per i tracciati a gomito; `resource-id` `links-board`, `links-cell-N` (N da 0 a lato² − 1), `links-animal-N`, `links-ring-N`, `links-dot-N`, `links-pairs`, `links-hint`, `links-back`, `links-coins`, `links-note`, `links-win`. Per vincere senza trascinare a mano bastano gli aiuti solo in Facile (3 coppie).

## Prove future
Le prove degli altri rompicapi si aggiungono con le loro patch.
