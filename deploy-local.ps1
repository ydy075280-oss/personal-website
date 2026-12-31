<#
.SYNOPSIS
    personal-website 本地一键部署（完全替代 GitHub Actions）。

.DESCRIPTION
    本地打包源码 → SCP 直传服务器 → 服务器解压 → 构建 → 发布到 nginx 目录。

    与 GitHub 无关：不需要 GitHub 账号、不需要 Token、不需要 push。
    GitHub Actions 的本质只是「帮你 SSH 调一下服务器」，现在这一步在本机完成。

.PARAMETER Server
    服务器地址，默认 youngyy.me

.PARAMETER User
    SSH 用户名，默认 root

.PARAMETER Port
    SSH 端口，默认 22

.PARAMETER KeyFile
    SSH 私钥路径，默认 ~/.ssh/id_rsa

.PARAMETER SiteDir
    nginx 网站目录，默认 /var/www/youngyy.me

.PARAMETER UploadOnly
    只上传不构建（用于排查构建问题）

.EXAMPLE
    .\deploy-local.ps1
    上传并部署到 youngyy.me
#>
[CmdletBinding()]
param(
    [string]$Server  = 'youngyy.me',
    [string]$User    = 'root',
    [int]   $Port    = 22,
    [string]$KeyFile = "$env:USERPROFILE\.ssh\id_rsa",
    [string]$SiteDir = '/var/www/youngyy.me',
    [string]$SiteUrl = 'https://www.youngyy.me',
    [switch]$UploadOnly
)

$ErrorActionPreference = 'Stop'

$ProjectRoot = $PSScriptRoot
$Stamp       = Get-Date -Format 'yyyyMMddHHmmss'
$Archive     = Join-Path $env:TEMP "pw-deploy-$Stamp.tar.gz"
$RemoteArchive = "/tmp/pw-deploy-$Stamp.tar.gz"
$RemoteDir   = '/opt/personal-website'

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "    $msg" -ForegroundColor Green }
function Die($msg)  { Write-Host "`n[x] $msg" -ForegroundColor Red; exit 1 }

# ---------- 0. 前置检查 ----------
Step '检查依赖'

foreach ($cmd in @('tar', 'scp', 'ssh')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Die "找不到命令 '$cmd'。请确认已安装 Windows OpenSSH 客户端（可选功能）。"
    }
}
Ok 'tar / scp / ssh 均可用'

if (-not (Test-Path $KeyFile)) {
    Die "SSH 私钥不存在：$KeyFile`n请用 -KeyFile 指定正确的私钥路径。"
}
Ok "私钥：$KeyFile"

if (-not (Test-Path (Join-Path $ProjectRoot 'package.json'))) {
    Die "未在 $ProjectRoot 找到 package.json，请在项目根目录运行本脚本。"
}

# ---------- 1. 测试连通性 ----------
Step "测试 SSH 连通性  $User@$Server`:$Port"
& ssh -i $KeyFile -p $Port -o StrictHostKeyChecking=no `
        -o ConnectTimeout=10 -o BatchMode=yes `
        "$User@$Server" 'echo "    连接成功：$(hostname)"' 2>&1 | ForEach-Object { Write-Host $_ }

if ($LASTEXITCODE -ne 0) {
    Die "SSH 连接失败。常见原因：
    1) 服务器安全组未放行你当前公网 IP 的 $Port 端口
    2) 用户名或密钥不对（试试 -User / -KeyFile）
    3) 服务器 SSH 端口不是 $Port"
}

# ---------- 2. 本地打包 ----------
Step '打包源码（排除 .git / node_modules / 构建产物）'

# 排除项：本地不需要上传的东西
$excludes = @(
    '--exclude=.git',
    '--exclude=node_modules',
    '--exclude=dist*',
    '--exclude=var',
    '--exclude=*.zip',
    '--exclude=*.log',
    '--exclude=vite-pid.txt',
    '--exclude=./tools',
    '--exclude=./src/design-console'
)

& tar -czf $Archive @excludes -C $ProjectRoot '.'
if ($LASTEXITCODE -ne 0) { Die '打包失败' }

$sizeMB = [math]::Round((Get-Item $Archive).Length / 1MB, 2)
Ok "已打包：$Archive ($sizeMB MB)"

# ---------- 3. 上传 ----------
Step "上传到 $Server"
& scp -i $KeyFile -P $Port -o StrictHostKeyChecking=no $Archive "$User@$Server`:$RemoteArchive"
if ($LASTEXITCODE -ne 0) { Die '上传失败' }
Ok '上传完成'

if ($UploadOnly) {
    Remove-Item $Archive -ErrorAction SilentlyContinue
    Write-Host "`n已完成上传（-UploadOnly 模式，未执行构建）。远程文件：$RemoteArchive" -ForegroundColor Yellow
    exit 0
}

# ---------- 4. 服务器端构建 ----------
Step '服务器构建并发布'

$remoteCmd = @(
    "set -e",
    "cd $RemoteDir",
    "tar -xzf $RemoteArchive -C $RemoteDir",
    "rm -f $RemoteArchive",
    "echo '--- 源码已更新，开始构建 ---'",
    "SITE_URL='$SiteUrl' BUILD_OUT_DIR='$SiteDir' npm run build",
    "chown -R www-data:www-data '$SiteDir'",
    "echo '--- 发布完成 ---'",
    "ls -l '$SiteDir/index.html'"
) -join ' && '

& ssh -i $KeyFile -p $Port -o StrictHostKeyChecking=no "$User@$Server" $remoteCmd
$code = $LASTEXITCODE

Remove-Item $Archive -ErrorAction SilentlyContinue

if ($code -ne 0) {
    Die "构建失败（退出码 $code）。线上旧版本仍在（构建失败不会覆盖已发布内容时）。排查后重试。"
}

# ---------- 5. 完成 ----------
Write-Host ''
Write-Host '========================================' -ForegroundColor Green
Write-Host ' 部署成功！' -ForegroundColor Green
Write-Host " 请硬刷新浏览器查看： $SiteUrl"
Write-Host '========================================' -ForegroundColor Green