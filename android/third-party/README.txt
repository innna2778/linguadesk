LinguaDesk RC11 – personal Android preview only
Native TTS component: official sherpa-onnx v1.12.39 static-link ONNX Runtime AAR.
Build source: https://github.com/k2-fsa/sherpa-onnx/tree/v1.12.39
Release: https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.12.39
Asset SHA256: fc2264f9c1bd287ab3a645a8f4941581ba55b110db082f65ba1fe0b6028dc471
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
