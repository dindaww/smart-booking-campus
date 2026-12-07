<?php

namespace Database\Seeders;

use App\Models\Facility;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Room;
use App\Models\RoomCategory;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new \RuntimeException('DatabaseSeeder contains default demo accounts and cannot run in production.');
        }

        // 1. Buat Roles
        $adminRole = Role::firstOrCreate(['name' => 'admin']);
        $userRole = Role::firstOrCreate(['name' => 'user']);

        // 2. Buat Permissions dasar & tautkan ke Admin
        $permissions = [
            ['key' => 'rooms.manage', 'description' => 'Create, update, delete rooms and facilities'],
            ['key' => 'bookings.approve', 'description' => 'Approve or reject room bookings'],
            ['key' => 'users.manage', 'description' => 'Manage user statuses and roles'],
            ['key' => 'analytics.view', 'description' => 'View admin analytics and logs'],
        ];

        $permissionIds = [];
        foreach ($permissions as $perm) {
            $p = Permission::firstOrCreate(['key' => $perm['key']], ['description' => $perm['description']]);
            $permissionIds[] = $p->id;
        }
        $adminRole->permissions()->sync($permissionIds);

        // 3. Buat Akun Default (Admin & User Mahasiswa)
        $admin = User::firstOrCreate(
            ['email' => 'admin@undiksha.ac.id'],
            [
                'name' => 'Admin Sarpras Undiksha',
                'campus_id' => 'ADM-001',
                'password' => Hash::make('Admin123!'),
                'email_verified_at' => now(),
            ]
        );
        $admin->status = 'active';
        $admin->save();
        $admin->roles()->sync([$adminRole->id]);

        $student = User::firstOrCreate(
            ['email' => 'mahasiswa@student.undiksha.ac.id'],
            [
                'name' => 'Mahasiswa Uji Coba',
                'campus_id' => '2315051057',
                'password' => Hash::make('User123!'),
                'email_verified_at' => now(),
            ]
        );
        $student->status = 'active';
        $student->save();
        $student->roles()->sync([$userRole->id]);

        // 4. Buat Kategori Ruangan
        $catLab = RoomCategory::firstOrCreate(['slug' => 'laboratorium'], ['name' => 'Laboratorium Komputer']);
        $catClass = RoomCategory::firstOrCreate(['slug' => 'ruang-kuliah'], ['name' => 'Ruang Kuliah & Seminar']);
        $catMeeting = RoomCategory::firstOrCreate(['slug' => 'ruang-rapat'], ['name' => 'Ruang Rapat']);
        $catAuditorium = RoomCategory::firstOrCreate(['slug' => 'auditorium'], ['name' => 'Auditorium & Aula']);

        // 5. Buat Master Fasilitas
        $facNames = ['Projector', 'Wi-Fi', 'AC', 'Whiteboard', 'Sound System', 'Smart TV', 'PC Workstation', 'Video Conference'];
        $facilities = [];
        foreach ($facNames as $name) {
            $facilities[$name] = Facility::firstOrCreate(['name' => $name]);
        }

        // 6. Buat Data Ruangan Awal (5 Gedung Utama Kampus)
        $roomsData = [
            [
                'code' => 'SC3-MR-01',
                'name' => 'Ruang Rapat Ormawa SC-301',
                'category_id' => $catMeeting->id,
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
                'category_id' => $catClass->id,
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
                'category_id' => $catClass->id,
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
                'category_id' => $catMeeting->id,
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
                'category_id' => $catLab->id,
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
                'category_id' => $catLab->id,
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
                'category_id' => $catClass->id,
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
                'category_id' => $catMeeting->id,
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
                'category_id' => $catAuditorium->id,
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
                'category_id' => $catMeeting->id,
                'building' => 'Auditorium',
                'floor' => 'Lantai 1',
                'capacity' => 20,
                'description' => 'Ruang transit narasumber dan rapat panitia di area Gedung Auditorium.',
                'status' => 'active',
                'facilities' => ['Smart TV', 'Wi-Fi', 'AC'],
            ],
        ];

        foreach ($roomsData as $r) {
            $facList = $r['facilities'];
            unset($r['facilities']);

            $room = Room::updateOrCreate(['code' => $r['code']], $r);
            $facIds = collect($facList)->map(fn ($name) => $facilities[$name]->id)->toArray();
            $room->facilities()->sync($facIds);
        }

        // 7. Pengaturan Sistem Default
        SystemSetting::firstOrCreate(
            ['key' => 'booking_policy'],
            [
                'value' => [
                    'timezone' => 'Asia/Makassar',
                    'open_hour' => '07:00',
                    'close_hour' => '21:00',
                    'pending_holds_slot' => true,
                    'allow_overnight' => false,
                ],
                'updated_by' => $admin->id,
            ]
        );
    }
}
