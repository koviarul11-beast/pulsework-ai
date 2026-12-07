import { api } from '@/lib/api'

export async function suggestTask(prompt) {
  const { data } = await api.post('/ai/task-suggestion', { prompt }, { timeout: 60000 })
  return data
}

export async function summarizeTask(description) {
  const { data } = await api.post('/ai/summarize', { description }, { timeout: 60000 })
  return data.summary
}
