import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useAsync from '@/shared/hooks/use-async'
import { debugConsole } from '@/utils/debugging'
import {
  postJSON,
  getJSON,
} from '@/infrastructure/fetch-json'
import getMeta from '@/utils/meta'
import useInstanceFeatures from '@modules/instance-features/frontend/js/use-instance-features'
import {
  OLModal,
  OLModalBody,
  OLModalFooter,
  OLModalHeader,
  OLModalTitle,
} from '@/shared/components/ol/ol-modal'
import OLButton from '@/shared/components/ol/ol-button'
import OLSpinner from '@/shared/components/ol/ol-spinner'
import OLFormSelect from '@/shared/components/ol/ol-form-select'
import Notification from '@/shared/components/notification'
import { GitSyncExposedSettings } from '../types/git-sync-types'

type GitSyncRepo = {
  name: string
  fullName: string
  defaultBranchName: string
}

type GitSyncReposResponse = {
  repos?: GitSyncRepo[]
}

type GitServer = {
  id: string
  url: string
  username: string | null
}

function ImportFromGiteaModalContent({ handleHide }: { handleHide: () => void }) {
  const { t } = useTranslation()
  const { giteaSyncOAuthLink } = useInstanceFeatures()
  const { appName, giteaUrl } = getMeta('ol-ExposedSettings') as GitSyncExposedSettings

  const {
    isLoading,
    isSuccess,
    isError,
    data,
    runAsync,
  } = useAsync<GitSyncReposResponse>()

  // Git servers the user has registered themselves (PAT auth); the empty
  // selection means the instance's OAuth-connected server. Options carry the
  // server ID (`url` or `url:username`), so several accounts on one host stay
  // distinguishable.
  const [servers, setServers] = useState<GitServer[]>([])
  const [selectedServer, setSelectedServer] = useState<string>('')
  const [oauthLinked, setOauthLinked] = useState(false)
  const [serversLoaded, setServersLoaded] = useState(false)
  // web URL of the server selection; undefined = the admin server
  const selectedServerUrl = servers.find(s => s.id === selectedServer)?.url

  useEffect(() => {
    Promise.all([
      getJSON<{ servers?: GitServer[] }>('/user/gitea-sync/servers').catch(() => ({ servers: [] as GitServer[] })),
      getJSON<{ oauthLinked?: boolean }>('/user/gitea-sync/status').catch(() => false),
    ])
      .then(([srvRes, connected]) => {
        const list = srvRes?.servers || []
        setServers(list)
        setOauthLinked(Boolean(connected?.oauthLinked))
        // default to the OAuth server when it is linked, else the first
        // registered server: never leave the select on a value with no option
        setSelectedServer(connected?.oauthLinked ? '' : (list[0]?.id ?? ''))
      })
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
      .finally(() => setServersLoaded(true))
  }, [])

  useEffect(() => {
    if (!serversLoaded) return
    const url = selectedServer
      ? '/user/gitea-sync/repos?serverId=' + encodeURIComponent(selectedServer)
      : '/user/gitea-sync/repos'
    runAsync(getJSON(url))
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
  }, [runAsync, selectedServer, serversLoaded])

  const reposExist = data?.repos != null
  const repos = reposExist ? data.repos : []

  const {
    isLoading: isImporting,
    isSuccess: isImported,
    isError: isErrorImport,
    runAsync: runAsyncImport,
  } = useAsync<{ projectId: string }>()

  useEffect(() => {
    if (isImported) {
      handleHide()
    }
  }, [handleHide, isImported])

  const showLinkToGitea = !isImporting && isSuccess && !reposExist
  const showRepos = !isImporting && isSuccess && reposExist

  const handleImport = (repo: GitSyncRepo) => {

    runAsyncImport(
      postJSON('/project/new/gitea-sync', {
        body: selectedServer ? { ...repo, serverId: selectedServer } : repo
      })
    )
      .then(data => {
        window.location.href = `/project/${data.projectId}`
      })
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
  }

  return (
    <>
      <OLModalHeader onClose={handleHide}>
        <OLModalTitle>{t('import_from_x', { provider: 'Gitea' })}</OLModalTitle>
      </OLModalHeader>

      <OLModalBody>
        {servers.length > 0 ? (
          <div className="mb-3">
            <label className="form-label" htmlFor="gitea-import-server">
              {t('git_server_url_label')}
            </label>
            <OLFormSelect
              id="gitea-import-server"
              value={selectedServer}
              onChange={e => setSelectedServer(e.target.value)}
              disabled={isLoading || isImporting}
            >
              {oauthLinked ? (

                <option value="">{t('git_server_instance_default')}</option>

              ) : null}

              {servers.map(server => (

                <option key={server.id} value={server.id}>

                  {server.url}{server.username ? ` (${server.username})` : ''}

                </option>

              ))}
            </OLFormSelect>
          </div>
        ) : null}

        {isLoading && (
          <span>
            <OLSpinner size="sm" className="me-2"/>
            {t('loading_x_repositories', { provider: 'Gitea' })}
          </span>
        )}

        {isImporting && (
          <span>
            <OLSpinner size="sm" className="me-2"/>
            {t('importing')}
          </span>
        )}

        {isError && (
          <div className="notification-list">
            <Notification
              type="error"
              content={t('something_went_wrong_server')}
            />
          </div>
        )}

        {showLinkToGitea && (
          <div className="text-center">
            <p>
              {t('link_to_x_description', { provider: 'Gitea', appName })}
            </p>
            {giteaSyncOAuthLink ? (
              <OLButton
                variant="secondary"
                href="/user/gitea-sync/oauth2"
              >
                {t('link_to_x', { provider: 'Gitea' })}
              </OLButton>
            ) : (
              <p className="small">{t('git_sync_oauth_disabled_hint')}</p>
            )}
          </div>
        )}

        {showRepos && (
          <div>
            {repos.length === 0 ? (
              <p className="text-center">
                {t('you_dont_have_any_repositories')}
              </p>
            ) : (
              <>
                <p className="text-center">
                  {t('select_x_repository', { provider: 'Gitea', appName })}
                </p>
                <div className="table-container table-container-bordered">
                  <table className="table table-striped table-hover">
                    <tbody>
                      {repos.map(repo => (
                        <tr key={repo.fullName}>
                          <td>
                            {repo.name}
                            <div className="small">
                              <a
                                href={`${selectedServerUrl || giteaUrl}/${repo.fullName}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {repo.fullName}
                              </a>
                            </div>
                          </td>
                          <td className="text-end">
                            <OLButton
                              variant="primary"
                              onClick={() => handleImport(repo)}
                            >
                              {t('import_to_sharelatex', { appName: 'Overleaf' })}
                            </OLButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {isErrorImport && (
          <div className="notification-list">
            <Notification
              type="error"
              content={t('something_went_wrong_server')}
            />
          </div>
        )}

      </OLModalBody>

      <OLModalFooter>
        <OLButton
          variant="secondary"
          onClick={handleHide}
          disabled={isImporting}
        >
          {t('cancel')}
        </OLButton>
      </OLModalFooter>
    </>
  )
}

export default function ImportFromGiteaModal({ onHide }: { onHide: () => void }) {
  const { giteaSync } = useInstanceFeatures()
  if (!giteaSync) {
    return null
  }
  return (
    <OLModal
      id="git-import-modal"
      show
      animation
      size="lg"
      onHide={onHide}
      backdrop="static"
    >
      <ImportFromGiteaModalContent handleHide={onHide} />
    </OLModal>
  )
}
