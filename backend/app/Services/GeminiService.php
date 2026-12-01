<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiService
{
    private ?string $apiKey;
    private string $model;

    public function __construct()
    {
        $this->apiKey = config('services.gemini.api_key');
        $this->model = (string) (config('services.gemini.model') ?: 'gemini-2.5-flash');
    }

    public function isConfigured(): bool
    {
        return ! empty($this->apiKey);
    }

    /**
     * Kirim prompt teks ke Gemini dan kembalikan teks balasan.
     */
    public function generateText(string $systemInstruction, string $userPrompt, bool $expectJson = false): ?string
    {
        if (! $this->isConfigured()) {
            return null;
        }

        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$this->model}:generateContent?key={$this->apiKey}";

        $generationConfig = [
            'temperature' => 0.2,
            'maxOutputTokens' => 800,
        ];

        if ($expectJson) {
            $generationConfig['responseMimeType'] = 'application/json';
        }

        try {
            $response = Http::timeout(15)
                ->acceptJson()
                ->post($url, [
                    'systemInstruction' => [
                        'parts' => [
                            ['text' => $systemInstruction],
                        ],
                    ],
                    'contents' => [
                        [
                            'role' => 'user',
                            'parts' => [
                                ['text' => $userPrompt],
                            ],
                        ],
                    ],
                    'generationConfig' => $generationConfig,
                ]);

            if (! $response->successful()) {
                Log::warning('Gemini API request failed', ['status' => $response->status()]);
                return null;
            }

            $text = $response->json('candidates.0.content.parts.0.text');
            return is_string($text) ? trim($text) : null;
        } catch (\Throwable $e) {
            Log::error('Gemini API exception', ['message' => $e->getMessage()]);
            return null;
        }
    }

    /**
     * Ekstrak kalimat pencarian bahasa alami menjadi kriteria JSON terstruktur.
     */
    public function parseRoomSearchQuery(string $naturalQuery, array $availableFacilities, string $currentCampusTime): array
    {
        $facilityList = implode(', ', $availableFacilities);

        $systemInstruction = <<<SYS
You are a strict parameter extractor for a campus room booking system.
Extract search criteria from the user's natural language request into a valid JSON object with these exact keys:
- "activity_type": string or null (e.g., "meeting", "seminar", "practicum", "lecture")
- "attendees": integer or null (minimum 1)
- "start_at": ISO-8601 datetime string with timezone offset (+08:00 for Asia/Makassar) or null
- "end_at": ISO-8601 datetime string with timezone offset (+08:00 for Asia/Makassar) or null
- "facilities": array of strings matched ONLY from this allowed list: [{$facilityList}]

Current campus reference time (Asia/Makassar, UTC+8): {$currentCampusTime}.
If duration is not specified when a start time is given, assume 2 hours.
Do not invent facilities outside the allowed list. Return ONLY valid JSON.
SYS;

        $rawJson = $this->generateText($systemInstruction, $naturalQuery, true);

        if ($rawJson !== null) {
            $cleanJson = preg_replace('/^```json\s*|\s*```$/i', '', $rawJson);
            $decoded = json_decode((string) $cleanJson, true);

            if (is_array($decoded)) {
                return [
                    'activity_type' => isset($decoded['activity_type']) && is_string($decoded['activity_type'])
                        ? mb_substr(trim($decoded['activity_type']), 0, 80)
                        : null,
                    'attendees' => isset($decoded['attendees']) && is_numeric($decoded['attendees']) && (int) $decoded['attendees'] > 0
                        ? (int) $decoded['attendees']
                        : null,
                    'start_at' => isset($decoded['start_at']) && is_string($decoded['start_at']) ? $decoded['start_at'] : null,
                    'end_at' => isset($decoded['end_at']) && is_string($decoded['end_at']) ? $decoded['end_at'] : null,
                    'facilities' => isset($decoded['facilities']) && is_array($decoded['facilities'])
                        ? array_values(array_intersect($decoded['facilities'], $availableFacilities))
                        : [],
                    'parser_source' => 'gemini',
                ];
            }
        }

        // Fallback parser deterministik bila GEMINI_API_KEY belum diisi
        $attendees = null;
        if (preg_match('/(\d+)\s*(orang|peserta|people|person|mahasiswa)/i', $naturalQuery, $m)) {
            $attendees = (int) $m[1];
        }

        $matchedFacilities = [];
        foreach ($availableFacilities as $fac) {
            if (stripos($naturalQuery, $fac) !== false) {
                $matchedFacilities[] = $fac;
            }
        }

        return [
            'activity_type' => null,
            'attendees' => $attendees,
            'start_at' => null,
            'end_at' => null,
            'facilities' => $matchedFacilities,
            'parser_source' => 'deterministic_fallback',
        ];
    }
}