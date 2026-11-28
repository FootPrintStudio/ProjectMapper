export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'

export interface RoadmapColumn {
  id: string
  title: string
  description?: string
  /** Grayscale lightness 0–100. */
  value: number
  order: number
}

export interface RoadmapRow {
  id: string
  title: string
  description?: string
  /** Hue 0–360. */
  hue: number
  order: number
}

export interface KanbanColumn {
  id: string
  title: string
  order: number
  is_complete: boolean
  /** Hue 0–360 for column tint. */
  hue: number
}

export interface Task {
  id: string
  title: string
  priority: TaskPriority
  due_date: string | null
  tags: string[]
  roadmap_column_id: string | null
  roadmap_row_id: string | null
  category: string | null
  kanban_column_id: string
  kanban_order: number
  /** Order within a roadmap grid cell (lower first). */
  roadmap_order: number
  description: string
  blocking_task_ids: string[]
  scratchpad: string
  created_at: string
  updated_at: string
}

export interface ProjectFile {
  schema_version: 1
  title: string
  roadmap_columns: RoadmapColumn[]
  roadmap_rows: RoadmapRow[]
  kanban_columns: KanbanColumn[]
  categories: string[]
  /** Kanban column for uncompleteTask when a task leaves Done. */
  reopen_kanban_column_id: string | null
  tasks: Task[]
}

export type ActiveTab = 'roadmap' | 'kanban'
