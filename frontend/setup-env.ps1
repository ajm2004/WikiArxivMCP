# Set your Gemini API key here
# Get your API key from: https://makersuite.google.com/app/apikey

# Check if .env file exists, if not create it
if (-not (Test-Path ".env")) {
    Write-Host "Creating .env file..." -ForegroundColor Yellow
    @"
# Gemini API Configuration
GEMINI_API_KEY=AIzaSyBrp0IAa0lk5nTOxZgGxSin-P0nj2trX2k

# Cache Configuration (optional)
CACHE_SIZE=1000
CACHE_TTL_SECONDS=600
"@ | Out-File -FilePath ".env" -Encoding UTF8
    Write-Host ".env file created successfully!" -ForegroundColor Green
} else {
    Write-Host ".env file already exists" -ForegroundColor Green
}

# Load environment variables from .env file
if (Test-Path ".env") {
    Get-Content ".env" | ForEach-Object {
        if ($_ -match "^([^#][^=]*?)=(.*)$") {
            $key = $matches[1].Trim()
            $value = $matches[2].Trim()
            # Remove quotes if present
            $value = $value -replace '^"(.*)"$', '$1'
            $value = $value -replace "^'(.*)'$", '$1'
            [Environment]::SetEnvironmentVariable($key, $value, "Process")
            Write-Host "Set $key" -ForegroundColor Cyan
        }
    }
}

# Also set for current session (backward compatibility)
$env:GEMINI_API_KEY="$([Environment]::GetEnvironmentVariable('GEMINI_API_KEY', 'Process'))"

Write-Host "`nEnvironment configured successfully!" -ForegroundColor Green
Write-Host "You can now run: npm start" -ForegroundColor Yellow
