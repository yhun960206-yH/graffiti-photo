@echo off
rem Publish: double-click, or run  publish.cmd what-changed
rem pulls remote edits, builds microservice site, updates fonts, commits, pushes
cd /d "%~dp0"
if exist "%USERPROFILE%\tools\node\node.exe" (
  "%USERPROFILE%\tools\node\node.exe" app\pipeline\publish.mjs %*
) else (
  node app\pipeline\publish.mjs %*
)
pause
