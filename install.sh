#!/bin/sh
# Adds Stretchly to the app menu and starts it at login, for the current user.
# Undo with: ./install.sh --uninstall
set -eu

dir=$(cd "$(dirname "$0")" && pwd)
menu="${XDG_DATA_HOME:-$HOME/.local/share}/applications/stretchly.desktop"
autostart="${XDG_CONFIG_HOME:-$HOME/.config}/autostart/stretchly.desktop"

if [ "${1:-}" = '--uninstall' ]; then
  rm -f "$menu" "$autostart"
  echo 'Removed Stretchly from the app menu and login.'
  exit
fi

electron="$dir/node_modules/electron/dist/electron"
if [ ! -x "$electron" ]; then
  if [ ! -x "$dir/node_modules/.bin/install-electron" ]; then
    echo 'Run "npm install" first.' >&2
    exit 1
  fi
  "$dir/node_modules/.bin/install-electron"
fi

mkdir -p "$(dirname "$menu")" "$(dirname "$autostart")"
cat > "$menu" <<ENTRY
[Desktop Entry]
Type=Application
Name=Stretchly
Comment=Break reminder
Exec="$electron" "$dir" --ozone-platform=x11
Icon=$dir/app/icons/icon.png
Terminal=false
Categories=Utility;
StartupWMClass=Stretchly
ENTRY
cp "$menu" "$autostart"

echo 'Stretchly is in the app menu and will start at login.'
echo 'Run this again if you move this folder.'
