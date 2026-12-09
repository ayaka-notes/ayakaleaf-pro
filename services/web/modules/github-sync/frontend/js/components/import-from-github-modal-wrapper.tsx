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

type GitServer = {
  id: string
  url: string
  username: string | null
}

type GitSyncReposResponse = {
  repos?: GitSyncRepo[]
}

function ImportFromGitHubModalContent({ handleHide }: { handleHide: () => void }) {
  const { t } = useTranslation()
  const { appName, githubUrl } = getMeta('ol-ExposedSettings') as GitSyncExposedSettings

  const {
    isLoading,
    isSuccess,
    isError,
    data,
    runAsync,
  } = useAsync<GitSyncReposResponse>()

  // Git servers the user has registered themselves (PAT auth); the empty
  // selection means the instance's OAuth-connected server
  const [servers, setServers] = useState<GitServer[]>([])
  const [selectedServer, setSelectedServer] = useState<string>('')

  useEffect(() => {
    getJSON<{ servers?: GitServer[] }>('/user/github-sync/servers')
      .then(res => setServers(res?.servers || []))
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
  }, [])

  useEffect(() => {
    const url = selectedServer
      ? `/user/github-sync/repos?serverUrl=${encodeURIComponent(selectedServer)}`
      : '/user/github-sync/repos'
    runAsync(getJSON(url))
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
  }, [runAsync, selectedServer])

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

  const showLinkToGitHub = !isImporting && isSuccess && !reposExist
  const showRepos = !isImporting && isSuccess && reposExist

  const handleImport = (repo: GitSyncRepo) => {

    runAsyncImport(
      postJSON('/project/new/github-sync', {
        body: selectedServer ? { ...repo, serverUrl: selectedServer } : repo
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
        <OLModalTitle>{t('import_from_github')}</OLModalTitle>
      </OLModalHeader>

      <OLModalBody>
        {servers.length > 0 ? (
          <div className="mb-3">
            <label className="form-label" htmlFor="github-import-server">
              {t('git_server_url_label')}
            </label>
            <OLFormSelect
              id="github-import-server"
              value={selectedServer}
              onChange={e => setSelectedServer(e.target.value)}
              disabled={isLoading || isImporting}
            >
              {servers.map(server => (
                <option key={server.id} value={server.url}>
                  {server.url}{server.username ? ` (${server.username})` : ''}
                </option>
              ))}
            </OLFormSelect>
          </div>
        ) : null}

        {isLoading && (
          <span>
            <OLSpinner size="sm" className="me-2"/>
            {t('loading_github_repositories')}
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

        {showLinkToGitHub && (
          <div className="text-center">
            <p>
              {t('link_to_github_description', { appName })}
            </p>
            <OLButton
              variant="secondary"
              href="/user/github-sync/oauth2"
            >
              {t('link_to_github')}
            </OLButton>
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
                  {t('select_github_repository', { appName })}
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
                                href={`${githubUrl}/${repo.fullName}`}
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
        {!isImporting && (
        <span className="me-auto">
          <a
            href="https://help.github.com/en/articles/requesting-organization-approval-for-oauth-apps"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('cant_see_what_youre_looking_for_question')}
          </a>
        </span>
        )}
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

export default function ImportFromGitHubModal({ onHide }: { onHide: () => void }) {
  const { githubSync } = useInstanceFeatures()
  if (!githubSync) {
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
      <ImportFromGitHubModalContent handleHide={onHide} />
    </OLModal>
  )
}
