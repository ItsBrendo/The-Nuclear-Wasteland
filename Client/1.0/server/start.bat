@echo off
rem Starts The Nuclear Wasteland server. The first run installs Forge.
cd /d "%~dp0"
set FORGE=1.20.1-47.4.1
if exist "libraries\net\minecraftforge\forge\%FORGE%\win_args.txt" goto start
curl -fL -o forge-installer.jar "https://maven.minecraftforge.net/net/minecraftforge/forge/%FORGE%/forge-%FORGE%-installer.jar" || goto failed
java -jar forge-installer.jar --installServer || goto failed
del forge-installer.jar
:start
java @user_jvm_args.txt @libraries/net/minecraftforge/forge/%FORGE%/win_args.txt nogui %*
pause
exit /b
:failed
echo Forge could not be installed. Check that Java 17 is installed and try again.
pause
