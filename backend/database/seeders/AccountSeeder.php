<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class AccountSeeder extends Seeder
{
    public function run(): void
    {
        $admin = $this->validatedAccount('admin');
        $demoStudent = $this->validatedAccount('demo_student');

        if (strtolower($admin['email']) === strtolower($demoStudent['email'])) {
            throw new RuntimeException('SEED_ADMIN_EMAIL and SEED_DEMO_STUDENT_EMAIL must be different.');
        }

        DB::transaction(function () use ($admin, $demoStudent): void {
            $this->assertExistingRoleAssignmentsAreExclusive();

            $adminRole = Role::firstOrCreate(['name' => 'admin']);
            $userRole = Role::firstOrCreate(['name' => 'user']);

            $adminUser = User::firstOrCreate(
                ['email' => strtolower($admin['email'])],
                [
                    'name' => $admin['name'],
                    'campus_id' => $admin['campus_id'],
                    'password' => $admin['password'],
                    'email_verified_at' => now(),
                    'status' => 'active',
                ]
            );

            if ($adminUser->wasRecentlyCreated) {
                $adminUser->roles()->attach($adminRole->id);
            } else {
                $this->assertExclusiveRole($adminUser, 'admin', 'SEED_ADMIN_EMAIL');
            }

            $demoUser = User::firstOrCreate(
                ['email' => strtolower($demoStudent['email'])],
                [
                    'name' => $demoStudent['name'],
                    'campus_id' => $demoStudent['campus_id'],
                    'password' => $demoStudent['password'],
                    'email_verified_at' => now(),
                    'status' => 'active',
                ]
            );

            if (! str_starts_with($demoUser->name, '[DEMO]')) {
                throw new RuntimeException(
                    'The configured demo email already belongs to an account without a demo label. Review it before seeding.'
                );
            }

            if ($demoUser->wasRecentlyCreated) {
                $demoUser->roles()->attach($userRole->id);
            } else {
                $this->assertExclusiveRole($demoUser, 'user', 'SEED_DEMO_STUDENT_EMAIL');
            }
        });
    }

    private function assertExistingRoleAssignmentsAreExclusive(): void
    {
        $invalidUser = User::query()
            ->where(function ($query): void {
                $query->whereDoesntHave('roles')
                    ->orWhereHas('roles', function ($roleQuery): void {
                        $roleQuery->whereNotIn('name', ['admin', 'user']);
                    })
                    ->orWhereHas('roles', function ($roleQuery): void {
                        $roleQuery->whereIn('name', ['admin', 'user']);
                    }, '>=', 2);
            })
            ->first();

        if ($invalidUser) {
            throw new RuntimeException(
                "User ID {$invalidUser->id} must have exactly one role: 'admin' or 'user'. " .
                'Existing roles were not changed; review the account before seeding.'
            );
        }
    }

    private function assertExclusiveRole(User $user, string $expectedRole, string $accountVariable): void
    {
        $roles = $user->roles()->orderBy('name')->pluck('name')->all();

        if ($roles !== [$expectedRole]) {
            throw new RuntimeException(
                "{$accountVariable} must belong to an account with exactly the '{$expectedRole}' role. " .
                'Existing roles were not changed; review the account before seeding.'
            );
        }
    }

    /**
     * @return array{email: string, password: string, name: string, campus_id: ?string}
     */
    private function validatedAccount(string $key): array
    {
        $account = config("seeders.{$key}", []);
        $email = trim((string) ($account['email'] ?? ''));
        $password = (string) ($account['password'] ?? '');
        $name = trim((string) ($account['name'] ?? ''));

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException("A valid SEED_{$this->environmentPrefix($key)}_EMAIL is required.");
        }

        if (! $this->isValidPassword($password)) {
            throw new RuntimeException(
                "SEED_{$this->environmentPrefix($key)}_PASSWORD must contain at least 8 characters, letters, and numbers."
            );
        }

        if ($name === '') {
            throw new RuntimeException("SEED_{$this->environmentPrefix($key)}_NAME cannot be empty.");
        }

        return [
            'email' => $email,
            'password' => $password,
            'name' => $name,
            'campus_id' => $account['campus_id'] ?? null,
        ];
    }

    private function isValidPassword(string $password): bool
    {
        return strlen($password) >= 8
            && preg_match('/[A-Za-z]/', $password) === 1
            && preg_match('/[0-9]/', $password) === 1;
    }

    private function environmentPrefix(string $key): string
    {
        return $key === 'admin' ? 'ADMIN' : 'DEMO_STUDENT';
    }
}
