const BASE = '/api'

// ─── REST helpers ────────────────────────────────────────────────

export async function uploadResume(file) {
  const fd = new FormData()
  fd.append('file', file)
  const res = await fetch(`${BASE}/analyze/upload`, { method: 'POST', body: fd })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}

export async function getAnalysis(id) {
  const res = await fetch(`${BASE}/analysis/${id}`)
  if (!res.ok) throw new Error('Analysis not found')
  return res.json()
}

export async function getHistory() {
  const res = await fetch(`${BASE}/history`)
  if (!res.ok) throw new Error('Failed to fetch history')
  return res.json()
}

export async function deleteAnalysis(id) {
  const res = await fetch(`${BASE}/analysis/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Delete failed')
  return res.json()
}

export async function startJobMatch(analysis_id, job_description) {
  const res = await fetch(`${BASE}/job-match/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analysis_id, job_description }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Job match failed')
  }
  return res
}

export async function startInterviewQuestions(analysis_id, job_role) {
  const res = await fetch(`${BASE}/interview/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analysis_id, job_role }),
  })
  if (!res.ok) throw new Error('Interview questions failed')
  return res
}

export async function startImprove(analysis_id) {
  const res = await fetch(`${BASE}/improve/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analysis_id }),
  })
  if (!res.ok) throw new Error('Improve failed')
  return res
}

// ─── Enhanced resume ─────────────────────────────────────────────

/**
 * Start the enhance SSE stream.
 * Claude rewrites the resume as ATS-optimized structured data
 * and saves it to the DB. Returns the Response for readSSE().
 */
export async function startEnhance(analysis_id) {
  const res = await fetch(`${BASE}/enhance/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analysis_id }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Enhancement failed')
  }
  return res
}

/**
 * Download the ATS-enhanced resume as a .docx file.
 * Triggers a browser file download automatically.
 * Requires startEnhance() to have completed first.
 */
export async function downloadEnhancedResume(analysis_id) {
  const res = await fetch(`${BASE}/enhance/${analysis_id}/download`)

  if (!res.ok) {
    // Try to parse error detail
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Download failed. Please generate the enhanced resume first.')
  }

  // Extract filename from Content-Disposition header
  const disposition = res.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="?([^";\n]+)"?/)
  const filename = match ? match[1] : 'ATS_Resume.docx'

  // Convert response to blob and trigger download
  const blob = await res.blob()
  const url  = URL.createObjectURL(blob)

  const anchor   = document.createElement('a')
  anchor.href    = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()

  // Cleanup
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

// ─── SSE reader ──────────────────────────────────────────────────

/**
 * Consume an SSE response stream.
 * @param {Response} response  — fetch Response with SSE body
 * @param {{ onProgress, onDone, onError }} callbacks
 */
export async function readSSE(response, { onProgress, onDone, onError }) {
  const reader  = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()   // keep incomplete last line

    let eventType = 'message'
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventType = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        const dataStr = line.slice(5).trim()
        try {
          const data = JSON.parse(dataStr)
          if      (eventType === 'progress' && onProgress) onProgress(data)
          else if (eventType === 'done'     && onDone)     onDone(data)
          else if (eventType === 'error'    && onError)    onError(data)
        } catch {
          // ignore non-JSON data lines
        }
        eventType = 'message'
      }
    }
  }
}