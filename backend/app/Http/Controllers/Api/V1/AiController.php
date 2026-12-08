<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Ai\RoomRecommendationRequest;
use App\Models\Facility;
use App\Services\BookingPolicyService;
use App\Services\RoomRecommendationService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class AiController extends Controller
{
    public function __construct(
        private readonly RoomRecommendationService $recommender,
        private readonly BookingPolicyService $policyService
    ) {}

    /**
     * POST /api/v1/ai/room-recommendations
     *
     * Rekomendasi berbasis query: filter kapasitas, fasilitas, status ruangan, dan
     * bentrok jadwal, lalu diberi skor deterministik. Tidak memanggil layanan AI eksternal.
     */
    public function recommendations(RoomRecommendationRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $startUtc = ! empty($validated['start_at']) ? CarbonImmutable::parse($validated['start_at'])->utc() : null;
        $endUtc = ! empty($validated['end_at']) ? CarbonImmutable::parse($validated['end_at'])->utc() : null;

        if ($startUtc !== null && $endUtc !== null) {
            $this->policyService->validateBookingInterval($startUtc, $endUtc);
        }

        $recommendations = $this->recommender->recommend(
            (int) $validated['attendees'],
            $this->resolveFacilityIds($validated),
            $validated['building'] ?? null,
            $startUtc,
            $endUtc
        );

        return response()->json([
            'data' => [
                'availability_verified' => $startUtc !== null && $endUtc !== null,
                'recommendations' => $recommendations,
            ],
        ]);
    }

    /**
     * Gabungkan facility_ids dan nama fasilitas. Nama yang tidak dikenal ditolak (422)
     * agar filter tidak diam-diam diabaikan.
     *
     * @return int[]
     */
    private function resolveFacilityIds(array $validated): array
    {
        $ids = array_map('intval', $validated['facility_ids'] ?? []);
        $names = array_values(array_unique($validated['facilities'] ?? []));

        if ($names !== []) {
            $found = Facility::whereIn('name', $names)->pluck('id', 'name');
            $unknown = array_values(array_diff($names, $found->keys()->all()));

            if ($unknown !== []) {
                throw ValidationException::withMessages([
                    'facilities' => ['Fasilitas tidak dikenal: '.implode(', ', $unknown).'.'],
                ]);
            }

            $ids = array_merge($ids, $found->values()->map(fn ($id) => (int) $id)->all());
        }

        return array_values(array_unique($ids));
    }
}
