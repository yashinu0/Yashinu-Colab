# copy-kubeconfig.ps1
# Copies the k3s kubeconfig from the Ubuntu VM to your Windows PC.
# Usage: .\copy-kubeconfig.ps1 -VMUser <username> -VMIP <ip>
# Example: .\copy-kubeconfig.ps1 -VMUser yashinu -VMIP 192.168.134.131

param(
    [Parameter(Mandatory=$true)]
    [string]$VMUser,

    [Parameter(Mandatory=$false)]
    [string]$VMIP = "192.168.134.131",

    [Parameter(Mandatory=$false)]
    [string]$DestPath = "$env:USERPROFILE\.kube\yashinu-config"
)

$ErrorActionPreference = "Stop"

Write-Host "`n📦 Copying k3s kubeconfig from $VMUser@$VMIP..." -ForegroundColor Cyan

# Create .kube directory if it doesn't exist
$kubeDir = Split-Path $DestPath -Parent
if (-not (Test-Path $kubeDir)) {
    New-Item -ItemType Directory -Path $kubeDir -Force | Out-Null
    Write-Host "   Created directory: $kubeDir"
}

# Copy kubeconfig via SCP
Write-Host "   Running: scp $VMUser@${VMIP}:/etc/rancher/k3s/k3s.yaml $DestPath"
scp "${VMUser}@${VMIP}:/etc/rancher/k3s/k3s.yaml" $DestPath

if (-not (Test-Path $DestPath)) {
    Write-Host "`n❌ SCP failed — kubeconfig not found at $DestPath" -ForegroundColor Red
    Write-Host "   Make sure SSH is enabled on the VM and k3s is installed." -ForegroundColor Yellow
    exit 1
}

# Replace 127.0.0.1 with the VM's actual IP in the kubeconfig
Write-Host "`n🔧 Patching kubeconfig: replacing 127.0.0.1 with $VMIP..."
$content = Get-Content $DestPath -Raw
$content = $content -replace "127\.0\.0\.1", $VMIP
$content = $content -replace "localhost", $VMIP
Set-Content -Path $DestPath -Value $content -NoNewline

Write-Host "`n✅ Kubeconfig saved to: $DestPath" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next steps:" -ForegroundColor Yellow
Write-Host "   1. Test connectivity:"
Write-Host "      kubectl --kubeconfig=$DestPath get nodes"
Write-Host ""
Write-Host "   2. Update your application-local.yml:"
Write-Host "      kubernetes:"
Write-Host "        kubeconfig: $($DestPath -replace '\\', '/')"
Write-Host "        namespace: yashinu"
Write-Host ""
