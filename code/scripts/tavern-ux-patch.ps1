[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Backup', 'Install', 'Rollback')]
    [string]$Action,

    [string]$InstallRoot,
    [string]$BackupId,
    [switch]$Force,
    [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

$PackageRoot = Split-Path -Parent $PSScriptRoot
$OverlayRoot = Join-Path $PackageRoot 'overlay'
$ManifestPath = Join-Path $PackageRoot 'manifest.json'
$DataRoot = Join-Path $env:LOCALAPPDATA 'DSH-Tavern-UX-Improve'
if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA) -or -not (Test-Path -LiteralPath $env:LOCALAPPDATA -PathType Container)) {
    $DataRoot = Join-Path $env:TEMP 'DSH-Tavern-UX-Improve'
}
$BackupRoot = Join-Path $DataRoot 'backups'
$ConfigPath = Join-Path $DataRoot 'config.json'

function Write-Step([string]$Message) {
    Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Write-Ok([string]$Message) {
    Write-Host "OK  $Message" -ForegroundColor Green
}

function Write-Warn2([string]$Message) {
    Write-Host "注意  $Message" -ForegroundColor Yellow
}

function Get-Sha256([string]$Path) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [System.IO.File]::ReadAllBytes($Path)
        return ([BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '')).ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

function Get-OverlayFingerprint([string]$Path) {
    # 与发布脚本保持同一口径：文本按 UTF-8 去 BOM、CRLF/CR 归一为 LF 后哈希；二进制仍按原始字节。
    $textExtensions = @('.js', '.mjs', '.cjs', '.json', '.css', '.md', '.txt', '.html', '.svg')
    $extension = [IO.Path]::GetExtension($Path)
    if ($extension) { $extension = $extension.ToLowerInvariant() }
    if ($textExtensions -notcontains $extension) { return Get-Sha256 $Path }

    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $text = [IO.File]::ReadAllText($Path, [Text.Encoding]::UTF8)
        $text = $text -replace "`r`n?", "`n"
        $bytes = [Text.UTF8Encoding]::new($false).GetBytes($text)
        return ([BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '')).ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

function Test-InstallRoot([string]$Path) {
    if ([string]::IsNullOrWhiteSpace($Path)) { return $false }
    try { $full = [IO.Path]::GetFullPath($Path) } catch { return $false }
    if (-not (Test-Path -LiteralPath $full -PathType Container)) { return $false }
    return Test-Path -LiteralPath (Join-Path $full 'apps\dsh-tavern\tavern-plugin\package.json') -PathType Leaf
}

function Read-ConfiguredRoot {
    try {
        if (Test-Path -LiteralPath $ConfigPath) {
            $config = Get-Content -Raw -LiteralPath $ConfigPath -Encoding UTF8 | ConvertFrom-Json
            if ($config.installRoot) { return [string]$config.installRoot }
        }
    } catch {}
    return $null
}

function Save-Config([string]$Root) {
    New-Item -ItemType Directory -Force -Path $DataRoot | Out-Null
    [pscustomobject]@{
        installRoot = $Root
        updatedAt = (Get-Date).ToString('o')
    } | ConvertTo-Json | Set-Content -LiteralPath $ConfigPath -Encoding UTF8
}

function Select-RootByDialog {
    if ($NonInteractive) { return $null }

    try {
        Add-Type -AssemblyName System.Windows.Forms
        $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
        $dialog.Description = '请选择 DSH-Tavern 安装根目录（目录内应包含 apps 文件夹）'
        if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
            return $dialog.SelectedPath
        }
    } catch {}

    Write-Host ''
    $answer = Read-Host '请粘贴 DSH-Tavern 安装根目录路径，然后回车'
    if (-not [string]::IsNullOrWhiteSpace($answer)) {
        return $answer.Trim().Trim('"')
    }
    return $null
}

function Resolve-InstallRoot {
    $candidates = New-Object System.Collections.Generic.List[string]

    function Add-Candidate([string]$Path) {
        if ([string]::IsNullOrWhiteSpace($Path)) { return }
        try { $full = [IO.Path]::GetFullPath($Path).TrimEnd('\') } catch { return }
        $alreadyExists = $false
        foreach ($candidate in $candidates) {
            if ($candidate.Equals($full, [StringComparison]::OrdinalIgnoreCase)) {
                $alreadyExists = $true
                break
            }
        }
        if ((Test-InstallRoot $full) -and -not $alreadyExists) {
            $candidates.Add($full)
        }
    }

    Add-Candidate $InstallRoot
    Add-Candidate $env:DSH_TAVERN_HOME
    Add-Candidate (Read-ConfiguredRoot)

    # 显式参数、环境变量或已保存配置中只要已有有效根目录，就不再扫描磁盘。
    # 否则在缺少 C/D/E/F 中某个盘符的机器上，Join-Path 可能在候选目录校验前直接终止。
    if ($candidates.Count -gt 0) {
        $resolvedRoot = [IO.Path]::GetFullPath($candidates[0]).TrimEnd('\')
        Save-Config $resolvedRoot
        return $resolvedRoot
    }

    $cursor = $PackageRoot
    for ($i = 0; $i -lt 6 -and $cursor; $i++) {
        Add-Candidate $cursor
        $parent = Split-Path -Parent $cursor
        if (-not $parent -or $parent -eq $cursor) { break }
        $cursor = $parent
    }

    foreach ($name in @('DSH-Tavern', 'dsh-tavern', 'TEST-DSH-Tavern')) {
        Add-Candidate (Join-Path $env:USERPROFILE "Desktop\$name")
        Add-Candidate (Join-Path $env:USERPROFILE "Downloads\$name")
        Add-Candidate (Join-Path $env:USERPROFILE "Documents\$name")
        # 只枚举系统当前实际存在的逻辑盘，并用 Path.Combine 拼路径，避免不存在的盘符触发终止错误。
        foreach ($drive in [IO.Directory]::GetLogicalDrives()) {
            Add-Candidate ([IO.Path]::Combine($drive, $name))
        }
    }

    if ($candidates.Count -gt 0) {
        $root = $candidates[0]
    } else {
        $root = Select-RootByDialog
    }

    if (-not (Test-InstallRoot $root)) {
        throw '没有找到有效的 DSH-Tavern 安装根目录。该目录应包含 apps\dsh-tavern\tavern-plugin\package.json。'
    }

    $root = [IO.Path]::GetFullPath($root).TrimEnd('\')
    Save-Config $root
    return $root
}

function Get-Manifest {
    if (-not (Test-Path -LiteralPath $ManifestPath)) {
        throw "缺少 manifest.json：$ManifestPath"
    }
    $manifest = Get-Content -Raw -LiteralPath $ManifestPath -Encoding UTF8 | ConvertFrom-Json
    if (-not $manifest.files -or @($manifest.files).Count -eq 0) {
        throw 'manifest.json 中没有文件清单，安装包可能已损坏。'
    }
    return $manifest
}

function ConvertTo-SafeRelativePath([string]$RelativePath) {
    $normalized = $RelativePath.Replace('\', '/').TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($normalized)) { throw '清单中存在空路径。' }
    if ($normalized -match '(^|/)\.\.(/|$)') { throw "清单路径包含越界片段：$RelativePath" }
    return $normalized
}

function Get-TargetFile([string]$Root, [string]$RelativePath) {
    $safe = ConvertTo-SafeRelativePath $RelativePath
    $full = [IO.Path]::GetFullPath((Join-Path $Root ($safe.Replace('/', '\'))))
    $rootPrefix = [IO.Path]::GetFullPath($Root).TrimEnd('\') + '\'
    if (-not $full.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
        throw "目标路径越界：$RelativePath"
    }
    return $full
}

function Test-ThemeDirectory([string]$Directory) {
    if (-not $Directory) { return $false }
    $packageFile = Join-Path $Directory 'package.json'
    $clientFile = Join-Path $Directory 'lib\client.js'
    if (-not ((Test-Path -LiteralPath $packageFile -PathType Leaf) -and (Test-Path -LiteralPath $clientFile -PathType Leaf))) {
        return $false
    }
    try {
        $pkg = Get-Content -Raw -LiteralPath $packageFile -Encoding UTF8 | ConvertFrom-Json
        return $pkg.name -eq '@deepseek-ai/dsh-client-ui-theme'
    } catch {
        return $false
    }
}

function Get-RuntimeThemeDirectory([string]$Root) {
    # 隔离包常见于 <Root>\runtime；源码/全局 CLI 或 monorepo 安装可能把依赖提升到不同 node_modules。
    # DSH_TAVERN_THEME_DIR 留给桌面版/自定义目录显式覆盖；不做整盘递归扫描。
    $candidates = New-Object System.Collections.Generic.List[string]
    if ($env:DSH_TAVERN_THEME_DIR) { $candidates.Add($env:DSH_TAVERN_THEME_DIR) | Out-Null }
    $relativeParts = @('node_modules', '@deepseek-ai', 'dsh-client-ui-theme')
    $relative = [IO.Path]::Combine($relativeParts[0], $relativeParts[1], $relativeParts[2])
    $bases = @(
        $Root,
        (Join-Path $Root 'runtime'),
        (Join-Path $Root 'apps\dsh-tavern'),
        (Join-Path $Root 'apps\dsh-tavern\tavern-plugin')
    )
    foreach ($base in $bases) {
        if ($base) { $candidates.Add((Join-Path $base $relative)) | Out-Null }
    }

    foreach ($directory in $candidates) {
        if (Test-ThemeDirectory $directory) { return $directory }
    }
    return $null
}

function Get-ManagedFiles([string]$Root, $Manifest) {
    $seen = @{}
    $records = New-Object System.Collections.Generic.List[object]

    foreach ($file in @($Manifest.files)) {
        $path = ConvertTo-SafeRelativePath $file.path
        if (-not $seen.ContainsKey($path)) {
            $records.Add([pscustomobject]@{
                Path = $path
                Kind = 'overlay'
                ExpectedSha256 = $file.sha256
            }) | Out-Null
            $seen[$path] = $true
        }
    }

    $themeDirectory = Get-RuntimeThemeDirectory $Root
    if ($themeDirectory) {
        $themeClient = Join-Path $themeDirectory 'lib\client.js'
        $rootWithSep = $Root.TrimEnd('\') + '\'
        if ($themeClient.StartsWith($rootWithSep, [StringComparison]::OrdinalIgnoreCase)) {
            $themeRelative = $themeClient.Substring($rootWithSep.Length).Replace('\', '/')
            if (-not $seen.ContainsKey($themeRelative)) {
                $records.Add([pscustomobject]@{
                    Path = $themeRelative
                    Kind = 'runtime-patch'
                    ExpectedSha256 = $null
                }) | Out-Null
            }
        }
    }

    return $records
}

function Get-TargetId([string]$Root) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes($Root.ToLowerInvariant())
        $hash = [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
        return $hash.Substring(0, 12)
    } finally {
        $sha.Dispose()
    }
}

function New-Backup([string]$Root, [string]$Reason, $Manifest) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $backupDirectory = Join-Path $BackupRoot (Join-Path (Get-TargetId $Root) $stamp)
    $filesDirectory = Join-Path $backupDirectory 'files'
    New-Item -ItemType Directory -Force -Path $filesDirectory | Out-Null

    $items = New-Object System.Collections.Generic.List[object]
    foreach ($managed in Get-ManagedFiles $Root $Manifest) {
        $target = Get-TargetFile $Root $managed.Path
        $existed = Test-Path -LiteralPath $target -PathType Leaf
        $item = [ordered]@{
            path = $managed.Path
            kind = $managed.Kind
            existed = $existed
            size = $null
            sha256 = $null
            backupFile = $null
        }

        if ($existed) {
            $fileInfo = Get-Item -LiteralPath $target
            $item.size = $fileInfo.Length
            $item.sha256 = Get-Sha256 $target
            $backupRelative = "files/$($managed.Path)"
            $destination = Join-Path $backupDirectory ($backupRelative.Replace('/', '\'))
            $parent = Split-Path -Parent $destination
            New-Item -ItemType Directory -Force -Path $parent | Out-Null
            Copy-Item -LiteralPath $target -Destination $destination -Force
            $item.backupFile = $backupRelative
        }

        $items.Add([pscustomobject]$item) | Out-Null
    }

    $metadata = [ordered]@{
        id = $stamp
        createdAt = (Get-Date).ToString('o')
        reason = $Reason
        targetRoot = $Root
        packageGeneratedAt = $Manifest.generatedAt
        fileCount = $items.Count
        files = $items
    }

    $metadata | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $backupDirectory 'backup.json') -Encoding UTF8
    Set-Content -LiteralPath (Join-Path $backupDirectory 'target-root.txt') -Value $Root -Encoding UTF8
    return [pscustomobject]@{ Directory = $backupDirectory; Metadata = $metadata }
}

function Get-Backups([string]$Root) {
    if (-not (Test-Path -LiteralPath $BackupRoot)) { return @() }

    $result = New-Object System.Collections.Generic.List[object]
    foreach ($targetDirectory in Get-ChildItem -LiteralPath $BackupRoot -Directory -ErrorAction SilentlyContinue) {
        foreach ($directory in Get-ChildItem -LiteralPath $targetDirectory.FullName -Directory -ErrorAction SilentlyContinue) {
            $metadataPath = Join-Path $directory.FullName 'backup.json'
            if (-not (Test-Path -LiteralPath $metadataPath -PathType Leaf)) { continue }
            try {
                $metadata = Get-Content -Raw -LiteralPath $metadataPath -Encoding UTF8 | ConvertFrom-Json
                if ($metadata.targetRoot -and ([string]$metadata.targetRoot).TrimEnd('\').Equals($Root, [StringComparison]::OrdinalIgnoreCase)) {
                    $result.Add([pscustomobject]@{
                        Directory = $directory.FullName
                        Metadata = $metadata
                    }) | Out-Null
                }
            } catch {}
        }
    }

    return @($result | Sort-Object { $_.Metadata.createdAt } -Descending)
}

function Confirm-Continue([string]$Message, [switch]$AssumeYes) {
    if ($AssumeYes -or $Force) { return $true }
    if ($NonInteractive) { throw '当前为非交互模式，必须提供 -Force 才能继续。' }

    Write-Host ''
    $answer = Read-Host "$Message 输入 Y 后回车继续，其他输入取消"
    return ($answer -eq 'Y' -or $answer -eq 'y')
}

function Test-OverlaySource($Manifest) {
    foreach ($file in @($Manifest.files)) {
        $source = Join-Path $OverlayRoot ($file.path.Replace('/', '\'))
        if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
            throw "安装包缺少文件：$($file.path)"
        }
        if ($file.sha256 -and (Get-OverlayFingerprint $source) -ne [string]$file.sha256) {
            throw "安装包文件校验失败：$($file.path)"
        }
    }
}

function Test-InstalledOverlay([string]$Root, $Manifest) {
    $failed = New-Object System.Collections.Generic.List[string]
    foreach ($file in @($Manifest.files)) {
        $target = Get-TargetFile $Root $file.path
        if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
            $failed.Add("缺少 $($file.path)") | Out-Null
        } elseif ($file.sha256 -and (Get-OverlayFingerprint $target) -ne [string]$file.sha256) {
            $failed.Add("哈希不一致 $($file.path)") | Out-Null
        }
    }
    return $failed
}

function Find-Node([string]$Root) {
    $candidates = @(
        (Join-Path $Root 'tools\node\node.exe'),
        (Join-Path $Root 'runtime\node.exe'),
        (Join-Path $Root 'bin\node.exe')
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    }
    $command = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    return $null
}

function Invoke-SystemAppearancePatch([string]$Root) {
    $themeDirectory = Get-RuntimeThemeDirectory $Root
    if (-not $themeDirectory) {
        Write-Warn2 '未找到标准位置的系统外观主题包，跳过宿主文案补丁；不影响工作台主要功能。'
        return
    }

    $patchFile = Join-Path $Root 'apps\dsh-tavern\bin\system-appearance-title-patch.mjs'
    if (-not (Test-Path -LiteralPath $patchFile -PathType Leaf)) {
        Write-Warn2 '未找到系统外观补丁脚本，跳过。'
        return
    }

    $node = Find-Node $Root
    if (-not $node) {
        Write-Warn2 '未找到 Node.js，跳过系统外观文案补丁；工作台文件已安装。'
        return
    }

    try {
        & $node $patchFile $themeDirectory
        if ($LASTEXITCODE -ne 0) {
            Write-Warn2 '系统外观补丁返回非零状态，可稍后按技术手册手动处理。'
        }
    } catch {
        Write-Warn2 "系统外观补丁未能执行：$($_.Exception.Message)"
    }
}

function Assert-NoRunningTavern([string]$Root) {
    $running = @()
    try {
        $query = "SELECT ProcessId, Name, ExecutablePath, CommandLine FROM Win32_Process WHERE Name = 'node.exe' OR Name LIKE '%tavern%' OR Name LIKE '%dsh%'"
        $prefix = $Root.TrimEnd('\') + '\'
        foreach ($process in Get-CimInstance -Query $query -ErrorAction Stop) {
            $underRoot = $process.ExecutablePath -and $process.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)
            $commandReferencesRoot = $process.CommandLine -and $process.CommandLine.IndexOf($Root, [StringComparison]::OrdinalIgnoreCase) -ge 0
            if ($underRoot -or $commandReferencesRoot) { $running += $process }
        }
    } catch {}

    if ($running.Count -gt 0) {
        Write-Warn2 '检测到 Tavern 相关进程可能仍在运行。覆盖文件前建议先完全退出 Tavern。'
        $running | Select-Object -First 5 | ForEach-Object {
            Write-Host ("  - PID {0}: {1}" -f $_.ProcessId, $_.Name) -ForegroundColor DarkYellow
        }
        if (-not $Force) {
            if ($NonInteractive) { throw '检测到 Tavern 可能正在运行；请退出后重试，或使用 -Force 跳过检查。' }
            $answer = Read-Host '确认已经退出仍要继续，请输入 YES'
            if ($answer -ne 'YES') { throw '已取消安装。' }
        }
    }
}

function Invoke-BackupAction([string]$Root, $Manifest) {
    Write-Step '只备份本次补丁涉及的文件'
    $backup = New-Backup -Root $Root -Reason 'manual' -Manifest $Manifest
    Write-Ok "备份完成：$($backup.Directory)"
    Write-Host '该备份不包含人物卡、聊天记录、API Key、日志或完整运行时。'
}

function Invoke-InstallAction([string]$Root, $Manifest) {
    Assert-NoRunningTavern $Root
    if (-not (Confirm-Continue "将把工作台改造文件安装到：$Root`n安装前会自动创建一次备份。")) {
        throw '已取消安装，尚未复制文件。'
    }

    Write-Step '校验安装包文件'
    Test-OverlaySource $Manifest
    Write-Ok '安装包完整性校验通过。'

    Write-Step '安装前自动备份当前文件'
    $backup = New-Backup -Root $Root -Reason 'pre-install' -Manifest $Manifest
    Write-Ok "原文件备份位置：$($backup.Directory)"

    Write-Step '复制覆盖文件（不会删除额外文件）'
    & robocopy $OverlayRoot $Root /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Host
    $robocopyCode = $LASTEXITCODE
    if ($robocopyCode -ge 8) {
        throw "文件复制失败（robocopy 代码 $robocopyCode）。可运行「一键恢复备份」还原，备份位置：$($backup.Directory)"
    }

    Write-Step '校验安装结果'
    $failed = @(Test-InstalledOverlay $Root $Manifest)
    if ($failed.Count -gt 0) {
        $failed | Select-Object -First 20 | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
        throw "安装后校验未通过。请运行「一键恢复备份」还原：$($backup.Directory)"
    }
    Write-Ok "已安装并校验 $($Manifest.fileCount) 个覆盖文件。"

    Write-Step '应用系统外观文案补丁'
    Invoke-SystemAppearancePatch $Root

    $record = [ordered]@{
        installedAt = (Get-Date).ToString('o')
        targetRoot = $Root
        backupDirectory = $backup.Directory
        packageGeneratedAt = $Manifest.generatedAt
        fileCount = $Manifest.fileCount
    }
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $DataRoot 'last-install.json') -Encoding UTF8

    Write-Host ''
    Write-Ok '安装完成。请启动 Tavern，并在浏览器按 Ctrl + F5 硬刷新。'
    Write-Host "如遇问题，双击「一键恢复备份.bat」；本次备份：$($backup.Directory)"
}

function Select-Backup([string]$Root) {
    $backups = @(Get-Backups $Root)
    if ($backups.Count -eq 0) {
        throw '没有找到可恢复的备份。备份保存在 %LOCALAPPDATA%\DSH-Tavern-UX-Improve\backups。'
    }

    if ($BackupId) {
        $selected = $backups | Where-Object { $_.Metadata.id -eq $BackupId -or $_.Directory -like "*$BackupId*" } | Select-Object -First 1
        if (-not $selected) { throw "没有找到备份：$BackupId" }
        return $selected
    }

    if ($NonInteractive) { return $backups[0] }

    Write-Host ''
    for ($i = 0; $i -lt $backups.Count; $i++) {
        $meta = $backups[$i].Metadata
        Write-Host ("{0}. {1}  原因：{2}  文件记录：{3}" -f ($i + 1), $meta.createdAt, $meta.reason, $meta.fileCount)
    }
    $answer = Read-Host "输入要恢复的编号（直接回车恢复最近一次：$($backups[0].Metadata.id)）"
    if ([string]::IsNullOrWhiteSpace($answer)) { return $backups[0] }

    $index = 0
    if (-not [int]::TryParse($answer, [ref]$index) -or $index -lt 1 -or $index -gt $backups.Count) {
        throw '备份编号无效。'
    }
    return $backups[$index - 1]
}

function Invoke-RollbackAction([string]$Root, $Manifest) {
    $selected = Select-Backup $Root
    $meta = $selected.Metadata

    if (-not (Confirm-Continue "将从备份恢复：$($meta.createdAt)（原因：$($meta.reason)）。`n恢复前会再备份一次当前状态。")) {
        throw '已取消回滚。'
    }

    Write-Step '回滚前安全备份当前状态'
    $safety = New-Backup -Root $Root -Reason 'before-rollback' -Manifest $Manifest
    Write-Ok "当前状态已保存到：$($safety.Directory)"

    Write-Step "恢复备份：$($selected.Directory)"
    foreach ($item in @($meta.files)) {
        $target = Get-TargetFile $Root $item.path
        if ($item.existed) {
            $source = Join-Path $selected.Directory ($item.backupFile.Replace('/', '\'))
            if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
                throw "备份内容缺失：$($item.backupFile)"
            }
            $parent = Split-Path -Parent $target
            New-Item -ItemType Directory -Force -Path $parent | Out-Null
            Copy-Item -LiteralPath $source -Destination $target -Force
        } elseif (Test-Path -LiteralPath $target -PathType Leaf) {
            # 回滚前安全备份已经复制当前文件；这里移除补丁新增文件，避免残留。
            Remove-Item -LiteralPath $target -Force
        }
    }

    Write-Step '校验恢复结果'
    foreach ($item in @($meta.files)) {
        $target = Get-TargetFile $Root $item.path
        if ($item.existed) {
            if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
                throw "恢复后缺少文件：$($item.path)"
            }
            if ($item.sha256 -and (Get-Sha256 $target) -ne [string]$item.sha256) {
                throw "恢复后哈希不一致：$($item.path)"
            }
        } elseif (Test-Path -LiteralPath $target -PathType Leaf) {
            throw "应移除的新增文件仍存在：$($item.path)"
        }
    }

    $record = [ordered]@{
        rolledBackAt = (Get-Date).ToString('o')
        targetRoot = $Root
        restoredBackup = $selected.Directory
        safetyBackup = $safety.Directory
    }
    $record | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $DataRoot 'last-rollback.json') -Encoding UTF8

    Write-Ok '恢复完成。请启动 Tavern，并按 Ctrl + F5 硬刷新。'
    Write-Host "如果恢复后又想撤销本次回滚，可使用回滚前备份：$($safety.Directory)"
}

try {
    New-Item -ItemType Directory -Force -Path $DataRoot | Out-Null
    $manifest = Get-Manifest
    $root = Resolve-InstallRoot
    Write-Host "DSH-Tavern 目录：$root" -ForegroundColor DarkCyan

    switch ($Action) {
        'Backup' { Invoke-BackupAction -Root $root -Manifest $manifest }
        'Install' { Invoke-InstallAction -Root $root -Manifest $manifest }
        'Rollback' { Invoke-RollbackAction -Root $root -Manifest $manifest }
    }
    exit 0
} catch {
    Write-Host ''
    Write-Host "操作未完成：$($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
