#!/usr/bin/env bash
set -euo pipefail
umask 077

root="$HOME/salon-muslimah-shafwah"
application="${1:-}"
revision="${SSH_ORIGINAL_COMMAND:-}"

if [[ ! "$revision" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Expected one full commit SHA from GitHub Actions." >&2
  exit 2
fi

case "$application" in
  web)
    repository="$root"
    services=()
    dependency_options=()
    ;;
  chatbot)
    repository=/var/www/chatbot-salon
    services=(chatbot)
    dependency_options=(--no-deps)
    ;;
  insight)
    repository=/var/www/business-insight-salon
    services=(business-insight)
    dependency_options=(--no-deps)
    ;;
  *)
    echo "Unknown application." >&2
    exit 2
    ;;
esac

state_dir="$HOME/.local/share/shafwah"
mkdir -p "$state_dir"
exec 9>"$state_dir/deploy.lock"
flock -w 900 9

if [[ "$(git -C "$repository" branch --show-current)" != main ]]; then
  echo "The VPS checkout must be on main." >&2
  exit 1
fi
if [[ -n "$(git -C "$repository" status --porcelain --untracked-files=no)" ]]; then
  echo "The VPS checkout has uncommitted changes." >&2
  exit 1
fi

git -C "$repository" fetch --no-tags origin main
latest="$(git -C "$repository" rev-parse FETCH_HEAD)"
if [[ "$revision" != "$latest" ]]; then
  if git -C "$repository" merge-base --is-ancestor "$revision" "$latest"; then
    echo "Commit ${revision:0:12} was superseded by ${latest:0:12}. Skipping deploy."
    exit 0
  fi
  echo "Requested commit is outside origin/main." >&2
  exit 1
fi
git -C "$repository" merge --ff-only "$revision"

cd "$root/deploy"
compose=(sudo -n docker compose)
"${compose[@]}" config --quiet
"${compose[@]}" --parallel 2 build "${services[@]}"
if [[ "$application" == web ]]; then
  "${compose[@]}" run --rm --no-deps web caddy validate \
    --config /etc/caddy/Caddyfile --adapter caddyfile
fi
if ! "${compose[@]}" up -d --no-build --wait --wait-timeout 360 \
  "${dependency_options[@]}" "${services[@]}"; then
  "${compose[@]}" ps -a
  exit 1
fi
"${compose[@]}" ps "${services[@]}"
echo "Deployed $application at $revision."
