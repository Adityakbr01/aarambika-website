param(
  [Parameter(Mandatory = $true)]
  [string]$VideoPath,
  [int]$Fps = 12,
  [int]$Width = 1440,
  [int]$Quality = 82,
  [string]$OutDir = "public\frames"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $VideoPath)) {
  throw "Video not found: $VideoPath"
}

if (Test-Path $OutDir) {
  Remove-Item -Path "$OutDir\*" -Force -ErrorAction SilentlyContinue
} else {
  New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
}

Write-Host "Extracting WebP frame sequence from $VideoPath ($Fps fps, width $Width, q=$Quality)..."
ffmpeg -y -i $VideoPath -an -vf "fps=$Fps,scale=${Width}:-2:flags=lanczos" -c:v libwebp -quality $Quality -compression_level 4 "$OutDir\frame_%04d.webp"

$files = Get-ChildItem -Path $OutDir -Filter "frame_*.webp" | Sort-Object Name
$count = $files.Count
if ($count -eq 0) {
  throw "No frames extracted. Check ffmpeg output."
}

$manifest = @{
  count = $count
  pattern = "/frames/frame_{index}.webp"
  pad = 4
  fps = $Fps
  source = [System.IO.Path]::GetFileName($VideoPath)
} | ConvertTo-Json

Set-Content -Path "$OutDir\manifest.json" -Value $manifest -Encoding UTF8
Write-Host "Done! Extracted $count WebP frames and wrote $OutDir\manifest.json."
Write-Host "Reload http://localhost:5173/ — the landing page will automatically scrub the extracted sequence on scroll."
