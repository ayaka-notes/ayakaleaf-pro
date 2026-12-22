#!/bin/sh

set -e

## Enable or disable the optional Beginner Studio UI Nginx overlay based on
## OVERLEAF_STUDIO_UI_ENABLED (defaults to false). Sorts before
## 200_nginx_config_template.sh, which checks and reloads the Nginx config.

studio_nginx_src="/etc/overleaf/studio/nginx"
studio_assets_dir="/etc/nginx/studio"
nginx_map_dst="/etc/nginx/conf.d/studio-map.conf"
nginx_vhost_dir="/etc/nginx/vhost-extras/overleaf"
nginx_vhost_dst="${nginx_vhost_dir}/studio.conf"
wenkai_sys_font="/usr/share/fonts/truetype/lxgw-wenkai/LXGWWenKaiMono-Regular.ttf"
wenkai_web_font="${studio_assets_dir}/fonts/LXGWWenKaiMono-Regular.ttf"

enabled=$(printf '%s' "${OVERLEAF_STUDIO_UI_ENABLED:-false}" | tr '[:upper:]' '[:lower:]')

mkdir -p "${nginx_vhost_dir}"

if [ "${enabled}" = "true" ]; then
  echo "Studio UI: enabling Nginx overlay"
  if [ -f "${studio_nginx_src}/studio-map.conf" ] && { [ ! -e "${nginx_map_dst}" ] || [ -L "${nginx_map_dst}" ]; }; then
    ln -sf "${studio_nginx_src}/studio-map.conf" "${nginx_map_dst}"
  fi
  if [ -f "${studio_nginx_src}/studio-vhost.conf" ] && { [ ! -e "${nginx_vhost_dst}" ] || [ -L "${nginx_vhost_dst}" ]; }; then
    ln -sf "${studio_nginx_src}/studio-vhost.conf" "${nginx_vhost_dst}"
  fi
  if [ -f "${wenkai_sys_font}" ] && [ -d "${studio_assets_dir}/fonts" ] && [ -w "${studio_assets_dir}/fonts" ] && { [ ! -e "${wenkai_web_font}" ] || [ -L "${wenkai_web_font}" ]; }; then
    ln -sf "${wenkai_sys_font}" "${wenkai_web_font}"
  fi
else
  if [ -L "${nginx_map_dst}" ]; then
    rm -f "${nginx_map_dst}"
  fi
  if [ -L "${nginx_vhost_dst}" ]; then
    rm -f "${nginx_vhost_dst}"
  fi
fi
