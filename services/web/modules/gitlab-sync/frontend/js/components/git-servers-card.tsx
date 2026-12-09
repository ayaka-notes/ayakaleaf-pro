import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getJSON, postJSON, deleteJSON } from '@/infrastructure/fetch-json'
import { debugConsole } from '@/utils/debugging'
import useInstanceFeatures from '@modules/instance-features/frontend/js/use-instance-features'
import OLButton from '@/shared/components/ol/ol-button'
import OLFormControl from '@/shared/components/ol/ol-form-control'
import OLFormLabel from '@/shared/components/ol/ol-form-label'
import Notification from '@/shared/components/notification'

type GitServer = {
  id: string
  url: string
  username: string | null
}

type GitServersResponse = {
  servers?: GitServer[]
}

type AddServerResponse = {
  success?: boolean
  check?: { ok: boolean; login?: string; message?: string }
}

// The provider this card manages, its default server URL, and the label
const PROVIDER_LABEL = 'GitLab'
const DEFAULT_URL = 'https://gitlab.com'
const ROUTE = '/user/gitlab-sync'

// Manage the git servers a user has registered themselves, authenticated
// with a personal access token. Complements the OAuth linking widget: the
// admin-configured server (if any) stays available through OAuth.
function GitServersCardInner() {
  const { t } = useTranslation()

  const [servers, setServers] = useState<GitServer[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [url, setUrl] = useState(DEFAULT_URL)
  const [username, setUsername] = useState('')
  const [pat, setPat] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveInfo, setSaveInfo] = useState<{ type: 'success' | 'warning'; content: string } | null>(null)

  const [deletingId, setDeletingId] = useState<string | null>(null)

  const refresh = useCallback(() => {
    getJSON<GitServersResponse>(`${ROUTE}/servers`)
      .then(data => {
        setServers(data?.servers || [])
        setListError(null)
      })
      .catch(err => {
        debugConsole.error(err?.data?.message || err?.message || err)
        setListError(t('something_went_wrong_server'))
      })
      .finally(() => setIsLoading(false))
  }, [t])

  useEffect(() => {
    refresh()
  }, [refresh])

  const handleAdd = useCallback(() => {
    setIsSaving(true)
    setSaveError(null)
    setSaveInfo(null)
    postJSON<AddServerResponse>(`${ROUTE}/servers`, {
      body: {
        url,
        username: username || undefined,
        pat,
      },
    })
      .then(data => {
        const check = data?.check
        if (check?.ok) {
          setSaveInfo({ type: 'success', content: t('git_server_check_ok', { login: check.login || '' }) })
        } else {
          // stored, but the PAT could not be verified
          setSaveInfo({ type: 'warning', content: t('git_server_check_failed', { message: check?.message || '' }) })
        }
        setUrl(DEFAULT_URL)
        setUsername('')
        setPat('')
        refresh()
      })
      .catch(err => {
        debugConsole.error(err?.data?.message || err?.message || err)
        setSaveError(err?.data?.message || err?.message || t('something_went_wrong_server'))
      })
      .finally(() => setIsSaving(false))
  }, [url, username, pat, refresh, t])

  const handleDelete = useCallback(
    (id: string) => {
      setDeletingId(id)
      deleteJSON(`${ROUTE}/servers/${encodeURIComponent(id)}`)
        .then(() => refresh())
        .catch(err => {
          debugConsole.error(err?.data?.message || err?.message || err)
          setListError(t('something_went_wrong_server'))
        })
        .finally(() => setDeletingId(null))
    },
    [refresh, t]
  )

  const canAdd = !isSaving && url.trim() !== '' && pat.trim() !== ''

  return (
    <div className="settings-widget-container">
      <div>
        {/* the provider logo is intentionally not repeated here; the OAuth
            widget above carries it */}
        <h4 id="gitlab-sync-servers">{t('git_servers_heading', { provider: PROVIDER_LABEL })}</h4>
      </div>

      <div className="description-container">
        <p className="small">{t('git_servers_description', { provider: PROVIDER_LABEL })}</p>

        {listError ? (
          <div className="notification-list">
            <Notification type="error" content={listError} />
          </div>
        ) : null}

        {saveError ? (
          <div className="notification-list">
            <Notification type="error" content={saveError} />
          </div>
        ) : null}

        {saveInfo ? (
          <div className="notification-list">
            <Notification type={saveInfo.type} content={saveInfo.content} />
          </div>
        ) : null}

        {!isLoading && servers.length > 0 ? (
          <div className="table-container table-container-bordered">
            <table className="table table-striped table-hover">
              <tbody>
                {servers.map(server => (
                  <tr key={server.id}>
                    <td>
                      {server.url}
                      {server.username ? (
                        <div className="small">{server.username}</div>
                      ) : null}
                    </td>
                    <td className="text-end">
                      <OLButton
                        variant="danger-ghost"
                        disabled={deletingId === server.id}
                        onClick={() => handleDelete(server.id)}
                      >
                        {deletingId === server.id ? t('unlinking') : t('git_server_delete')}
                      </OLButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !isLoading ? (
          <p className="small">{t('git_servers_empty', { provider: PROVIDER_LABEL })}</p>
        ) : null}

        <div className="mt-3">
          <div className="mb-2">
            <OLFormLabel htmlFor="git-server-url" className="pb-1">
              {t('git_server_url_label')}
            </OLFormLabel>
            <OLFormControl
              type="url"
              id="git-server-url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder={DEFAULT_URL}
              disabled={isSaving}
            />
          </div>
          <div className="mb-2">
            <OLFormLabel htmlFor="git-server-username" className="pb-1">
              {t('git_server_username_label')}
            </OLFormLabel>
            <OLFormControl
              type="text"
              id="git-server-username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder={t('git_server_username_placeholder')}
              disabled={isSaving}
              autoComplete="off"
            />
          </div>
          <div className="mb-2">
            <OLFormLabel htmlFor="git-server-pat" className="pb-1">
              {t('git_server_pat_label')}
            </OLFormLabel>
            <OLFormControl
              type="password"
              id="git-server-pat"
              value={pat}
              onChange={e => setPat(e.target.value)}
              placeholder={t('git_server_pat_placeholder')}
              disabled={isSaving}
              autoComplete="off"
            />
          </div>
          <p className="small form-text">{t('git_server_pat_help', { provider: PROVIDER_LABEL })}</p>
        </div>
      </div>

      <div>
        <OLButton
          variant="secondary"
          disabled={!canAdd}
          onClick={handleAdd}
        >
          {isSaving ? t('saving') : t('git_server_add')}
        </OLButton>
      </div>
    </div>
  )
}

// Hide the card when the corresponding sync module is disabled
export const GitServersCard = function GitServersCard() {
  const { gitlabSync } = useInstanceFeatures()
  if (!gitlabSync) {
    return null
  }
  return <GitServersCardInner />
}

export default GitServersCard
