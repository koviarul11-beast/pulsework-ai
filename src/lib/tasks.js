const STORAGE_KEY = 'pulseworks.tasks'

export function readTasks() {
  const storedTasks = window.localStorage.getItem(STORAGE_KEY)
  if (!storedTasks) return []

  const parsedTasks = JSON.parse(storedTasks)
  if (!Array.isArray(parsedTasks)) {
    throw new Error('Saved tasks must be stored as a list.')
  }

  const tasks = parsedTasks.map((task, index) => {
    if (!task || typeof task !== 'object' || Array.isArray(task)) {
      throw new Error(`Saved task ${index + 1} is invalid.`)
    }

    return task.id ? task : { ...task, id: `legacy-${Date.now()}-${index}` }
  })

  if (tasks.some((task, index) => task !== parsedTasks[index])) {
    writeTasks(tasks)
  }

  return tasks
}

export function writeTasks(tasks) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
}
