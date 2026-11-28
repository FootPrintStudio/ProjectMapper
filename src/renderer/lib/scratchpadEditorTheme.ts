import { EditorView } from '@codemirror/view'
import type { BasicSetupOptions } from '@uiw/codemirror-extensions-basic-setup'

/** Disable default syntax colors — theme uses CSS variables for editor surfaces. */
export const scratchpadBasicSetup: BasicSetupOptions = {
  syntaxHighlighting: false,
  foldGutter: false,
  autocompletion: false
}

export const scratchpadEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'var(--bg-elevated)',
      color: 'var(--text)',
      fontSize: '13px'
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono, ui-monospace, monospace)'
    },
    '.cm-content': {
      color: 'var(--text)',
      caretColor: 'var(--text)'
    },
    '.cm-line': {
      color: 'var(--text) !important'
    },
    '.cm-line span': {
      color: 'inherit !important'
    },
    '.cm-cursor, &.cm-focused .cm-cursor': {
      borderLeftColor: 'var(--text)'
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'var(--accent-subtle-bg) !important'
    },
    '.cm-activeLine': {
      backgroundColor: 'var(--accent-subtle-bg)'
    },
    '.cm-gutters': {
      backgroundColor: 'var(--bg-muted)',
      color: 'var(--text-muted)',
      borderRight: '1px solid var(--border)'
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'var(--accent-subtle-bg)',
      color: 'var(--text)'
    },
    '.cm-gutterElement': {
      color: 'var(--text-muted)'
    }
  },
  { dark: false }
)
