cd "$(dirname "$0")/.."
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P Atelier/magnolias.py -- "$1" > Atelier/rendu.log 2>&1
tail -10 Atelier/rendu.log
