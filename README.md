# D0UBL3 V1S10N

Semi-modulare Beat-Machine im Browser (Web Audio + AudioWorklets), inspiriert von „2020“ von DUB-Russell – mit eigenem, übersichtlicherem Aufbau.

## Starten

```sh
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

`index.html` funktioniert auch direkt per Doppelklick; die Worklets sind dort zusätzlich eingebettet.

## Aufbau

| Datei | Inhalt |
|---|---|
| `src.html` | Quelle: UI, Engine, Sequencer |
| `fx-worklet.js` | DSP-Worklets: Crusher, Repeater, Glitch, Grain, Recorder-Tap |
| `build.py` | baut `index.html` aus `src.html` + `fx-worklet.js` |
| `index.html` | gebaute, lauffähige Seite |

Nach Änderungen an `src.html` oder `fx-worklet.js`: `python3 build.py`.

## Funktionen

- **12 Spuren**, jede mit eigener Step-Zeile, Länge (1–32) und Raster (1/4 … 1/32, Triolen) – polymetrisch
  - Kick-Synth, 7 Sampler (Pool pro Spur), 2 FM-Synths, Slicer, Looper (tempo-synchron)
- **Zufall pro Trigger** für jeden wichtigen Parameter, mit **Dejavu** (wiederholbare Zufallsfolgen)
- **Transposer**: TRP 1 (Skala/Zufall), TRP 2 (Notenfolge)
- **FX-Patch**: 3 Ketten × 4 Slots (Filter, Drive, Crusher, Ringmod, Flanger, Phaser, Spinner, Glitch, Repeater, Grain), je LFO + Trigger-Modulation von jeder Spur
- **Sends**: Ping-Pong-Delay, Tape-Delay, Reverb
- **Master**: DJ-Filter › Drive › Tilt/Bass › 3-Band-Multiband (LR4) › Width › Maximizer
- **Mixer** mit dB-Fadern (0 dB bei 75 %), Mute/Solo, Routing MAIN/FX 1–3
- **8 Szenen** + **RND** (Variation / Shift = wild, Cmd/Ctrl+Z zurück)
- Master-Repeater (Z X C V halten), WAV-Aufnahme, Projekt speichern/laden, MIDI Learn

## Eigene Samples / Original-Kit

Dateien auf eine Spur ziehen oder **KIT** wählen: ein Ordner wird nach Unterordnern (Kick, Snare, Hats, Perc, FX, Loop) verteilt – passend zum „2020 Kit“ der Original-App (Paketinhalt › Contents/Resources/Sounds). Samples sind nicht Teil dieses Repos.

## Tastenkürzel

| Taste | Funktion |
|---|---|
| Space | Play/Stop |
| ↑ ↓ | Spur wählen |
| M / S | Mute / Solo |
| R / E / N | Zufallspattern / Euklid / Mutieren |
| G / Shift+G | Zufalls-Szene / wild |
| 1–8, Shift+1–8 | Szene abrufen / speichern |
| Z X C V (halten) | Master-Repeater 1/4 … 1/32 |
| Cmd/Ctrl+Z | Rückgängig |

Regler: ziehen (Shift = fein), Doppelklick = Standard, Alt+Klick = Fader auf 0 dB, Rechtsklick = MIDI Learn.
