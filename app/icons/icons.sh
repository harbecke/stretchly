#!/bin/sh
# Renders the PNG icons from logo.svg. Needs ImageMagick with librsvg.
set -eu
cd "$(dirname "$0")"

# logo <left colour> <right colour>
logo () { sed "s/#9a9a9a/$1/g; s/#4a4a4a/$2/g" logo.svg; }

# render <name> <size>, reading SVG from stdin
render () {
  # the opening rounds the sharp tips where the line meets the edge
  magick -background none -density 384 svg:- \
    -channel A -morphology Open Disk:18 +channel \
    -resize "$2x$2" -strip "PNG32:$1.png"
}

# pause <name> <left colour> <right colour> <bar colour>: bars over a faded logo
pause () {
  bars="<path d=\"M32 31h12v38h-12z M57 31h12v38h-12z\" fill=\"$4\"/>"
  logo "$2" "$3" | sed "s|<g mask|<g opacity=\"0.4\" mask|; s|</svg>|$bars</svg>|" |
    render "$1" 32
}

logo '#9a9a9a' '#4a4a4a' | render icon 256
logo '#000000' '#434343' | render tray 32
logo '#ffffff' '#ffffff' | render tray-dark 32
pause paused '#000000' '#434343' '#000000'
pause paused-dark '#ffffff' '#ffffff' '#ffffff'
