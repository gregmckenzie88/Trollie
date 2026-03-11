#!/usr/bin/env node

/**
 * Generates THIRD_PARTY_LICENSES.txt for bundling with the app.
 *
 * Collects licenses from npm production dependencies via license-checker,
 * then appends manual entries for bundled AI models (Kokoro, Whisper, Qwen).
 */

import { init } from 'license-checker'
import { writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const OUT = resolve(ROOT, 'THIRD_PARTY_LICENSES.txt')

// ─── Manual entries for bundled AI models (not npm packages) ────────────────

const MODEL_ENTRIES = [
  {
    name: 'Kokoro-82M TTS',
    version: '1.0',
    url: 'https://huggingface.co/hexgrad/Kokoro-82M',
    license: 'Apache-2.0',
    copyright: 'Copyright (c) 2024 Hexgrad',
    text: `Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.`
  },
  {
    name: 'Whisper (OpenAI)',
    version: 'tiny.en',
    url: 'https://github.com/openai/whisper',
    license: 'MIT',
    copyright: 'Copyright (c) 2022 OpenAI',
    text: `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`
  },
  {
    name: 'whisper.cpp',
    version: 'latest',
    url: 'https://github.com/ggerganov/whisper.cpp',
    license: 'MIT',
    copyright: 'Copyright (c) 2023 Georgi Gerganov',
    text: `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`
  },
  {
    name: 'Qwen2.5-0.5B-Instruct',
    version: '0.5B',
    url: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct',
    license: 'Apache-2.0',
    copyright: 'Copyright (c) 2024 Alibaba Cloud',
    text: `Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.`
  }
]

// ─── Collect npm licenses ───────────────────────────────────────────────────

function collectNpmLicenses() {
  return new Promise((resolve, reject) => {
    init({ start: ROOT, production: true }, (err, packages) => {
      if (err) return reject(err)
      resolve(packages)
    })
  })
}

function formatEntry(name, license, repository, licenseText, copyright) {
  const lines = [`${name}`, `License: ${license}`]
  if (repository) lines.push(`Repository: ${repository}`)
  if (copyright) lines.push(copyright)
  lines.push('')
  if (licenseText) lines.push(licenseText)
  return lines.join('\n')
}

async function main() {
  console.log('Collecting licenses from npm dependencies...')
  const packages = await collectNpmLicenses()

  const separator = '\n' + '='.repeat(78) + '\n\n'
  const sections = []

  // Header
  sections.push(
    `THIRD-PARTY SOFTWARE LICENSES

This file contains the licenses of all third-party software used by Trollie.
Generated on ${new Date().toISOString().split('T')[0]}.`
  )

  // AI Model section
  sections.push('─'.repeat(78) + '\nBUNDLED AI MODELS\n' + '─'.repeat(78))

  for (const model of MODEL_ENTRIES) {
    sections.push(
      formatEntry(
        `${model.name} (${model.version})`,
        model.license,
        model.url,
        model.text,
        model.copyright
      )
    )
  }

  // NPM dependencies section
  sections.push('─'.repeat(78) + '\nNPM DEPENDENCIES\n' + '─'.repeat(78))

  const sorted = Object.entries(packages).sort(([a], [b]) => a.localeCompare(b))

  for (const [key, info] of sorted) {
    sections.push(
      formatEntry(
        key,
        info.licenses || 'Unknown',
        info.repository,
        info.licenseText,
        info.copyright
      )
    )
  }

  const output = sections.join(separator)
  writeFileSync(OUT, output, 'utf-8')
  console.log(`✓ Written to ${OUT} (${sorted.length} packages + ${MODEL_ENTRIES.length} models)`)
}

main().catch((err) => {
  console.error('✗ License generation failed:', err.message)
  process.exit(1)
})
