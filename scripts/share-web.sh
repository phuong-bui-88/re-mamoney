#!/bin/bash

# Share the Expo web app publicly via ngrok so it can be opened on a phone.
# Usage: ./scripts/share-web.sh   (or: npm run share:web)
#
# Google login on a phone only works from an origin listed in the GCP Web client
# (Authorized JavaScript origins) and in Firebase Auth's authorized domains.
# Google has no API to edit the Web client, so instead of a new random ngrok URL
# each run we use ONE fixed ngrok domain, added to both places once:
#   NGROK_DOMAIN=xyz.ngrok-free.dev   (in .env.local or the environment)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${ENV_FILE:-$PROJECT_DIR/.env.local}"
METRO_PORT=8081
NGROK_API="http://localhost:4040/api/tunnels"
NGROK_LOG="/tmp/mamoney-ngrok.log"

log_info() { echo -e "\033[0;34m[INFO]\033[0m $1"; }
log_success() { echo -e "\033[0;32m[SUCCESS]\033[0m $1"; }
log_warn() { echo -e "\033[1;33m[WARN]\033[0m $1"; }
log_error() { echo -e "\033[0;31m[ERROR]\033[0m $1"; }

# --- Pure helpers (tested by scripts/test-share-web.sh) ---

# read_env_value NAME: the environment variable wins, else NAME=... from $ENV_FILE.
read_env_value() {
    local name="$1"
    if [ -n "${!name}" ]; then
        printf '%s' "${!name}"
        return 0
    fi
    [ -f "$ENV_FILE" ] || return 0
    grep -E "^[[:space:]]*${name}=" "$ENV_FILE" | tail -n 1 | sed -E "s/^[[:space:]]*${name}=//; s/^[\"']//; s/[\"'][[:space:]]*$//; s/[[:space:]]+$//"
}

# host_of_url URL: https://xyz.ngrok-free.app/path -> xyz.ngrok-free.app
host_of_url() {
    printf '%s' "$1" | sed -E 's#^[a-zA-Z]+://##; s#[/:].*$##'
}

# domain_in_list HOST JSON: exit 0 when HOST is in JSON's "authorizedDomains".
domain_in_list() {
    printf '%s' "$2" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
except Exception:
    sys.exit(2)
sys.exit(0 if sys.argv[1] in d.get('authorizedDomains', []) else 1)
" "$1"
}

# origin_valid JSON: Google's checkOrigin reply -> exit 0 valid, 1 not allowed, 2 unreadable.
origin_valid() {
    printf '%s' "$1" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
except Exception:
    sys.exit(2)
if 'valid' not in d:
    sys.exit(2)
sys.exit(0 if d['valid'] is True else 1)
"
}

# needs_restart CURRENT_URL WANTED_URL: exit 0 when a running tunnel must be replaced.
needs_restart() {
    [ -n "$1" ] && [ -n "$2" ] && [ "$1" != "$2" ]
}

# is_ngrok_v3 "VERSION OUTPUT": exit 0 for ngrok 3+ (needed for --url).
# Under `npm run`, node_modules/.bin/ngrok (Expo's ngrok 2.x) comes first on PATH.
is_ngrok_v3() {
    local major
    major="$(printf '%s' "$1" | sed -nE 's/.*version ([0-9]+)\..*/\1/p' | head -n 1)"
    [ -n "$major" ] && [ "$major" -ge 3 ]
}

# find_ngrok: print the first ngrok 3+ binary on PATH (or ~/.local/bin).
find_ngrok() {
    local bin
    for bin in $(type -ap ngrok) "$HOME/.local/bin/ngrok"; do
        [ -x "$bin" ] || continue
        if is_ngrok_v3 "$("$bin" version 2>/dev/null)"; then
            printf '%s' "$bin"
            return 0
        fi
    done
    return 1
}

# --- ngrok ---

get_tunnel_url() {
    curl -s --max-time 5 "$NGROK_API" 2>/dev/null | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
except Exception:
    sys.exit(1)
for t in d.get('tunnels', []):
    addr = t.get('config', {}).get('addr', '')
    if addr.endswith(':$METRO_PORT') or 'localhost:$METRO_PORT' in addr:
        print(t['public_url'])
        sys.exit(0)
sys.exit(1)
" 2>/dev/null
}

stop_metro_tunnel() {
    local pids
    pids="$(pgrep -f "ngrok http $METRO_PORT" || true)"
    [ -z "$pids" ] && return 0
    log_info "Stopping old ngrok tunnel (pid $pids) ..."
    # shellcheck disable=SC2086
    kill $pids 2>/dev/null || true
    for _ in $(seq 1 10); do
        sleep 0.5
        pgrep -f "ngrok http $METRO_PORT" > /dev/null || return 0
    done
}

start_tunnel() {
    local wanted_url="$1"
    local ngrok_bin
    if ! ngrok_bin="$(find_ngrok)"; then
        log_error "ngrok 3+ not found (~/.local/bin/ngrok expected; Expo's ngrok 2 can't use --url)"
        exit 1
    fi
    if [ -n "$wanted_url" ]; then
        log_info "Starting ngrok on $wanted_url -> localhost:$METRO_PORT ..."
        nohup "$ngrok_bin" http "$METRO_PORT" --url="$wanted_url" --log=stdout > "$NGROK_LOG" 2>&1 &
    else
        log_info "Starting ngrok tunnel to localhost:$METRO_PORT ..."
        nohup "$ngrok_bin" http "$METRO_PORT" --log=stdout > "$NGROK_LOG" 2>&1 &
    fi
    disown || true
    for _ in $(seq 1 20); do
        sleep 1
        TUNNEL_URL="$(get_tunnel_url || true)"
        [ -n "$TUNNEL_URL" ] && break
    done
}

print_setup_steps() {
    local project_id="$1"
    echo "  One-time setup for a fixed link:"
    echo "    1. https://dashboard.ngrok.com/domains -> claim your free domain"
    echo "    2. Add to .env.local:  NGROK_DOMAIN=<your-domain>  (e.g. xyz.ngrok-free.dev)"
    echo "    3. https://console.cloud.google.com/apis/credentials?project=$project_id"
    echo "       -> Web client -> Authorized JavaScript origins: add https://<your-domain>"
    echo "    4. https://console.firebase.google.com/project/$project_id/authentication/settings"
    echo "       -> Authorized domains: add <your-domain>"
}

# Public endpoint the Firebase SDK itself uses; needs only the web API key.
check_firebase_domain() {
    local host="$1" api_key="$2" project_id="$3" json
    if [ -z "$api_key" ]; then
        log_warn "EXPO_PUBLIC_FIREBASE_API_KEY not found; skipped Firebase authorized-domain check"
        return 0
    fi
    json="$(curl -s --max-time 8 "https://identitytoolkit.googleapis.com/v1/projects?key=$api_key" 2>/dev/null)"
    local rc=0
    domain_in_list "$host" "$json" || rc=$?
    case $rc in
        0) log_success "Firebase authorized domain OK: $host" ;;
        1)
            log_warn "$host is NOT a Firebase authorized domain - Google login will fail."
            echo "  Add it once: https://console.firebase.google.com/project/$project_id/authentication/settings"
            ;;
        *) log_warn "Could not check Firebase authorized domains (network?)" ;;
    esac
}

# Google's public origin check (the one Google's sign-in scripts use) for the Web client.
check_web_client_origin() {
    local origin="$1" client_id="$2" project_id="$3" enc json
    local page="https://console.cloud.google.com/apis/credentials?project=$project_id"
    if [ -z "$client_id" ]; then
        log_warn "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID not found; skipped Web client origin check"
        return 0
    fi
    enc="$(python3 -c "import urllib.parse, sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$origin")"
    json="$(curl -s --max-time 8 -H "X-Requested-With: XmlHttpRequest" \
        "https://accounts.google.com/o/oauth2/iframerpc?action=checkOrigin&origin=$enc&client_id=$client_id" 2>/dev/null)"
    local rc=0
    origin_valid "$json" || rc=$?
    case $rc in
        0) log_success "Google Web client origin OK: $origin" ;;
        1)
            log_warn "Google Web client does NOT allow $origin yet - phone Google login will fail."
            echo "  Add it to Authorized JavaScript origins of client ${client_id%%-*}-…: $page"
            echo "  (Already added? Google can take minutes to hours to apply it.)"
            ;;
        *) log_warn "Could not check the Google Web client origin (network?). Page: $page" ;;
    esac
}

main() {
    set -e
    local domain project_id api_key wanted_url=""
    domain="$(read_env_value NGROK_DOMAIN)"
    domain="$(host_of_url "$domain")"
    project_id="$(read_env_value EXPO_PUBLIC_FIREBASE_PROJECT_ID)"
    project_id="${project_id:-mamo1-16064}"
    api_key="$(read_env_value EXPO_PUBLIC_FIREBASE_API_KEY)"
    [ -n "$domain" ] && wanted_url="https://$domain"

    # 1. Make sure Expo is running and serving a fresh bundle
    "$SCRIPT_DIR/reload-app.sh"

    # 2. Reuse the tunnel if it is already on the right URL, else (re)start it
    TUNNEL_URL="$(get_tunnel_url || true)"
    if needs_restart "$TUNNEL_URL" "$wanted_url"; then
        log_info "Running tunnel $TUNNEL_URL is not the fixed domain $wanted_url"
        stop_metro_tunnel
        TUNNEL_URL=""
    fi
    [ -z "$TUNNEL_URL" ] && start_tunnel "$wanted_url"

    if [ -z "$TUNNEL_URL" ]; then
        log_error "Tunnel did not come up. Check $NGROK_LOG"
        exit 1
    fi

    log_success "Public URL: $TUNNEL_URL"
    echo ""

    # 3. Google login readiness
    if [ -z "$domain" ]; then
        log_warn "NGROK_DOMAIN is not set: this is a random URL, so Google login on a phone"
        log_warn "will fail until this exact origin is added to the Web client and Firebase."
        print_setup_steps "$project_id"
    else
        check_firebase_domain "$(host_of_url "$TUNNEL_URL")" "$api_key" "$project_id"
        check_web_client_origin "$wanted_url" \
            "$(read_env_value EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID)" "$project_id"
    fi

    echo ""
    echo "Open this URL on your iPhone (Safari)."
    echo "First visit shows an ngrok notice page - tap 'Visit Site' to continue."
    echo "The link stays live while this machine and the Expo server are running."
    echo ""
    echo "Local dev tools:  ngrok inspect --all   |   logs: $NGROK_LOG"
}

# Run only when executed, not when sourced by the tests.
if [ "${BASH_SOURCE[0]}" = "$0" ]; then
    main "$@"
fi
