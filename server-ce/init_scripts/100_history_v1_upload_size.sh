#!/bin/sh

set -e

## history-v1 stores every binary file and refuses one over its own limit,
## 50 MB unless MAX_FILE_UPLOAD_SIZE (bytes) is set. A MAX_UPLOAD_SIZE above
## 50 raises web's and nginx's limit, so raise history-v1's with it. An
## explicit MAX_FILE_UPLOAD_SIZE wins.

if [ "${MAX_UPLOAD_SIZE:-50}" -gt 50 ] && [ -z "${MAX_FILE_UPLOAD_SIZE:-}" ]; then
  echo $((MAX_UPLOAD_SIZE * 1024 * 1024)) >/etc/container_environment/MAX_FILE_UPLOAD_SIZE
fi
