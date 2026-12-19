@echo off
setlocal
cd /d "%~dp0" || exit /b 1
for %%F in ("build\index.html" "build\native.node" "src\native.node" "node_modules\electron\dist\electron.exe" "node_modules\keytar\build\Release\keytar.node" "resources\nym-proxy.exe") do (
  if not exist "%%~F" goto incomplete
)
if /i "%~1"=="--check" (
  echo Zingo ZNS Testnet is ready.
  exit /b 0
)
set "ZINGO_ZNS_TESTNET=1"
set "ELECTRON_RUN_AS_NODE="
start "Zingo ZNS Testnet" "%~dp0node_modules\electron\dist\electron.exe" .
exit /b %errorlevel%

:incomplete
echo The local testnet build is incomplete. Run setup-testnet.cmd first.
echo See ZNS-START.md in this folder.
if /i not "%~1"=="--check" pause
exit /b 1
