#!/bin/zsh
# Installs the factory's two LaunchAgents: the hourly tick and the 8 am / 1 pm / 7 pm digest.
# Remove with: launchctl bootout gui/$(id -u)/com.officemap.factory.tick (and .digest), then delete the plists.
set -e
HERE=${0:A:h}
REPO=${HERE:h:h}
AGENTS=~/Library/LaunchAgents
PATHS="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
mkdir -p "$AGENTS" "$REPO/factory/state"
for job in tick digest; do
  plist="$AGENTS/com.officemap.factory.$job.plist"
  if [[ $job == tick ]]; then
    when="<key>StartInterval</key><integer>3600</integer>"
  else
    when="<key>StartCalendarInterval</key><array>
      <dict><key>Hour</key><integer>8</integer><key>Minute</key><integer>0</integer></dict>
      <dict><key>Hour</key><integer>13</integer><key>Minute</key><integer>0</integer></dict>
      <dict><key>Hour</key><integer>19</integer><key>Minute</key><integer>0</integer></dict>
    </array>"
  fi
  cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.officemap.factory.$job</string>
  <key>ProgramArguments</key><array><string>/opt/homebrew/bin/node</string><string>$REPO/factory/$job.mjs</string></array>
  <key>WorkingDirectory</key><string>$REPO</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$PATHS</string><key>HOME</key><string>$HOME</string></dict>
  $when
  <key>StandardOutPath</key><string>$REPO/factory/state/launchd-$job.log</string>
  <key>StandardErrorPath</key><string>$REPO/factory/state/launchd-$job.log</string>
</dict></plist>
PLIST
  launchctl bootout gui/$(id -u)/com.officemap.factory.$job 2>/dev/null || true
  launchctl bootstrap gui/$(id -u) "$plist"
  echo "installed com.officemap.factory.$job"
done
