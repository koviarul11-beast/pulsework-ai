const { GoogleGenAI } = require('@google/genai')
const sanitizeAiText = require('../utils/sanitizeAiText')

const taskSchema = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    description: { type: 'STRING' },
    assignee: { type: 'STRING' },
    priority: { type: 'STRING', enum: ['Low', 'Medium', 'High'] },
    dueDate: { type: 'STRING' },
  },
  required: ['title', 'description', 'assignee', 'priority', 'dueDate'],
  propertyOrdering: ['title', 'description', 'assignee', 'priority', 'dueDate'],
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

async function suggestTask(req, res) {
  const prompt = sanitizeAiText(req.body?.prompt)
  if (!prompt || prompt.length > 500) {
    return res.status(400).json({ error: 'Describe the task in 1 to 500 characters.' })
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'AI task suggestions are not configured. Add GEMINI_API_KEY to the backend environment.' })
  }

  const today = new Date().toISOString().slice(0, 10)
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Draft one actionable task from this request. Return concise, practical details. Use Pending as the task status (status is set by the app). If no due date is mentioned, choose a reasonable date within the next week. Use an ISO YYYY-MM-DD due date that is today or later. Today's date is ${today}. If no assignee is mentioned, use "Unassigned". Request: ${prompt}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: taskSchema,
      },
    })

    const generatedTask = JSON.parse(response.text)
    const task = {
      title: sanitizeAiText(generatedTask?.title),
      description: sanitizeAiText(generatedTask?.description),
      assignee: sanitizeAiText(generatedTask?.assignee),
      priority: sanitizeAiText(generatedTask?.priority),
      dueDate: sanitizeAiText(generatedTask?.dueDate),
    }
    if (
      typeof task.title !== 'string' || task.title.trim().length < 3 || task.title.length > 120
      || typeof task.description !== 'string' || !task.description.trim() || task.description.length > 1000
      || typeof task.assignee !== 'string' || !task.assignee.trim() || task.assignee.length > 100
      || !['Low', 'Medium', 'High'].includes(task.priority)
      || !isValidDate(task.dueDate)
      || task.dueDate < today
    ) {
      return res.status(502).json({ error: 'The AI returned incomplete task details. Please try again.' })
    }

    return res.json({
      title: task.title.trim(),
      description: task.description.trim(),
      assignee: task.assignee.trim(),
      priority: task.priority,
      dueDate: task.dueDate,
      status: 'Pending',
    })
  } catch (error) {
    console.error('AI task suggestion failed:', error)
    if (error.status === 401 || error.status === 403) {
      return res.status(502).json({ error: 'Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env and restart the backend.' })
    }
    if (error.status === 429) {
      return res.status(502).json({ error: 'Gemini quota or rate limit reached. Check the API quota for your Google project.' })
    }
    if (error.status === 404) {
      return res.status(502).json({ error: 'The configured Gemini model is unavailable for this API key.' })
    }
    return res.status(502).json({ error: 'Gemini could not draft the task. Check the backend terminal for details and try again.' })
  }
}

async function summarizeTask(req, res) {
  const description = sanitizeAiText(req.body?.description)
  if (!description || description.length > 5000) {
    return res.status(400).json({ error: 'Provide a task description between 1 and 5000 characters.' })
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'AI summarization is not configured. Add GEMINI_API_KEY to the backend environment.' })
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Summarize this task description in 2 concise sentences. Highlight the objective and important activities. Description: ${description}`,
    })
    return res.json({ summary: sanitizeAiText(response.text) })
  } catch (error) {
    console.error('AI task summarization failed:', error)
    return res.status(502).json({ error: 'Gemini could not summarize the task. Please try again.' })
  }
}

module.exports = { suggestTask, summarizeTask }
