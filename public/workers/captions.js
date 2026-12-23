// Turns a clip's sound into words with times, on the person's own device: the
// recording never leaves it and it costs nobody anything. The speech model
// (OpenAI's Whisper, tiny or base) is downloaded once and kept by the browser.
//
// The library is pinned to one version and one hash, so a changed file on the
// network is refused instead of run. Used by lib/clips/listen.ts.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js'
const LIB_SHA256 = 'i1oxcfiHa6srGCCn1l64dijj0wu16oW53TmOdus03ss='
const MODELS = {
  quick: { id: 'onnx-community/whisper-tiny_timestamped', revision: '517244293732ee2d58139af5814231b7e6830a0d' },
  careful: { id: 'onnx-community/whisper-base_timestamped', revision: '608c49e61301901684bc36cac8f74b95ff6b5a8e' },
}

let libs = null
let loaded = null

async function library() {
  if (libs) return libs
  const res = await fetch(LIB)
  if (!res.ok) throw new Error('Could not download the caption tool. Check your connection and try again.')
  const bytes = await res.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  let hash = ''
  for (const b of digest) hash += String.fromCharCode(b)
  if (btoa(hash) !== LIB_SHA256) throw new Error('The caption tool did not arrive intact, so it was not run. Try again.')
  const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }))
  libs = await import(url)
  URL.revokeObjectURL(url)
  libs.env.allowLocalModels = false
  return libs
}

async function speech(which) {
  if (loaded && loaded.which === which) return loaded.run
  const { pipeline } = await library()
  if (loaded) { await loaded.run.dispose?.(); loaded = null }
  const model = MODELS[which] ?? MODELS.quick
  const seen = {}
  const run = await pipeline('automatic-speech-recognition', model.id, {
    dtype: 'q8', device: 'wasm', revision: model.revision,
    progress_callback: p => {
      if (p.status !== 'progress' || !p.total) return
      seen[p.file] = [p.loaded, p.total]
      let got = 0, all = 0
      for (const f in seen) { got += seen[f][0]; all += seen[f][1] }
      self.postMessage({ type: 'download', got, all })
    },
  })
  loaded = { which, run }
  return run
}

self.onmessage = async e => {
  const { id, samples, which, language } = e.data
  try {
    const run = await speech(which)
    self.postMessage({ type: 'listening', id })
    const out = await run(samples, {
      return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5,
      ...(language ? { language, task: 'transcribe' } : {}),
    })
    self.postMessage({ type: 'words', id, words: (out.chunks ?? []).map(c => ({ text: c.text, start: c.timestamp[0], end: c.timestamp[1] })) })
  } catch (err) {
    self.postMessage({ type: 'failed', id, message: err instanceof Error ? err.message : String(err) })
  }
}
