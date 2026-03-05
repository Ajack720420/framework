@echo off
setlocal EnableExtensions
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  echo Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm is not available.
  pause
  exit /b 1
)

if not exist "index.html" (
  echo Creating index.html...
  > "index.html" (
    echo ^<!doctype html^>
    echo ^<html lang="en"^>
    echo ^<head^>
    echo   ^<meta charset="UTF-8" /^>
    echo   ^<meta name="viewport" content="width=device-width, initial-scale=1.0" /^>
    echo   ^<title^>Babylon Traversal + Combat Framework^</title^>
    echo ^</head^>
    echo ^<body^>
    echo   ^<script type="module" src="/Main.ts"^>^</script^>
    echo ^</body^>
    echo ^</html^>
  )
)

if not exist "tsconfig.json" (
  echo Creating tsconfig.json...
  > "tsconfig.json" (
    echo {
    echo   "compilerOptions": {
    echo     "target": "ES2020",
    echo     "module": "ESNext",
    echo     "moduleResolution": "Bundler",
    echo     "strict": true,
    echo     "skipLibCheck": true
    echo   }
    echo }
  )
)

if not exist "vite.config.ts" (
  echo Creating vite.config.ts...
  > "vite.config.ts" (
    echo import { defineConfig } from "vite";
    echo.
    echo export default defineConfig(^{
    echo   server: {
    echo     fs: {
    echo       strict: false,
    echo     },
    echo   },
    echo ^}^);
  )
)

if not exist "package.json" (
  echo Creating package.json...
  > "package.json" (
    echo {
    echo   "name": "babylon-traversal-combat-framework",
    echo   "private": true,
    echo   "version": "1.0.0",
    echo   "type": "module",
    echo   "scripts": {
    echo     "dev": "vite",
    echo     "build": "vite build",
    echo     "preview": "vite preview"
    echo   }
    echo }
  )
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install @babylonjs/core @babylonjs/loaders @babylonjs/havok vite typescript
  if errorlevel 1 (
    echo [ERROR] Dependency install failed.
    pause
    exit /b 1
  )
)

if not exist "public\\havok" (
  mkdir "public\\havok" >nul 2>nul
)

if exist "node_modules\\@babylonjs\\havok\\lib\\esm\\HavokPhysics.wasm" (
  copy /Y "node_modules\\@babylonjs\\havok\\lib\\esm\\HavokPhysics.wasm" "public\\havok\\HavokPhysics.wasm" >nul
)

echo Starting framework...
echo Vite will open in your browser on the first available localhost port.
call npx vite --host localhost --open

if errorlevel 1 (
  echo [ERROR] Vite failed to start.
  pause
  exit /b 1
)

endlocal
