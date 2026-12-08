<?php

namespace Database\Seeders;

use App\Models\Facility;
use App\Models\Permission;
use App\Models\Role;
use App\Models\RoomCategory;
use App\Models\SystemSetting;
use Illuminate\Database\Seeder;

class ProductionSeeder extends Seeder
{
    public function run(): void
    {
        $adminRole = Role::firstOrCreate(['name' => 'admin']);
        Role::firstOrCreate(['name' => 'user']);

        $permissions = [
            ['key' => 'rooms.manage', 'description' => 'Create, update, delete rooms and facilities'],
            ['key' => 'bookings.approve', 'description' => 'Approve or reject room bookings'],
            ['key' => 'users.manage', 'description' => 'Manage user statuses and roles'],
            ['key' => 'analytics.view', 'description' => 'View admin analytics and logs'],
        ];

        $permissionIds = [];
        foreach ($permissions as $permission) {
            $permissionIds[] = Permission::firstOrCreate(
                ['key' => $permission['key']],
                ['description' => $permission['description']]
            )->id;
        }

        $adminRole->permissions()->syncWithoutDetaching($permissionIds);

        $categories = [
            ['slug' => 'laboratorium', 'name' => 'Laboratorium Komputer'],
            ['slug' => 'ruang-kuliah', 'name' => 'Ruang Kuliah & Seminar'],
            ['slug' => 'ruang-rapat', 'name' => 'Ruang Rapat'],
            ['slug' => 'auditorium', 'name' => 'Auditorium & Aula'],
        ];

        foreach ($categories as $category) {
            RoomCategory::firstOrCreate(
                ['slug' => $category['slug']],
                ['name' => $category['name']]
            );
        }

        $facilities = [
            'Projector',
            'Wi-Fi',
            'AC',
            'Whiteboard',
            'Sound System',
            'Smart TV',
            'PC Workstation',
            'Video Conference',
        ];

        foreach ($facilities as $facility) {
            Facility::firstOrCreate(['name' => $facility]);
        }

        SystemSetting::firstOrCreate(
            ['key' => 'booking_policy'],
            [
                'value' => [
                    'timezone' => 'Asia/Makassar',
                    'open_time' => '07:00',
                    'close_time' => '21:00',
                    'pending_holds_slot' => true,
                    'allow_overnight' => false,
                ],
                'updated_by' => null,
            ]
        );
    }
}
