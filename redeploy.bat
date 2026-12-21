@echo off
cd /d "%~dp0"
echo [1/3] Packing project...
tar -czf ..\viewpoint-tour.tgz --exclude=node_modules --exclude=.next --exclude=.git --exclude=.vercel --exclude=.codex-qa-r2-copies --exclude=test-results --exclude=debug.log --exclude=tsconfig.tsbuildinfo --exclude=redeploy.bat .
if errorlevel 1 goto fail
echo [2/3] Uploading (enter server password)...
scp -o ServerAliveInterval=30 ..\viewpoint-tour.tgz itisv@202.44.47.45:
if errorlevel 1 goto fail
echo [3/3] Building on server (enter password again)...
ssh -t -o ServerAliveInterval=30 itisv@202.44.47.45 "bash ~/apps/redeploy-viewpoint.sh"
if errorlevel 1 goto fail
del ..\viewpoint-tour.tgz
echo.
echo ===== DONE: http://viewpoint.202.44.47.45.nip.io =====
pause
exit /b 0
:fail
echo.
echo ===== FAILED - see the messages above =====
del ..\viewpoint-tour.tgz 2>nul
pause
exit /b 1