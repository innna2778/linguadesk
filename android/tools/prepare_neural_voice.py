#!/usr/bin/env python3
"""Pin the prebuilt Android runtime and independently test the exact Mihai package.
No generated audio or model archive enters the APK or source repository."""
from pathlib import Path
import hashlib, sys, urllib.request, zipfile, tarfile, tempfile, time
ROOT=Path(__file__).resolve().parents[1]
AAR="sherpa-onnx-static-link-onnxruntime-1.13.5.aar"
AAR_SHA="508b79be1aeef3cbb92b8d4325b9b1dad0fa9a4eb1991de0d3d1826b8a09c358"
MODEL="vits-piper-ro_RO-mihai-medium"
MODEL_SHA="cfbee3cdc25cf063339f69e189f4d93cc3be6610d267567537323ced3cf87f4d"
JP_MODEL="sherpa-onnx-supertonic-3-tts-int8-2026-05-11"
JP_SHA="82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427"
MAX_EXPANDED=400*1024*1024
def sha(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
    return h.hexdigest()
def fetch(url,target,size,digest):
    target.parent.mkdir(parents=True,exist_ok=True)
    if target.is_file() and target.stat().st_size==size and sha(target)==digest:return
    part=target.with_name(target.name+".part")
    try:
        request=urllib.request.Request(url,headers={"User-Agent":"LinguaDesk-build","Accept-Encoding":"identity"})
        total=0
        with urllib.request.urlopen(request,timeout=60) as inp, part.open("wb") as out:
            for data in iter(lambda:inp.read(65536),b""):
                total+=len(data);assert total<=size,"Unexpected size"
                out.write(data)
        assert total==size and sha(part)==digest,"Upstream hash/size mismatch"
        part.replace(target)
    finally:
        part.unlink(missing_ok=True)
def extract_model(tar,out,name_of_model):
    total=0;seen=set()
    with tarfile.open(tar,"r:bz2") as tf:
        for i,e in enumerate(tf):
            name=e.name.removeprefix("./").rstrip("/")
            assert i<15000 and (name==name_of_model or name.startswith(name_of_model+"/"))
            assert all(k not in ("",".","..") for k in name.split("/"))
            p=(out/name).resolve();assert out.resolve() in p.parents
            assert e.isdir() or e.isfile(),"Unsupported archive entry"
            if e.isdir():p.mkdir(parents=True,exist_ok=True);continue
            assert name not in seen;seen.add(name)
            total+=e.size;assert 0<=total<=MAX_EXPANDED
            p.parent.mkdir(parents=True,exist_ok=True)
            with tf.extractfile(e) as source,p.open("wb") as dest:
                while data:=source.read(65536):dest.write(data)
            assert p.stat().st_size==e.size
def rough_pitch(samples,rate):
    """Median periodic-frame F0 estimate for a low-register comparison, not a voice quality score."""
    import numpy as np
    stride=max(1,round(rate/8000))
    x=np.asarray(samples,dtype=np.float64)[::stride]
    fs=rate/stride
    n=int(.048*fs); hop=int(.020*fs)
    lo=max(2,int(fs/350));hi=min(n//2,int(fs/65))
    rmsmax=max(float(np.sqrt(np.mean(x*x))),.0001);values=[]
    for start in range(0,len(x)-n,hop):
        f=x[start:start+n].copy();f-=f.mean()
        if np.sqrt(np.mean(f*f))<max(.003,rmsmax*.35):continue
        ac=np.array([np.dot(f[:-k],f[k:])/(np.linalg.norm(f[:-k])*np.linalg.norm(f[k:])+1e-12) for k in range(lo,hi+1)])
        peaks=[i for i in range(1,len(ac)-1) if ac[i]>=ac[i-1] and ac[i]>ac[i+1] and ac[i]>.62]
        if not peaks:continue
        best=max(ac[i] for i in peaks)
        peak=next(i for i in peaks if ac[i]>=best*.92)
        values.append(fs/(lo+peak))
    return float(np.median(values)) if len(values)>=3 else None

def main():
    aar=ROOT/".gradle/ld-native-deps"/AAR
    fetch("https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.13.5/"+AAR,aar,37749854,AAR_SHA)
    with zipfile.ZipFile(aar) as z:
        names=set(z.namelist())
        assert "classes.jar" in names and "jni/arm64-v8a/libsherpa-onnx-jni.so" in names
    print("PASS: SHA256-pinned official Android Sherpa AAR (ARM64 JNI present)")
    if "--model-smoke" not in sys.argv:return
    import sherpa_onnx
    import numpy as np
    with tempfile.TemporaryDirectory() as d:
        base=Path(d);tar=base/"mihai.tar.bz2";out=base/"extract";out.mkdir()
        fetch("https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/"+MODEL+".tar.bz2",tar,67182137,MODEL_SHA)
        extract_model(tar,out,MODEL)
        folder=out/MODEL
        assert (folder/"ro_RO-mihai-medium.onnx").stat().st_size>10_000_000
        cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
            vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=str(folder/"ro_RO-mihai-medium.onnx"),
                tokens=str(folder/"tokens.txt"),data_dir=str(folder/"espeak-ng-data")),
            num_threads=2,debug=False,provider="cpu"))
        assert cfg.validate()
        start=time.perf_counter();engine=sherpa_onnx.OfflineTts(cfg)
        print(f"Host model initialization: {(time.perf_counter()-start)*1000:.0f} ms (not Android timing)")
        for text in ("Bună dimineața!","Cum ajung înainte?","Mă cheamă Alex.","Ma cheama Alex","Sunt din China.","Încântat!","Sunt din China. Încântat!"):
            start=time.perf_counter();a=engine.generate(text,sid=0,speed=1.0)
            print(f"Host synthesis: {(time.perf_counter()-start)*1000:.0f} ms (not Android timing)")
            samples=np.asarray(a.samples)
            assert a.sample_rate==22050 and samples.size>1000 and np.isfinite(samples).all()
            assert float(np.max(np.abs(samples)))>0.0001
            print("PASS: exact Mihai native model synthesized",len(samples),"samples at",a.sample_rate,"Hz; no audio file saved")
    # Verify the exact Japanese archive and runtime using the same models and config as Android.
    with tempfile.TemporaryDirectory() as d:
        base=Path(d);tar=base/"japanese.tar.bz2";out=base/"extract";out.mkdir()
        fetch("https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/"+JP_MODEL+".tar.bz2",tar,128774318,JP_SHA)
        extract_model(tar,out,JP_MODEL)
        folder=out/JP_MODEL
        cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
            supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(
                duration_predictor=str(folder/"duration_predictor.int8.onnx"),
                text_encoder=str(folder/"text_encoder.int8.onnx"),
                vector_estimator=str(folder/"vector_estimator.int8.onnx"),
                vocoder=str(folder/"vocoder.int8.onnx"),
                tts_json=str(folder/"tts.json"),
                unicode_indexer=str(folder/"unicode_indexer.bin"),
                voice_style=str(folder/"voice.bin")),num_threads=4,debug=False,provider="cpu"))
        assert cfg.validate()
        engine=sherpa_onnx.OfflineTts(cfg)
        gen=sherpa_onnx.GenerationConfig();gen.sid=5;gen.num_steps=5;gen.speed=.92;gen.extra["lang"]="ja"
        for text in ("いちりある。","ふにおちない。","そうともかぎらない。","いちがいにはいえない。","たおやか。","しとやか。","おくゆかしい。","つつましい。","きひんがある。"):
            start=time.perf_counter();a=engine.generate(text,gen)
            samples=np.asarray(a.samples)
            assert 16000<=a.sample_rate<=48000 and samples.size>1000 and np.isfinite(samples).all()
            assert float(np.max(np.abs(samples)))>0.0001
            print("PASS: Supertonic Japanese real inference",text,len(samples),a.sample_rate,
                  f"{time.perf_counter()-start:.2f}s (host only; no acoustic reading certification)")
        for steps in (8,5):
            gen.num_steps=steps
            start=time.perf_counter();a=engine.generate("たおやかなひとです。",gen)
            assert len(a.samples)>1000 and np.isfinite(a.samples).all()
            print("HOST_STEP_COMPARISON",steps,round((time.perf_counter()-start)*1000),"ms",flush=True)
        gen.num_steps=5
        # Exercise every actual speaker, report approximate F0 for male voice selection.
        for sid in range(10):
            gen.sid=sid
            pitch=[]
            for phrase in ("あなたの意見にもいちりある。","ゆっくり話してください。今日はいい天気ですね。"):
                a=engine.generate(phrase,gen);samples=np.asarray(a.samples)
                assert samples.size>1000 and np.isfinite(samples).all() and np.max(np.abs(samples))>.0001
                f=rough_pitch(samples,a.sample_rate)
                if f is not None:pitch.append(f)
            label=("F"+str(sid+1)) if sid<5 else ("M"+str(sid-4))
            print("VOICE_PRESET",label,"sid",sid,"approx_f0_hz",round(float(np.median(pitch)),1) if pitch else "n/a",
                  "(two host phrases; not a perceptual rating)",flush=True)
if __name__=="__main__":main()

