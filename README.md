# Stretchly (minimal)

An offline break reminder for Linux, forked from
[Stretchly](https://github.com/hovancik/stretchly).
This is an unofficial fork, not affiliated with or supported by the Stretchly
project.

After 60 minutes of work you get a 5 minute break, announced 30 seconds ahead,
which you can postpone or skip. If you are away from the screen for 5 minutes in
a row (no input, locked or suspended), the break counts as taken and the timer
starts over. Videos and calls that keep the screen awake do not count as away.
Do Not Disturb holds breaks while the timer keeps running; a break that came due
starts, with its warning, once Do Not Disturb ends. KDE Plasma turns it on for
fullscreen applications by default. Both durations can be changed in the
settings.

## Requirements

Node.js 22 or newer and npm, on Fedora, Ubuntu or Arch (including Arch-based
distributions such as CachyOS) with GNOME, KDE Plasma or an X11 session.

```sh
sudo dnf install nodejs npm    # Fedora
sudo apt install nodejs npm    # Ubuntu; check `node --version`
sudo pacman -S --needed nodejs npm    # Arch
```

| Needed for | Fedora (dnf) | Ubuntu (apt) | Arch, CachyOS (pacman) |
| --- | --- | --- | --- |
| Time away on KDE Wayland | `swayidle` | `swayidle` | `swayidle` |
| Tray icon on GNOME | `gnome-shell-extension-appindicator` | preinstalled | `gnome-shell-extension-appindicator` |

After installing the GNOME extension, log out and in, then enable it. Without a
tray, start the app a second time to open its settings.

## Install and run

```sh
npm install
npm start
```

`npm install` and the first start download Electron. The app itself never
connects to the network.

On Ubuntu, if Electron stops with a `chrome-sandbox` error, run once (and again
after Electron updates):

```sh
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

## Add to the app menu and start at login

```sh
./install.sh
```

This creates `stretchly.desktop` in `~/.local/share/applications` and
`~/.config/autostart`, pointing to this folder. Run it again if you move the
folder. `./install.sh --uninstall` removes both.

## Settings

Stored in `~/.config/Stretchly/settings.json`.

## Development

```sh
npm run lint
npm test
```

## License

BSD-2-Clause, see [LICENSE](LICENSE).
