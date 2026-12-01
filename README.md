# Trek Buddy

[![Radar tests](https://github.com/sanchita-suni/trek-buddy/actions/workflows/radar-tests.yml/badge.svg)](https://github.com/sanchita-suni/trek-buddy/actions/workflows/radar-tests.yml)

Off-grid location sharing and SOS pendants for trekking groups, for places with no mobile network.

Each trekker wears a small pendant. The pendants share their GPS positions with each other over LoRa radio, and every pendant relays what it hears, so the group can form a small mesh. Holding the button for 3 s sends an SOS, and every other pendant vibrates. A phone paired with a pendant over Bluetooth shows a compass radar with the distance and direction to everyone in the group, and it works fully offline.

Built by a team of 4 for the IoT elective at PES University (2026).

**Phone app:** https://sanchita-suni.github.io/trek-buddy/radar/ (Android, Chrome)

<table>
  <tr>
    <td align="center" valign="middle"><img src="prints/v2.1/trek_pendant_v2/trek_v2_preview.png" alt="Render of the Trek Buddy pendant case v2.1" width="520"><br><sub>Pendant case (v2.1 render)</sub></td>
    <td align="center" valign="middle"><img src="docs/images/radar-demo.gif" alt="Trek Buddy Radar in demo mode: two trekkers on the compass radar, then an SOS banner for Trekker 2" width="230"><br><sub>Phone radar, demo mode</sub></td>
  </tr>
</table>

## What's in this repo

| Path | What it is |
|------|------------|
| [`pendant/pendant.ino`](pendant/pendant.ino) | Pendant firmware for the XIAO nRF52840 with a Wio-SX1262 LoRa radio |
| [`radar/`](radar/) | **Trek Buddy Radar**, the offline phone app (PWA, Web Bluetooth). See [`radar/README.md`](radar/README.md) |
| [`prints/v2.1/`](prints/v2.1/trek_pendant_v2/) | Current enclosure: STL files, STEP file and the parametric CadQuery source (`trek_case_v2.py`). See [`prints/README.md`](prints/README.md) for print settings and version history |
| [`prints/archive/`](prints/archive/) | Earlier enclosures: [v1](prints/archive/v1/) and [v2](prints/archive/v2/trek_pendant_v2/), kept for reference |
| [`docs/build-manual.md`](docs/build-manual.md) | Full build manual: parts list, wiring, assembly, testing, safety. Also as the original [Word file](docs/Trek_Buddies_Build_Manual.docx) |

## How it works

```
 Trekker A pendant  ── LoRa 865 MHz ──  Trekker B pendant  ── LoRa ──  Trekker C pendant
        │                (relays up to 3 hops)
        │ Bluetooth LE
        ▼
 Phone: Trek Buddy Radar (offline)
```

- **LoRa (865–867 MHz, India's licence-free band):** each pendant broadcasts its position every 30 s. Settings are SF9, 125 kHz bandwidth, 20 dBm.
- **Mesh:** every pendant re-broadcasts packets it hasn't seen before, up to 3 hops, with a short random delay to reduce collisions. So far this has been tested with 2 pendants: direct links and duplicate suppression are tested, but relaying over more than one hop isn't yet.
- **SOS:** a 3 s button hold, or a hold on the phone app's SOS button, sends an SOS every 5 s until another pendant acknowledges it. The SOS flag then stays on that pendant's packets until it's cancelled with another 3 s hold. Other pendants vibrate every 8 s until the SOS ends. A short press silences the alert.
- **Bluetooth:** the pendant forwards every packet it sends or receives to the paired phone, and the phone can start or cancel SOS. The protocol is documented in [`radar/README.md`](radar/README.md#bluetooth-protocol-from-the-pendant-firmware).

Expected range is 1–3 km on open trail and 5 km or more with line of sight. These are typical LoRa figures for these radio settings, not measured with these pendants yet. Dense forest, gorges and ridges cut the range a lot, and relaying is meant to fill those gaps. A measured range test is planned.

## Hardware (per pendant)

- Seeed XIAO nRF52840, with the Wio-SX1262 for XIAO LoRa radio (868 MHz variant, which is tuned for the 865–867 MHz band)
- GPS module on `Serial1` at 9600 baud
- 868 MHz antenna (U.FL)
- 3.7 V LiPo battery (500–800 mAh), charged by the XIAO's built-in charger (planned; the pendants currently run from USB)
- Push button on `D0` (to GND, using the internal pull-up)
- 10 mm coin vibration motor, driven through an NPN transistor (with flyback diode) from the NFC1 pad (`P0.09`). The firmware converts the NFC pads to normal GPIO on first boot.
- 3D-printed case (see [`prints/`](prints/))

The full parts list with prices, the circuit diagram and assembly steps are in the [build manual](docs/build-manual.md).

## Flashing the firmware

1. Install **Arduino IDE 2**. Add the Seeed boards URL
   `https://files.seeedstudio.com/arduino/package_seeeduino_boards_index.json`
   and install **Seeed nRF52 Boards** (the non-mbed one).
2. Install the libraries **RadioLib 7.8.1** (not 8.x) and **TinyGPSPlus**.
3. Open `pendant/pendant.ino` and set a **different `NODE_ID`** for each pendant (1, 2, 3, …). Every pendant in a group must use the same `GROUP_ID`.
4. Select the board **Seeed XIAO nRF52840** and upload. If the board doesn't appear, double-tap reset to enter the bootloader.

Each pendant advertises over Bluetooth as `TrekBuddy-<NODE_ID>`.

**LEDs:**
- blue: phone connected
- blinking red: SOS sending
- solid red: SOS acknowledged
- blinking green: someone else's SOS is active

## Phone app

Open https://sanchita-suni.github.io/trek-buddy/radar/ in Chrome on Android while online, then use **⋮ → Add to Home screen**. After that it runs with no network. Tap **Connect**, pick your pendant, and allow Location and Nearby devices.

It shows a compass radar of everyone in the group. Each person gets a card with distance and direction, last seen, battery, hops and signal. It also has SOS alerts, a hold-to-send SOS button, **Open in Organic Maps**, and a short history of recent positions. Try it without hardware at [`?demo=1`](https://sanchita-suni.github.io/trek-buddy/radar/?demo=1).

See [`radar/README.md`](radar/README.md) for testing and local development.

## Printing the case

Use the files in [`prints/v2.1/trek_pendant_v2/`](prints/v2.1/trek_pendant_v2/): `trek_v2_shell.stl`, `trek_v2_lid.stl`, a button cap (three stem lengths, pick the one that fits your button) and `trek_v2_usb_plug.stl`. No supports are needed:

- shell: open side up
- lid: outer face down
- caps and USB plug: flange down

The lid snaps on, with optional M2 self-tapping screws. To change the dimensions, edit the measurements at the top of `trek_case_v2.py` and re-export with CadQuery. The version history is in [`prints/README.md`](prints/README.md).

## Status

**Working (tested with 2 pendants):**
- LoRa location sharing
- relaying with duplicate suppression (direct links only so far; multi-hop relaying isn't tested yet)
- SOS with acknowledgement and cancel
- vibration alerts
- Bluetooth link
- offline phone radar app

**Planned:**
- measured range test
- battery and power saving
- firmware robustness: non-blocking alerts and relays, a stale-GPS check, automatic node IDs
- redesigned enclosure
- fall detection (described in the build manual; the packet already has a flag reserved for it)
- base-camp LoRa-to-MQTT gateway (described in the build manual)
- Node-RED dashboard (described in the build manual)

**Power:** the pendants currently run from USB. GPS, LoRa receive and Bluetooth are always on, so once the battery is added, battery life will need measuring, along with power saving (starting with GPS duty-cycling).

## Safety

This is a hobby project, not a certified emergency device. It doesn't replace telling someone your route, carrying a map, or a satellite messenger on serious expeditions. Test the range and SOS with your group before relying on them.

Packets aren't encrypted. Anyone running this firmware with the same group ID can read them.

## Team

<!-- TEAM: names and links to be added -->
- Sanchita Sunil ([GitHub](https://github.com/sanchita-suni) · [LinkedIn](https://www.linkedin.com/in/sanchita-sunil))
- Manasa K ([GitHub](https://github.com/ManasaKYadav) · [LinkedIn](https://www.linkedin.com/in/manasak28/))
- Sudev S ([GitHub](https://github.com/sudevsuresh) · [LinkedIn](https://www.linkedin.com/in/sudev-s-841227206/))
- Mukil Skanda ([GitHub](https://github.com/Mukilskanda) · [LinkedIn]())

## License

- **Code:** the pendant firmware ([`pendant/`](pendant/)) and the radar app ([`radar/`](radar/)) are under the [MIT License](LICENSE).
- **Hardware:** the enclosure files in [`prints/`](prints/) (STL, STEP and the CadQuery source `trek_case_v2.py`) are under the [CERN Open Hardware Licence Version 2 – Permissive](prints/LICENSE) (CERN-OHL-P v2).

Copyright 2026 Sanchita Sunil and the Trek Buddy team.
