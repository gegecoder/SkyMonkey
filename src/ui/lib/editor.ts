import { basicSetup, EditorView } from 'codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import { keymap } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { collectSyntaxIssues } from '@/shared/syntax'

function diagnostics(view: EditorView): Diagnostic[] {
  return collectSyntaxIssues(view.state.doc.toString()).map((issue) => ({
    ...issue,
    severity: 'error' as const,
  }))
}

const skyHighlight = HighlightStyle.define([
  { tag: tags.comment, color: '#7b739a', fontStyle: 'italic' },
  { tag: tags.keyword, color: '#ff8a5b' },
  { tag: [tags.string, tags.special(tags.string)], color: '#ffc53d' },
  { tag: [tags.number, tags.bool, tags.null], color: '#4d9bff' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#63e6be' },
  { tag: [tags.typeName, tags.className], color: '#63e6be' },
  { tag: [tags.propertyName, tags.attributeName], color: '#c3b5f5' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: '#a79fc4' },
  { tag: tags.meta, color: '#ffb020' },
])

const skyTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      fontSize: '13px',
      color: 'var(--sk-text)',
      backgroundColor: 'var(--sk-bg)',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--sk-font-mono)', lineHeight: '1.6' },
    '.cm-content': { padding: '10px 0', caretColor: 'var(--sk-brand)' },
    '.cm-gutters': {
      backgroundColor: 'var(--sk-bg)',
      color: 'var(--sk-text-3)',
      borderRight: '1px solid var(--sk-border)',
    },
    '.cm-activeLine': { backgroundColor: 'rgba(255,255,255,0.035)' },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(255,255,255,0.045)' },
    '.cm-selectionBackground, ::selection': { backgroundColor: 'rgba(255,107,44,0.28) !important' },
    '.cm-cursor': { borderLeftColor: 'var(--sk-brand)' },
    '.cm-tooltip': {
      backgroundColor: 'var(--sk-surface-2)',
      border: '1px solid var(--sk-border)',
    },
    '.cm-diagnostic-error': { borderLeftColor: 'var(--sk-danger)' },
  },
  { dark: true },
)

export interface SkyEditorOptions {
  doc: string
  parent: HTMLElement
  onChange?: (doc: string) => void
  onSave?: () => void
}

export interface SkyEditor {
  view: EditorView
  getValue: () => string
  setValue: (doc: string) => void
  destroy: () => void
}

/** 挂载一个带行号、语法高亮、错误标注与 Ctrl/Cmd+S 保存的编辑器 */
export function createSkyEditor(options: SkyEditorOptions): SkyEditor {
  const view = new EditorView({
    doc: options.doc,
    parent: options.parent,
    extensions: [
      basicSetup,
      javascript(),
      skyTheme,
      syntaxHighlighting(skyHighlight),
      lintGutter(),
      linter(diagnostics, { delay: 350 }),
      keymap.of([
        {
          key: 'Mod-s',
          preventDefault: true,
          run: () => {
            options.onSave?.()
            return true
          },
        },
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) options.onChange?.(update.state.doc.toString())
      }),
    ],
  })

  return {
    view,
    getValue: () => view.state.doc.toString(),
    setValue: (doc: string) => {
      if (doc === view.state.doc.toString()) return
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: doc } })
    },
    destroy: () => view.destroy(),
  }
}
