$ErrorActionPreference = 'Stop'

$baseUrl = "https://smupweb.com.br/smupweb"

Write-Host ""
Write-Host "SMUPLOC - teste de consulta pessoal (somente leitura)" -ForegroundColor Cyan
Write-Host "Este teste autentica e consulta apenas a lista de objetos."
Write-Host "Nenhum dado de objeto sera exibido, salvo a quantidade."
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
$loginPayload = $null
$token = $null
$headers = $null
$objectsResponse = $null
$loginResponse = $null

try {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    $loginPayload = @{ USER_NAME_ACC = $username; PASSWORD = $plainPassword } | ConvertTo-Json -Compress

    Write-Host "1/2 - Autenticando no endpoint oficial..." -ForegroundColor DarkCyan
    $loginResponse = Invoke-RestMethod -Uri "$baseUrl/app/user/login" -Method Post -ContentType "application/json" -Body $loginPayload -TimeoutSec 25

    if ($loginResponse.success -ne $true -or $null -eq $loginResponse.data -or $loginResponse.data.TOKEN_SESSION -isnot [string] -or [string]::IsNullOrWhiteSpace($loginResponse.data.TOKEN_SESSION)) {
        Write-Host "RESULTADO: LOGIN NAO CONFIRMADO." -ForegroundColor Yellow
        Write-Host "Formato inesperado. Nenhum conteudo da resposta sera exibido."
        exit 1
    }

    $token = $loginResponse.data.TOKEN_SESSION
    Write-Host "LOGIN: ACEITO" -ForegroundColor Green
    $headers = @{ Authorization = "Bearer $token" }

    Write-Host "2/2 - Consultando a lista de objetos (somente leitura)..." -ForegroundColor DarkCyan
    $objectsResponse = Invoke-RestMethod -Uri "$baseUrl/app/object/getObjs" -Method Post -Headers $headers -ContentType "application/json" -Body "{}" -TimeoutSec 25

    if ($objectsResponse.success -eq $false) {
        Write-Host "CONSULTA: API RETORNOU SUCESSO = FALSE" -ForegroundColor Yellow
        Write-Host "A consulta nao foi confirmada. Nenhum conteudo sera exibido."
    }
    elseif ($null -eq $objectsResponse.data) {
        Write-Host "CONSULTA: RESPOSTA RECEBIDA, MAS SEM CAMPO DATA." -ForegroundColor Yellow
        Write-Host "Formato inesperado; nenhum conteudo sera exibido."
    }
    elseif ($objectsResponse.data -is [System.Array]) {
        $objectCount = $objectsResponse.data.Count
        Write-Host "CONSULTA: RESPOSTA EM FORMATO DE LISTA" -ForegroundColor Green
        Write-Host "Quantidade de objetos retornados: $objectCount" -ForegroundColor Green
        if ($objectCount -eq 0) { Write-Host "A API nao retornou objetos para esta conta." }
    }
    else {
        Write-Host "CONSULTA: RESPOSTA RECEBIDA, MAS DATA NAO E UMA LISTA." -ForegroundColor Yellow
        Write-Host "Nao foi possivel contar os objetos com seguranca; nenhum conteudo sera exibido."
    }
}
catch {
    $status = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) { $status = [int]$_.Exception.Response.StatusCode }
    if ($status) {
        Write-Host "RESULTADO: CONSULTA RECUSADA OU FALHOU (HTTP $status)" -ForegroundColor Yellow
        Write-Host "O login pode ter sido aceito, mas a consulta nao foi confirmada."
    }
    else {
        Write-Host "RESULTADO: FALHA DE COMUNICACAO OU RESPOSTA INESPERADA." -ForegroundColor Red
        Write-Host "Detalhes internos e corpo da resposta foram omitidos."
    }
}
finally {
    if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    $plainPassword = $null
    $loginPayload = $null
    $token = $null
    $headers = $null
    $securePassword = $null
    $username = $null
    $loginResponse = $null
    $objectsResponse = $null
    [GC]::Collect()
}

Write-Host ""
Write-Host "Fim do teste. Nenhum objeto foi alterado."
