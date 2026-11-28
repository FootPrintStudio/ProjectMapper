import type { ProjectFile } from '../../shared/schema'

export function cloneProject(project: ProjectFile): ProjectFile {
  return JSON.parse(JSON.stringify(project)) as ProjectFile
}
