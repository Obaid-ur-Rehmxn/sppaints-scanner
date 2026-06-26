Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'

$AssetsDir = Join-Path $PSScriptRoot '..\assets'

# Colors
$PrimaryBlue = [System.Drawing.Color]::FromArgb(10, 132, 255)   # #0A84FF
$DeepBlue    = [System.Drawing.Color]::FromArgb(0, 86, 199)     # #0056C7
$White       = [System.Drawing.Color]::White
$Black       = [System.Drawing.Color]::Black
$ScanRed     = [System.Drawing.Color]::FromArgb(255, 69, 58)    # #FF453A

function Draw-ScannerArt {
    param(
        [System.Drawing.Graphics]$Graphics,
        [int]$Size,
        [System.Drawing.Color]$BracketColor,
        [System.Drawing.Color]$ScanLineColor,
        [bool]$DrawScanLine = $true,
        [double]$ContentScale = 1.0     # 1.0 = full bleed, 0.66 = adaptive safe zone
    )

    $center           = $Size / 2.0
    $contentRadius    = ($Size * 0.36) * $ContentScale
    $bracketLen       = ($Size * 0.14) * $ContentScale
    $bracketThickness = [Math]::Max(2, ($Size * 0.055) * $ContentScale)

    $pen = New-Object System.Drawing.Pen $BracketColor, $bracketThickness
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round

    $left   = $center - $contentRadius
    $right  = $center + $contentRadius
    $top    = $center - $contentRadius
    $bottom = $center + $contentRadius

    # Top-left bracket
    $Graphics.DrawLine($pen, $left, $top + $bracketLen, $left, $top)
    $Graphics.DrawLine($pen, $left, $top, $left + $bracketLen, $top)
    # Top-right bracket
    $Graphics.DrawLine($pen, $right - $bracketLen, $top, $right, $top)
    $Graphics.DrawLine($pen, $right, $top, $right, $top + $bracketLen)
    # Bottom-left bracket
    $Graphics.DrawLine($pen, $left, $bottom - $bracketLen, $left, $bottom)
    $Graphics.DrawLine($pen, $left, $bottom, $left + $bracketLen, $bottom)
    # Bottom-right bracket
    $Graphics.DrawLine($pen, $right - $bracketLen, $bottom, $right, $bottom)
    $Graphics.DrawLine($pen, $right, $bottom, $right, $bottom - $bracketLen)

    $pen.Dispose()

    if ($DrawScanLine) {
        $scanThickness = [Math]::Max(2, ($Size * 0.035) * $ContentScale)
        $scanPen = New-Object System.Drawing.Pen $ScanLineColor, $scanThickness
        $scanPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $scanPen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
        $inset = $bracketLen * 0.6
        $Graphics.DrawLine($scanPen, $left + $inset, $center, $right - $inset, $center)
        $scanPen.Dispose()
    }
}

function New-FullIcon {
    param([int]$Size, [string]$Path)

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g   = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode     = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    # Vertical gradient background
    $rect  = New-Object System.Drawing.Rectangle 0, 0, $Size, $Size
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $PrimaryBlue, $DeepBlue, ([System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
    $g.FillRectangle($brush, $rect)
    $brush.Dispose()

    Draw-ScannerArt -Graphics $g -Size $Size -BracketColor $White -ScanLineColor $ScanRed -DrawScanLine $true -ContentScale 1.0

    $g.Dispose()
    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Wrote $Path"
}

function New-AdaptiveForeground {
    param([int]$Size, [string]$Path)

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g   = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

    # Transparent background — adaptive icon background is a separate layer
    Draw-ScannerArt -Graphics $g -Size $Size -BracketColor $White -ScanLineColor $ScanRed -DrawScanLine $true -ContentScale 0.66

    $g.Dispose()
    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Wrote $Path"
}

function New-AdaptiveBackground {
    param([int]$Size, [string]$Path)

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g   = [System.Drawing.Graphics]::FromImage($bmp)
    $rect = New-Object System.Drawing.Rectangle 0, 0, $Size, $Size
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $PrimaryBlue, $DeepBlue, ([System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
    $g.FillRectangle($brush, $rect)
    $brush.Dispose()
    $g.Dispose()
    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Wrote $Path"
}

function New-Monochrome {
    param([int]$Size, [string]$Path)

    $bmp = New-Object System.Drawing.Bitmap $Size, $Size
    $g   = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

    # Themed icon: just the silhouette, single color (Android tints it)
    Draw-ScannerArt -Graphics $g -Size $Size -BracketColor $Black -ScanLineColor $Black -DrawScanLine $true -ContentScale 0.66

    $g.Dispose()
    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Wrote $Path"
}

function New-Favicon {
    param([int]$Size, [string]$Path)
    New-FullIcon -Size $Size -Path $Path
}

# Generate all assets
New-FullIcon          -Size 1024 -Path (Join-Path $AssetsDir 'icon.png')
New-FullIcon          -Size 1024 -Path (Join-Path $AssetsDir 'splash-icon.png')
New-AdaptiveForeground -Size 1024 -Path (Join-Path $AssetsDir 'android-icon-foreground.png')
New-AdaptiveBackground -Size 1024 -Path (Join-Path $AssetsDir 'android-icon-background.png')
New-Monochrome        -Size 1024 -Path (Join-Path $AssetsDir 'android-icon-monochrome.png')
New-Favicon           -Size  48  -Path (Join-Path $AssetsDir 'favicon.png')

Write-Host "`nAll icons generated successfully."
