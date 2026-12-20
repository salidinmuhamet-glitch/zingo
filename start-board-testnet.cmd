@echo off
setlocal
cd /d "%~dp0" || exit /b 1
call start-testnet.cmd --check || goto fail
set "ELECTRON_RUN_AS_NODE="
node scripts\zns-board.js launch || goto fail
exit /b 0
:fail
echo Could not start the shared testnet board. See ZNS-START.md.
if not defined CI pause
exit /b 1
