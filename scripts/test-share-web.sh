#!/bin/bash

# Tests for the pure helpers in share-web.sh (no ngrok, no network).
# Usage: ./scripts/test-share-web.sh

RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

export ENV_FILE="$TMP_DIR/.env.local"
unset NGROK_DOMAIN
# shellcheck source=share-web.sh
source "$SCRIPT_DIR/share-web.sh"

PASSED=0
FAILED=0

check() {
    local name="$1" expected="$2" actual="$3"
    if [ "$expected" = "$actual" ]; then
        echo -e "${GREEN}[PASS]${NC} $name"
        PASSED=$((PASSED + 1))
    else
        echo -e "${RED}[FAIL]${NC} $name (expected '$expected', got '$actual')"
        FAILED=$((FAILED + 1))
    fi
}

status_of() {
    "$@" > /dev/null 2>&1
    echo $?
}

cat > "$ENV_FILE" <<'EOF'
# NGROK_DOMAIN=commented.ngrok-free.app
EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-project
NGROK_DOMAIN_OLD=old.ngrok-free.app
NGROK_DOMAIN="xyz.ngrok-free.app"
EOF

check "read_env_value reads NGROK_DOMAIN from .env.local (quotes stripped)" \
    "xyz.ngrok-free.app" "$(read_env_value NGROK_DOMAIN)"
check "read_env_value ignores comments and similar keys" \
    "demo-project" "$(read_env_value EXPO_PUBLIC_FIREBASE_PROJECT_ID)"
check "read_env_value returns empty for a missing key" \
    "" "$(read_env_value NOT_THERE)"
check "read_env_value: environment variable wins over .env.local" \
    "env.ngrok-free.app" "$(NGROK_DOMAIN=env.ngrok-free.app read_env_value NGROK_DOMAIN)"
check "read_env_value: no .env.local file gives empty" \
    "" "$(ENV_FILE=$TMP_DIR/none read_env_value NGROK_DOMAIN)"

check "host_of_url strips scheme and path" \
    "xyz.ngrok-free.app" "$(host_of_url https://xyz.ngrok-free.app/some/path)"
check "host_of_url keeps a bare host" \
    "xyz.ngrok-free.app" "$(host_of_url xyz.ngrok-free.app)"
check "host_of_url handles a .ngrok-free.dev domain" \
    "rehire-unsorted-reversal.ngrok-free.dev" "$(host_of_url https://rehire-unsorted-reversal.ngrok-free.dev/)"
check "host_of_url strips a port" \
    "localhost" "$(host_of_url http://localhost:8081)"

LIST='{"projectId":"demo","authorizedDomains":["localhost","xyz.ngrok-free.app"]}'
check "domain_in_list: listed domain -> 0" "0" "$(status_of domain_in_list xyz.ngrok-free.app "$LIST")"
check "domain_in_list: missing domain -> 1" "1" "$(status_of domain_in_list ab12.ngrok-free.app "$LIST")"
check "domain_in_list: bad JSON (network error) -> 2" "2" "$(status_of domain_in_list x "not json")"

check "origin_valid: Google says valid -> 0" "0" "$(status_of origin_valid '{"valid":true,"blocked":true}')"
check "origin_valid: Google says not allowed -> 1" "1" "$(status_of origin_valid '{"valid":false,"blocked":true}')"
check "origin_valid: unreadable reply (network error) -> 2" "2" "$(status_of origin_valid "")"
check "origin_valid: reply without 'valid' -> 2" "2" "$(status_of origin_valid '{"error":"x"}')"

check "needs_restart: random tunnel vs fixed domain -> restart" \
    "0" "$(status_of needs_restart https://ab12.ngrok-free.app https://xyz.ngrok-free.app)"
check "needs_restart: tunnel already on fixed domain -> reuse" \
    "1" "$(status_of needs_restart https://xyz.ngrok-free.app https://xyz.ngrok-free.app)"
check "needs_restart: no fixed domain set -> reuse any tunnel" \
    "1" "$(status_of needs_restart https://ab12.ngrok-free.app "")"
check "needs_restart: no tunnel running -> nothing to restart" \
    "1" "$(status_of needs_restart "" https://xyz.ngrok-free.app)"

check "is_ngrok_v3: Expo's bundled ngrok 2 -> rejected" \
    "1" "$(status_of is_ngrok_v3 "ngrok version 2.3.41")"
check "is_ngrok_v3: ngrok 3 -> accepted" \
    "0" "$(status_of is_ngrok_v3 "ngrok version 3.39.13")"
check "is_ngrok_v3: no output -> rejected" \
    "1" "$(status_of is_ngrok_v3 "")"

FAKE_DIR="$(mktemp -d)"
mkdir -p "$FAKE_DIR/v2" "$FAKE_DIR/v3"
printf '#!/bin/sh\necho "ngrok version 2.3.41"\n' > "$FAKE_DIR/v2/ngrok"
printf '#!/bin/sh\necho "ngrok version 3.39.13"\n' > "$FAKE_DIR/v3/ngrok"
chmod +x "$FAKE_DIR/v2/ngrok" "$FAKE_DIR/v3/ngrok"
check "find_ngrok: skips ngrok 2 earlier on PATH, picks ngrok 3" \
    "$FAKE_DIR/v3/ngrok" "$(PATH="$FAKE_DIR/v2:$FAKE_DIR/v3:$PATH" HOME="$FAKE_DIR" find_ngrok)"
check "find_ngrok: only ngrok 2 available -> fails" \
    "1" "$(PATH="$FAKE_DIR/v2:/usr/bin:/bin" HOME="$FAKE_DIR" status_of find_ngrok)"
rm -rf "$FAKE_DIR"

echo ""
echo "Passed: $PASSED  Failed: $FAILED"
[ "$FAILED" -eq 0 ]
