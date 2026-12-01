$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:8000"
try {
    $null = Invoke-WebRequest -Uri "$baseUrl/api/v1/booking-policy" -Method GET -UseBasicParsing -TimeoutSec 3
} catch {
    $baseUrl = "http://127.0.0.1:8000"
}

Write-Host "Target Server: $baseUrl" -ForegroundColor Cyan

$originHeaders = @{
    Accept  = "application/json"
    Origin  = "http://localhost:5173"
    Referer = "http://localhost:5173/"
}

# 1. Ambil CSRF cookie Sanctum
$null = Invoke-WebRequest -Uri "$baseUrl/sanctum/csrf-cookie" -Method GET -SessionVariable webSession -Headers $originHeaders -UseBasicParsing
$xsrfCookie = $webSession.Cookies.GetCookies([Uri]$baseUrl) | Where-Object { $_.Name -eq "XSRF-TOKEN" } | Select-Object -First 1
if (-not $xsrfCookie) { throw "Gagal mendapatkan XSRF-TOKEN" }
$xsrfToken = [System.Uri]::UnescapeDataString($xsrfCookie.Value)

# 2. Login sebagai mahasiswa
$loginHeaders = $originHeaders.Clone()
$loginHeaders["X-XSRF-TOKEN"] = $xsrfToken
$loginHeaders["Content-Type"] = "application/json"

$loginBody = @{ email = "mahasiswa@student.undiksha.ac.id"; password = "User123!" } | ConvertTo-Json
$loginRes = Invoke-WebRequest -Uri "$baseUrl/api/v1/auth/login" -Method POST -WebSession $webSession -Headers $loginHeaders -Body $loginBody -UseBasicParsing
Write-Host "[OK] Login Mahasiswa berhasil (HTTP $($loginRes.StatusCode))" -ForegroundColor Green

# 3. Ambil XSRF-TOKEN terbaru & salin seluruh cookie sesi untuk worker paralel
$xsrfAfter = $webSession.Cookies.GetCookies([Uri]$baseUrl) | Where-Object { $_.Name -eq "XSRF-TOKEN" } | Select-Object -First 1
$xsrfFinal = [System.Uri]::UnescapeDataString($xsrfAfter.Value)
$cookiesData = @($webSession.Cookies.GetCookies([Uri]$baseUrl) | ForEach-Object {
    @{ Name = $_.Name; Value = $_.Value; Path = $_.Path; Domain = $_.Domain }
})

# 4. Ambil 1 room_id aktif
$roomsRes = Invoke-RestMethod -Uri "$baseUrl/api/v1/rooms" -Method GET -Headers @{ Accept = "application/json" }
$roomId = $roomsRes.data[0].id

$targetDate = (Get-Date).AddDays(18).ToString("yyyy-MM-dd")
$startAt = "${targetDate}T09:00:00+08:00"
$endAt   = "${targetDate}T11:00:00+08:00"

Write-Host "Mengirim 5 request paralel untuk Room ID=$roomId ($startAt s/d $endAt)..." -ForegroundColor Cyan

# 5. Eksekusi 5 worker paralel dengan WebRequestSession masing-masing
$jobs = 1..5 | ForEach-Object {
    Start-Job -ArgumentList $baseUrl, $cookiesData, $xsrfFinal, $roomId, $startAt, $endAt, $_ -ScriptBlock {
        param($url, $cookies, $xsrf, $rId, $sAt, $eAt, $idx)

        $ws = New-Object Microsoft.PowerShell.Commands.WebRequestSession
        foreach ($c in $cookies) {
            $cookieObj = New-Object System.Net.Cookie($c.Name, $c.Value, $c.Path, $c.Domain)
            $ws.Cookies.Add($cookieObj)
        }

        $headers = @{
            Accept         = "application/json"
            "Content-Type" = "application/json"
            Origin         = "http://localhost:5173"
            Referer        = "http://localhost:5173/"
            "X-XSRF-TOKEN" = $xsrf
        }
        $payload = @{
            room_id   = $rId
            start_at  = $sAt
            end_at    = $eAt
            attendees = 20
            purpose   = "Uji Concurrency Paralel #$idx"
            activity  = "Pengujian Sistem"
        } | ConvertTo-Json

        try {
            $resp = Invoke-WebRequest -Uri "$url/api/v1/bookings" -Method POST -WebSession $ws -Headers $headers -Body $payload -UseBasicParsing
            return [PSCustomObject]@{ Worker = $idx; Status = [int]$resp.StatusCode; Body = $resp.Content }
        } catch {
            $statusCode = 0
            $errBody = $_.Exception.Message
            if ($_.Exception.Response) {
                $statusCode = [int]$_.Exception.Response.StatusCode
                $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
                $errBody = $reader.ReadToEnd()
            }
            return [PSCustomObject]@{ Worker = $idx; Status = $statusCode; Body = $errBody }
        }
    }
}

$results = $jobs | Wait-Job | Receive-Job
$jobs | Remove-Job -Force

$results | Sort-Object Worker | ForEach-Object {
    $color = if ($_.Status -eq 201) { "Green" } elseif ($_.Status -eq 409) { "Yellow" } else { "Red" }
    Write-Host "  Worker #$($_.Worker) -> HTTP $($_.Status)" -ForegroundColor $color
}

$count201 = @($results | Where-Object { $_.Status -eq 201 }).Count
$count409 = @($results | Where-Object { $_.Status -eq 409 }).Count
$countErr = @($results | Where-Object { $_.Status -notin @(201, 409) }).Count

if ($count201 -eq 1 -and $count409 -eq 4 -and $countErr -eq 0) {
    Write-Host "[PASS] Anti-double-booking paralel terverifikasi (1x 201 Created, 4x 409 ROOM_UNAVAILABLE, 0x Error)." -ForegroundColor Green
} else {
    Write-Host "[FAIL] Hasil tidak sesuai ekspektasi: 201=$count201, 409=$count409, Lainnya=$countErr" -ForegroundColor Red
    $results | Where-Object { $_.Status -notin @(201, 409) } | ForEach-Object { Write-Host $_.Body -ForegroundColor Red }
    exit 1
}