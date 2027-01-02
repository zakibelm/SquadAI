"""Transcription locale en sous-titres. media transcrire video.mp4 sortie.srt [--langue fr] [--mots 5]
L'extension choisit le format : .srt, .vtt ou .ass."""
import argparse, os
import pysubs2
from faster_whisper import WhisperModel
p = argparse.ArgumentParser(prog="media transcrire")
p.add_argument("entree"); p.add_argument("sortie")
p.add_argument("--langue", help="fr, ar, en… détectée si absente"); p.add_argument("--mots", type=int, default=5, help="mots par sous-titre")
a = p.parse_args()
segments, info = WhisperModel(f"{os.environ['MEDIA_MODELES']}/whisper", device="cpu", compute_type="int8").transcribe(a.entree, language=a.langue, word_timestamps=True, vad_filter=True)
s = pysubs2.SSAFile()
for seg in segments:
    for i in range(0, len(seg.words), a.mots):
        m = seg.words[i:i + a.mots]
        s.append(pysubs2.SSAEvent(start=round(m[0].start * 1000), end=round(m[-1].end * 1000), text="".join(x.word for x in m).strip()))
s.save(a.sortie)
print(a.sortie, info.language, f"{len(s)} sous-titres")
