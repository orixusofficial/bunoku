"""Original Bunoku instruments and composition. No recordings or external samples.

The 32-second music master is encoded as WebM/Opus at 48 kbps for shipping.
Add 150 ms of silence before encoding to preserve the final codec packet.
Playback loops the composition's first 32 seconds, excluding that padding.
"""
import math
import struct
import wave
from pathlib import Path

RATE = 24000
ROOT = Path(__file__).parent


def note(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def save(name, samples):
    peak = max(abs(value) for value in samples) or 1
    scale = min(0.78 / peak, 1)
    with wave.open(str(ROOT / (name + ".wav")), "wb") as output:
        output.setparams((1, 2, RATE, len(samples), "NONE", "not compressed"))
        output.writeframes(b"".join(struct.pack("<h", round(value * scale * 32767)) for value in samples))


def strike(samples, when, midi, length=1.1, volume=0.1, bell=False):
    frequency = note(midi)
    for i in range(int(length * RATE)):
        index = round(when * RATE) + i
        # Wrap instrument tails around the loop boundary for a seamless seam.
        t = i / RATE
        attack = min(1, t / 0.008)
        release = min(1, (length - t) / 0.08)
        tone = math.sin(2 * math.pi * frequency * t) * math.exp(-t * 4)
        tone += 0.18 * math.sin(2 * math.pi * frequency * (2.76 if bell else 2) * t) * math.exp(-t * 8)
        samples[index % len(samples)] += tone * attack * release * volume


# Eight gently changing bars, 60 BPM. Original pentatonic melody and broken chords.
music = [0.0] * (32 * RATE)
chords = [(60, 64, 67), (57, 60, 64), (65, 69, 72), (55, 62, 67),
          (60, 64, 69), (57, 64, 67), (65, 67, 72), (55, 62, 64)]
melody = [(76, 79, 81), (79, 76, 72), (77, 81, 79), (74, 79, 76),
          (79, 84, 81), (76, 79, 72), (77, 79, 81), (79, 74, 72)]
for bar, chord in enumerate(chords):
    for beat, midi in enumerate([chord[0], chord[1], chord[2], chord[1]]):
        strike(music, bar * 4 + beat, midi, 1.6, 0.14)
    for offset, midi in zip([0.5, 1.75, 3.0], melody[bar]):
        strike(music, bar * 4 + offset, midi, 1.8, 0.075, True)
save("garden-loop", music)

completion = [0.0] * int(RATE * 1.7)
for when, midi in [(0, 72), (.15, 76), (.3, 79), (.48, 84), (.7, 79), (.9, 84)]:
    strike(completion, when, midi, min(.7, 1.7 - when), .25, True)
save("complete", completion)

for name, duration, start, end in [("mistake", .25, 310, 165)]:
    samples = []
    phase = 0
    for i in range(round(duration * RATE)):
        t = i / RATE
        p = t / duration
        frequency = end + (start - end) * math.exp(-p * 5)
        frequency *= 1 + .08 * math.sin(2 * math.pi * 14 * t)
        phase += 2 * math.pi * frequency / RATE
        envelope = min(1, t / .006) * (1 - p) ** 1.6
        samples.append((math.sin(phase) + .12 * math.sin(phase * 2)) * envelope * .5)
    save(name, samples)
