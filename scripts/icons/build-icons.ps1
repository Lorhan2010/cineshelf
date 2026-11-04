# CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
# requirements and feedback, then run and tested in my project. See README › "AI use and sources".
# Third-party software used here: Microsoft Edge (headless, renders the SVGs); .NET System.Drawing (resizing).
<#
.SYNOPSIS
  Builds every CineShelf app icon from the SVG artwork and installs it into the native project.

.DESCRIPTION
  1. node make-icon-svgs.mjs      writes the artwork variants to assets/brand/*.svg
  2. Microsoft Edge (headless)    renders each SVG at 1024 x 1024
  3. System.Drawing               resizes them and writes:
       Android  res/mipmap-*/ic_launcher*.png + mipmap-anydpi-v26 adaptive icons (with themed/monochrome layer)
       iOS      Images.xcassets/AppIcon.appiconset (single 1024 px icon, Xcode 14+)
       Store    assets/brand/icon-512.png (Google Play), assets/brand/icon-1024.png (App Store)
  Nothing is installed; only Windows' Edge and .NET are used.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/icons/build-icons.ps1 -NativeDir ..\cineshelf-native
#>
param(
  [Parameter(Mandatory = $true)][string]$NativeDir,
  [string]$Edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$brand = Join-Path $repo 'assets\brand'
$native = (Resolve-Path $NativeDir).Path
$res = Join-Path $native 'android\app\src\main\res'
$iosIcons = Join-Path $native 'ios\CineShelf\Images.xcassets\AppIcon.appiconset'
if (-not (Test-Path $res)) { throw "Not a React Native project (no $res)" }
if (-not (Test-Path $Edge)) { throw "Microsoft Edge not found at $Edge" }

$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('cineshelf-icons-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $tmp | Out-Null

# 1. Artwork
& node (Join-Path $PSScriptRoot 'make-icon-svgs.mjs')
if ($LASTEXITCODE -ne 0) { throw 'SVG generation failed' }

# 2. Render an SVG to a 1024 x 1024 bitmap (a larger window, then crop: headless windows lose a few pixels).
function Render-Svg([string]$name) {
  $svg = Join-Path $brand $name
  $shot = Join-Path $tmp ($name -replace '\.svg$', '.png')
  $edgeArgs = @(
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    "--user-data-dir=$tmp\edge-profile", '--default-background-color=00000000',
    '--window-size=1200,1300', "--screenshot=$shot", ([System.Uri]$svg).AbsoluteUri
  )
  Start-Process -FilePath $Edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden -RedirectStandardError "$tmp\edge-err.txt" -RedirectStandardOutput "$tmp\edge-out.txt"
  if (-not (Test-Path $shot)) { throw "Edge did not render $name" }
  $full = [System.Drawing.Bitmap]::FromFile($shot)
  try {
    return $full.Clone((New-Object System.Drawing.Rectangle 0, 0, 1024, 1024), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  } finally { $full.Dispose() }
}

# 3. High-quality downscale and save as PNG.
function Save-Png($bmp, [int]$size, [string]$path, [switch]$Opaque) {
  $format = if ($Opaque) { [System.Drawing.Imaging.PixelFormat]::Format24bppRgb } else { [System.Drawing.Imaging.PixelFormat]::Format32bppArgb }
  $out = New-Object System.Drawing.Bitmap $size, $size, $format
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $attrs = New-Object System.Drawing.Imaging.ImageAttributes
  $attrs.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY) # no faint border from edge sampling
  $g.DrawImage($bmp, (New-Object System.Drawing.Rectangle 0, 0, $size, $size), 0, 0, $bmp.Width, $bmp.Height, [System.Drawing.GraphicsUnit]::Pixel, $attrs)
  $g.Dispose()
  New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
  $out.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $out.Dispose()
}

$art = @{}
foreach ($n in 'icon-full', 'icon-legacy', 'icon-round', 'adaptive-background', 'adaptive-foreground', 'adaptive-monochrome') {
  $art[$n] = Render-Svg "$n.svg"
}

# Android: legacy icons are 48dp, adaptive layers 108dp.
$densities = [ordered]@{ 'mdpi' = 1.0; 'hdpi' = 1.5; 'xhdpi' = 2.0; 'xxhdpi' = 3.0; 'xxxhdpi' = 4.0 }
foreach ($d in $densities.Keys) {
  $dir = Join-Path $res "mipmap-$d"
  $legacy = [int](48 * $densities[$d])
  $layer = [int](108 * $densities[$d])
  Save-Png $art['icon-legacy'] $legacy (Join-Path $dir 'ic_launcher.png')
  Save-Png $art['icon-round'] $legacy (Join-Path $dir 'ic_launcher_round.png')
  Save-Png $art['adaptive-background'] $layer (Join-Path $dir 'ic_launcher_background.png') -Opaque
  Save-Png $art['adaptive-foreground'] $layer (Join-Path $dir 'ic_launcher_foreground.png')
  Save-Png $art['adaptive-monochrome'] $layer (Join-Path $dir 'ic_launcher_monochrome.png')
}
$adaptive = @'
<?xml version="1.0" encoding="utf-8"?>
<!-- Generated by scripts/icons/build-icons.ps1 (CineShelf). Android 8+ adaptive icon; monochrome = Android 13+ themed icons. -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
'@
$anydpi = Join-Path $res 'mipmap-anydpi-v26'
New-Item -ItemType Directory -Force $anydpi | Out-Null
foreach ($f in 'ic_launcher.xml', 'ic_launcher_round.xml') {
  [System.IO.File]::WriteAllText((Join-Path $anydpi $f), $adaptive, (New-Object System.Text.UTF8Encoding $false))
}

# iOS: one 1024 px icon (Xcode 14+ generates the other sizes). Must be opaque.
if (Test-Path (Split-Path $iosIcons)) {
  Get-ChildItem $iosIcons -Filter '*.png' -ErrorAction SilentlyContinue | Remove-Item -Force -Confirm:$false
  Save-Png $art['icon-full'] 1024 (Join-Path $iosIcons 'AppIcon-1024.png') -Opaque
  $contents = @'
{
  "images" : [
    { "filename" : "AppIcon-1024.png", "idiom" : "universal", "platform" : "ios", "size" : "1024x1024" }
  ],
  "info" : { "author" : "xcode", "version" : 1 }
}
'@
  [System.IO.File]::WriteAllText((Join-Path $iosIcons 'Contents.json'), $contents, (New-Object System.Text.UTF8Encoding $false))
}

# Store listings
Save-Png $art['icon-full'] 512 (Join-Path $brand 'icon-512.png') -Opaque
Save-Png $art['icon-full'] 1024 (Join-Path $brand 'icon-1024.png') -Opaque

foreach ($b in $art.Values) { $b.Dispose() }
Remove-Item -Recurse -Force $tmp -Confirm:$false -ErrorAction SilentlyContinue
Write-Output "Icons written to $res, $iosIcons and $brand"
