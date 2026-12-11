cd "$(dirname "$0")"
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P model.py -- "$1" >build.log 2>&1
tail -10 build.log
