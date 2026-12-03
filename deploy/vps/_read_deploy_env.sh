#!/usr/bin/env bash
# Read a single KEY=value from backend .env without sourcing (avoids special-char parse errors).
mysaloon_env_file() {
  echo "${MYSALOON_ENV_FILE:-/var/www/mysaloon/source/backend/.env}"
}

mysaloon_read_env() {
  local key="$1"
  local file
  file="$(mysaloon_env_file)"
  [ -f "$file" ] || return 1
  grep -E "^${key}=" "$file" 2>/dev/null | tail -1 | sed -e "s/^${key}=//" -e 's/\r$//' -e 's/^"//' -e 's/"$//'
}