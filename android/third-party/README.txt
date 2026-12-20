LinguaDesk RC15 – personal Android preview only
Native TTS component: official sherpa-onnx v1.13.5 static-link ONNX Runtime AAR.
Build source: https://github.com/k2-fsa/sherpa-onnx/tree/v1.13.5
Release: https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.13.5
Asset SHA256: 508b79be1aeef3cbb92b8d4325b9b1dad0fa9a4eb1991de0d3d1826b8a09c358
Upstream source includes third-party dependencies: see the tagged CMake files.
Piper phonemizer source pinned by that release's CMake:
https://github.com/csukuangfj/piper-phonemize/tree/78a788e0b719013401572d70fef372e77bff8e43
eSpeak NG source: https://github.com/espeak-ng/espeak-ng
ONNX Runtime source: https://github.com/microsoft/onnxruntime
For exact third-party versions consult the upstream tagged build configuration.
The older sherpa-onnx release incorporates GPL eSpeak NG; this is a private
personal test build. Review all corresponding source and licensing obligations
before any public distribution. Do not treat the Apache engine's license alone
as governing every dependency.
Mihai model: https://huggingface.co/rhasspy/piper-voices/tree/main/ro/ro_RO/mihai/medium
The model card identifies the Romanian dataset as CC0 and notes English Lessac
fine-tuning. Original model and model materials are not bundled in the APK.
Downloaded on explicit request from the sherpa-onnx release asset, verified
against its SHA256, and stored privately as model data only.
A copy of each major upstream license is included for reference.

Supertonic 3 Japanese (int8), optional personal-install model, not bundled:
https://huggingface.co/Supertone/supertonic-3 (OpenRAIL-M model license)
https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
SHA256: 82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427
Download is explicit, checksum verified, private on-device inference only.
Review current source/runtime notices and upstream licensing before distributing.
