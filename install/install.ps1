# Noah Studio : installation sur Windows.
# Lancer depuis le dossier du kit : powershell -ExecutionPolicy Bypass -File install\install.ps1
# Installe ce qui manque (Node, ffmpeg, yt-dlp, whisper.cpp + modèle), copie les skills, crée les dossiers, vérifie tout.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Kit = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
# Test d'installation propre : NOAH_HOME = un dossier vide qui joue le rôle du dossier utilisateur.
$H = $HOME
if ($env:NOAH_HOME) { $H = $env:NOAH_HOME; $env:USERPROFILE = $H }
$Noah = Join-Path $H 'Documents\NoahStudio'
$Whisper = Join-Path $Noah '.outils\whisper'

function Test-Outil($nom) { [bool](Get-Command $nom -ErrorAction SilentlyContinue) }
function Update-Chemins { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Write-Etape($txt) { Write-Output "ETAPE  $txt" }

# 1. Les programmes (winget, inclus dans Windows 10 et 11)
if (-not (Test-Outil 'winget')) { Write-Output 'ERREUR winget absent : installe « App Installer » depuis le Microsoft Store, puis relance.'; exit 1 }
$paquets = @(
  @{ cmd = 'node';   id = 'OpenJS.NodeJS.LTS' },
  @{ cmd = 'ffmpeg'; id = 'Gyan.FFmpeg' },
  @{ cmd = 'yt-dlp'; id = 'yt-dlp.yt-dlp' }
)
foreach ($p in $paquets) {
  if (Test-Outil $p.cmd) { Write-Output "OK     $($p.cmd) déjà là"; continue }
  Write-Etape "installation de $($p.cmd)"
  winget install --id $p.id -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
  Update-Chemins
  if (-not (Test-Outil $p.cmd)) { Write-Output "ERREUR $($p.cmd) ne s'est pas installé. Ferme et rouvre Claude, puis relance l'installation."; exit 1 }
}

# 2. whisper.cpp (transcription gratuite) + modèle large-v3-turbo (548 Mo, le meilleur sur le rap français)
New-Item -ItemType Directory -Force $Whisper | Out-Null
$bin = Get-ChildItem $Whisper -Recurse -Filter 'whisper-cli.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $bin) {
  Write-Etape 'installation de whisper.cpp'
  $rels = Invoke-RestMethod 'https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=15' -Headers @{ 'User-Agent' = 'noah-studio-installer' }
  # la dernière version n'a pas toujours ses fichiers : on prend la plus récente qui a le zip Windows
  $asset = $rels | ForEach-Object { $_.assets } | Where-Object { $_.name -eq 'whisper-bin-x64.zip' } | Select-Object -First 1
  if (-not $asset) { Write-Output 'ERREUR whisper.cpp introuvable sur GitHub. Relance plus tard.'; exit 1 }
  $zip = Join-Path $env:TEMP 'whisper-bin-x64.zip'
  curl.exe -L --fail -s -o $zip $asset.browser_download_url
  if ($LASTEXITCODE -or (Get-Item $zip).Length -ne $asset.size) { Remove-Item $zip -ErrorAction SilentlyContinue; Write-Output 'ERREUR téléchargement de whisper.cpp coupé. Relance l''installation.'; exit 1 }
  try { Expand-Archive $zip -DestinationPath $Whisper -Force }
  catch { Remove-Item $zip -ErrorAction SilentlyContinue; Get-ChildItem $Whisper -Exclude 'ggml-*.bin' | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue; Write-Output 'ERREUR whisper.cpp abîmé. Relance l''installation.'; exit 1 }
  Remove-Item $zip
}
if (-not (Get-ChildItem $Whisper -Filter 'ggml-*.bin' -ErrorAction SilentlyContinue)) {
  Write-Etape 'téléchargement du modèle de transcription (548 Mo, quelques minutes)'
  $part = Join-Path $Whisper 'ggml-large-v3-turbo-q5_0.bin.part'
  curl.exe -L --fail -s -o $part 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin'
  if ($LASTEXITCODE) { Remove-Item $part -ErrorAction SilentlyContinue; Write-Output 'ERREUR téléchargement du modèle coupé. Relance l''installation.'; exit 1 }
  if ((Get-Item $part).Length -lt 500MB) { Remove-Item $part; Write-Output 'ERREUR modèle incomplet. Relance l''installation.'; exit 1 }
  Move-Item $part (Join-Path $Whisper 'ggml-large-v3-turbo-q5_0.bin') -Force
}

# whisper a besoin des bibliothèques Visual C++ : on les installe s'il ne démarre pas
$cli = Get-ChildItem $Whisper -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
$ErrorActionPreference = 'Continue'   # whisper écrit son aide sur stderr : PowerShell 5.1 le prendrait pour une erreur
& $cli.FullName -h 2>&1 | Out-Null
$code = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($code) {
  Write-Etape 'installation des bibliothèques Visual C++'
  winget install --id Microsoft.VCRedist.2015+.x64 -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
}

# 3. Les skills dans Claude
$Skills = Join-Path $H '.claude\skills'
New-Item -ItemType Directory -Force $Skills | Out-Null
foreach ($s in Get-ChildItem (Join-Path $Kit 'skills') -Directory) {
  $dest = Join-Path $Skills $s.Name
  if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
  Copy-Item $s.FullName $dest -Recurse
  Write-Output "OK     skill $($s.Name)"
}

# 4. Dossiers, polices et vérification
Write-Etape 'vérification'
node (Join-Path $Kit 'install\verifier.mjs')
exit $LASTEXITCODE
