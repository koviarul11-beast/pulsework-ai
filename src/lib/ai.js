import { api } from '@/lib/api'

export async function suggestTask(prompt) {
  const { data } = await api.post('/ai/task-suggestion', { prompt }, { timeout: 60000 })
  return data
}
