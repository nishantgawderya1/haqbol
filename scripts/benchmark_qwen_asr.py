"""Run pinned Qwen3-ASR in the isolated research environment after the shared VAD pass."""
import hashlib
import json
from pathlib import Path
import time
import numpy as np
import soundfile as sf
import torch
from huggingface_hub import snapshot_download
from qwen_asr import Qwen3ASRModel

root=Path('/bench')
manifest=json.loads((root/'manifest.json').read_text(encoding='utf-8'))
gates=json.loads((root/'speech-gates.json').read_text(encoding='utf-8'))
torch.set_num_threads(6)
torch.set_num_interop_threads(1)
revision='5eb144179a02acc5e5ba31e748d22b0cf3e303b0'
print('Downloading/loading Qwen3-ASR-0.6B',flush=True)
path=snapshot_download('Qwen/Qwen3-ASR-0.6B',revision=revision,cache_dir='/models',ignore_patterns=['*.md','*.png','*.jpg'])
start=time.monotonic()
model=Qwen3ASRModel.from_pretrained(path,dtype=torch.float32,device_map='cpu',max_inference_batch_size=1,max_new_tokens=256)
load_time=time.monotonic()-start
results=[]
for row in manifest:
    path=root/row['file']
    assert gates[row['id']]['sha256']==hashlib.sha256(path.read_bytes()).hexdigest(),'Audio changed since shared VAD pass'
    samples,rate=sf.read(path,dtype='float32')
    if samples.ndim>1:samples=samples.mean(axis=1)
    if rate!=16000:
        import librosa
        samples=librosa.resample(samples,orig_sr=rate,target_sr=16000)
    started=time.monotonic()
    regions=gates[row['id']]['segments']
    if regions:
        trimmed=np.concatenate([samples[x['start']:x['end']] for x in regions])
        with torch.inference_mode():
            response=model.transcribe(audio=(trimmed,16000),language='Hindi' if row['language']=='hi' else 'English')
        text=response[0].text.strip()
    else:text=''
    result={'id':row['id'],'text':text,'seconds':round(time.monotonic()-started,3),'audio_seconds':len(samples)/16000}
    results.append(result)
    print(row['id'],result['seconds'],repr(text),flush=True)
    (root/'results-qwen3-asr-0.6b.json').write_text(json.dumps({'model':'Qwen3-ASR-0.6B','revision':revision,'cpu_threads':6,'load_seconds':load_time,'shared_silero_vad':True,'complete':len(results)==len(manifest),'rows':results},ensure_ascii=False,indent=2),encoding='utf-8')
