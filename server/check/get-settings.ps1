# Gets SocialMate's settings ready for Railway in one run. For the owner only: it signs in to
# Vercel and asks for keys. It shows names and never a value, and nothing leaves this computer
# except what you paste at Railway yourself. docs/RUN_ANYWHERE.md says where this fits.
#
#   powershell -ExecutionPolicy Bypass -File server\check\get-settings.ps1
#
# Safe to run again: it asks only for what is still missing.
param([string]$Folder = (Join-Path (Split-Path (Split-Path $PSScriptRoot | Split-Path)) 'socialmate-settings'), [switch]$NoVercel, [switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot | Split-Path
$export = Join-Path $Folder 'vercel.env'; $locked = Join-Path $Folder 'locked.env'
New-Item -ItemType Directory -Force $Folder | Out-Null
if (-not (Test-Path $locked)) { New-Item -ItemType File $locked | Out-Null }

function Read-Setting([string]$File, [string]$Name) {
  $line = Get-Content $File -Encoding UTF8 -ErrorAction SilentlyContinue | Where-Object { $_ -match "^$Name=(.+)$" } | Select-Object -First 1
  if ($line) { ($line -replace "^$Name=", '').Trim().Trim('"').Trim("'") }
}
function Save-Setting([string]$Name, [string]$Value) {
  $kept = @(Get-Content $locked -Encoding UTF8 | Where-Object { $_ -notmatch "^$Name=" })
  # Without a byte order mark: the next step reads names from the first letter of a line.
  [IO.File]::WriteAllLines($locked, [string[]]($kept + "$Name=$Value"))
}

if (-not $NoVercel) {
  Write-Host "`n1. Vercel. Your browser opens; sign in there if it asks." -ForegroundColor Cyan
  Push-Location $project
  try {
    & npx --yes vercel login; if ($LASTEXITCODE) { throw 'The Vercel sign-in did not finish. Run this again.' }
    & npx --yes vercel env pull $export --environment=production --project socialmate --yes; if ($LASTEXITCODE) { throw 'Vercel did not hand over the settings. Run this again.' }
  } finally { Pop-Location }
}
if (-not (Test-Path $export)) { throw "There is no $export yet." }

Write-Host "`n2. The keys Vercel won't give back." -ForegroundColor Cyan
if (-not (Read-Setting $locked 'DISCORD_CLIENT_SECRET')) {
  $here = Read-Setting (Join-Path $project '.env.local') 'DISCORD_CLIENT_SECRET'
  if ($here) { Save-Setting 'DISCORD_CLIENT_SECRET' $here; 'Discord: copied from this computer.' }
}
$ask = @(
  @{ Page = 'https://www.linkedin.com/developers/apps'; Where = 'LinkedIn: the SocialMate app, Auth page'; Names = 'LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET' },
  @{ Page = 'https://developers.tiktok.com/apps'; Where = 'TikTok: the SocialMate app, Credentials'; Names = 'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET' }
)
foreach ($app in $ask) {
  $missing = @($app.Names | Where-Object { -not (Read-Setting $locked $_) })
  if (-not $missing) { continue }
  "`n$($app.Where)"
  if (-not $NoOpen) { Start-Process $app.Page }
  foreach ($name in $missing) {
    $typed = Read-Host "  Paste $name, then Enter (it stays hidden)" -AsSecureString
    $value = [Net.NetworkCredential]::new('', $typed).Password.Trim()
    if ($value) { Save-Setting $name $value } else { "  Skipped." }
  }
}

Write-Host "`n3. Putting them together." -ForegroundColor Cyan
$said = @(& node (Join-Path $PSScriptRoot 'settings.mjs') $export); $said[0]
$run = Join-Path $Folder 'run.env'
if (-not (Test-Path $run)) { throw 'run.env was not made. The lines above say why.' }
$needed = 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'CRON_SECRET', 'RESEND_API_KEY', 'INNGEST_EVENT_KEY', 'INNGEST_SIGNING_KEY', 'DISCORD_CLIENT_SECRET', 'LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET', 'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'
$without = @($needed | Where-Object { -not (Read-Setting $run $_) })
if ($without) { Write-Host "Still missing: $($without -join ', '). Run this again to add them." -ForegroundColor Yellow; exit 1 }
if ((Read-Setting $run 'STRIPE_SECRET_KEY') -match '^(sk|rk)_test') { Write-Host 'STRIPE_SECRET_KEY is a test key, so nobody could pay. Stop and tell Claude.' -ForegroundColor Yellow; exit 1 }

Get-Content $run -Raw -Encoding UTF8 | Set-Clipboard
Write-Host "`nAll there, and copied. One last step:" -ForegroundColor Green
'At Railway: the project, the socialmate service, Variables, Raw Editor. Select what is there, press Ctrl+V, Update Variables, then Deploy.'
'Then copy anything else, so the keys leave your clipboard, and tell Claude it is in.'
if (-not $NoOpen) { Start-Process 'https://railway.com/dashboard' }
