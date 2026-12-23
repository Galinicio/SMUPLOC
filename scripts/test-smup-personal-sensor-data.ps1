$ErrorActionPreference = 'Stop'
$baseUrl = 'https://smupweb.com.br/smupweb'
$securePassword = $null
$bstr = [IntPtr]::Zero
$plainPassword = $null
$token = $null

try {
    Write-Host 'Teste de leitura pessoal SMUP (somente leitura)' -ForegroundColor Cyan
    $username = Read-Host 'Usuario institucional SMUP'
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
    if ($login.success -ne $true -or [string]::IsNullOrWhiteSpace([string]$token)) {
        throw 'A API nao confirmou o login ou nao retornou uma sessao.'
    }
    Write-Host 'LOGIN: ACEITO' -ForegroundColor Green

    Write-Host '2/3 - Consultando objetos autorizados...' -ForegroundColor Yellow
    $headers = @{ Authorization = "Bearer $token" }
    $objects = Invoke-RestMethod -Method Post -Uri "$baseUrl/app/object/getObjs" -ContentType 'application/json' -Headers $headers -Body '{}'
    if ($objects.success -ne $true -or $null -eq $objects.data) {
        throw 'A API nao confirmou a consulta da lista de objetos.'
    }

    $objectList = @($objects.data)
    if ($objects.data -isnot [System.Array] -and $objects.data -isnot [System.Collections.IList]) {
        throw 'A lista de objetos veio em formato inesperado; nenhum conteudo foi exibido.'
    }

    $count = $objectList.Count
    Write-Host "OBJETOS RETORNADOS: $count"
    if ($count -eq 0) {
        Write-Host 'Nenhum objeto foi retornado para esta conta. Nao ha ID_OBJ para testar.'
        return
    }

    $selectedObject = $null
    if ($count -eq 1) {
        $selectedObject = $objectList[0]
    } else {
        Write-Host 'A conta retornou mais de um objeto.'
        $requestedId = Read-Host 'Digite o ID_OBJ do equipamento que deseja testar'
        $selectedObject = $objectList | Where-Object { [string]$_.ID_OBJ -eq $requestedId } | Select-Object -First 1
        if ($null -eq $selectedObject) {
            throw 'O ID_OBJ informado nao pertence a lista retornada para esta conta.'
        }
    }

    $objectId = 0
    if (-not [int]::TryParse([string]$selectedObject.ID_OBJ, [ref]$objectId) -or $objectId -le 0) {
        throw 'O objeto retornado nao possui um ID_OBJ numerico valido.'
    }

    Write-Host '3/3 - Consultando dados atuais do objeto (getObjData)...' -ForegroundColor Yellow
    $body = @{ ID_OBJ = $objectId } | ConvertTo-Json -Compress
    $result = Invoke-RestMethod -Method Post -Uri "$baseUrl/app/object/getObjData" -ContentType 'application/json' -Headers $headers -Body $body
    if ($result.success -ne $true) {
        throw 'A API nao confirmou a consulta de dados atuais.'
    }

    $data = $result.data
    $sensors = $null
    if ($data -is [System.Array] -or $data -is [System.Collections.IList]) {
        $sensors = @($data)
    } elseif ($null -ne $data) {
        $fieldNames = @()
        if ($data -is [System.Collections.IDictionary]) {
            $fieldNames = @($data.Keys)
        } else {
            $fieldNames = @($data.PSObject.Properties.Name)
        }

        foreach ($key in @('sensors', 'SENSORS', 'items', 'ITEMS', 'data', 'DATA')) {
            if ($fieldNames -contains $key) {
                if ($data -is [System.Collections.IDictionary]) {
                    $candidate = $data[$key]
                } else {
                    $candidate = $data.$key
                }
                if ($candidate -is [System.Array] -or $candidate -is [System.Collections.IList]) {
                    $sensors = @($candidate)
                    break
                }
            }
        }

        if ($null -eq $sensors -and (($fieldNames -contains 'current') -or ($fieldNames -contains 'description'))) {
            $sensors = @($data)
        }
    }

    if ($null -eq $sensors) {
        Write-Host 'CONSULTA: ACEITA, MAS FORMATO DOS SENSORES AINDA PRECISA SER MAPEADO' -ForegroundColor Yellow
        $envelopeKeys = @($result.PSObject.Properties.Name | Where-Object {
            [string]$_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and [string]$_ -notmatch '(?i)password|token|cpf|phone|email|user'
        })
        Write-Host ('Campos da resposta (nomes apenas): ' + ($envelopeKeys -join ', '))

        if ($null -eq $data) {
            Write-Host 'DATA: nulo'
        } elseif ($data -is [System.Array] -or $data -is [System.Collections.IList]) {
            Write-Host "DATA: lista com $(@($data).Count) item(ns)"
        } else {
            $dataKeys = @()
            if ($data -is [System.Collections.IDictionary]) {
                $dataKeys = @($data.Keys)
            } else {
                $dataKeys = @($data.PSObject.Properties.Name)
            }
            $safeKeys = @($dataKeys | Where-Object {
                [string]$_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and [string]$_ -notmatch '(?i)password|token|cpf|phone|email|user'
            })
            Write-Host ('Campos de DATA (nomes apenas): ' + ($safeKeys -join ', '))
            Write-Host ('Quantidade de propriedades em DATA: ' + $dataKeys.Count)
            Write-Host ('Tipo de DATA: ' + $data.GetType().FullName)

            $propertyIndex = 0
            foreach ($property in $data.PSObject.Properties) {
                $propertyIndex++
                $key = [string]$property.Name
                $keyIsSafe = ($key -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and $key -notmatch '(?i)password|token|cpf|phone|email|user')
                if ($keyIsSafe) {
                    $keyLabel = $key
                } else {
                    $keyLabel = "<nome oculto; comprimento $($key.Length)>"
                }
                $child = $property.Value
                if ($null -eq $child) {
                    Write-Host "  PROPRIEDADE $propertyIndex ($keyLabel): nulo"
                } elseif ($child -is [System.Array] -or $child -is [System.Collections.IList]) {
                    Write-Host "  PROPRIEDADE $propertyIndex ($keyLabel): lista com $(@($child).Count) item(ns)"
                    if (@($child).Count -gt 0 -and $null -ne $child[0] -and $child[0] -isnot [string]) {
                        $firstKeys = @($child[0].PSObject.Properties.Name | Where-Object {
                            [string]$_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and [string]$_ -notmatch '(?i)password|token|cpf|phone|email|user'
                        })
                        Write-Host ('    Campos do primeiro item (nomes seguros): ' + ($firstKeys -join ', '))
                    }
                } elseif ($child -is [string] -or $child.GetType().IsPrimitive -or $child -is [decimal]) {
                    Write-Host "  PROPRIEDADE $propertyIndex ($keyLabel): valor simples (conteudo oculto)"
                } else {
                    $nestedProperties = @($child.PSObject.Properties)
                    $nestedKeys = @($nestedProperties | ForEach-Object { [string]$_.Name })
                    $nestedSafe = @($nestedKeys | Where-Object {
                        [string]$_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and [string]$_ -notmatch '(?i)password|token|cpf|phone|email|user'
                    })
                    Write-Host "  PROPRIEDADE $propertyIndex ($keyLabel): $($child.GetType().FullName); propriedades internas: $($nestedProperties.Count)"
                    Write-Host ('    Campos internos (nomes seguros): ' + ($nestedSafe -join ', '))
                    $nestedIndex = 0
                    foreach ($nestedProperty in $nestedProperties) {
                        $nestedIndex++
                        $nestedName = [string]$nestedProperty.Name
                        $nestedNameSafe = ($nestedName -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and $nestedName -notmatch '(?i)password|token|cpf|phone|email|user')
                        if ($nestedNameSafe) { $nestedLabel = $nestedName }
                        else { $nestedLabel = "<nome oculto; comprimento $($nestedName.Length)>" }
                        $nestedValue = $nestedProperty.Value
                        if ($null -eq $nestedValue) {
                            Write-Host "    INTERNO $nestedIndex ($nestedLabel): nulo"
                        } elseif ($nestedValue -is [System.Array] -or $nestedValue -is [System.Collections.IList]) {
                            Write-Host "    INTERNO $nestedIndex ($nestedLabel): lista com $(@($nestedValue).Count) item(ns)"
                        } elseif ($nestedValue -is [string] -or $nestedValue.GetType().IsPrimitive -or $nestedValue -is [decimal]) {
                            Write-Host "    INTERNO $nestedIndex ($nestedLabel): valor simples (conteudo oculto)"
                        } else {
                            $deepKeys = @($nestedValue.PSObject.Properties.Name | Where-Object {
                                [string]$_ -match '^[A-Za-z_][A-Za-z0-9_]{0,40}$' -and [string]$_ -notmatch '(?i)password|token|cpf|phone|email|user'
                            })
                            Write-Host "    INTERNO $nestedIndex ($nestedLabel): $($nestedValue.GetType().FullName); campos internos seguros: $($deepKeys -join ', ')"
                        }
                    }
                }
            }
        }
        Write-Host 'Nenhum valor de sensor, dado pessoal, senha ou token foi exibido.'
        return
    }

    $online = 0
    $withCurrent = 0
    foreach ($sensor in $sensors) {
        $isOnline = $false
        if ($null -ne $sensor.isOnline) {
            $isOnline = ([string]$sensor.isOnline -match '^(1|true|online)$')
        }
        if ($isOnline) { $online++ }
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
        Write-Host "TESTE NAO CONCLUIDO: HTTP $statusCode" -ForegroundColor Red
    } else {
        Write-Host ('TESTE NAO CONCLUIDO: ' + $_.Exception.Message) -ForegroundColor Red
    }
    Write-Host 'Nao compartilhe senha, token ou corpo integral da resposta.'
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
