Add-Type -AssemblyName System.Drawing

$outputDirectory = Join-Path $PSScriptRoot "..\public\icons"
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null

$icons = @(
  @{ Name = "icon-192.png"; Size = 192; Padding = 0 },
  @{ Name = "icon-512.png"; Size = 512; Padding = 0 },
  @{ Name = "maskable-icon-512.png"; Size = 512; Padding = 48 },
  @{ Name = "apple-touch-icon.png"; Size = 180; Padding = 0 }
)

foreach ($icon in $icons) {
  $size = $icon.Size
  $padding = $icon.Padding
  $scale = ($size - (2 * $padding)) / 512
  $offset = $padding
  $bitmap = New-Object System.Drawing.Bitmap($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml("#050816"))

  $cyanPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#22d3ee"), (42 * $scale))
  $cyanPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $cyanPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $cyanPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $tealBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#14b8a6"))
  $limePen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#a3e635"), (30 * $scale))
  $limePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $limePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#f8fafc"))
  $darkPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#0f172a"), (12 * $scale))
  $darkPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $darkPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

  function X([double] $value) { return $offset + ($value * $scale) }
  function Y([double] $value) { return $offset + ($value * $scale) }

  $graphics.DrawLines($cyanPen, @(
    (New-Object System.Drawing.PointF((X 86), (Y 292))),
    (New-Object System.Drawing.PointF((X 256), (Y 138))),
    (New-Object System.Drawing.PointF((X 426), (Y 292)))
  ))
  $graphics.FillRectangle($tealBrush, (X 125), (Y 293), (262 * $scale), (72 * $scale))
  $graphics.DrawLine($limePen, (X 151), (Y 365), (X 361), (Y 365))
  $graphics.FillEllipse($whiteBrush, (X 226), (Y 223), (60 * $scale), (60 * $scale))
  $graphics.DrawLine($darkPen, (X 256), (Y 231), (X 256), (Y 275))
  $graphics.DrawLine($darkPen, (X 234), (Y 253), (X 278), (Y 253))

  $filePath = Join-Path $outputDirectory $icon.Name
  $bitmap.Save($filePath, [System.Drawing.Imaging.ImageFormat]::Png)

  $darkPen.Dispose()
  $whiteBrush.Dispose()
  $limePen.Dispose()
  $tealBrush.Dispose()
  $cyanPen.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}
