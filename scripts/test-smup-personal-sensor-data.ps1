$ErrorActionPreference = 'Stop'
$baseUrl = 'https://smupweb.com.br/smupweb'
$securePassword = $null
$bstr = [IntPtr]::Zero
$plainPassword = $null
$token = $null

try {
    Write-Host 'Teste de leitura pessoal SMUP (somente leitura)' -ForegroundColor Cyan
    $username = Read-Host 'Usuário institucional SMUP'
    $securePassword = Read-Host 'Senha institucional SMUP' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

    Write-Host '1/3 - Autenticando...' -ForegroundColor Yellow
    $loginBody = @{
        USER_NAME_ACC = $username
        PASSWORD = $plainPassword
    } | ConvertTo-Json -Compress
    $login = Invoke-RestMethod -Method Post -Uri "$baseUrl/app/user/login" -ContentType 'application/json' -Body $loginBody
    $token = $login.data.TOKEN_SESSION
    if ($login.success -ne $true -or [string]::IsNullOrWhiteSpace($token)) {
        throw 'A API não confirmou o login ou não retornou uma sessão.'
    }
    Write-Host 'LOGIN: ACEITO' -ForegroundColor Green

    Write-Host '2/3 - Consultando objetos autorizados...' -ForegroundColor Yellow
    $headers = @{ Authorization = "Bearer $token" }
    $objects = Invoke-RestMethod -Method Post -Uri "$baseUrl/app/object/getObjs" -ContentType 'application/json' -Headers $headers -Body '{}'
    if ($objects.success -ne $true -or $objects.data -isnot [System.Array]) {
        throw 'A lista de objetos veio em formato inesperado; nenhum conteúdo foi exibido.'
    }
    $count = $objects.data.Count
    Write-Host "OBJETOS RETORNADOS: $count"
    if ($count -eq 0) {
        Write-Host 'Nenhum objeto foi retornado para esta conta. Não há ID_OBJ para testar.'
        exit 0
    }

    $selectedObject = $null
    if ($count -eq 1) {
        $selectedObject = $objects.data[0]
    } else {
        Write-Host 'A conta retornou mais de um objeto.'
        $requestedId = Read-Host 'Digite o ID_OBJ do equipamento que deseja testar'
        $selectedObject = $objects.data | Where-Object { [string]$_.ID_OBJ -eq $requestedId } | Select-Object -First 1
        if (-not $selectedObject) { throw 'O ID_OBJ informado não pertence à lista retornada para esta conta.' }
    }

    Write-Host '3/3 - Consultando dados atuais do objeto (getObjData)...' -ForegroundColor Yellow
    $body = @{ ID_OBJ = [int]$selectedObject.ID_OBJ } | ConvertTo-Json -Compress
    $result = Invoke-RestMethod -Method Post -Uri "$baseUrl/app/object/getObjData" -ContentType 'application/json' -Headers $headers -Body $body
    if ($result.success -ne $true) {
        throw 'A API não confirmou a consulta de dados atuais.'
    }

    $data = $result.data
    $sensors = $null
    if ($data -is [System.Array]) {
        $sensors = $data
    } elseif ($data -is [System.Collections.IDictionary] -or $data -is [pscustomobject]) {
        $fieldNames = @()
        if ($data -is [System.Collections.IDictionary]) { $fieldNames = @($data.Keys) }
        else { $fieldNames = @($data.PSObject.Properties.Name) }
        foreach ($key in @('sensors', 'SENSORS', 'items', 'ITEMS', 'data', 'DATA')) {
            if ($fieldNames -contains $key) {
                $candidate = if ($data -is [System.Collections.IDictionary]) { $data[$key] } else { $data.$key }
                if ($candidate -is [System.Array]) { $sensors = $candidate; break }
            }
        }
        if ($null -eq $sensors -and (($fieldNames -contains 'current') -or ($fieldNames -contains 'description'))) {
            $sensors = @($data)
        }
    }

    if ($null -eq $sensors) {
        Write-Host 'CONSULTA: ACEITA, MAS FORMATO DOS SENSORES AINDA PRECISA SER MAPEADO' -ForegroundColor Yellow
        if ($data -is [System.Collections.IDictionary]) {
            $safeKeys = @($data.Keys | Where-Object { $_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}
        exit 0
    }

    $online = 0
    $withCurrent = 0
    foreach ($sensor in $sensors) {
        if ($sensor.isOnline -eq $true -or [string]$sensor.isOnline -match '^(1|true|online)$') { $online++ }
        if ($null -ne $sensor.current -and [string]$sensor.current -ne '') { $withCurrent++ }
    }
    Write-Host 'CONSULTA: ACEITA' -ForegroundColor Green
    Write-Host "SENSORES RETORNADOS: $($sensors.Count)"
    Write-Host "SENSORES ONLINE: $online"
    Write-Host "SENSORES COM LEITURA ATUAL: $withCurrent"
    Write-Host 'Nenhum nome, valor de leitura, CPF, telefone, senha ou token foi exibido.'
    Write-Host 'Nenhum dado foi alterado.'
}
catch {
    $statusCode = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $statusCode = [int]$_.Exception.Response.StatusCode
    }
    if ($statusCode) {
        Write-Host "TESTE NÃO CONCLUÍDO: HTTP $statusCode" -ForegroundColor Red
    } else {
        Write-Host ('TESTE NÃO CONCLUÍDO: ' + $_.Exception.Message) -ForegroundColor Red
    }
    Write-Host 'Não compartilhe senha, token ou corpo integral da resposta.'
    exit 1
}
finally {
    if ($bstr -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    $plainPassword = $null
    $token = $null
    $securePassword = $null
    $username = $null
    $loginBody = $null
    $headers = $null
    $body = $null
}
 })
            Write-Host ('Campos de topo (nomes apenas): ' + ($safeKeys -join ', '))
        } elseif ($data -is [pscustomobject]) {
            $safeKeys = @($data.PSObject.Properties.Name | Where-Object { $_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}
        exit 0
    }

    $online = 0
    $withCurrent = 0
    foreach ($sensor in $sensors) {
        if ($sensor.isOnline -eq $true -or [string]$sensor.isOnline -match '^(1|true|online)$') { $online++ }
        if ($null -ne $sensor.current -and [string]$sensor.current -ne '') { $withCurrent++ }
    }
    Write-Host 'CONSULTA: ACEITA' -ForegroundColor Green
    Write-Host "SENSORES RETORNADOS: $($sensors.Count)"
    Write-Host "SENSORES ONLINE: $online"
    Write-Host "SENSORES COM LEITURA ATUAL: $withCurrent"
    Write-Host 'Nenhum nome, valor de leitura, CPF, telefone, senha ou token foi exibido.'
    Write-Host 'Nenhum dado foi alterado.'
}
catch {
    $statusCode = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $statusCode = [int]$_.Exception.Response.StatusCode
    }
    if ($statusCode) {
        Write-Host "TESTE NÃO CONCLUÍDO: HTTP $statusCode" -ForegroundColor Red
    } else {
        Write-Host ('TESTE NÃO CONCLUÍDO: ' + $_.Exception.Message) -ForegroundColor Red
    }
    Write-Host 'Não compartilhe senha, token ou corpo integral da resposta.'
    exit 1
}
finally {
    if ($bstr -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    $plainPassword = $null
    $token = $null
    $securePassword = $null
    $username = $null
    $loginBody = $null
    $headers = $null
    $body = $null
}
 })
            Write-Host ('Campos de topo (nomes apenas): ' + ($safeKeys -join ', '))
        } elseif ($null -eq $data) {
            Write-Host 'A API retornou data nulo.'
        } else {
            Write-Host ('Tipo de resposta: ' + $data.GetType().FullName)
        }
        exit 0
    }

    $online = 0
    $withCurrent = 0
    foreach ($sensor in $sensors) {
        if ($sensor.isOnline -eq $true -or [string]$sensor.isOnline -match '^(1|true|online)$') { $online++ }
        if ($null -ne $sensor.current -and [string]$sensor.current -ne '') { $withCurrent++ }
    }
    Write-Host 'CONSULTA: ACEITA' -ForegroundColor Green
    Write-Host "SENSORES RETORNADOS: $($sensors.Count)"
    Write-Host "SENSORES ONLINE: $online"
    Write-Host "SENSORES COM LEITURA ATUAL: $withCurrent"
    Write-Host 'Nenhum nome, valor de leitura, CPF, telefone, senha ou token foi exibido.'
    Write-Host 'Nenhum dado foi alterado.'
}
catch {
    $statusCode = $null
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
        $statusCode = [int]$_.Exception.Response.StatusCode
    }
    if ($statusCode) {
        Write-Host "TESTE NÃO CONCLUÍDO: HTTP $statusCode" -ForegroundColor Red
    } else {
        Write-Host ('TESTE NÃO CONCLUÍDO: ' + $_.Exception.Message) -ForegroundColor Red
    }
    Write-Host 'Não compartilhe senha, token ou corpo integral da resposta.'
    exit 1
}
finally {
    if ($bstr -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    $plainPassword = $null
    $token = $null
    $securePassword = $null
    $username = $null
    $loginBody = $null
    $headers = $null
    $body = $null
}
