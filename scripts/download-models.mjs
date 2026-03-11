#!/usr/bin/env node

/**
 * Downloads Kokoro TTS model files from HuggingFace.
 *
 * Files are placed in resources/models/kokoro/ and excluded from git.
 * Only downloads files that are missing — safe to re-run.
 */

import { createWriteStream, existsSync, mkdirSync } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

const HF_BASE = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main'

const MODEL_DIR = resolve(ROOT, 'resources/models/kokoro')
const ONNX_DIR = resolve(MODEL_DIR, 'onnx')
const VOICES_DIR = resolve(MODEL_DIR, 'voices')

// Core model files — the q8 dtype in Transformers.js resolves to "model_quantized.onnx"
const MODEL_FILES = [
  { url: `${HF_BASE}/onnx/model_q8f16.onnx`, dest: resolve(ONNX_DIR, 'model_quantized.onnx') },
  { url: `${HF_BASE}/config.json`, dest: resolve(MODEL_DIR, 'config.json') },
  { url: `${HF_BASE}/tokenizer.json`, dest: resolve(MODEL_DIR, 'tokenizer.json') },
  { url: `${HF_BASE}/tokenizer_config.json`, dest: resolve(MODEL_DIR, 'tokenizer_config.json') }
]

// Default voice — af_heart is a natural-sounding American female voice.
// Add more voices here as needed (each is ~522 KB).
const VOICE_FILES = [
  { url: `${HF_BASE}/voices/af_heart.bin`, dest: resolve(VOICES_DIR, 'af_heart.bin') },
  { url: `${HF_BASE}/voices/am_michael.bin`, dest: resolve(VOICES_DIR, 'am_michael.bin') },
  { url: `${HF_BASE}/voices/bf_emma.bin`, dest: resolve(VOICES_DIR, 'bf_emma.bin') },
  { url: `${HF_BASE}/voices/bm_daniel.bin`, dest: resolve(VOICES_DIR, 'bm_daniel.bin') }
]

const ALL_FILES = [...MODEL_FILES, ...VOICE_FILES]

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status} ${res.statusText}`)
  await pipeline(res.body, createWriteStream(dest))
}

async function main() {
  mkdirSync(ONNX_DIR, { recursive: true })
  mkdirSync(VOICES_DIR, { recursive: true })

  const toDownload = ALL_FILES.filter((f) => !existsSync(f.dest))

  if (toDownload.length === 0) {
    console.log('✓ All Kokoro TTS model files already present.')
    return
  }

  console.log(`Downloading ${toDownload.length} Kokoro TTS file(s)...\n`)

  for (const file of toDownload) {
    const name = file.dest.replace(MODEL_DIR + '/', '')
    process.stdout.write(`  ${name} ... `)
    await download(file.url, file.dest)
    console.log('done')
  }

  console.log('\n✓ Kokoro TTS model download complete.')
}

main().catch((err) => {
  console.error('\n✗ Model download failed:', err.message)
  process.exit(1)
})
