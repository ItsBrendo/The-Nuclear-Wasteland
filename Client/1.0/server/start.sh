#!/usr/bin/env sh
# Starts The Nuclear Wasteland server. The first run installs Forge.
cd "$(dirname "$0")" || exit 1
FORGE=1.20.1-47.4.1
if [ ! -f "libraries/net/minecraftforge/forge/$FORGE/unix_args.txt" ]; then
  curl -fL -o forge-installer.jar "https://maven.minecraftforge.net/net/minecraftforge/forge/$FORGE/forge-$FORGE-installer.jar" || exit 1
  java -jar forge-installer.jar --installServer || exit 1
  rm -f forge-installer.jar
fi
exec java @user_jvm_args.txt "@libraries/net/minecraftforge/forge/$FORGE/unix_args.txt" nogui "$@"
