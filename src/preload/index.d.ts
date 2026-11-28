import type { ProjectMapperApi } from './index'

declare global {
  interface Window {
    projectMapper: ProjectMapperApi
  }
}

export {}
