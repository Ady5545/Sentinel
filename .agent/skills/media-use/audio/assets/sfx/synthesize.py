"""Regenerate the original cue pack using Python and FFmpeg.

The manifest gives the cue names and intended timings. This script uses no
recorded samples, model weights, or network services.
"""

from array import array
import json
from math import exp, pi, sin
from pathlib import Path
from random import Random
import subprocess
import sys

RATE = 44100
ROOT = Path(__file__).resolve().parent


def bell(time, frequency, decay):
    if time < 0:
        return 0.0
    return (sin(2 * pi * frequency * time) + 0.24 * sin(5.18 * pi * frequency * time)) * exp(-time * decay)


def synthesize(name, duration):
    random = Random(name)
    samples = array("f")
    filtered = 0.0
    for index in range(round(RATE * duration)):
        time = index / RATE
        progress = time / duration
        noise = random.uniform(-1, 1)
        filtered += (noise - filtered) * 0.13
        if name == "chime":
            tone = bell(time, 523.25, 3) + 0.65 * bell(time - 0.14, 659.25, 2.9) + 0.5 * bell(time - 0.27, 783.99, 2.6)
        elif name in ("click", "click-soft", "key-press", "typing"):
            tap = time % 0.17 if name == "typing" else time
            frequency = {"click": 1150, "click-soft": 670, "key-press": 380, "typing": 490}[name]
            tone = (0.55 * noise + bell(tap, frequency, 95)) * exp(-tap * 105)
            if name == "click-soft":
                tone *= 0.5
        elif name == "error":
            tone = bell(time, 310, 10) + 0.85 * bell(time - 0.16, 214, 6)
        elif name.startswith("glitch-"):
            variant = int(name[-1])
            rate = 13 + variant * 9
            gate = 1.0 if int(time * rate) % (3 + variant) < 2 else 0.06
            tone = gate * (0.44 * noise + sin(2 * pi * (160 + 330 * progress) * time + 3 * sin(91 * time))) * exp(-progress * variant)
        elif name.startswith("impact-bass-"):
            variant = int(name[-1])
            frequency = 33 + 7 * variant
            tone = sin(2 * pi * (frequency * time + 5 * (1 - exp(-4 * time)))) * exp(-time * (2 + variant))
            tone += 0.55 * noise * exp(-25 * time)
        elif name == "notification":
            tone = bell(time, 698.46, 5) + 0.74 * bell(time - 0.15, 1046.5, 3)
        elif name == "ping":
            tone = bell(time, 1244.5, 7)
        elif name == "pop":
            tone = sin(2 * pi * (90 * time + 4 * (1 - exp(-40 * time)))) * exp(-time * 21)
        elif name == "sparkle":
            tone = sum(bell(time - delay, frequency, 6) for delay, frequency in [(0, 990), (0.08, 1318.5), (0.16, 1760), (0.23, 2217.5)])
        elif name in ("riser", "whoosh", "whoosh-short", "whoosh-cinematic"):
            if name == "riser":
                sweep = progress ** 2.4
                phase = 2 * pi * duration * (50 * progress + 270 * progress**3)
            else:
                peak = {"whoosh": 0.37, "whoosh-short": 0.52, "whoosh-cinematic": 0.79}[name]
                sweep = sin(pi * progress / (2 * peak)) if progress < peak else exp(-5 * (progress - peak))
                phase = 2 * pi * duration * (70 * progress + 180 * progress**2)
            tone = sweep * (1.3 * filtered + 0.18 * (noise - filtered) + 0.24 * sin(phase))
        else:
            raise ValueError(f"Unknown cue {name}")
        fade = min(1, time / 0.003, (duration - time) / 0.012)
        samples.append(max(-0.95, min(0.95, tone * fade * 0.52)))
    if sys.byteorder != "little":
        samples.byteswap()
    return samples.tobytes()


def main():
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    for name, cue in manifest.items():
        subprocess.run([
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
            "-map_metadata", "-1", "-c:a", "libmp3lame", "-q:a", "4",
            str(ROOT / cue["file"]),
        ], input=synthesize(name, cue["duration"]), check=True)


if __name__ == "__main__":
    main()
