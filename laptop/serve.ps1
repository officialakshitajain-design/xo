# Opens XO on this computer only. Nobody else on the network can reach it.
# It serves the files in the "app" folder and nothing else. Close the window to stop.
param([int]$Port = 8737, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'app')) + [IO.Path]::DirectorySeparatorChar
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.wasm' = 'application/wasm'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.webmanifest' = 'application/manifest+json'; '.txt' = 'text/plain; charset=utf-8' }
$address = "http://localhost:$Port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($address)
try { $listener.Start() } catch {
  Write-Host "XO could not start at $address. It may already be open in another window."
  if (-not $NoBrowser) { Start-Process $address }
  exit 1
}
Write-Host "XO is running at $address"
Write-Host 'Keep this window open while you use XO. Close it to stop.'
if (-not $NoBrowser) { Start-Process $address }
while ($listener.IsListening) {
  $context = $listener.GetContext()
  $response = $context.Response
  try {
    $name = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
    if ($name -eq '') { $name = 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $name))
    if ($context.Request.HttpMethod -notin 'GET', 'HEAD') { $response.StatusCode = 405 }
    elseif (-not $file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) { $response.StatusCode = 404 }
    else {
      $bytes = [IO.File]::ReadAllBytes($file)
      $type = $types[[IO.Path]::GetExtension($file).ToLower()]
      if ($type) { $response.ContentType = $type }
      $response.Headers['Cache-Control'] = 'no-cache'
      $response.ContentLength64 = $bytes.Length
      if ($context.Request.HttpMethod -eq 'GET') { $response.OutputStream.Write($bytes, 0, $bytes.Length) }
    }
  } catch { try { $response.StatusCode = 500 } catch { } } finally { try { $response.Close() } catch { } }
}
