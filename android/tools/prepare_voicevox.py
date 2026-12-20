#!/usr/bin/env python3
"""Prepare official VOICEVOX 0.16.3 Android runtime and verify the actual 0.16.4 voices.
No voice recordings or VVM models are packaged in the APK or committed to Git.
The dictionary's downloaded bytes are hashed into the APK's runtime manifest."""
from pathlib import Path
import hashlib, io, json, os, shutil, subprocess, sys, tarfile, tempfile, time, urllib.request, wave, zipfile
from prepare_neural_voice import fetch, sha
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/".gradle/ld-voicevox"
BASE="https://github.com/VOICEVOX/voicevox_core/releases/download/0.16.3/"
VVM="https://github.com/VOICEVOX/voicevox_vvm/releases/download/0.16.4/"
ORT="https://github.com/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/"
DICT="https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz"
DICT_SIZE=23646843
MODELS={"12.vvm":(58213390,"5961b7f7eecec1be9eb38c0868898483d9582e490e9d9631dca9ea5018bd0e70"),
        "15.vvm":(65647574,"1caa2a42417f6b9bbb1a3c8ec1370724d7e153862b4d12f8c317c4e37cea786f")}
STYLES={13:"ノーマル",81:"熱血",82:"不機嫌",83:"喜び",84:"しっとり",85:"かなしみ",86:"囁き",53:"ノーマル"}
def release_asset(url,path,size):
    """Old official release metadata lacks digest; verify size, record SHA, no unversioned URL."""
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.is_file() and path.stat().st_size==size:
        print("OFFICIAL_RELEASE_SHA256",path.name,sha(path),flush=True)
        return
    part=path.with_suffix(path.suffix+".part")
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"LinguaDesk-build","Accept-Encoding":"identity"}),timeout=90) as r, part.open("wb") as f:
            total=0
            while b:=r.read(65536):
                total+=len(b); assert total<=size; f.write(b)
        assert total==size,(path,total,size)
        part.replace(path)
        print("OFFICIAL_RELEASE_SHA256",path.name,sha(path),flush=True)
    finally: part.unlink(missing_ok=True)
def runtime(arch,size,dest):
    name="voicevox_onnxruntime-"+arch+"-1.17.3.tgz"; path=OUT/"downloads"/name
    release_asset(ORT+name,path,size)
    dest.mkdir(parents=True,exist_ok=True)
    with tarfile.open(path,"r:gz") as tar:
        candidates=[m for m in tar.getmembers() if m.isfile() and "libvoicevox_onnxruntime.so" in Path(m.name).name]
        assert candidates, "No VOICEVOX ONNX library in official archive"
        item=max(candidates,key=lambda x:x.size)
        assert 1000000<item.size<100000000
        with tar.extractfile(item) as inp,(dest/"libvoicevox_onnxruntime.so").open("wb") as f: shutil.copyfileobj(inp,f)
        for m in tar.getmembers():
            if m.isfile() and Path(m.name).name.lower().startswith(("license","thirdpartynotices","notice")):
                with tar.extractfile(m) as inp,(OUT/"assets"/"voicevox"/("runtime-"+arch+"-"+Path(m.name).name)).open("wb") as f: shutil.copyfileobj(inp,f)
    return dest/"libvoicevox_onnxruntime.so"
def dict_extract(path,dest):
    total=0
    with tarfile.open(path,"r:gz") as tar:
        for m in tar:
            p=(dest/m.name).resolve()
            assert dest.resolve() in p.parents and (m.isfile() or m.isdir())
            total+=m.size; assert total<160*1024*1024
            if m.isdir(): p.mkdir(parents=True,exist_ok=True);continue
            p.parent.mkdir(parents=True,exist_ok=True)
            with tar.extractfile(m) as src,p.open("wb") as f:shutil.copyfileobj(src,f)
    d=dest/"open_jtalk_dic_utf_8-1.11"
    assert (d/"sys.dic").is_file() and (d/"matrix.bin").is_file()
    return d
def prepare():
    assets=OUT/"assets"/"voicevox";assets.mkdir(parents=True,exist_ok=True)
    archive=OUT/"downloads"/"java_packages.zip"
    fetch(BASE+"java_packages.zip",archive,23217682,"50dc2f467bf2d26e9203b525c85b077b487a0b3526626bc0b358e69c26c7e267")
    with zipfile.ZipFile(archive) as z:
        aars=[n for n in z.namelist() if n.endswith(".aar") and "android" in n.lower()]
        assert len(aars)==1,aars
        aar=OUT/"voicevoxcore-android.aar";aar.write_bytes(z.read(aars[0]))
        # Verify both actual Android ABIs before compiling; retain all original AAR notices.
        with zipfile.ZipFile(aar) as a:
            names=a.namelist();print("VOICEVOX_AAR",aars[0],*[n for n in names if n.endswith(".so")],flush=True)
            assert "classes.jar" in names
            for abi in ("arm64-v8a","x86_64"):
                assert f"jni/{abi}/libvoicevox_core_java_api.so" in names
    for arch,abi,size in [("android-arm64","arm64-v8a",5353046),("android-x64","x86_64",5831775)]:
        runtime(arch,size,OUT/"jni"/abi)
    dictionary=OUT/"downloads"/"open_jtalk_dic_utf_8-1.11.tar.gz"
    release_asset(DICT,dictionary,DICT_SIZE)
    (assets/"dictionary.json").write_text(json.dumps({"url":DICT,"size":DICT_SIZE,"sha256":sha(dictionary)}))
    for name,size,digest in [("README.txt",27238,"12a64121db0815fc5e6ea8cdf13cd3ed052b7c7d7a170a70a2c0eced2fc63573"),("TERMS.txt",15667,"57fc18afeebc8a08c303b2b4e3f05bf6453a37c482d17c04ec3fbc674e5fc5f4")]:
        fetch(VVM+name,assets/name,size,digest)
    print("PASS: official Android VOICEVOX JNI, runtime and model terms, dictionary manifest",flush=True)
    return dictionary
def smoke(dictionary):
    wheel=OUT/"downloads"/"voicevox_core-0.16.3-cp310-abi3-manylinux_2_34_x86_64.whl"
    fetch(BASE+wheel.name,wheel,1651925,"96fb2611af6f57d88fcd60d453b47f75ded13840981db774e33821a43b83acfe")
    subprocess.run([sys.executable,"-m","pip","install",str(wheel)],check=True)
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
    import numpy as np
    with tempfile.TemporaryDirectory() as temp:
        tmp=Path(temp)
        lib=runtime("linux-x64",6765720,tmp/"runtime")
        d=dict_extract(dictionary,tmp)
        jtalk=OpenJtalk(str(d))
        engine=Synthesizer(Onnxruntime.load_once(filename=str(lib)),jtalk)
        for model,(size,digest) in MODELS.items():
            path=tmp/model;fetch(VVM+model,path,size,digest)
            with VoiceModelFile.open(str(path)) as m:
                expected={53:"ノーマル"} if model=="12.vvm" else {k:v for k,v in STYLES.items() if k!=53}
                expected_name="麒ヶ島宗麟" if model=="12.vvm" else "青山龍星"
                actual={s.id:s.name for c in m.metas if c.name==expected_name for s in c.styles}
                assert all(actual.get(k)==v for k,v in expected.items()),actual
                engine.load_voice_model(m)
            for sid,name in expected.items():
                start=time.perf_counter()
                q=engine.create_audio_query("では、始めましょう。",sid);q.speed_scale=.92;q.pre_phoneme_length=.03;q.post_phoneme_length=.12
                reading="".join(m.text for p in q.accent_phrases for m in p.moras)
                assert reading.startswith("デワ"),reading
                raw=engine.synthesis(q,sid)
                with wave.open(io.BytesIO(raw)) as w:
                    assert w.getframerate()==24000 and w.getnchannels()==1 and w.getsampwidth()==2
                    a=np.frombuffer(w.readframes(w.getnframes()),dtype="<i2")
                    assert a.size>1000 and np.max(np.abs(a.astype(np.int32)))>100
                print("VOICEVOX_STYLE_PASS",expected_name,name,sid,reading,round((time.perf_counter()-start)*1000),"ms",flush=True)
        # Test exactly the readings that failed on the previous engine, with lexical corrections only.
        for t,expected in [("では","デワ"),("日本語では","ニホンゴデワ"),("いちりある","イチリアル"),("たおやか","タオヤカ"),("しとやか","シトヤカ"),("花は咲く","ハナワサク"),("山へ行く","ヤマエイク")]:
            q=engine.create_audio_query(t,13)
            actual="".join(m.text for p in q.accent_phrases for m in p.moras)
            assert actual==expected,(t,actual,expected)
            print("VOICEVOX_READING_PASS",t,actual,flush=True)
        for t in ("いちりある。","たおやか。","では、始めましょう。次に進みます。"):
            q=engine.create_audio_query(t,13)
            raw=engine.synthesis(q,13)
            assert len(raw)>2000
        print("PASS: actual 8 male styles, Open JTalk particle and N1 reading frontend, real 24 kHz audio (host, not phone)",flush=True)
if __name__=="__main__":
    d=prepare()
    if "--model-smoke" in sys.argv: smoke(d)
