$ErrorActionPreference = 'Stop'

Write-Host ""
Write-Host "SMUPLOC - teste isolado do login pessoal da SMUP" -ForegroundColor Cyan
Write-Host "A senha sera solicitada de forma oculta e nao sera salva em arquivo."
Write-Host ""

$username = Read-Host "Usuario institucional SMUP"
if ([string]::IsNullOrWhiteSpace($username)) {
    Write-Host "Usuario nao informado. Teste cancelado." -ForegroundColor Yellow
    exit 1
}

$securePassword = Read-Host "Senha institucional SMUP" -AsSecureString
if ($securePassword.Length -eq 0) {
    Write-Host "Senha nao informada. Teste cancelado." -ForegroundColor Yellow
    exit 1
}

$bstr = [IntPtr]::Zero
$plainPassword = $null
try {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

    $payload = @{
        USER_NAME_ACC = $username
        PASSWORD = $plainPassword
    } | ConvertTo-Json -Compress

    Write-Host ""
    Write-Host "Enviando requisicao HTTPS para o endpoint oficial..." -ForegroundColor DarkCyan

    $response = Invoke-RestMethod `
        -Uri "https://smupweb.com.br/smupweb/app/user/login" `
        -Method Post `
        -ContentType "application/json" `
        -Body $payload `
        -TimeoutSec 25

    $token = $null
    if ($null -ne $response.data) {
        $token = $response.data.TOKEN_SESSION
    }

    if ($response.success -eq $true -and $token -is [string] -and $token.Length -gt 0) {
        Write-Host "RESULTADO: LOGIN ACEITO" -ForegroundColor Green
        Write-Host "A API retornou sucesso e um TOKEN_SESSION." -ForegroundColor Green
        Write-Host "O token foi mantido apenas em memoria e NAO sera exibido nem salvo."
        Write-Host ""
        Write-Host "ATENCAO: isso confirma somente que o endpoint aceitou estas credenciais."
        Write-Host "Ainda nao comprova permissoes individuais nas consultas nem libera o SMUPLOC."
    }
    else {
        Write-Host "RESULTADO: LOGIN NAO CONFIRMADO" -ForegroundColor Yellow
        Write-Host "A resposta nao apresentou o formato de sucesso esperado (success + TOKEN_SESSION)."
        Write-Host "Nenhum conteudo sensivel da resposta sera exibido."
    }
}
catch {
    $status = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $status = [int]$_.Exception.Response.StatusCode
    }

    if ($status) {
        Write-Host "RESULTADO: REQUISICAO RECUSADA (HTTP $status)" -ForegroundColor Yellow
    }
    else {
        Write-Host "RESULTADO: NAO FOI POSSIVEL CONCLUIR A REQUISICAO." -ForegroundColor Red
        Write-Host "Verifique internet, DNS, certificado HTTPS ou bloqueio de rede."
    }
    Write-Host "Por seguranca, o corpo da resposta e detalhes internos foram omitidos."
}
finally {
    if ($bstr -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    $plainPassword = $null
    $payload = $null
    $token = $null
    $securePassword = $null
    $username = $null
    [GC]::Collect()
}
