@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo Building Zingo ZNS Testnet for Windows x64...
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(process.platform!=='win32'||process.arch!=='x64'||major<22||(major===22&&minor<13)||major===23)process.exit(1)" || goto requirements
call npx.cmd --yes --package=yarn@1.22.22 yarn install --ignore-scripts --frozen-lockfile --non-interactive || goto failed
node node_modules\patch-package\index.js --error-on-fail || goto failed
node node_modules\electron\install.js || goto failed
node scripts\prepare-zns-windows.js "%~1" || goto failed
call npm.cmd run test:kit || goto failed
call npm.cmd run script:build || goto failed
call start-testnet.cmd --check || goto failed
echo Done. Open start-board-testnet.cmd for Zingo with shared petitions.
exit /b 0

:requirements
echo Install Node.js 24 LTS or 22.13+ LTS x64 with npm for Windows.
:failed
echo Setup failed. See the error above and ZNS-START.md.
if not defined CI pause
exit /b 1
