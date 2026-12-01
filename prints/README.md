# Trek Buddy enclosure

The enclosure is a work in progress. A redesigned case is planned.

The current design is **v2.1**, in [`v2.1/trek_pendant_v2/`](v2.1/trek_pendant_v2/). Older versions are kept in [`archive/`](archive/) for reference.

<p align="center"><img src="v2.1/trek_pendant_v2/trek_v2_preview.png" alt="Trek Buddy pendant case v2.1" width="420"></p>

## Current design (v2.1)

| File | What it is |
|------|------------|
| `trek_v2_shell.stl` | Open-top shell |
| `trek_v2_lid.stl` | Lid (snap clips, optional M2 screws) |
| `trek_v2_button_cap_stem1_0.stl`, `_stem1_5.stl`, `_stem2_5.stl` | Button cap with three stem lengths (1.0, 1.5 and 2.5 mm). Pick the one that fits your button |
| `trek_v2_usb_plug.stl` | Plug for the USB-C opening |
| `trek_v2.step` | STEP assembly (shell, lid and cap) |
| `trek_case_v2.py` | Parametric CadQuery source for all of the above |
| `trek_v2_preview.png` | Render of the assembly |

The v2.1 files keep the v2 file names (`trek_v2_*`, `trek_case_v2.py`).

The outside is about 147 × 34 × 50.5 mm (shell 48.5 mm plus a 2 mm lid), not counting the lanyard tab.

## Printing

No supports are needed:

- shell: open side up
- lid: outer face down
- caps and USB plug: flange down

The lid snaps on, with optional M2 self-tapping screws.

## Changing the design

Edit the measurements at the top of `trek_case_v2.py` (the "measured parts" and "assumptions to confirm" blocks), then run it with CadQuery installed:

```sh
python trek_case_v2.py
```

It rewrites the STL and STEP files next to the script and prints the outer and inner dimensions.

## Version history

All three versions were added to this repo in a single commit, so the git history doesn't record when each was made or why it changed. What follows is worked out from the files themselves.

### v1: [`archive/v1/`](archive/v1/)

Three STL files: `trek_pendant_front_cover.stl` (about 32 × 135 × 10.5 mm), `trek_pendant_back_shell.stl` (about 32 × 146 × 10 mm) and `trek_pendant_button_cap.stl`. It's a two-part case, a front cover and a back shell, each about 10 mm deep. There is no source file or print notes for v1, so the repo doesn't show how it was modelled, whether it was printed, or why it was replaced.

### v2: [`archive/v2/`](archive/v2/trek_pendant_v2/)

A new parametric design in CadQuery (`trek_case_v2.py`), sized around measured parts: a 110 mm perfboard strip and GPS module, and a 40 mm tall board stack with the button on top. That is why it is much deeper than v1. It changed from two halves to an open-top shell with a snap-on lid, and added button caps in three stem lengths and a USB plug.

### v2.1 (current): [`v2.1/`](v2.1/trek_pendant_v2/)

Only the shell and lid changed. The button caps and USB plug are identical to v2. From the diff of `trek_case_v2.py`:

- The screw boss at the GPS end moved from the centre of the end wall to the corner. It is now a short 12 mm boss hanging off the walls with a 45° cone under it, so it still prints without supports. This leaves the end wall free for the GPS antenna. The lid's screw hole moved to match.
- The screw pilot holes are 11 mm deep instead of 12 mm.
- A new U-shaped rib frame on the inside of the GPS end wall holds a 25 × 25 mm GPS patch antenna.

## License

Copyright 2026 Sanchita Sunil and the Trek Buddy team.

The files in this folder (STL, STEP and the CadQuery source) are licensed under the CERN Open Hardware Licence Version 2 – Permissive (CERN-OHL-P v2). The full text is in [`LICENSE`](LICENSE). The rest of the repository's code is under the MIT License (see the [main README](../README.md#license)).
