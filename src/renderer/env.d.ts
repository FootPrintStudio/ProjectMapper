/// <reference types="vite/client" />

import type { ProjectMapperApi } from '../preload/index'

declare global {
  interface Window {
    projectMapper: ProjectMapperApi
  }
}

export {}
