# Off-Grid Trek Buddies: Build Manual

Pebble-shaped pendants that share location and SOS across a trekking group with no mobile network.

- **Protocols:** LoRa, BLE, MQTT
- **Pendant board:** Seeed XIAO nRF52840 + Wio-SX1262
- **Version:** 1.0, November 2026 (IoT project)

This is a Markdown copy of [`Trek_Buddies_Build_Manual.docx`](Trek_Buddies_Build_Manual.docx). The manual was written as the build plan, so it describes more than this repository has yet.

> **Repo status.** In this repo: the pendant firmware ([`pendant/pendant.ino`](../pendant/pendant.ino)), the phone radar app ([`radar/`](../radar/)) and the enclosure files ([`prints/`](../prints/)). The firmware and app work and have been tested with 2 pendants; the enclosure is a work in progress. **Planned, not in this repo yet:** fall detection (section 6.6), the base-camp gateway and MQTT broker (section 7) and the Node-RED dashboard (section 8). The pendants currently run from USB, and the battery is planned too. Sections that differ from the repo have a note like this one. Where the manual and the code disagree, the code and the [main README](../README.md) are current.

## Contents

- [1. Project overview](#1-project-overview)
  - [1.1 Problem statement](#11-problem-statement)
  - [1.2 Solution](#12-solution)
  - [1.3 How the three protocols fit](#13-how-the-three-protocols-fit)
  - [1.4 Features](#14-features)
- [2. Components (bill of materials)](#2-components-bill-of-materials)
  - [2.1 Why the XIAO nRF52840 suits this project](#21-why-the-xiao-nrf52840-suits-this-project)
  - [2.2 Per pendant](#22-per-pendant)
  - [2.3 Base camp](#23-base-camp)
  - [2.4 Tools](#24-tools)
- [3. Software setup](#3-software-setup)
  - [3.1 Pendant: Arduino IDE with the Seeed nRF52 core](#31-pendant-arduino-ide-with-the-seeed-nrf52-core)
  - [3.2 Gateway: PlatformIO](#32-gateway-platformio)
  - [3.3 Libraries](#33-libraries)
- [4. Circuit diagram](#4-circuit-diagram)
  - [4.1 Pin map](#41-pin-map)
  - [4.2 Sub-circuits](#42-sub-circuits)
  - [4.3 Status LED and IMU](#43-status-led-and-imu)
  - [4.4 Gateway](#44-gateway)
- [5. Assembly](#5-assembly)
  - [5.1 Prototype first](#51-prototype-first)
  - [5.2 Final pendant assembly](#52-final-pendant-assembly)
- [6. Pendant firmware](#6-pendant-firmware)
  - [6.1 Build order (test each step before the next)](#61-build-order-test-each-step-before-the-next)
  - [6.2 Packet format (16 bytes)](#62-packet-format-16-bytes)
  - [6.3 Radio settings](#63-radio-settings)
  - [6.4 Pendant code (core)](#64-pendant-code-core)
  - [6.5 BLE service (Bluefruit)](#65-ble-service-bluefruit)
  - [6.6 Fall detection (Sense only)](#66-fall-detection-sense-only)
- [7. Base-camp gateway and MQTT](#7-base-camp-gateway-and-mqtt)
  - [7.1 Network at camp](#71-network-at-camp)
  - [7.2 Install Mosquitto (MQTT broker)](#72-install-mosquitto-mqtt-broker)
  - [7.3 MQTT topics and payload](#73-mqtt-topics-and-payload)
  - [7.4 Gateway code (Heltec WiFi LoRa 32 V3)](#74-gateway-code-heltec-wifi-lora-32-v3)
  - [7.5 Optional cloud bridge](#75-optional-cloud-bridge)
- [8. Base-camp dashboard (Node-RED)](#8-base-camp-dashboard-node-red)
- [9. Phone app (BLE)](#9-phone-app-ble)
  - [9.1 Screens](#91-screens)
  - [9.2 Web Bluetooth code](#92-web-bluetooth-code)
- [10. Power management](#10-power-management)
- [11. Enclosure (the pebble)](#11-enclosure-the-pebble)
- [12. Testing](#12-testing)
  - [12.1 Bench tests](#121-bench-tests)
  - [12.2 Field range test (fill in)](#122-field-range-test-fill-in)
- [13. Demo plan for the mentor](#13-demo-plan-for-the-mentor)
- [14. Timeline (5 weeks)](#14-timeline-5-weeks)
- [15. Troubleshooting](#15-troubleshooting)
- [16. Safety notes](#16-safety-notes)
- [17. References](#17-references)

## 1. Project overview

### 1.1 Problem statement

On treks in the Western Ghats, the Himalayas and other remote routes, mobile coverage disappears for hours. Groups spread out, slower members fall behind, and if someone is injured or lost there is no way to call the rest of the group. Satellite messengers exist but cost too much for a college trekking club or a small tour group.

### 1.2 Solution

Each trekker wears a small pebble-shaped pendant. The pendants talk to each other over **LoRa** radio (1 to 5 km per hop, no network needed), share GPS location every 30 to 60 seconds, and broadcast an SOS when the button is held for 3 seconds. Every pendant relays messages it hears, so the group forms a small mesh. A phone can pair with a pendant over **BLE** to see everyone on an offline map. At base camp, a gateway publishes every packet to an **MQTT** broker on a Raspberry Pi that drives a live dashboard, and syncs to the cloud whenever internet is available.

![Figure 1. System architecture](images/architecture.png)

*Figure 1. System architecture*

### 1.3 How the three protocols fit

| Protocol | Link | Why this protocol |
|---|---|---|
| LoRa (865 MHz) | Pendant to pendant, pendant to gateway | Long range at very low power. Small packets are all we need. |
| BLE | Pendant to phone | The pebble has no screen. The phone becomes its display and keyboard, at close range and low power. |
| MQTT | Gateway to broker to dashboard / cloud | Lightweight publish/subscribe. Any number of dashboards or cloud services can subscribe to the same topics. |

### 1.4 Features

- Live location sharing between all pendants, no SIM or network.
- SOS on a 3-second long-press, with vibration alert on every other pendant and ACK confirmation back to the sender.
- Multi-hop relay (simple flooding mesh, 3 hops) to extend range.
- "Buddy out of range" warning if a pendant goes silent for more than 3 minutes.
- Phone view over BLE: offline map, battery levels, SOS button.
- Base-camp dashboard over MQTT with live map and alerts.
- Optional fall detection using the onboard IMU of the XIAO nRF52840 Sense.

> **Repo status:** live location sharing, SOS with vibration alerts and ACK, the 3-hop relay and the phone view over BLE are in this repo. The phone app shows a compass radar with distance and direction instead of a map, and opens Organic Maps for offline maps. Instead of a 3-minute "out of range" warning, the app marks a trekker as stale after 90 s without a packet. The base-camp dashboard and fall detection are planned.

## 2. Components (bill of materials)

Prices are approximate Indian retail prices (Robu.in, Robocraze, ThinkRobotics, Amazon India) and will vary. Build at least **3 pendants** for a convincing demo.

### 2.1 Why the XIAO nRF52840 suits this project

- **BLE is built in** (Nordic nRF52840), so the phone link needs no extra chip.
- **Very low sleep current** (a few µA for the chip), so the battery lasts days instead of hours. Its weakness is that it has no Wi-Fi, which is fine because only the gateway needs Wi-Fi.
- **LiPo charger and battery-voltage divider are on the board**, so no external charging or sensing circuit is needed.
- **RGB LED on the board**, used as the status light.
- The **Sense** version also has a 6-axis IMU (LSM6DS3TR-C) on the board, used for fall detection with no wiring.

### 2.2 Per pendant

| # | Component | Recommended part | Qty | Approx. ₹ |
|---|---|---|---|---|
| 1 | Microcontroller (U1) | Seeed XIAO nRF52840 (Sense version preferred, for the onboard IMU) | 1 | Already have |
| 2 | LoRa radio (U2) | Seeed Wio-SX1262 for XIAO, 868 MHz (or buy the "XIAO nRF52840 & Wio-SX1262 Kit", which includes both) | 1 | 900–1,400 |
| 3 | GPS module (U3) | Quectel L76K GNSS module for XIAO (or ATGM336H mini) | 1 | 600–900 |
| 4 | LoRa antenna | 868 MHz FPC or spring antenna (U.FL) | 1 | 100–200 |
| 5 | Battery (BT1) | 3.7 V LiPo, 500–800 mAh | 1 | 250 |
| 6 | SOS button (SW2) | 6×6 mm tactile push button | 1 | 10 |
| 7 | Power switch (SW1) | Mini SPDT slide switch | 1 | 10 |
| 8 | Vibration motor (M1) | 10 mm coin vibration motor, 3 V | 1 | 40 |
| 9 | Transistor (Q1) | 2N2222 NPN (or BC547) | 1 | 5 |
| 10 | Flyback diode (D1) | 1N4148 | 1 | 2 |
| 11 | Resistor (R1) | 1 kΩ, 1/4 W | 1 | 1 |
| 12 | Headers + wiring | Male/female headers (to stack XIAO on Wio-SX1262), 30 AWG silicone wire, heat-shrink, Kapton tape | — | 80 |
| 13 | Enclosure | 3D-printed pebble shell, PLA or TPU | 1 | 150–300 |
| 14 | Lanyard | Paracord loop with breakaway clip | 1 | 30 |
|  |  |  | **Total (excl. XIAO)** | **≈ 2,200–3,200** |

Not needed with this board: an external accelerometer (if you have the Sense version), a status LED, and a battery-sense resistor divider. They are all on the XIAO nRF52840 already.

### 2.3 Base camp

| Component | Recommended part | Approx. ₹ |
|---|---|---|
| LoRa-to-Wi-Fi gateway | Heltec WiFi LoRa 32 V3 (868 MHz) with antenna. The XIAO nRF52840 has no Wi-Fi, so the gateway uses this ESP32 board. | 1,800–2,200 |
| Broker + dashboard host | Raspberry Pi 4/5 (or any laptop for the demo) | Use what you have |
| Power | 10,000 mAh power bank for Pi + gateway | 1,000 |

### 2.4 Tools

- Soldering iron (fine tip), solder, flux, tweezers, wire stripper.
- Multimeter, and a USB-C power meter for current measurement.
- Breadboard + jumper wires for prototyping before final assembly.
- 3D printer access (college lab or a local printing service).
- Hot glue or E6000 glue for fixing parts inside the shell.

> **Frequency:** buy the **868 MHz** variants of every LoRa part. India's licence-free LoRa band is **865–867 MHz**, and 868 MHz hardware is tuned for it. Do not buy 433 MHz or 915 MHz versions.

## 3. Software setup

### 3.1 Pendant: Arduino IDE with the Seeed nRF52 core

1. Install **Arduino IDE 2**.
2. File → Preferences → Additional boards manager URLs, add: `https://files.seeedstudio.com/arduino/package_seeeduino_boards_index.json`
3. Tools → Board → Boards Manager, search "Seeed nRF52" and install **Seeed nRF52 Boards** (the non-mbed one). It includes the Bluefruit BLE library and low-power FreeRTOS. Do **not** use "Seeed nRF52 mbed-enabled Boards" for this project.
4. Select board **Seeed XIAO nRF52840 Sense** (or **Seeed XIAO nRF52840** if yours has no IMU).
5. Plug in by USB-C. If the board does not show up, double-tap the reset button to enter bootloader mode (a USB drive called XIAO-SENSE appears) and upload again.

### 3.2 Gateway: PlatformIO

1. Install **VS Code** and the **PlatformIO** extension.
2. Create a project for the gateway: board `heltec_wifi_lora_32_V3`, framework `arduino`.
3. Install Git and create one repository with folders `pendant/`, `gateway/`, `dashboard/`, `phone-app/`, `enclosure/`, `docs/`.

> **Repo status:** the gateway is planned, so there is no PlatformIO project yet. This repository is laid out as `pendant/` (firmware), `radar/` (phone app), `prints/` (enclosure) and `docs/`.

### 3.3 Libraries

| Library | Used in | Purpose |
|---|---|---|
| RadioLib (jgromes) | Pendant, gateway | SX1262 LoRa driver |
| TinyGPSPlus (mikalhart) | Pendant | Parse NMEA sentences from GPS |
| Bluefruit (bundled with Seeed nRF52 core) | Pendant | BLE GATT server |
| Seeed Arduino LSM6DS3 | Pendant (Sense only) | Onboard IMU for fall detection |
| PubSubClient (knolleary) | Gateway | MQTT client |
| ArduinoJson (bblanchon) | Gateway | Build JSON payloads |
| Mosquitto | Raspberry Pi | MQTT broker |
| Node-RED + node-red-contrib-web-worldmap | Raspberry Pi | Dashboard with live map |

Install RadioLib, TinyGPSPlus and Seeed Arduino LSM6DS3 from Arduino IDE → Library Manager.

## 4. Circuit diagram

The circuit is drawn with **net labels**: a wire ending in a small circle with a name (for example `SOS_BTN`) connects to every other point with the same name. Figure 2 shows the XIAO nRF52840 and where each pin goes. Figure 3 shows each sub-circuit.

![Figure 2. U1: XIAO nRF52840 with all net connections (LoRa module stacked on the headers)](images/xiao-pin-connections.png)

*Figure 2. U1: XIAO nRF52840 with all net connections (LoRa module stacked on the headers)*

The Wio-SX1262 for XIAO stacks directly on the XIAO's pin headers and uses **D1, D2, D3, D4, D5, D8, D9 and D10**. That leaves only **D0, D6 and D7** on the headers for your own parts, plus the two **NFC pads** on the back of the XIAO.

### 4.1 Pin map

| XIAO pin | nRF52840 port | Net | Connects to |
|---|---|---|---|
| D0 | P0.02 | SOS_BTN | SW2 to GND (internal pull-up) |
| D1 | P0.03 | LoRa DIO1 | Wio-SX1262 (interrupt) |
| D2 | P0.28 | LoRa RESET | Wio-SX1262 |
| D3 | P0.29 | LoRa BUSY | Wio-SX1262 |
| D4 | P0.04 | LoRa NSS (CS) | Wio-SX1262 |
| D5 | P0.05 | LoRa RXEN | Wio-SX1262 RF switch |
| D6 | P1.11 | GPS_RX | GPS module RX (MCU TX, Serial1) |
| D7 | P1.12 | GPS_TX | GPS module TX (MCU RX, Serial1) |
| D8 / D9 / D10 | P1.13 / P1.14 / P1.15 | LoRa SCK / MISO / MOSI | Wio-SX1262 SPI |
| NFC1 pad (back) | P0.09 (Arduino pin 30) | MOTOR | R1 1k → Q1 base (NFC pins set as GPIO in firmware) |
| 3V3 | — | 3V3 | GPS VCC, motor (+), LoRa module |
| GND | — | GND | All grounds |
| BAT+ / BAT− pads (back) | — | VBAT_SW | LiPo through SW1; board charges it over USB-C |
| Onboard | P0.31 / P0.14 | PIN_VBAT / VBAT_ENABLE | Built-in battery divider (1M / 510k). Keep P0.14 LOW. |
| Onboard | P0.26 / P0.30 / P0.06 | LED_RED / GREEN / BLUE | Built-in RGB LED, active LOW |
| Onboard (Sense) | internal I2C | IMU | LSM6DS3TR-C accelerometer + gyro at 0x6A |

### 4.2 Sub-circuits

![Figure 3A. Battery and power switch](images/circuit-battery-power.png)

*Figure 3A. Battery and power switch*

The XIAO nRF52840 has its own LiPo charger (BQ25101) and a battery-voltage divider on P0.31, so the battery only needs a power switch. Charging happens whenever USB-C is plugged in.

> **Battery-sense warning (from Seeed):** P0.14 (`VBAT_ENABLE`) switches the onboard divider. Keep it **LOW** whenever a battery is connected. Driving it HIGH can expose P0.31 to the full battery voltage and damage the chip.

![Figure 3B. SOS button on D0](images/circuit-sos-button.png)

*Figure 3B. SOS button on D0*

![Figure 3C. Vibration motor driver on the NFC1 pad](images/circuit-vibration-motor.png)

*Figure 3C. Vibration motor driver on the NFC1 pad*

A GPIO pin can only supply a few mA, but the motor needs 60–80 mA, so Q1 acts as a switch. D1 absorbs the voltage spike the motor produces when it switches off. **The diode band (cathode) goes to 3V3.** The NFC1 pad is on the underside of the XIAO; solder a thin wire to it carefully.

> **Simpler alternative for the motor:** if you would rather not use the NFC pad, drive the motor from **D6** instead and leave the GPS RX pin unconnected. The GPS still sends positions to the XIAO on D7, but you lose the ability to send power-saving commands to it.

![Figure 3D. GPS module on Serial1. TX and RX cross over: GPS TX goes to MCU RX (D7).](images/circuit-gps.png)

*Figure 3D. GPS module on Serial1. TX and RX cross over: GPS TX goes to MCU RX (D7).*

### 4.3 Status LED and IMU

No wiring needed. The RGB LED is on the XIAO (red = SOS, blue = BLE connected, green blink = location sent). On the **Sense** version the IMU is also on the board and is read over its internal I2C bus.

### 4.4 Gateway

The Heltec WiFi LoRa 32 V3 has the SX1262 radio, Wi-Fi and an OLED on one board, so it needs no extra wiring. Screw on the 868 MHz antenna and power it from USB.

> **Never power on any LoRa board without its antenna attached.** Transmitting into no antenna can damage the radio chip.

## 5. Assembly

### 5.1 Prototype first

1. Solder **male headers** to the XIAO nRF52840 and **female headers** to the Wio-SX1262 (or as supplied in the kit), so the XIAO plugs on top of the LoRa board. Check the orientation against the Seeed kit photo: USB-C on the XIAO and the antenna connector on the Wio-SX1262 should point the same way as in Seeed's guide.
2. Attach the 868 MHz antenna to the Wio-SX1262 U.FL connector **before** powering on.
3. Connect the GPS to 3V3, GND, D6 and D7 with jumper wires, the SOS button between D0 and GND, and build the motor driver on a breadboard.
4. Power from USB only at this stage (no battery). Run the test for each part (section 6.1) before moving on.

### 5.2 Final pendant assembly

1. Solder the battery leads to the **BAT+ and BAT− pads** under the XIAO, with SW1 in series on the red (+) wire. Check polarity with a multimeter before connecting.
2. Solder a thin wire to the **NFC1 pad** on the back of the XIAO for the motor driver.
3. Build the motor driver (Q1, R1, D1) dead-bug style on a small piece of perfboard (about 10 × 15 mm). Wrap it in heat-shrink.
4. Solder 4 short wires from the GPS module (3V3, GND, TX → D7, RX ← D6) and 2 wires for the SOS button (D0, GND). Use 30 AWG silicone wire and keep it short.
5. Place the GPS antenna (ceramic patch) facing up, toward the top of the pebble, so it sees the sky.
6. Keep the LoRa antenna away from the battery and away from the GPS patch; route it along the inner rim of the shell.
7. Insulate all exposed joints with Kapton tape, then fix parts in the shell with a small amount of hot glue.
8. Before closing: power on with SW1, confirm the green LED blinks at boot, the motor buzzes once, and the serial monitor shows a GPS fix outdoors.

## 6. Pendant firmware

### 6.1 Build order (test each step before the next)

1. **Blink + button + motor.** Hold the button: the onboard red LED lights and the motor buzzes. (This also tests the NFC-pin setup.)
2. **Battery read.** Print the battery voltage from `PIN_VBAT` and compare with a multimeter.
3. **GPS.** Print lat/lon/satellite count every second. Test outdoors; the first fix can take 1–3 minutes.
4. **LoRa ping-pong.** Two pendants send "hello" back and forth. Print RSSI and SNR.
5. **Packet format.** Replace "hello" with the binary packet in 6.2.
6. **SOS with ACK.** Long-press sends SOS; receivers vibrate and reply with ACK; sender stops retrying.
7. **Relay.** Add duplicate filtering and rebroadcast with TTL.
8. **BLE.** Expose the group's positions to the phone with Bluefruit.
9. **Power saving.** Let the CPU sleep between events, duty-cycle the LoRa receiver, put the GPS in power-save mode.
10. **Fall detection** with the onboard IMU (Sense only).

### 6.2 Packet format (16 bytes)

| Byte | Field | Type | Meaning |
|---|---|---|---|
| 0 | group | uint8 | Group ID, so two trekking groups don't mix |
| 1 | src | uint8 | Pendant ID (1–254) |
| 2–3 | seq | uint16 | Sequence number, increments every packet |
| 4 | type | uint8 | 0 = LOCATION, 1 = SOS, 2 = ACK |
| 5 | ttl | uint8 | Hops left (starts at 3) |
| 6–9 | lat | int32 | Latitude × 1,000,000 |
| 10–13 | lon | int32 | Longitude × 1,000,000 |
| 14 | batt | uint8 | Battery percent |
| 15 | flags | uint8 | bit0 SOS active, bit1 fall detected, bit2 low battery, bit3 no GPS fix |

At SF9 / 125 kHz, a 16-byte packet takes about 0.2 s on air. Small packets mean less battery use and fewer collisions. Both the nRF52840 and the ESP32 gateway are little-endian, so the struct can be sent as raw bytes.

### 6.3 Radio settings

| Setting | Value | Reason |
|---|---|---|
| Frequency | 865.0625 MHz | Inside India's 865–867 MHz licence-free band |
| Bandwidth | 125 kHz | Standard; good range/speed balance |
| Spreading factor | SF9 | Good range in hills; try SF10–11 if range is short |
| Coding rate | 4/7 | Extra error correction |
| Sync word | 0x12 | Private network (keeps out LoRaWAN traffic) |
| TX power | 20 dBm | Well within the 1 W ERP limit |
| TCXO voltage | 1.8 V | Required by the Wio-SX1262 |
| RF switch | DIO2 + RXEN on D5 | As wired on the Wio-SX1262 for XIAO |

### 6.4 Pendant code (core)

This is the core of the pendant firmware for the XIAO nRF52840. It covers LoRa, GPS, battery, SOS, ACK and relay. BLE is added in 6.5 and fall detection in 6.6.

> **Repo status:** this listing is the starting point from the plan. The working firmware is [`pendant/pendant.ino`](../pendant/pendant.ino). It adds BLE, repeats the vibration alert until the SOS ends, lets a short press silence it, and lets a second 3 s hold cancel your own SOS. Build from that file rather than this listing.

```cpp
#include <Arduino.h>
#include <SPI.h>
#include <RadioLib.h>
#include <TinyGPSPlus.h>

// ---- Pins: XIAO nRF52840 + Wio-SX1262 for XIAO ----
#define LORA_NSS   D4
#define LORA_DIO1  D1
#define LORA_RST   D2
#define LORA_BUSY  D3
#define LORA_RXEN  D5
#define PIN_BTN    D0
#define PIN_MOTOR  30    // NFC1 pad (P0.09) on the back
// SPI (D8/D9/D10) and Serial1 (D6 TX / D7 RX) use the board defaults
// LED_RED, LED_GREEN, LED_BLUE, PIN_VBAT, VBAT_ENABLE come from the
// Seeed nRF52 board package (onboard parts)

const uint8_t  NODE_ID  = 1;      // CHANGE for every pendant
const uint8_t  GROUP_ID = 7;
const uint32_t LOC_INTERVAL_MS = 30000;
const uint32_t SOS_RETRY_MS    = 5000;

enum : uint8_t { T_LOC = 0, T_SOS = 1, T_ACK = 2 };

struct __attribute__((packed)) Packet {
  uint8_t  group, src;
  uint16_t seq;
  uint8_t  type, ttl;
  int32_t  lat, lon;
  uint8_t  batt, flags;
};

SX1262 radio = new Module(LORA_NSS, LORA_DIO1, LORA_RST, LORA_BUSY);
TinyGPSPlus gps;

volatile bool rxFlag = false;
void onPacket() { rxFlag = true; }

uint16_t seqNo = 0;
bool sosActive = false;
uint32_t lastLoc = 0, lastSos = 0, btnDown = 0;

// ---- Use the NFC pads as normal GPIO (one-time, then reboots) ----
void enableNfcPinsAsGpio() {
  if ((NRF_UICR->NFCPINS & UICR_NFCPINS_PROTECT_Msk) ==
      (UICR_NFCPINS_PROTECT_NFC << UICR_NFCPINS_PROTECT_Pos)) {
    NRF_NVMC->CONFIG = NVMC_CONFIG_WEN_Wen;  while (!NRF_NVMC->READY);
    NRF_UICR->NFCPINS &= ~UICR_NFCPINS_PROTECT_Msk; while (!NRF_NVMC->READY);
    NRF_NVMC->CONFIG = NVMC_CONFIG_WEN_Ren;  while (!NRF_NVMC->READY);
    NVIC_SystemReset();
  }
}

// ---- duplicate filter for relaying ----
uint32_t seen[32]; uint8_t seenIdx = 0;
bool alreadySeen(uint8_t src, uint16_t seq) {
  uint32_t key = ((uint32_t)src << 16) | seq;
  for (auto k : seen) if (k == key) return true;
  seen[seenIdx++ % 32] = key;
  return false;
}

// ---- battery: onboard divider 1M / 510k on P0.31 ----
uint8_t batteryPercent() {
  float raw = analogRead(PIN_VBAT);              // 12-bit, 3.6 V ref
  float v = raw * 3.6 / 4096.0 * (1510.0 / 510.0);
  return constrain((int)((v - 3.3) / (4.2 - 3.3) * 100), 0, 100);
}

void led(int pin, bool on) { digitalWrite(pin, on ? LOW : HIGH); } // active LOW
void buzz(int ms) {
  digitalWrite(PIN_MOTOR, HIGH); delay(ms); digitalWrite(PIN_MOTOR, LOW);
}

void sendPacket(Packet &p) {
  radio.transmit((uint8_t*)&p, sizeof(p));
  radio.startReceive();                 // back to listening
}

void sendOwn(uint8_t type, uint8_t ackTo = 0) {
  Packet p{};
  p.group = GROUP_ID; p.src = NODE_ID; p.seq = ++seqNo;
  p.type = type; p.ttl = 3;
  if (gps.location.isValid()) {
    p.lat = gps.location.lat() * 1e6;
    p.lon = gps.location.lng() * 1e6;
  } else p.flags |= 0x08;               // no fix
  p.batt = batteryPercent();
  if (p.batt < 15) p.flags |= 0x04;
  if (sosActive)   p.flags |= 0x01;
  if (type == T_ACK) p.lat = ackTo;     // ACK carries target ID in lat
  alreadySeen(p.src, p.seq);            // don't relay our own packet
  sendPacket(p);
  led(LED_GREEN, true); delay(30); led(LED_GREEN, false);
}

void handlePacket(Packet &p) {
  if (p.group != GROUP_ID || p.src == NODE_ID) return;
  if (alreadySeen(p.src, p.seq)) return;

  Serial.printf("RX src=%d type=%d lat=%.6f lon=%.6f rssi=%.1f\n",
    p.src, p.type, p.lat / 1e6, p.lon / 1e6, radio.getRSSI());

  if (p.type == T_SOS) {                // someone needs help
    for (int i = 0; i < 3; i++) { buzz(400); delay(200); }
    sendOwn(T_ACK, p.src);
  }
  if (p.type == T_ACK && p.lat == NODE_ID && sosActive) {
    sosActive = false;                  // help is aware
    buzz(1000);
  }
  // notifyPhone(p);   // added in 6.5 (BLE)

  if (p.ttl > 0) {                      // relay (flooding mesh)
    p.ttl--;
    delay(random(50, 300));             // reduce collisions
    sendPacket(p);
  }
}

void setup() {
  enableNfcPinsAsGpio();                // must run before anything else
  Serial.begin(115200);

  pinMode(PIN_BTN, INPUT_PULLUP);
  pinMode(PIN_MOTOR, OUTPUT); digitalWrite(PIN_MOTOR, LOW);
  pinMode(LED_RED, OUTPUT); pinMode(LED_GREEN, OUTPUT); pinMode(LED_BLUE, OUTPUT);
  led(LED_RED, false); led(LED_GREEN, false); led(LED_BLUE, false);

  pinMode(VBAT_ENABLE, OUTPUT); digitalWrite(VBAT_ENABLE, LOW);  // keep LOW
  analogReadResolution(12);

  Serial1.begin(9600);                  // GPS on D6/D7

  SPI.begin();                          // D8 SCK, D9 MISO, D10 MOSI
  int st = radio.begin(865.0625, 125.0, 9, 7, 0x12, 20, 8, 1.8);
  if (st != RADIOLIB_ERR_NONE) {
    Serial.printf("LoRa init failed: %d\n", st);
    while (1) { led(LED_RED, true); delay(100); led(LED_RED, false); delay(100); }
  }
  radio.setRfSwitchPins(LORA_RXEN, RADIOLIB_NC);
  radio.setDio2AsRfSwitch(true);
  radio.setPacketReceivedAction(onPacket);
  radio.startReceive();

  randomSeed(NRF_FICR->DEVICEID[0]);    // unique per chip
  buzz(150);                            // boot OK
}

void loop() {
  while (Serial1.available()) gps.encode(Serial1.read());

  // long-press SOS (3 s)
  if (digitalRead(PIN_BTN) == LOW) {
    if (!btnDown) btnDown = millis();
    if (!sosActive && millis() - btnDown > 3000) {
      sosActive = true; lastSos = 0; buzz(300);
    }
  } else btnDown = 0;

  if (sosActive && millis() - lastSos > SOS_RETRY_MS) {
    sendOwn(T_SOS); lastSos = millis();
  }
  if (millis() - lastLoc > LOC_INTERVAL_MS) {
    sendOwn(T_LOC); lastLoc = millis();
  }

  if (rxFlag) {
    rxFlag = false;
    Packet p;
    if (radio.getPacketLength() == sizeof(Packet) &&
        radio.readData((uint8_t*)&p, sizeof(p)) == RADIOLIB_ERR_NONE)
      handlePacket(p);
    radio.startReceive();
  }

  led(LED_RED, sosActive && (millis() / 250) % 2);
  delay(10);   // lets FreeRTOS put the nRF52840 to sleep between loops
}
```

> **Verify before first upload:** the LoRa pins (D4 NSS, D1 DIO1, D2 RESET, D3 BUSY, D5 RXEN) and the 1.8 V TCXO setting match Seeed's "Wio-SX1262 for XIAO" (the same mapping Meshtastic uses for the XIAO nRF52840 kit). The motor pin number 30 for the NFC1 pad comes from the Seeed nRF52 board package; if the motor does not run, check that package's variant file for the XIAO nRF52840, or use the D6 alternative from section 4.2.

### 6.5 BLE service (Bluefruit)

The pendant runs a BLE GATT server so the phone can receive the group's positions and trigger SOS. The UUIDs below are examples; generate your own (for example at uuidgenerator.net) and use the same ones in the phone app.

| Item | UUID (example) | Properties | Contents |
|---|---|---|---|
| Service | `6e400001-b5a3-…-7e01` | — | Trek Buddy service |
| Positions | `6e400002-b5a3-…-7e01` | Notify | A 16-byte Packet for each member, sent whenever one is received |
| SOS | `6e400003-b5a3-…-7e01` | Write | Write 0x01 to start SOS, 0x00 to cancel |

> **Repo status:** the firmware uses these example UUIDs as they are. Its notification is 18 bytes, not 16: the 16-byte packet followed by RSSI and SNR. The protocol is documented in [`radar/README.md`](../radar/README.md#bluetooth-protocol-from-the-pendant-firmware).

```cpp
#include <bluefruit.h>

// 6e40000X-b5a3-f393-e0a9-e50e24dc7e01, written in reverse byte order
const uint8_t SVC_UUID[] = {0x01,0x7e,0xdc,0x24,0x0e,0xe5,0xa9,0xe0,
                            0x93,0xf3,0xa3,0xb5,0x01,0x00,0x40,0x6e};
const uint8_t POS_UUID[] = {0x01,0x7e,0xdc,0x24,0x0e,0xe5,0xa9,0xe0,
                            0x93,0xf3,0xa3,0xb5,0x02,0x00,0x40,0x6e};
const uint8_t SOS_UUID[] = {0x01,0x7e,0xdc,0x24,0x0e,0xe5,0xa9,0xe0,
                            0x93,0xf3,0xa3,0xb5,0x03,0x00,0x40,0x6e};

BLEService        trekSvc(SVC_UUID);
BLECharacteristic posChar(POS_UUID);
BLECharacteristic sosChar(SOS_UUID);

void onSosWrite(uint16_t conn, BLECharacteristic *chr, uint8_t *data, uint16_t len) {
  sosActive = (len > 0 && data[0] == 1);
  lastSos = 0;
}
void onConnect(uint16_t conn)              { led(LED_BLUE, true); }
void onDisconnect(uint16_t conn, uint8_t r) { led(LED_BLUE, false); }

void setupBLE() {
  Bluefruit.begin();
  Bluefruit.setTxPower(0);
  char name[16]; sprintf(name, "TrekBuddy-%d", NODE_ID);
  Bluefruit.setName(name);
  Bluefruit.Periph.setConnectCallback(onConnect);
  Bluefruit.Periph.setDisconnectCallback(onDisconnect);

  trekSvc.begin();
  posChar.setProperties(CHR_PROPS_NOTIFY);
  posChar.setPermission(SECMODE_OPEN, SECMODE_NO_ACCESS);
  posChar.setFixedLen(sizeof(Packet));
  posChar.begin();
  sosChar.setProperties(CHR_PROPS_WRITE);
  sosChar.setPermission(SECMODE_NO_ACCESS, SECMODE_OPEN);
  sosChar.setFixedLen(1);
  sosChar.setWriteCallback(onSosWrite);
  sosChar.begin();

  Bluefruit.Advertising.addFlags(BLE_GAP_ADV_FLAGS_LE_ONLY_GENERAL_DISC_MODE);
  Bluefruit.Advertising.addService(trekSvc);
  Bluefruit.ScanResponse.addName();
  Bluefruit.Advertising.restartOnDisconnect(true);
  Bluefruit.Advertising.setInterval(160, 1600);  // fast first, then slow (0.625 ms units)
  Bluefruit.Advertising.setFastTimeout(30);
  Bluefruit.Advertising.start(0);
}

void notifyPhone(Packet &p) {
  if (Bluefruit.connected()) posChar.notify((uint8_t*)&p, sizeof(p));
}
```

Call `setupBLE()` at the end of `setup()`, and uncomment `notifyPhone(p);` in `handlePacket()`. Also call `notifyPhone(p)` in `sendOwn()` so the phone sees its own pendant's position.

### 6.6 Fall detection (Sense only)

> **Planned, not in this repo yet.** The packet reserves the fall flag (bit1), but the firmware doesn't set it.

A simple rule works well enough for a demo: a fall is a **spike** above 2.5 g followed by about 2 seconds of **stillness** (total acceleration close to 1 g). When a fall is detected, vibrate for 10 seconds. If the wearer does not press the button to cancel, send an SOS with the fall flag (bit1) set. Later you can record real data and train a small classifier to replace the rule.

```cpp
#include <LSM6DS3.h>
#include <Wire.h>
LSM6DS3 imu(I2C_MODE, 0x6A);      // onboard IMU on XIAO nRF52840 Sense

// in setup():  if (imu.begin() != 0) Serial.println("IMU not found");

float accelG() {
  float x = imu.readFloatAccelX(), y = imu.readFloatAccelY(), z = imu.readFloatAccelZ();
  return sqrt(x*x + y*y + z*z);
}
```

Check Seeed's "XIAO nRF52840 Sense IMU" example for your board package version. It shows the exact library setup if `imu.begin()` fails.

## 7. Base-camp gateway and MQTT

> **Planned, not in this repo yet.** There is no gateway code or broker setup in this repo. This section is the design.

### 7.1 Network at camp

There is no internet at camp, so the Raspberry Pi creates its own Wi-Fi hotspot. The gateway and any laptop or phone join it.

```sh
# On the Raspberry Pi (Raspberry Pi OS Bookworm)
sudo nmcli device wifi hotspot ssid TrekCamp password trekbuddy123
# The Pi will be reachable at 10.42.0.1
```

### 7.2 Install Mosquitto (MQTT broker)

```sh
sudo apt update
sudo apt install -y mosquitto mosquitto-clients
sudo nano /etc/mosquitto/conf.d/trek.conf
```

Put this in `trek.conf`, then run `sudo systemctl restart mosquitto`:

```text
listener 1883 0.0.0.0
# demo only; use password_file for real use
allow_anonymous true
```

Test it in a second terminal with `mosquitto_sub -h 10.42.0.1 -t "trek/#" -v`.

### 7.3 MQTT topics and payload

| Topic | QoS | Retained | Published when |
|---|---|---|---|
| `trek/<group>/<node>/location` | 0 | Yes | Every LOCATION packet |
| `trek/<group>/<node>/sos` | 1 | Yes | SOS packet (and when it is cleared) |
| `trek/<group>/<node>/status` | 0 | Yes | Battery, RSSI, SNR, hops used |
| `trek/<group>/gateway/online` | 1 | Yes | Gateway connects (last-will = "offline") |

```json
{ "node": 3, "seq": 412, "type": "SOS", "lat": 12.934512, "lon": 77.534201,
  "batt": 71, "fall": false, "rssi": -98.5, "snr": 7.25, "hops": 1 }
```

### 7.4 Gateway code (Heltec WiFi LoRa 32 V3)

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <RadioLib.h>

// Heltec V3 SX1262 pins
SX1262 radio = new Module(8, 14, 12, 13);   // NSS, DIO1, RST, BUSY
WiFiClient net;
PubSubClient mqtt(net);
volatile bool rxFlag = false;
void IRAM_ATTR onPacket() { rxFlag = true; }

struct __attribute__((packed)) Packet {
  uint8_t group, src; uint16_t seq; uint8_t type, ttl;
  int32_t lat, lon; uint8_t batt, flags;
};
const char *TYPES[] = {"LOCATION", "SOS", "ACK"};

void ensureMqtt() {
  while (!mqtt.connected()) {
    mqtt.connect("trek-gateway", "trek/7/gateway/online", 1, true, "offline");
    mqtt.publish("trek/7/gateway/online", "online", true);
    delay(500);
  }
}

void setup() {
  Serial.begin(115200);
  WiFi.begin("TrekCamp", "trekbuddy123");
  while (WiFi.status() != WL_CONNECTED) delay(300);
  mqtt.setServer("10.42.0.1", 1883);
  SPI.begin(9, 11, 10, 8);                  // SCK, MISO, MOSI, NSS
  radio.begin(865.0625, 125.0, 9, 7, 0x12, 20, 8, 1.8);
  radio.setDio2AsRfSwitch(true);
  radio.setPacketReceivedAction(onPacket);
  radio.startReceive();
}

void loop() {
  ensureMqtt(); mqtt.loop();
  if (!rxFlag) return;
  rxFlag = false;
  Packet p;
  int st = radio.readData((uint8_t*)&p, sizeof(p));
  if (st != RADIOLIB_ERR_NONE || p.type == 2) { radio.startReceive(); return; }  // skip ACKs

  JsonDocument doc;
  doc["node"] = p.src;  doc["seq"] = p.seq;  doc["type"] = TYPES[p.type % 3];
  doc["lat"] = p.lat / 1e6;  doc["lon"] = p.lon / 1e6;
  doc["batt"] = p.batt; doc["fall"] = (p.flags & 0x02) != 0;
  doc["rssi"] = radio.getRSSI(); doc["snr"] = radio.getSNR(); doc["hops"] = 3 - p.ttl;
  char buf[256]; serializeJson(doc, buf);

  char topic[64];
  const char *leaf = p.type == 1 ? "sos" : "location";
  snprintf(topic, sizeof(topic), "trek/%d/%d/%s", p.group, p.src, leaf);
  mqtt.publish(topic, buf, true);
  radio.startReceive();
}
```

The gateway receives the same packet several times when pendants relay it. Either filter duplicates on (src, seq) in the gateway, as in the pendant, or let the dashboard ignore repeated sequence numbers.

### 7.5 Optional cloud bridge

When the Pi has internet (for example, back in town or with a phone hotspot), Mosquitto can forward topics to a free HiveMQ Cloud cluster so family can follow the trek. Add a `connection` block to `trek.conf` with `address`, `remote_username`, `remote_password`, `bridge_protocol_version mqttv311`, TLS settings, and `topic trek/# out 1`. Messages are retained, so the latest positions sync as soon as the link comes up.

## 8. Base-camp dashboard (Node-RED)

> **Planned, not in this repo yet.** This section is the design.

1. Install Node-RED on the Pi with the official script: `bash <(curl -sL https://github.com/node-red/linux-installers/releases/latest/download/update-nodejs-and-nodered-deb)`, then `sudo systemctl enable --now nodered`.
2. Open `http://10.42.0.1:1880`, go to Menu → Manage palette → Install, and add `node-red-contrib-web-worldmap` and `node-red-dashboard`.
3. Add an **mqtt in** node: server `localhost:1883`, topic `trek/+/+/+`, output "a parsed JSON object".
4. Connect it to a **function** node (code below), then to a **worldmap** node.
5. Add a second path: **switch** node on `msg.payload.type == "SOS"` → **notification** node (red banner) and an audio alert.
6. Add a **trigger** node per member that fires "OUT OF RANGE" if no message arrives for 3 minutes.
7. Open the map at `http://10.42.0.1:1880/worldmap`.
8. For true offline use, download map tiles for the trek area at home (zoom 10–16) and point the worldmap at the local tile folder.

```js
// Function node: MQTT JSON -> worldmap marker
const p = msg.payload;
msg.payload = {
  name: "Trekker " + p.node,
  lat: p.lat,
  lon: p.lon,
  icon: "user",
  iconColor: p.type === "SOS" ? "red" : "blue",
  battery: p.batt + "%",
  signal: p.rssi + " dBm",
  hops: p.hops,
  lastSeen: new Date().toLocaleTimeString()
};
return msg;
```

## 9. Phone app (BLE)

> **Repo status:** the phone app was built differently from this plan. [Trek Buddy Radar](../radar/) is a plain HTML and JavaScript PWA (no React, no build step). It shows a compass radar with the distance and direction to each trekker instead of a map, and opens Organic Maps for navigation. Its SOS button is a 2 s hold. It uses the same UUIDs; see [`radar/README.md`](../radar/README.md).

The fastest route is a small **React PWA** (Progressive Web App) that uses **Web Bluetooth**. Load it once while you have internet; the browser caches it so it opens offline on the trek. Web Bluetooth works in Chrome on Android and desktop, not on iPhone. If you need iPhone support, build the same screens in Flutter with the `flutter_blue_plus` and `flutter_map` packages.

### 9.1 Screens

- **Connect:** a button that scans for "TrekBuddy-*" devices.
- **Map:** offline map (Leaflet with cached tiles) with a marker per member, coloured by status.
- **Members:** list with name, distance and direction from you, battery, last seen.
- **SOS:** a large button with a 3-second hold, which writes 0x01 to the SOS characteristic.

### 9.2 Web Bluetooth code

```js
const SVC = "6e400001-b5a3-f393-e0a9-e50e24dc7e01";
const POS = "6e400002-b5a3-f393-e0a9-e50e24dc7e01";
const SOS = "6e400003-b5a3-f393-e0a9-e50e24dc7e01";

async function connect(onMember) {
  const dev = await navigator.bluetooth.requestDevice({
    filters: [{ namePrefix: "TrekBuddy" }], optionalServices: [SVC] });
  const server = await dev.gatt.connect();
  const svc = await server.getPrimaryService(SVC);
  const pos = await svc.getCharacteristic(POS);
  await pos.startNotifications();
  pos.addEventListener("characteristicvaluechanged", (e) => {
    const v = e.target.value;               // DataView, little-endian
    onMember({
      node: v.getUint8(1), seq: v.getUint16(2, true), type: v.getUint8(4),
      lat: v.getInt32(6, true) / 1e6, lon: v.getInt32(10, true) / 1e6,
      batt: v.getUint8(14), flags: v.getUint8(15),
    });
  });
  const sos = await svc.getCharacteristic(SOS);
  return { sendSOS: (on) => sos.writeValue(Uint8Array.of(on ? 1 : 0)) };
}
```

## 10. Power management

> **Planned.** The pendants currently run from USB, so none of these numbers have been measured on them yet. In the current firmware GPS, LoRa receive and BLE are always on. Power saving (GPS duty-cycling first) is planned for when the battery is added.

Battery life is one of the first questions a mentor will ask, so measure it and put the numbers in your report.

| State | Typical current | Notes |
|---|---|---|
| nRF52840 sleeping (FreeRTOS idle between loops) | a few µA (chip) | Happens automatically during delay() on the Seeed nRF52 core |
| BLE advertising, slow interval | ~0.05–0.2 mA average | Stop advertising after 5 min with no phone |
| GPS acquiring / tracking | 25–40 mA / 10–20 mA | The biggest consumer: use power-save mode after the first fix |
| LoRa receive (continuous) | 5–6 mA | Second biggest; duty-cycle it |
| LoRa receive (duty-cycled) | ~1–2 mA average | radio.startReceiveDutyCycleAuto() |
| LoRa transmit 20 dBm | ~100 mA for ~0.2 s | Once every 30–60 s |
| Vibration motor | 60–80 mA | Only during alerts |

The nRF52840 itself uses almost nothing, so the battery budget is mostly **GPS + LoRa receive**.

1. Keep `delay()` in the main loop (or use `waitForEvent()`); the Seeed nRF52 core puts the CPU to sleep while waiting.
2. Replace `radio.startReceive()` with `radio.startReceiveDutyCycleAuto()` so the radio listens in short bursts. Use a longer preamble (for example 16 symbols) on all nodes so short listening windows still catch every packet.
3. Put the L76K into its periodic / standby mode once it has a fix (see the module's command manual; commands go out on D6).
4. Send location every 30 s when moving and every 120 s when the IMU shows no movement (Sense).
5. Stop BLE advertising when no phone has connected for 5 minutes; a short button press turns it back on.
6. Set charge current to 100 mA by driving `PIN_CHARGING_CURRENT` (P0.13) LOW, if your board package defines it; the default is 50 mA.
7. Measure: run the pendant from a full charge with a USB power meter (or a multimeter in series with the battery) and log the average mA. Battery life (hours) ≈ capacity (mAh) × 0.8 ÷ average current (mA).

Example: with a 600 mAh battery and an average of 12 mA (GPS in power-save, duty-cycled LoRa), life ≈ 600 × 0.8 ÷ 12 ≈ 40 hours. That covers a 2-day trek, with a top-up from a power bank overnight.

## 11. Enclosure (the pebble)

> **Repo status:** the enclosure was modelled in CadQuery rather than Fusion 360 or Tinkercad. The current design and print settings are in [`prints/`](../prints/). It is a work in progress, and a redesigned case is planned.

1. Measure the stacked board, battery and GPS. A typical inner cavity is about 45 × 35 × 16 mm, giving an outer pebble of about 52 × 42 × 22 mm.
2. Model it in Fusion 360 or Tinkercad as two halves (top shell + bottom shell) with a 0.3 mm tolerance lip that snaps or screws together (M2 screws).
3. Add: a hole for the SOS button with a raised ring around it (so it is not pressed by accident), a slot for the USB-C port, a small hole or light pipe for the LED, and a lanyard loop.
4. Put the GPS patch under the top surface, and avoid metal paint or metal parts above it.
5. Print in PLA for testing; print the final version in TPU or PETG for impact resistance. Smooth with sandpaper for the pebble feel.
6. For splash resistance, add a silicone O-ring groove at the seam and cover the USB-C slot with a rubber plug.

## 12. Testing

### 12.1 Bench tests

| Test | How | Pass condition |
|---|---|---|
| Power | Measure 3V3 rail and battery reading | 3.25–3.35 V; ADC within ±0.1 V of multimeter |
| Button / LED / motor | Press and hold | Short press ignored, 3 s hold starts SOS |
| GPS | Outdoors, serial monitor | Fix within 3 min from cold, ≥ 6 satellites |
| LoRa link | Two pendants, 1 m apart | 100 packets sent, ≥ 98 received |
| SOS + ACK | Hold SOS on node 1 | Others vibrate within 5 s; node 1 gets ACK |
| Relay | Node 1 and 3 out of range, node 2 between | Node 3 receives node 1 via 1 hop |
| Gateway / MQTT | mosquitto_sub on trek/# | Every packet appears as JSON |
| BLE | Phone app connects | Members appear on map within 30 s |

### 12.2 Field range test (fill in)

> **Not done yet.** A measured range test with these pendants is planned.

Walk away from a fixed pendant and record results every 100–200 m. Repeat on campus (buildings) and on an open ground or hill.

| Distance (m) | Line of sight? | RSSI (dBm) | SNR (dB) | Packets received / 20 | Notes |
|---|---|---|---|---|---|
| 100 |  |  |  |  |  |
| 300 |  |  |  |  |  |
| 500 |  |  |  |  |  |
| 800 |  |  |  |  |  |
| 1000 |  |  |  |  |  |
| 1500 |  |  |  |  |  |
| 2000 |  |  |  |  |  |

LoRa normally still decodes at RSSI around −120 dBm and SNR down to about −10 dB at SF9. If packets drop earlier, raise the spreading factor or lift the antenna.

## 13. Demo plan for the mentor

> **Repo status:** steps 1 to 3 and the dashboard parts of step 4 use the base-camp gateway and dashboard, which are planned.

1. Set up base camp: Pi hotspot on, gateway powered, dashboard open on a laptop. Show the empty map.
2. Three teammates switch on their pendants and walk to three different corners of campus. Markers appear and move on the dashboard; the phone shows them too.
3. One teammate holds SOS for 3 seconds. The other two pendants vibrate, the dashboard marker turns red with an alert, and the sender gets the ACK buzz.
4. Switch off the middle pendant: show that the far pendant drops out of the dashboard. Switch it back on: the relay brings it back. This proves the mesh.
5. Show the range-test table, the battery-life measurement and the per-packet airtime, and explain why each protocol was chosen.

Keep a backup: a short screen recording of a successful run, in case the campus Wi-Fi or GPS misbehaves during the live demo.

## 14. Timeline (5 weeks)

| Week | Goals | Done when |
|---|---|---|
| 1 | Order parts. Set up Arduino IDE (pendant), PlatformIO (gateway) and repo. Button, motor, LED, battery read. LoRa ping-pong. | Two boards exchange packets with RSSI printed |
| 2 | GPS, packet format, location sharing, SOS + ACK. | SOS from one pendant buzzes the others |
| 3 | Relay mesh. Gateway + Mosquitto + topics. | mosquitto_sub shows JSON from all pendants |
| 4 | Node-RED dashboard. BLE service + phone PWA. Power saving. | Live map on laptop and phone |
| 5 | Enclosure print and final assembly. Field range test. Report and demo rehearsal. | Three sealed pebbles, filled test tables |

## 15. Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| radio.begin() returns −2 (chip not found) | Wrong NSS/BUSY pins, XIAO stacked the wrong way round, bad header joint | Check D4/D1/D2/D3/D5 mapping and board orientation; reflow header joints |
| Board not detected over USB | Sketch crashed or USB stack not running | Double-tap reset to enter bootloader (XIAO-SENSE drive appears), then upload |
| Motor never runs | NFC pins still in NFC mode, or wrong pin number | Make sure enableNfcPinsAsGpio() runs first in setup(); or move the motor to D6 |
| Transmits but never receives | Different radio settings on each node, or RF switch not set | Same frequency/SF/BW/sync word everywhere; keep setRfSwitchPins and DIO2 lines |
| Very short range (< 100 m) | Wrong band antenna, antenna touching battery, SF too low | Use an 868 MHz antenna, move it away from metal, try SF10 |
| No GPS fix | Indoors, TX/RX swapped, patch facing down | Test outdoors; swap D6/D7 wires; patch facing the sky |
| Board resets when motor runs | Voltage dip, no flyback diode | Add D1 and a 100 µF capacitor across 3V3/GND near the motor |
| Compile errors about NimBLE / ESP32 | Wrong board package | Use "Seeed nRF52 Boards" (not mbed) and the Bluefruit code in 6.5 |
| Packets stored twice on dashboard | Relay duplicates reach the gateway | Filter duplicates on (node, seq) in the gateway or dashboard |
| Phone cannot find pendant | BLE advertising stopped or iPhone used | Short-press to re-enable BLE; use Android Chrome |
| Battery reading wrong | VBAT_ENABLE not LOW, or wrong reference/resolution | Keep P0.14 LOW; analogReadResolution(12); multiplier 1510/510 with 3.6 V reference |

## 16. Safety notes

- This is a student prototype, not a certified safety device. On real treks, carry it alongside proper safety equipment and plans, not instead of them.
- LiPo batteries: never short, puncture or over-discharge them. Charge only through the XIAO's charger, and never leave a pendant charging unattended.
- Always attach the antenna before powering any LoRa board.
- Stay inside the 865–867 MHz band and keep transmit power and airtime low.
- Location data is personal. Use a group ID, and if you add the cloud bridge, protect it with a username, password and TLS.

## 17. References

- Seeed Studio Wiki: XIAO nRF52840 (Sense) — pinout, battery, IMU: wiki.seeedstudio.com/XIAO_BLE
- Seeed Studio Wiki: XIAO nRF52840 & Wio-SX1262 Kit: wiki.seeedstudio.com/xiao_nrf52840&_wio_SX1262_kit_for_meshtastic
- Meshtastic firmware, variants/nrf52840/seeed_xiao_nrf52840_kit/variant.h (LoRa and GPS pin mapping used in this manual).
- RadioLib documentation and SX126x examples: github.com/jgromes/RadioLib
- Heltec WiFi LoRa 32 V3 documentation (pinout).
- Eclipse Mosquitto documentation: mosquitto.org
- Node-RED worldmap node: flows.nodered.org/node/node-red-contrib-web-worldmap
- Web Bluetooth API: developer.chrome.com/docs/capabilities/bluetooth
- Meshtastic project (reference for LoRa mesh design ideas): meshtastic.org