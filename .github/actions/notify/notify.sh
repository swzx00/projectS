#!/usr/bin/env bash
# 組出通知文字（格式同 Progress 的 sendAutoFillNotice_）並推 LINE。
# 輸入（環境變數）：NOTIFY_STATUS、NOTIFY_CONTENT、NOTIFY_LINKS、LINE_CHANNEL_ACCESS_TOKEN、LINE_USER_ID
# 輸出（GITHUB_OUTPUT）：sent（true/false）、title、mail_body（LINE 沒送出時寄信用）
set -uo pipefail

TITLE='⭐【ProjectS 作品集】📢通知'
LINE_PUSH_URL='https://api.line.me/v2/bot/message/push'
LINE_TEXT_MAX=5000
TRUNCATED_SUFFIX=$'\n…（內容太長，後面省略）'

NOW="$(TZ=Asia/Taipei date '+%Y/%m/%d %H:%M')"
BODY="時間：${NOW}"$'\n'"狀態：${NOTIFY_STATUS}"$'\n'"內容："$'\n'"${NOTIFY_CONTENT}"

HEAD="${TITLE}"$'\n\n'
TAIL=''
if [ -n "${NOTIFY_LINKS:-}" ]; then
  TAIL=$'\n\n'"${NOTIFY_LINKS}"
fi

# 超過 LINE 單則上限時只截斷內容，標題與連結一定保留（以字元數計算）
LINE_BODY="$BODY"
ROOM=$((LINE_TEXT_MAX - ${#HEAD} - ${#TAIL}))
if [ "${#LINE_BODY}" -gt "$ROOM" ]; then
  KEEP=$((ROOM - ${#TRUNCATED_SUFFIX}))
  [ "$KEEP" -lt 0 ] && KEEP=0
  LINE_BODY="${LINE_BODY:0:$KEEP}${TRUNCATED_SUFFIX}"
fi
LINE_TEXT="${HEAD}${LINE_BODY}${TAIL}"

# 推 LINE，成功回傳空字串，失敗回傳原因（不含 token）
push_line() {
  if [ -z "${LINE_CHANNEL_ACCESS_TOKEN:-}" ] || [ -z "${LINE_USER_ID:-}" ]; then
    echo '沒有設定 LINE_CHANNEL_ACCESS_TOKEN／LINE_USER_ID'
    return
  fi
  local payload code resp
  payload="$(jq -n --arg to "$LINE_USER_ID" --arg text "$LINE_TEXT" \
    '{to: $to, messages: [{type: "text", text: $text}]}')"
  resp="$(mktemp)"
  code="$(curl -sS -o "$resp" -w '%{http_code}' --max-time 30 -X POST "$LINE_PUSH_URL" \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer ${LINE_CHANNEL_ACCESS_TOKEN}" \
    --data-binary "$payload" 2>&1)" || {
    echo "LINE 連線失敗：${code}"
    rm -f "$resp"
    return
  }
  if [ "$code" != '200' ]; then
    echo "LINE 回應 HTTP ${code}：$(head -c 300 "$resp")"
  fi
  rm -f "$resp"
}

LINE_ERROR="$(push_line)"

OUT="${GITHUB_OUTPUT:-/dev/stdout}"
DELIM="EOF_$(date +%s%N)"
{
  echo "title=${TITLE}"
  if [ -z "$LINE_ERROR" ]; then
    echo 'sent=true'
    echo 'mail_body='
  else
    echo 'sent=false'
    echo "mail_body<<${DELIM}"
    printf '%s%s\n\n（LINE 通知沒有送出：%s，改用 Email 通知）\n' "$BODY" "$TAIL" "$LINE_ERROR"
    echo "$DELIM"
  fi
} >>"$OUT"

if [ -z "$LINE_ERROR" ]; then
  echo '已用 LINE 送出通知'
else
  echo "::warning::LINE 通知沒有送出，改寄信：${LINE_ERROR}"
fi
