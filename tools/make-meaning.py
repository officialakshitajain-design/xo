# Makes app/vendor/meaning.bin, the table that core/meaning.js reads. Needs numpy. Run it only to change the table.
# Source: https://huggingface.co/minishlab/potion-retrieval-32M (MIT licence, by The Minish Lab): config.json, tokenizer.json and model.safetensors.
# Usage: python3 -I tools/make-meaning.py <folder with those files> app/vendor/meaning.bin
# It keeps 128 of 512 numbers for each word (the ones that differ most) as one byte each: 129 MB become 9 MB.
import json, struct, sys
import numpy as np

folder, out = sys.argv[1:3]
DIM = 128
raw = open(f'{folder}/model.safetensors', 'rb').read()
size = struct.unpack('<Q', raw[:8])[0]
head = json.loads(raw[8:8 + size])['embeddings']
start, end = head['data_offsets']
table = np.frombuffer(raw[8 + size + start:8 + size + end], np.float32).reshape(head['shape'])
words = [''] * len(table)
for word, i in json.load(open(f'{folder}/tokenizer.json'))['model']['vocab'].items():
    if i < len(words):
        words[i] = word
_, _, axes = np.linalg.svd(table.T @ table)
table = table @ axes.T[:, :DIM]
keep = [i for i, w in enumerate(words) if w and not w.startswith('[')]
table = table[keep]
scale = np.abs(table).max(1) / 127
scale[scale == 0] = 1
small = np.round(table / scale[:, None]).astype(np.int8)
names = '\n'.join(words[i] for i in keep).encode()
names += b'\n' * (-len(names) % 4)
# How long the words are, how many numbers a word has; the words; what to multiply by; the numbers.
open(out, 'wb').write(struct.pack('<II', len(names), DIM) + names + scale.astype('<f4').tobytes() + small.tobytes())
print(len(keep), 'words')
