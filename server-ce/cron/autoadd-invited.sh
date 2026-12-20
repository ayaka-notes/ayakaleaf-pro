#!/usr/bin/env bash

set -eu

echo "----------------------"
echo "OIDC autoadd invited users"
echo "----------------------"
date

ENABLE_OIDC_AUTOADD_INVITED=$(cat /etc/container_environment/ENABLE_OIDC_AUTOADD_INVITED 2>/dev/null || echo "")

if [[ "${ENABLE_OIDC_AUTOADD_INVITED:-}" != "true" ]]; then
  echo "Skipping OIDC autoadd due to ENABLE_OIDC_AUTOADD_INVITED not set to true"
  exit 0
fi

exec /sbin/setuser www-data node /overleaf/services/web/modules/server-ce-scripts/scripts/autoadd-invited.mjs