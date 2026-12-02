<?php

namespace App\Services;

use App\Models\Room;
use Carbon\CarbonImmutable;

/**
 * Rekomendasi ruangan berbasis query (tanpa LLM).
 *
 * Urutan keputusan:
 *   1. Filter keras: status ruangan aktif dan kapasitas >= jumlah peserta.
 *   2. Filter keras: seluruh fasilitas yang diminta harus dimiliki ruangan.
 *   3. Filter keras (jika ada rentang waktu): tidak ada booking pending/approved
 *      yang tumpang tindih. Aturan overlap: start_lama < end_baru DAN end_lama > start_baru.
 *   4. Pengurutan: skor kecocokan 0-100 (kapasitas 70% + fasilitas 30%), lalu kapasitas
 *      terkecil, lalu nama.
 */
class RoomRecommendationService
{
    public function __construct(private readonly BookingPolicyService $policyService) {}

    /**
     * @param  int[]  $facilityIds
     * @return array<int, array<string, mixed>>
     */
    public function recommend(
        int $attendees,
        array $facilityIds,
        ?string $building,
        ?CarbonImmutable $startUtc,
        ?CarbonImmutable $endUtc,
        int $limit = 5
    ): array {
        $attendees = max(1, $attendees);
        $availabilityVerified = $startUtc !== null && $endUtc !== null;

        $query = Room::with(['category:id,name,slug', 'facilities:id,name'])
            ->where('status', 'active')
            ->where('capacity', '>=', $attendees);

        if ($building !== null && trim($building) !== '') {
            $query->where('building', 'like', '%'.trim($building).'%');
        }

        foreach ($facilityIds as $facilityId) {
            $query->whereHas('facilities', fn ($q) => $q->where('facilities.id', $facilityId));
        }

        if ($availabilityVerified) {
            $blockingStatuses = $this->policyService->getBlockingStatuses();

            $query->whereDoesntHave('bookings', function ($q) use ($blockingStatuses, $startUtc, $endUtc) {
                $q->whereIn('status', $blockingStatuses)
                    ->where('start_at', '<', $endUtc)
                    ->where('end_at', '>', $startUtc);
            });
        }

        $items = $query->get()
            ->map(fn (Room $room) => $this->present($room, $attendees, $facilityIds, $availabilityVerified))
            ->all();

        usort($items, fn (array $a, array $b) => [$b['match_score'], $a['room']['capacity'], $a['room']['name']]
            <=> [$a['match_score'], $b['room']['capacity'], $b['room']['name']]);

        return array_slice($items, 0, $limit);
    }

    /**
     * @param  int[]  $facilityIds
     * @return array<string, mixed>
     */
    private function present(Room $room, int $attendees, array $facilityIds, bool $availabilityVerified): array
    {
        $capacity = max(1, (int) $room->capacity);
        $fill = min(1, $attendees / $capacity);

        $allFacilities = $room->facilities->pluck('name')->values()->all();
        $matchedFacilities = $room->facilities->whereIn('id', $facilityIds)->pluck('name')->values()->all();

        // Fasilitas bersifat wajib (filter keras), jadi komponen 30% selalu terpenuhi.
        $score = (int) round($fill * 70 + 30);

        $reason = sprintf(
            'Seats %d for your %d people (%d%% full). %s%s',
            $capacity,
            $attendees,
            (int) round($fill * 100),
            $facilityIds !== [] ? 'All requested facilities are available. ' : '',
            $availabilityVerified ? 'Free at your selected time.' : 'Availability was not checked.'
        );

        return [
            'room' => [
                'id' => $room->id,
                'code' => $room->code,
                'name' => $room->name,
                'building' => $room->building,
                'floor' => (string) $room->floor,
                'capacity' => $capacity,
                'category' => $room->category?->name,
                'image_url' => $room->image_url,
            ],
            'available' => $availabilityVerified ? true : null,
            'match_score' => $score,
            'matched_facilities' => $matchedFacilities,
            'all_facilities' => $allFacilities,
            'reason' => $reason,
        ];
    }
}
