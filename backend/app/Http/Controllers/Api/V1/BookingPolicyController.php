<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\BookingPolicyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BookingPolicyController extends Controller
{
    public function __construct(
        private readonly BookingPolicyService $policyService
    ) {}

    public function show(): JsonResponse
    {
        return response()->json([
            'data' => $this->policyService->getPolicy(),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'timezone' => ['sometimes', 'string', Rule::in(timezone_identifiers_list())],
            'open_time' => ['sometimes', 'date_format:H:i'],
            'close_time' => ['sometimes', 'date_format:H:i'],
            'pending_holds_slot' => ['sometimes', 'boolean'],
            'allow_overnight' => ['sometimes', 'boolean'],
            'min_duration_minutes' => ['sometimes', 'integer', 'min:15', 'max:240'],
            'max_duration_minutes' => ['sometimes', 'integer', 'min:30', 'max:1440'],
        ]);

        $current = $this->policyService->getPolicy();
        $effectiveOpen = $validated['open_time'] ?? $current['open_time'];
        $effectiveClose = $validated['close_time'] ?? $current['close_time'];

        if ($effectiveClose <= $effectiveOpen) {
            throw ValidationException::withMessages([
                'close_time' => ['Jam tutup operasional harus lebih akhir daripada jam buka operasional.'],
            ]);
        }

        $policy = $this->policyService->updatePolicy($validated, $request->user()?->id);

        return response()->json([
            'data' => $policy,
            'meta' => [
                'message' => 'Kebijakan pemesanan ruangan berhasil diperbarui.',
            ],
        ]);
    }
}