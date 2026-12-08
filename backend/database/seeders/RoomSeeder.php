<?php

namespace Database\Seeders;

use App\Models\Facility;
use App\Models\Room;
use App\Models\RoomCategory;
use Illuminate\Database\Seeder;
use RuntimeException;

class RoomSeeder extends Seeder
{
    public function run(): void
    {
        $rooms = $this->rooms();
        $existingRoomCodes = Room::withTrashed()
            ->whereIn('code', array_column($rooms, 'code'))
            ->pluck('code')
            ->all();
        $roomsToCreate = array_values(array_filter(
            $rooms,
            fn (array $roomData): bool => ! in_array($roomData['code'], $existingRoomCodes, true)
        ));

        if ($roomsToCreate === []) {
            return;
        }

        $categorySlugs = array_unique(array_column($roomsToCreate, 'category'));
        $facilityNames = array_values(array_unique(array_merge(...array_column($roomsToCreate, 'facilities'))));
        $categoryIds = RoomCategory::whereIn('slug', $categorySlugs)->pluck('id', 'slug');
        $facilityIds = Facility::whereIn('name', $facilityNames)->pluck('id', 'name');

        if (count($categoryIds) !== count($categorySlugs) || count($facilityIds) !== count($facilityNames)) {
            throw new RuntimeException('Run ProductionSeeder before RoomSeeder so the room master data exists.');
        }

        foreach ($roomsToCreate as $roomData) {
            $facilityNamesForRoom = $roomData['facilities'];
            unset($roomData['facilities']);

            $roomData['category_id'] = $categoryIds[$roomData['category']];
            unset($roomData['category']);

            $roomFacilityIds = array_map(
                fn (string $name): int => (int) $facilityIds[$name],
                $facilityNamesForRoom
            );

            $room = Room::create($roomData);
            $room->facilities()->attach($roomFacilityIds);
        }
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function rooms(): array
    {
        return [
            [
                'code' => 'SC3-MR-01',
                'name' => 'Ruang Rapat Ormawa SC-301',
                'category' => 'ruang-rapat',
                'building' => 'Lt 3 Student Center',
                'floor' => 'Lantai 3',
                'capacity' => 30,
                'description' => 'Ruang rapat organisasi kemahasiswaan dan koordinasi UKM di Lantai 3 Student Center.',
                'status' => 'active',
                'facilities' => ['Smart TV', 'Wi-Fi', 'AC', 'Whiteboard'],
            ],
            [
                'code' => 'SC3-AU-02',
                'name' => 'Aula Kegiatan Mahasiswa SC-302',
                'category' => 'ruang-kuliah',
                'building' => 'Lt 3 Student Center',
                'floor' => 'Lantai 3',
                'capacity' => 80,
                'description' => 'Ruang serbaguna untuk pelatihan, workshop, dan musyawarah mahasiswa di Student Center.',
                'status' => 'active',
                'facilities' => ['Projector', 'Wi-Fi', 'AC', 'Sound System', 'Whiteboard'],
            ],
            [
                'code' => 'BLK-R-101',
                'name' => 'Ruang Kuliah Balingkang 101',
                'category' => 'ruang-kuliah',
                'building' => 'Balingkang',
                'floor' => 'Lantai 1',
                'capacity' => 50,
                'description' => 'Ruang perkuliahan dan seminar akademik di Gedung Balingkang.',
                'status' => 'active',
                'facilities' => ['Projector', 'Wi-Fi', 'AC', 'Whiteboard'],
            ],
            [
                'code' => 'BLK-R-202',
                'name' => 'Ruang Diskusi Balingkang 202',
                'category' => 'ruang-rapat',
                'building' => 'Balingkang',
                'floor' => 'Lantai 2',
                'capacity' => 35,
                'description' => 'Ruang diskusi kelompok dan kelas kecil di lantai 2 Gedung Balingkang.',
                'status' => 'active',
                'facilities' => ['Smart TV', 'Wi-Fi', 'AC', 'Whiteboard'],
            ],
            [
                'code' => 'GN3-LAB-201',
                'name' => 'Lab Komputer Ganesha 3-201',
                'category' => 'laboratorium',
                'building' => 'Ganesha 3',
                'floor' => 'Lantai 2',
                'capacity' => 40,
                'description' => 'Laboratorium komputer praktikum pemrograman di Gedung Ganesha 3.',
                'status' => 'active',
                'facilities' => ['Projector', 'Wi-Fi', 'AC', 'Whiteboard', 'PC Workstation'],
            ],
            [
                'code' => 'GN3-LAB-302',
                'name' => 'Lab Jaringan & Multimedia Ganesha 3-302',
                'category' => 'laboratorium',
                'building' => 'Ganesha 3',
                'floor' => 'Lantai 3',
                'capacity' => 36,
                'description' => 'Laboratorium praktikum jaringan komputer dan multimedia di lantai 3 Ganesha 3.',
                'status' => 'active',
                'facilities' => ['Projector', 'Wi-Fi', 'AC', 'PC Workstation', 'Video Conference'],
            ],
            [
                'code' => 'PSC-SEM-102',
                'name' => 'Ruang Seminar Pascasarjana 102',
                'category' => 'ruang-kuliah',
                'building' => 'Pascasarjana',
                'floor' => 'Lantai 1',
                'capacity' => 60,
                'description' => 'Ruang seminar proposal, tesis, dan kuliah tamu di Gedung Pascasarjana.',
                'status' => 'active',
                'facilities' => ['Projector', 'Wi-Fi', 'AC', 'Sound System', 'Video Conference'],
            ],
            [
                'code' => 'PSC-MR-201',
                'name' => 'Ruang Sidang Tesis Pascasarjana 201',
                'category' => 'ruang-rapat',
                'building' => 'Pascasarjana',
                'floor' => 'Lantai 2',
                'capacity' => 25,
                'description' => 'Ruang sidang tertutup dan rapat dosen di lantai 2 Gedung Pascasarjana.',
                'status' => 'active',
                'facilities' => ['Smart TV', 'Wi-Fi', 'AC', 'Video Conference'],
            ],
            [
                'code' => 'AUD-UTAMA',
                'name' => 'Auditorium Utama Undiksha',
                'category' => 'auditorium',
                'building' => 'Auditorium',
                'floor' => 'Lantai 1',
                'capacity' => 300,
                'description' => 'Aula utama kampus untuk konferensi nasional, wisuda, dan acara besar kemahasiswaan.',
                'status' => 'active',
                'facilities' => ['Projector', 'Wi-Fi', 'AC', 'Sound System', 'Video Conference'],
            ],
            [
                'code' => 'AUD-VIP-01',
                'name' => 'Ruang Transit & Rapat VIP Auditorium',
                'category' => 'ruang-rapat',
                'building' => 'Auditorium',
                'floor' => 'Lantai 1',
                'capacity' => 20,
                'description' => 'Ruang transit narasumber dan rapat panitia di area Gedung Auditorium.',
                'status' => 'active',
                'facilities' => ['Smart TV', 'Wi-Fi', 'AC'],
            ],
        ];
    }
}
