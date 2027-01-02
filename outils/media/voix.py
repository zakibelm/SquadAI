"""Voix de synthèse locale. media voix "Bonjour" sortie.wav [--langue fr|ar] [--vitesse 1.0]"""
import argparse, os, wave
M = os.environ["MEDIA_MODELES"]
p = argparse.ArgumentParser(prog="media voix")
p.add_argument("texte", help="texte, ou @fichier.txt"); p.add_argument("sortie")
p.add_argument("--langue", choices=["fr", "ar"], default="fr"); p.add_argument("--vitesse", type=float, default=1.0)
a = p.parse_args()
texte = open(a.texte[1:], encoding="utf8").read() if a.texte.startswith("@") else a.texte
if a.langue == "fr":
    import soundfile
    from kokoro_onnx import Kokoro
    son, debit = Kokoro(f"{M}/kokoro-v1.0.onnx", f"{M}/voices-v1.0.bin").create(texte, voice="ff_siwis", lang="fr-fr", speed=a.vitesse)
    soundfile.write(a.sortie, son, debit)
else:
    from piper_tts import PiperVoice, SynthesisConfig
    with wave.open(a.sortie, "wb") as f:
        PiperVoice.load(f"{M}/ar_JO-kareem-medium.onnx").synthesize_wav(texte, f, syn_config=SynthesisConfig(length_scale=1 / a.vitesse))
print(a.sortie)
