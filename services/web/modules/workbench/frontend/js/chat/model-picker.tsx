/**
 * The composer's model + reasoning-effort picker.
 *
 * Lists the site models and the user's BYO provider rows (the same data as
 * File → Select LLM Model, via /project/:id/llm/models) so the user can
 * override the lane's model for the workbench chat and set a per-model
 * reasoning effort. The choice is persisted per browser (model-preference)
 * and sent with every chat request; '' = the lane default (per-task slot).
 * The server resolves and enforces the selection — an unknown model is a
 * clear error, never a silent fallback.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import getMeta from '@/utils/meta'
import { getJSON } from '@/infrastructure/fetch-json'
import MaterialIcon from '@/shared/components/material-icon'
import OLIconButton from '@/shared/components/ol/ol-icon-button'
import { faint, flatGhost, muted, plain } from './themed'
import { readModelPreference, storedEffort, writeModelPreference } from './model-preference'

type Option = { id: string; label: string }
type Group = { label: string; options: Option[] }

const EFFORTS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Off' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'XHigh' },
]

export default function ModelPicker() {
  const { t } = useTranslation()
  const projectId = getMeta('ol-project_id')
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [model, setModel] = useState('')
  const [effort, setEffort] = useState('')

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const data = await getJSON<{
        models?: Array<{ id: string; name?: string }>
        userRows?: Array<{ id: string; name: string; models: Array<{ id: string; name?: string }> }>
        siteProvider?: string
      }>(`/project/${projectId}/llm/models`)
      const found: Group[] = []
      if (data.models?.length) {
        found.push({
          label: data.siteProvider || 'Site',
          options: data.models.map(m => ({ id: m.id, label: m.name || m.id })),
        })
      }
      for (const row of data.userRows || []) {
        if (row.models?.length) {
          found.push({
            label: row.name,
            options: row.models.map(m => ({ id: m.id, label: m.name || m.id })),
          })
        }
      }
      setGroups(found.length ? found : null)
    } catch {
      setGroups(null)
      setFailed(true)
    }
  }, [projectId])

  useEffect(() => {
    if (!open) return
    const current = readModelPreference()
    setModel(current.model)
    setEffort(current.effort)
    load()
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open, load])

  const choose = (id: string) => {
    // Each model keeps its own stored effort — switching models must not
    // carry the previous model's effort over.
    const e = storedEffort(id)
    writeModelPreference(id, e)
    setModel(id)
    setEffort(e)
  }

  const setEffortForSelected = (value: string) => {
    setEffort(value)
    if (model) writeModelPreference(model, value)
  }

  const selectedLabel = model
    ? groups?.flatMap(g => g.options).find(o => o.id === model)?.label || model
    : ''

  return (
    <div ref={box} className="d-inline-flex align-items-center position-relative">
      <OLIconButton
        icon={model ? 'psychology_alt' : 'psychology'}
        variant="ghost"
        style={{ ...flatGhost, ...(model ? plain : muted) }}
        accessibilityLabel={t('choose_model_and_effort', 'Choose model and reasoning effort')}
        onClick={() => setOpen(o => !o)}
      />
      {model && (
        <span
          aria-hidden
          className="position-relative"
          style={{ width: 7, height: 7, marginLeft: -6, marginRight: 2, backgroundColor: 'var(--link-ui-themed)', borderRadius: '50%' }}
        />
      )}
      {open && (
        <div
          role="dialog"
          aria-label={t('model_picker', 'Model picker')}
          className="position-absolute bottom-100 start-0 mb-1"
          style={{
            width: 320,
            maxHeight: 420,
            overflowY: 'auto',
            padding: '10px 12px',
            borderRadius: 6,
            backgroundColor: 'var(--bg-primary-themed)',
            border: '1px solid var(--border-divider-themed)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
            zIndex: 1050,
          }}
        >
          <div className="d-flex align-items-center gap-1 mb-1" style={muted}>
            <MaterialIcon type="psychology" style={{ fontSize: '0.85rem' }} />
            <span className="small fw-semibold">{t('model_and_effort', 'Model & reasoning effort')}</span>
          </div>
          {groups === null && !failed && (
            <div className="small" style={faint}>{t('loading_models', 'Loading models…')}</div>
          )}
          {failed && (
            <div className="small" style={faint}>
              {t('models_unavailable', 'Could not load the model list. Check your LLM settings.')}
            </div>
          )}
          {groups?.map(group => (
            <div key={group.label}>
              <div className="small mt-2 mb-0" style={faint}>{group.label}</div>
              {group.options.map(option => {
                const active = option.id === model
                return (
                  <button
                    key={option.id}
                    type="button"
                    className="btn btn-link w-100 text-start p-1 my-0"
                    style={{ color: active ? 'var(--link-ui-themed)' : 'var(--content-primary-themed)' }}
                    onClick={() => choose(option.id)}
                  >
                    <span className="d-inline-flex align-items-center gap-1">
                      <MaterialIcon
                        type={active ? 'radio_button_checked' : 'radio_button_unchecked'}
                        style={{ fontSize: '0.9rem', color: active ? 'var(--link-ui-themed)' : 'var(--content-placeholder-themed)' }}
                      />
                      <span className="text-truncate" style={{ maxWidth: 240 }}>{option.label}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          ))}
          {model && (
            <div className="mt-2 pt-2" style={{ borderTop: '1px solid var(--border-divider-themed)' }}>
              <label className="form-label small mb-1" htmlFor="workbench-effort" style={muted}>
                {t('reasoning_effort', 'Reasoning effort')}
                <div className="small" style={faint}>
                  {t('effort_help', 'How long the model thinks before answering. More effort can help hard tasks but costs time and quota.')}
                </div>
              </label>
              <div className="d-flex align-items-center gap-2">
                <span className="small text-truncate" style={{ maxWidth: 150 }} title={selectedLabel}>
                  {selectedLabel || model}
                </span>
                <select
                  id="workbench-effort"
                  className="form-select form-select-sm"
                  style={{ width: 110, ...plain }}
                  value={effort}
                  onChange={event => setEffortForSelected(event.target.value)}
                >
                  {EFFORTS.map(e => (
                    <option key={e.value} value={e.value}>{e.label}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
          {model && (
            <button
              type="button"
              className="btn btn-link small p-1 mt-1"
              style={{ color: 'var(--link-ui-themed)' }}
              onClick={() => choose('')}
            >
              {t('reset_model', 'Reset to the default model')}
            </button>
          )}
          {groups && (
            <div className="mt-1 small d-flex justify-content-end" style={faint}>
              <button type="button" className="btn btn-link p-0" style={faint} onClick={() => setOpen(false)}>
                {t('close', 'Close')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
