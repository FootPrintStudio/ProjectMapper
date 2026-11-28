import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useProjectStore } from '../store/projectStore'

interface State {
  error: Error | null
  notice: string | null
}

/** Last line of defence: a render crash shows a recovery screen instead of a blank window. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, notice: null }

  static getDerivedStateFromError(error: Error): State {
    return { error, notice: null }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Renderer crashed:', error, info.componentStack)
    const { project, filePath, dirty } = useProjectStore.getState()
    // Keep a recovery copy so the next launch can offer to restore the work.
    if (dirty) void window.projectMapper?.recovery.write(filePath, project).catch(() => {})
  }

  private exportCopy = async () => {
    const { project } = useProjectStore.getState()
    try {
      const path = await window.projectMapper.saveDialog(`${project.title || 'recovered'}-recovered`)
      if (!path) return
      await window.projectMapper.writeFile(path, project)
      this.setState({ notice: `Saved a copy to ${path}` })
    } catch (err) {
      this.setState({ notice: `Could not save a copy: ${err instanceof Error ? err.message : String(err)}` })
    }
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children
    return (
      <div className="modal-backdrop" role="alert">
        <div className="modal modal--confirm">
          <h3>Something went wrong</h3>
          <p className="modal__message">
            The interface hit an unexpected error. Your unsaved work has been kept as a recovery
            copy and will be offered the next time the app starts.
          </p>
          <p className="modal__hint">{this.state.error.message}</p>
          {this.state.notice && <p className="modal__hint">{this.state.notice}</p>}
          <div className="modal__actions">
            <button type="button" className="btn" onClick={() => void this.exportCopy()}>
              Save a copy…
            </button>
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        </div>
      </div>
    )
  }
}
