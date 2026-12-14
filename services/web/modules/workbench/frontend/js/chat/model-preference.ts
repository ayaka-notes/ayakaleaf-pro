/**
 * The composer's model + reasoning-effort preference. Persisted per browser
 * (localStorage): the selected model ref (llm-module ref — a BYO row model
 * 'u:<rowId>:<model>' or a site model id; '' = the lane default) and a
 * per-model effort. Read on every chat send by the transport, written by the
 * model picker.
 */
const MODEL_KEY = 'ayakaleaf.workbench.model'
const EFFORTS_KEY = 'ayakaleaf.workbench.efforts'

export type ModelPreference = { model: string; effort: string }

/** The stored effort of ONE model (its own, not the currently selected one's). */
export function storedEffort(model: string): string {
  try {
    const map = new Map<string, string>(
      JSON.parse(localStorage.getItem(EFFORTS_KEY) || '[]')
    )
    return model ? map.get(model) || '' : ''
  } catch {
    return ''
  }
}

export function readModelPreference(): ModelPreference {
  try {
    const model = localStorage.getItem(MODEL_KEY) || ''
    const map = new Map<string, string>(
      JSON.parse(localStorage.getItem(EFFORTS_KEY) || '[]')
    )
    return { model, effort: model ? map.get(model) || '' : '' }
  } catch {
    return { model: '', effort: '' }
  }
}

/** model '' clears the selection; effort '' clears that model's effort. */
export function writeModelPreference(model: string, effort = ''): void {
  try {
    if (model) localStorage.setItem(MODEL_KEY, model)
    else localStorage.removeItem(MODEL_KEY)
    const map = new Map<string, string>(
      JSON.parse(localStorage.getItem(EFFORTS_KEY) || '[]')
    )
    if (model) {
      if (effort) map.set(model, effort)
      else map.delete(model)
    }
    localStorage.setItem(EFFORTS_KEY, JSON.stringify([...map]))
  } catch {
    // private browsing — the preference simply does not persist
  }
}
