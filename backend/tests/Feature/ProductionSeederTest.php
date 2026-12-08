<?php

namespace Tests\Feature;

use App\Models\Facility;
use App\Models\Permission;
use App\Models\Room;
use App\Models\RoomCategory;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\AccountSeeder;
use Database\Seeders\ProductionSeeder;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

class ProductionSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_production_and_room_seeders_are_idempotent_and_keep_existing_data(): void
    {
        $productionSeeder = new ProductionSeeder;
        $roomSeeder = new RoomSeeder;

        $productionSeeder->run();
        $roomSeeder->run();

        $room = Room::where('code', 'SC3-MR-01')->firstOrFail();
        $customFacility = Facility::create(['name' => 'Production managed facility']);
        $room->update(['name' => 'Production managed room name']);
        $room->facilities()->sync([$customFacility->id]);
        $roomAttributes = $room->fresh()->getAttributes();
        $roomFacilityIds = $room->facilities()->orderBy('facilities.id')->pluck('facilities.id')->all();

        $softDeletedRoom = Room::where('code', 'SC3-AU-02')->firstOrFail();
        $softDeletedRoom->update(['name' => 'Production managed soft-deleted room']);
        $softDeletedRoom->facilities()->sync([$customFacility->id]);
        $softDeletedRoom->delete();
        $softDeletedRoomAttributes = Room::withTrashed()->findOrFail($softDeletedRoom->id)->getAttributes();
        $softDeletedRoomFacilityIds = $softDeletedRoom->facilities()
            ->orderBy('facilities.id')
            ->pluck('facilities.id')
            ->all();

        $customCategory = RoomCategory::create(['slug' => 'production-managed', 'name' => 'Production Managed']);
        $customPermission = Permission::create(['key' => 'production.managed', 'description' => 'Managed outside seeding']);
        Role::where('name', 'admin')->firstOrFail()->permissions()->attach($customPermission->id);

        $productionSeeder->run();
        $roomSeeder->run();

        $this->assertSame(5, RoomCategory::count());
        $this->assertSame(9, Facility::count());
        $this->assertSame(5, Permission::count());
        $this->assertSame(10, Room::withTrashed()->count());
        $this->assertDatabaseHas('room_categories', ['id' => $customCategory->id]);
        $this->assertDatabaseHas('facilities', ['id' => $customFacility->id]);
        $this->assertDatabaseHas('permission_role', [
            'role_id' => Role::where('name', 'admin')->value('id'),
            'permission_id' => $customPermission->id,
        ]);
        $this->assertSame($roomAttributes, $room->fresh()->getAttributes());
        $this->assertSame(
            $roomFacilityIds,
            $room->facilities()->orderBy('facilities.id')->pluck('facilities.id')->all()
        );
        $this->assertSame(
            $softDeletedRoomAttributes,
            Room::withTrashed()->findOrFail($softDeletedRoom->id)->getAttributes()
        );
        $this->assertSame(
            $softDeletedRoomFacilityIds,
            $softDeletedRoom->facilities()->orderBy('facilities.id')->pluck('facilities.id')->all()
        );
    }

    public function test_account_seeder_uses_configured_credentials_without_overwriting_existing_passwords(): void
    {
        config([
            'seeders.admin.email' => 'production-admin@example.test',
            'seeders.admin.password' => 'InitialAdmin123!',
            'seeders.admin.name' => 'Initial Admin',
            'seeders.admin.campus_id' => 'ADM-TEST',
            'seeders.demo_student.email' => 'demo.student@example.test',
            'seeders.demo_student.password' => 'DemoStudent123!',
            'seeders.demo_student.name' => '[DEMO] Student Account',
            'seeders.demo_student.campus_id' => 'DEMO-TEST',
        ]);

        $seeder = new AccountSeeder;
        $seeder->run();
        $admin = User::where('email', 'production-admin@example.test')->firstOrFail();
        $originalPasswordHash = $admin->password;

        config(['seeders.admin.password' => 'ChangedAdmin456!']);
        $seeder->run();

        $admin->refresh();
        $demoStudent = User::where('email', 'demo.student@example.test')->firstOrFail();

        $this->assertSame(2, User::count());
        $this->assertSame($originalPasswordHash, $admin->password);
        $this->assertTrue(Hash::check('InitialAdmin123!', $admin->password));
        $this->assertSame(['admin'], $admin->roles()->orderBy('name')->pluck('name')->all());
        $this->assertSame(['user'], $demoStudent->roles()->orderBy('name')->pluck('name')->all());
        $this->assertStringStartsWith('[DEMO]', $demoStudent->name);
    }

    public function test_account_seeder_does_not_promote_an_existing_non_admin_account(): void
    {
        config([
            'seeders.admin.email' => 'existing-user@example.test',
            'seeders.admin.password' => 'AdminPassword123!',
            'seeders.demo_student.email' => 'demo.student@example.test',
            'seeders.demo_student.password' => 'DemoStudent123!',
        ]);

        $userRole = Role::create(['name' => 'user']);
        $existingUser = User::factory()->create(['email' => 'existing-user@example.test']);
        $existingUser->roles()->attach($userRole->id);

        try {
            (new AccountSeeder)->run();
            $this->fail('A pre-existing non-admin account must not be elevated by the seeder.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('SEED_ADMIN_EMAIL', $exception->getMessage());
        }

        $this->assertFalse($existingUser->fresh()->hasRole('admin'));
        $this->assertDatabaseMissing('users', ['email' => 'demo.student@example.test']);
    }

    public function test_account_seeder_rejects_an_existing_admin_with_both_roles_without_changing_them(): void
    {
        config([
            'seeders.admin.email' => 'existing-admin@example.test',
            'seeders.admin.password' => 'AdminPassword123!',
            'seeders.demo_student.email' => 'demo.student@example.test',
            'seeders.demo_student.password' => 'DemoStudent123!',
            'seeders.demo_student.name' => '[DEMO] Student Account',
        ]);

        $adminRole = Role::create(['name' => 'admin']);
        $userRole = Role::create(['name' => 'user']);
        $existingAdmin = User::factory()->create(['email' => 'existing-admin@example.test']);
        $existingAdmin->roles()->attach([$adminRole->id, $userRole->id]);

        try {
            (new AccountSeeder)->run();
            $this->fail('An admin account with both roles must stop seeding.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('exactly one role', $exception->getMessage());
        }

        $this->assertSame(
            ['admin', 'user'],
            $existingAdmin->fresh()->roles()->orderBy('name')->pluck('name')->all()
        );
        $this->assertDatabaseMissing('users', ['email' => 'demo.student@example.test']);
    }

    public function test_account_seeder_rejects_a_demo_account_with_admin_role_without_changing_it(): void
    {
        config([
            'seeders.admin.email' => 'existing-admin@example.test',
            'seeders.admin.password' => 'AdminPassword123!',
            'seeders.demo_student.email' => 'demo.student@example.test',
            'seeders.demo_student.password' => 'DemoStudent123!',
            'seeders.demo_student.name' => '[DEMO] Student Account',
        ]);

        $adminRole = Role::create(['name' => 'admin']);
        $userRole = Role::create(['name' => 'user']);
        $existingAdmin = User::factory()->create(['email' => 'existing-admin@example.test']);
        $existingAdmin->roles()->attach($adminRole->id);
        $existingDemo = User::factory()->create([
            'email' => 'demo.student@example.test',
            'name' => '[DEMO] Existing Student',
        ]);
        $existingDemo->roles()->attach($adminRole->id);

        try {
            (new AccountSeeder)->run();
            $this->fail('A demo account with the admin role must stop seeding.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('SEED_DEMO_STUDENT_EMAIL', $exception->getMessage());
        }

        $this->assertSame(
            ['admin'],
            $existingDemo->fresh()->roles()->orderBy('name')->pluck('name')->all()
        );
        $this->assertSame(['admin'], $existingAdmin->fresh()->roles()->orderBy('name')->pluck('name')->all());
    }

    public function test_account_seeder_stops_for_invalid_roles_on_any_existing_account(): void
    {
        config([
            'seeders.admin.email' => 'new-admin@example.test',
            'seeders.admin.password' => 'AdminPassword123!',
            'seeders.demo_student.email' => 'demo.student@example.test',
            'seeders.demo_student.password' => 'DemoStudent123!',
            'seeders.demo_student.name' => '[DEMO] Student Account',
        ]);

        $adminRole = Role::create(['name' => 'admin']);
        $userRole = Role::create(['name' => 'user']);
        $unrelatedAccount = User::factory()->create(['email' => 'unrelated@example.test']);
        $unrelatedAccount->roles()->attach([$adminRole->id, $userRole->id]);

        try {
            (new AccountSeeder)->run();
            $this->fail('Invalid role assignments on existing accounts must stop seeding.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('exactly one role', $exception->getMessage());
        }

        $this->assertSame(
            ['admin', 'user'],
            $unrelatedAccount->fresh()->roles()->orderBy('name')->pluck('name')->all()
        );
        $this->assertDatabaseMissing('users', ['email' => 'new-admin@example.test']);
        $this->assertDatabaseMissing('users', ['email' => 'demo.student@example.test']);
    }
}
