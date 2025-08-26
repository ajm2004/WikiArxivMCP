# MCP Wiki-arXiv Frontend Launch Script
# This script builds the MCP server and starts the frontend application

Write-Host "🚀 Starting MCP Wiki-arXiv Research Assistant..." -ForegroundColor Green
Write-Host ""

# Check if we're in the right directory
if (-not (Test-Path "../package.json")) {
    Write-Host "❌ Error: Please run this script from the frontend directory" -ForegroundColor Red
    Write-Host "Usage: cd frontend; .\launch.ps1" -ForegroundColor Yellow
    exit 1
}

# Build the MCP server
Write-Host "📦 Building MCP server..." -ForegroundColor Blue
Set-Location ..
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to build MCP server" -ForegroundColor Red
    exit 1
}

# Return to frontend directory
Set-Location frontend

# Check for Gemini API key
if (-not $env:GEMINI_API_KEY) {
    Write-Host "⚠️  Warning: GEMINI_API_KEY not set" -ForegroundColor Yellow
    Write-Host "   AI synthesis will be disabled" -ForegroundColor Yellow
    Write-Host "   Get your key from: https://makersuite.google.com/app/apikey" -ForegroundColor Yellow
    Write-Host ""
}

# Start the application
Write-Host "🌐 Starting web application..." -ForegroundColor Blue
Write-Host "   Backend: http://localhost:3001" -ForegroundColor Gray
Write-Host "   Frontend: http://localhost:3000" -ForegroundColor Gray
Write-Host ""
Write-Host "Press Ctrl+C to stop" -ForegroundColor Yellow
Write-Host ""

npm start
