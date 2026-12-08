<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Role;
use App\Models\Room;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DemoBookingSeeder extends Seeder
{
    use WithoutModelEvents;

    private const TIMEZONE = 'Asia/Makassar';

    private const STATUS_HISTORY_NOTE = 'Status snapshot imported from demo booking dataset.';

    private const DEMO_USERS = [
        'demo01@example.test' => 'Ayu Kirana',
        'demo02@example.test' => 'Made Arunika',
        'demo03@example.test' => 'Putu Nara',
        'demo04@example.test' => 'Komang Satria',
        'demo05@example.test' => 'Kadek Laras',
        'demo06@example.test' => 'Nyoman Dipa',
        'demo07@example.test' => 'Gede Raka',
        'demo08@example.test' => 'Wayan Nirmala',
        'demo09@example.test' => 'Ayu Maheswari',
        'demo10@example.test' => 'Putu Bimantara',
        'demo11@example.test' => 'Kadek Pradnya',
        'demo12@example.test' => 'Made Nandita',
    ];

    private const BOOKING_DATA = <<<'JSON'
[
["DEMO-2026-001","demo01@example.test","SC3-MR-01","2026-11-27","2026-11-30","08:00","09:00",7,"Koordinasi UKM","approved",null],
["DEMO-2026-002","demo03@example.test","BLK-R-101","2026-11-26","2026-11-30","15:00","16:00",31,"Diskusi kelompok","approved",null],
["DEMO-2026-003","demo05@example.test","GN3-LAB-201","2026-11-29","2026-11-30","14:00","16:00",32,"Pelatihan UI/UX","cancelled",null],
["DEMO-2026-004","demo07@example.test","PSC-SEM-102","2026-11-27","2026-11-30","09:00","10:00",38,"Seminar proposal","cancelled",null],
["DEMO-2026-005","demo09@example.test","AUD-UTAMA","2026-11-27","2026-11-30","16:00","17:00",257,"Kuliah umum","cancelled",null],
["DEMO-2026-006","demo04@example.test","SC3-MR-01","2026-11-28","2026-12-01","13:00","14:00",10,"Rapat evaluasi","cancelled",null],
["DEMO-2026-007","demo06@example.test","BLK-R-101","2026-11-30","2026-12-01","09:00","11:00",45,"Kuliah tambahan","approved",null],
["DEMO-2026-008","demo08@example.test","GN3-LAB-201","2026-11-27","2026-12-01","11:00","13:00",33,"Workshop pemrograman","approved",null],
["DEMO-2026-009","demo10@example.test","PSC-SEM-102","2026-11-29","2026-12-01","08:00","10:00",51,"Kuliah tamu","approved",null],
["DEMO-2026-010","demo12@example.test","AUD-UTAMA","2026-11-29","2026-12-01","16:00","17:00",266,"Seminar mahasiswa","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-011","demo07@example.test","SC3-MR-01","2026-11-30","2026-12-02","16:00","17:00",16,"Rapat himpunan","approved",null],
["DEMO-2026-012","demo09@example.test","BLK-R-101","2026-12-01","2026-12-02","15:00","16:00",36,"Pelatihan akademik","cancelled",null],
["DEMO-2026-013","demo11@example.test","GN3-LAB-201","2026-11-28","2026-12-02","09:00","10:00",27,"Simulasi jaringan","approved",null],
["DEMO-2026-014","demo01@example.test","PSC-SEM-102","2026-11-30","2026-12-02","11:00","12:00",39,"Presentasi hasil riset","approved",null],
["DEMO-2026-015","demo03@example.test","AUD-UTAMA","2026-11-29","2026-12-02","10:00","12:00",223,"Pelatihan kepemimpinan","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-016","demo10@example.test","SC3-MR-01","2026-11-29","2026-12-03","10:00","12:00",24,"Rapat panitia kegiatan","approved",null],
["DEMO-2026-017","demo12@example.test","BLK-R-101","2026-12-01","2026-12-03","10:00","12:00",27,"Presentasi proyek","cancelled",null],
["DEMO-2026-018","demo02@example.test","GN3-LAB-201","2026-11-30","2026-12-03","11:00","12:00",20,"Workshop pemrograman","pending",null],
["DEMO-2026-019","demo04@example.test","PSC-SEM-102","2026-12-02","2026-12-03","10:00","12:00",31,"Seminar proposal","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-020","demo06@example.test","AUD-UTAMA","2026-11-29","2026-12-03","14:00","16:00",219,"Pelatihan kepemimpinan","approved",null],
["DEMO-2026-021","demo01@example.test","SC3-MR-01","2026-11-30","2026-12-04","08:00","10:00",19,"Koordinasi UKM","pending",null],
["DEMO-2026-022","demo03@example.test","BLK-R-101","2026-11-30","2026-12-04","13:00","15:00",44,"Presentasi proyek","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-023","demo05@example.test","GN3-LAB-201","2026-11-30","2026-12-04","11:00","13:00",10,"Praktikum basis data","approved",null],
["DEMO-2026-024","demo07@example.test","PSC-SEM-102","2026-12-01","2026-12-04","14:00","15:00",41,"Kuliah tamu","pending",null],
["DEMO-2026-025","demo09@example.test","AUD-UTAMA","2026-11-30","2026-12-04","14:00","15:00",109,"Kuliah umum","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-026","demo04@example.test","SC3-MR-01","2026-12-01","2026-12-05","10:00","11:00",18,"Koordinasi UKM","cancelled",null],
["DEMO-2026-027","demo06@example.test","BLK-R-101","2026-12-02","2026-12-05","16:00","17:00",15,"Kuliah tambahan","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-028","demo08@example.test","GN3-LAB-201","2026-12-02","2026-12-05","11:00","12:00",21,"Praktikum basis data","pending",null],
["DEMO-2026-029","demo10@example.test","PSC-SEM-102","2026-12-02","2026-12-05","10:00","12:00",48,"Presentasi hasil riset","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-030","demo12@example.test","AUD-UTAMA","2026-12-02","2026-12-05","08:00","10:00",180,"Seminar mahasiswa","pending",null],
["DEMO-2026-031","demo07@example.test","SC3-MR-01","2026-12-02","2026-12-06","13:00","15:00",13,"Koordinasi UKM","cancelled",null],
["DEMO-2026-032","demo09@example.test","BLK-R-101","2026-12-02","2026-12-06","09:00","11:00",20,"Presentasi proyek","approved",null],
["DEMO-2026-033","demo11@example.test","GN3-LAB-201","2026-12-02","2026-12-06","09:00","11:00",24,"Simulasi jaringan","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-034","demo01@example.test","PSC-SEM-102","2026-12-02","2026-12-06","10:00","11:00",25,"Presentasi hasil riset","approved",null],
["DEMO-2026-035","demo03@example.test","AUD-UTAMA","2026-12-02","2026-12-06","15:00","16:00",212,"Sosialisasi kampus","approved",null],
["DEMO-2026-036","demo10@example.test","SC3-MR-01","2026-12-02","2026-12-07","14:00","16:00",8,"Rapat evaluasi","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-037","demo12@example.test","BLK-R-101","2026-12-02","2026-12-07","08:00","10:00",43,"Kuliah tambahan","pending",null],
["DEMO-2026-038","demo02@example.test","GN3-LAB-201","2026-12-02","2026-12-07","09:00","11:00",20,"Praktikum teknologi web","pending",null],
["DEMO-2026-039","demo04@example.test","PSC-SEM-102","2026-12-02","2026-12-07","16:00","18:00",26,"Seminar proposal","approved",null],
["DEMO-2026-040","demo06@example.test","AUD-UTAMA","2026-12-02","2026-12-07","13:00","14:00",101,"Pelatihan kepemimpinan","pending",null],
["DEMO-2026-041","demo01@example.test","SC3-MR-01","2026-12-02","2026-12-08","08:00","09:00",15,"Koordinasi UKM","pending",null],
["DEMO-2026-042","demo03@example.test","BLK-R-101","2026-12-02","2026-12-08","13:00","15:00",22,"Kelas persiapan ujian","approved",null],
["DEMO-2026-043","demo05@example.test","GN3-LAB-201","2026-12-02","2026-12-08","15:00","17:00",32,"Workshop pemrograman","cancelled",null],
["DEMO-2026-044","demo07@example.test","PSC-SEM-102","2026-12-02","2026-12-08","11:00","12:00",30,"Seminar proposal","pending",null],
["DEMO-2026-045","demo09@example.test","AUD-UTAMA","2026-12-02","2026-12-08","14:00","16:00",147,"Sosialisasi kampus","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-046","demo04@example.test","SC3-MR-01","2026-12-02","2026-12-09","14:00","16:00",27,"Koordinasi UKM","cancelled",null],
["DEMO-2026-047","demo06@example.test","BLK-R-101","2026-12-02","2026-12-09","15:00","17:00",27,"Diskusi kelompok","cancelled",null],
["DEMO-2026-048","demo08@example.test","GN3-LAB-201","2026-12-02","2026-12-09","10:00","11:00",22,"Praktikum basis data","pending",null],
["DEMO-2026-049","demo10@example.test","PSC-SEM-102","2026-12-02","2026-12-09","15:00","16:00",50,"Kuliah tamu","pending",null],
["DEMO-2026-050","demo12@example.test","AUD-UTAMA","2026-12-02","2026-12-09","10:00","12:00",245,"Kuliah umum","rejected","Dokumen kegiatan belum lengkap"],
["DEMO-2026-051","demo07@example.test","SC3-MR-01","2026-12-02","2026-12-10","13:00","14:00",16,"Rapat evaluasi","approved",null],
["DEMO-2026-052","demo09@example.test","BLK-R-101","2026-12-02","2026-12-10","15:00","16:00",12,"Diskusi kelompok","approved",null],
["DEMO-2026-053","demo11@example.test","GN3-LAB-201","2026-12-02","2026-12-10","10:00","11:00",36,"Pelatihan UI/UX","pending",null],
["DEMO-2026-054","demo01@example.test","PSC-SEM-102","2026-12-02","2026-12-10","11:00","12:00",21,"Kuliah tamu","approved",null],
["DEMO-2026-055","demo03@example.test","AUD-UTAMA","2026-12-02","2026-12-10","13:00","14:00",140,"Pentas apresiasi","approved",null],
["DEMO-2026-056","demo10@example.test","SC3-MR-01","2026-12-02","2026-12-11","14:00","15:00",22,"Rapat himpunan","pending",null],
["DEMO-2026-057","demo12@example.test","BLK-R-101","2026-12-02","2026-12-11","09:00","10:00",37,"Pelatihan akademik","approved",null],
["DEMO-2026-058","demo02@example.test","GN3-LAB-201","2026-12-02","2026-12-11","08:00","09:00",12,"Workshop pemrograman","pending",null],
["DEMO-2026-059","demo04@example.test","PSC-SEM-102","2026-12-02","2026-12-11","16:00","17:00",19,"Seminar proposal","approved",null],
["DEMO-2026-060","demo06@example.test","AUD-UTAMA","2026-12-02","2026-12-11","16:00","18:00",93,"Sosialisasi kampus","cancelled",null]
]
JSON;

    public function run(): void
    {
        $this->assertExecutionAllowed();

        $records = $this->records();
        $this->validateRecords($records);
        $dryRun = $this->isDryRun();
        $demoPassword = $dryRun ? null : $this->demoPassword();

        $summary = DB::transaction(function () use ($records, $demoPassword, $dryRun): array {
            $plan = $this->buildPlan($records);

            if (! $dryRun) {
                if ($demoPassword === null) {
                    throw new RuntimeException('A demo account password is required for a write run.');
                }

                $this->applyPlan($plan, $demoPassword);
            }

            return $plan['summary'];
        });

        $this->reportPlan($summary, $dryRun);
    }

    private function assertExecutionAllowed(): void
    {
        if (app()->environment('production')) {
            $productionOptIn = filter_var(
                config('seeders.allow_demo_booking_in_production', false),
                FILTER_VALIDATE_BOOLEAN
            );

            if (! $productionOptIn) {
                throw new RuntimeException('Set ALLOW_DEMO_BOOKING_SEED=true to opt in to the demo import.');
            }

            if (! $this->command || $this->command->option('force') !== true) {
                throw new RuntimeException('Production seeding requires the explicit db:seed --force confirmation.');
            }

            return;
        }

        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('DemoBookingSeeder can only run in local, testing, or explicitly opted-in production.');
        }
    }

    private function isDryRun(): bool
    {
        $value = filter_var(
            config('seeders.demo_booking_dry_run', true),
            FILTER_VALIDATE_BOOLEAN,
            FILTER_NULL_ON_FAILURE
        );

        return $value ?? true;
    }

    /**
     * @param  array<int, array<string, mixed>>  $records
     * @return array<string, mixed>
     */
    private function buildPlan(array $records): array
    {
        $admin = $this->configuredAdmin();
        $userRole = Role::where('name', 'user')->first();

        if (! $userRole) {
            throw new RuntimeException('Run ProductionSeeder before DemoBookingSeeder so the user role exists.');
        }

        $rooms = $this->roomsForRecords($records);
        $this->assertRoomCapacities($records, $rooms);

        $existingUsers = $this->existingUsersForRecords();
        $fixtureReferences = array_column($records, 'public_ref');
        $existingBookings = Booking::whereIn('public_ref', $fixtureReferences)->get()->keyBy('public_ref');

        $this->assertExistingBookingsBelongToFixture($records, $existingUsers, $rooms, $existingBookings);

        $blockingStatuses = $this->blockingStatuses();
        $this->assertNoBookingConflicts($records, $rooms, $blockingStatuses, $fixtureReferences);

        $roomCodes = array_keys($rooms);
        sort($roomCodes);
        $firstRecord = $records[0];
        $firstStartUtc = $this->dateTimeUtc($firstRecord['booking_date'], $firstRecord['start_time']);
        $firstSubmittedUtc = $this->dateAtMidnightUtc($firstRecord['submitted_date']);

        return [
            'admin' => $admin,
            'user_role' => $userRole,
            'rooms' => $rooms,
            'existing_users' => $existingUsers,
            'existing_bookings' => $existingBookings,
            'records' => $records,
            'summary' => [
                'environment' => app()->environment(),
                'database' => DB::connection()->getDatabaseName(),
                'accounts_new' => count(self::DEMO_USERS) - $existingUsers->count(),
                'accounts_existing' => $existingUsers->count(),
                'bookings_new' => count($records) - $existingBookings->count(),
                'bookings_update' => $existingBookings->count(),
                'room_codes' => $roomCodes,
                'admin_valid' => true,
                'capacity_validated' => count($records),
                'blocking_statuses' => $blockingStatuses,
                'fixture_conflicts' => $this->fixtureConflictCount($records, $blockingStatuses),
                'external_conflicts' => $this->externalConflictCount($records, $rooms, $blockingStatuses, $fixtureReferences),
                'time_conversions' => count($records),
                'sample_start_utc' => $firstStartUtc->toISOString(),
                'sample_created_at_utc' => $firstSubmittedUtc->toISOString(),
            ],
        ];
    }

    /** @param array<string, mixed> $summary */
    private function reportPlan(array $summary, bool $dryRun): void
    {
        if (! $this->command) {
            return;
        }

        $this->command->info($dryRun ? 'DRY RUN: no demo data was written.' : 'Demo booking import completed.');
        $this->command->line(sprintf(
            'Environment/database: %s / %s',
            $summary['environment'],
            $summary['database']
        ));
        $this->command->line(sprintf(
            'Accounts: %d new, %d existing; bookings: %d new, %d existing to update.',
            $summary['accounts_new'],
            $summary['accounts_existing'],
            $summary['bookings_new'],
            $summary['bookings_update']
        ));
        $this->command->line('Room codes: '.implode(', ', $summary['room_codes']));
        $this->command->line('Admin validation: PASS (active configured admin has only the admin role).');
        $this->command->line(sprintf(
            'Capacity validation: PASS (%d of 60 bookings fit their current room capacity).',
            $summary['capacity_validated']
        ));
        $this->command->line(sprintf(
            'Overlap validation: PASS (0 conflicts; blocking statuses: %s).',
            implode(', ', $summary['blocking_statuses'])
        ));
        $this->command->line(sprintf(
            'Timezone validation: PASS (%d booking intervals converted WITA to UTC; sample start %s, created_at %s).',
            $summary['time_conversions'],
            $summary['sample_start_utc'],
            $summary['sample_created_at_utc']
        ));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function records(): array
    {
        $rows = json_decode(self::BOOKING_DATA, true, 512, JSON_THROW_ON_ERROR);

        return array_map(static fn (array $row): array => [
            'public_ref' => $row[0],
            'email' => $row[1],
            'room_code' => $row[2],
            'submitted_date' => $row[3],
            'booking_date' => $row[4],
            'start_time' => $row[5],
            'end_time' => $row[6],
            'attendees' => $row[7],
            'purpose' => $row[8],
            'status' => $row[9],
            'rejection_reason' => $row[10],
        ], $rows);
    }

    /**
     * @param  array<int, array<string, mixed>>  $records
     */
    private function validateRecords(array $records): void
    {
        $references = array_column($records, 'public_ref');

        if (count($records) !== 60 || count(array_unique($references)) !== 60) {
            throw new RuntimeException('Demo booking data must contain 60 unique public references.');
        }

        foreach ($records as $record) {
            if (! array_key_exists($record['email'], self::DEMO_USERS)
                || ! in_array($record['status'], ['pending', 'approved', 'rejected', 'cancelled'], true)
                || $record['attendees'] < 1
                || ($record['status'] === 'rejected') !== ($record['rejection_reason'] !== null)
            ) {
                throw new RuntimeException("Invalid demo booking fixture at {$record['public_ref']}.");
            }

            if ($this->dateTimeUtc($record['booking_date'], $record['end_time'])
                ->lessThanOrEqualTo($this->dateTimeUtc($record['booking_date'], $record['start_time']))
            ) {
                throw new RuntimeException("Invalid booking interval at {$record['public_ref']}.");
            }
        }
    }

    private function demoPassword(): string
    {
        $password = config('seeders.demo_student.password');

        if (! is_string($password)
            || strlen($password) < 8
            || preg_match('/[A-Za-z]/', $password) !== 1
            || preg_match('/[0-9]/', $password) !== 1
        ) {
            throw new RuntimeException('Set a valid SEED_DEMO_STUDENT_PASSWORD before creating demo accounts.');
        }

        return $password;
    }

    private function configuredAdmin(): User
    {
        $email = strtolower(trim((string) config('seeders.admin.email')));
        $admin = $email === '' ? null : User::where('email', $email)->first();
        $roles = $admin?->roles()->orderBy('name')->pluck('name')->all() ?? [];

        if (! $admin || $admin->status !== 'active' || $roles !== ['admin']) {
            throw new RuntimeException(
                'An active configured admin with only the admin role is required. Run AccountSeeder first.'
            );
        }

        return $admin;
    }

    /**
     * @param  array<int, array<string, mixed>>  $records
     * @return array<string, Room>
     */
    private function roomsForRecords(array $records): array
    {
        $codes = array_values(array_unique(array_column($records, 'room_code')));
        $rooms = Room::whereIn('code', $codes)->get()->keyBy('code');

        foreach ($codes as $code) {
            $room = $rooms->get($code);

            if (! $room || $room->status !== 'active') {
                throw new RuntimeException("Active room {$code} is required before demo bookings can be seeded.");
            }
        }

        return $rooms->all();
    }

    /**
     * @return Collection<string, User>
     */
    private function existingUsersForRecords(): Collection
    {
        $emails = array_keys(self::DEMO_USERS);
        $existingUsers = User::whereIn('email', $emails)->get()->keyBy(
            fn (User $user): string => strtolower($user->email)
        );

        foreach (self::DEMO_USERS as $email => $name) {
            $user = $existingUsers->get(strtolower($email));

            if (! $user) {
                continue;
            }

            $roles = $user->roles()->orderBy('name')->pluck('name')->all();

            if ($user->name !== "[DEMO] {$name}" || $user->status !== 'active' || $roles !== ['user']) {
                throw new RuntimeException(
                    "Existing account {$email} must be an active [DEMO] user with only the user role; no account data was changed."
                );
            }
        }

        return $existingUsers;
    }

    /** @param array<string, Room> $rooms */
    private function assertRoomCapacities(array $records, array $rooms): void
    {
        foreach ($records as $record) {
            if ($record['attendees'] > $rooms[$record['room_code']]->capacity) {
                throw new RuntimeException(
                    "Booking {$record['public_ref']} exceeds room {$record['room_code']} capacity."
                );
            }
        }
    }

    /** @return list<string> */
    private function blockingStatuses(): array
    {
        $setting = SystemSetting::where('key', 'booking_policy')->first();
        $policy = $setting?->value;

        if (is_string($policy)) {
            $policy = json_decode($policy, true);
        }

        $pendingHoldsSlot = is_array($policy)
            ? filter_var($policy['pending_holds_slot'] ?? true, FILTER_VALIDATE_BOOLEAN)
            : true;

        return $pendingHoldsSlot ? ['approved', 'pending'] : ['approved'];
    }

    /**
     * @param  array<string, Room>  $rooms
     * @param  list<string>  $blockingStatuses
     * @param  list<string>  $fixtureReferences
     */
    private function assertNoBookingConflicts(
        array $records,
        array $rooms,
        array $blockingStatuses,
        array $fixtureReferences
    ): void {
        $blockingRecords = array_values(array_filter(
            $records,
            fn (array $record): bool => in_array($record['status'], $blockingStatuses, true)
        ));

        foreach ($blockingRecords as $index => $record) {
            foreach (array_slice($blockingRecords, $index + 1) as $other) {
                if ($record['room_code'] === $other['room_code']
                    && $this->intervalsOverlap($record, $other)
                ) {
                    throw new RuntimeException(
                        "Fixture bookings {$record['public_ref']} and {$other['public_ref']} overlap in room {$record['room_code']}."
                    );
                }
            }

            $startAt = $this->dateTimeUtc($record['booking_date'], $record['start_time']);
            $endAt = $this->dateTimeUtc($record['booking_date'], $record['end_time']);
            $conflict = Booking::where('room_id', $rooms[$record['room_code']]->id)
                ->whereIn('status', $blockingStatuses)
                ->whereNotIn('public_ref', $fixtureReferences)
                ->where('start_at', '<', $endAt)
                ->where('end_at', '>', $startAt)
                ->first(['public_ref']);

            if ($conflict) {
                throw new RuntimeException(
                    "Booking {$record['public_ref']} conflicts with existing booking {$conflict->public_ref}."
                );
            }
        }
    }

    /**
     * @param  array<string, mixed>  $first
     * @param  array<string, mixed>  $second
     */
    private function intervalsOverlap(array $first, array $second): bool
    {
        $firstStart = $this->dateTimeUtc($first['booking_date'], $first['start_time']);
        $firstEnd = $this->dateTimeUtc($first['booking_date'], $first['end_time']);
        $secondStart = $this->dateTimeUtc($second['booking_date'], $second['start_time']);
        $secondEnd = $this->dateTimeUtc($second['booking_date'], $second['end_time']);

        return $firstStart->lessThan($secondEnd) && $firstEnd->greaterThan($secondStart);
    }

    /** @param  list<string>  $statuses */
    private function fixtureConflictCount(array $records, array $statuses): int
    {
        $count = 0;
        $blocking = array_values(array_filter($records, fn (array $record): bool => in_array($record['status'], $statuses, true)));

        foreach ($blocking as $index => $record) {
            foreach (array_slice($blocking, $index + 1) as $other) {
                if ($record['room_code'] === $other['room_code'] && $this->intervalsOverlap($record, $other)) {
                    $count++;
                }
            }
        }

        return $count;
    }

    /**
     * @param  array<string, Room>  $rooms
     * @param  list<string>  $statuses
     * @param  list<string>  $fixtureReferences
     */
    private function externalConflictCount(array $records, array $rooms, array $statuses, array $fixtureReferences): int
    {
        if ($statuses === []) {
            return 0;
        }

        $count = 0;

        foreach ($records as $record) {
            if (! in_array($record['status'], $statuses, true)) {
                continue;
            }

            $startAt = $this->dateTimeUtc($record['booking_date'], $record['start_time']);
            $endAt = $this->dateTimeUtc($record['booking_date'], $record['end_time']);
            $count += Booking::where('room_id', $rooms[$record['room_code']]->id)
                ->whereIn('status', $statuses)
                ->whereNotIn('public_ref', $fixtureReferences)
                ->where('start_at', '<', $endAt)
                ->where('end_at', '>', $startAt)
                ->count();
        }

        return $count;
    }

    /** @param array<string, mixed> $plan */
    private function applyPlan(array $plan, string $password): void
    {
        $users = $plan['existing_users'];
        $userRole = $plan['user_role'];

        foreach (self::DEMO_USERS as $email => $name) {
            if ($users->has(strtolower($email))) {
                continue;
            }

            $user = new User;
            $user->name = "[DEMO] {$name}";
            $user->email = $email;
            $user->campus_id = null;
            $user->email_verified_at = now();
            $user->password = $password;
            $user->status = 'active';
            $user->save();
            $user->roles()->attach($userRole->id);
            $users->put(strtolower($email), $user);
        }

        foreach ($plan['records'] as $record) {
            $user = $users->get(strtolower($record['email']));
            $room = $plan['rooms'][$record['room_code']];
            $adminId = in_array($record['status'], ['approved', 'rejected'], true)
                ? (int) $plan['admin']->id
                : null;
            $submittedAt = $this->dateAtMidnightUtc($record['submitted_date']);
            $startAt = $this->dateTimeUtc($record['booking_date'], $record['start_time']);
            $endAt = $this->dateTimeUtc($record['booking_date'], $record['end_time']);

            DB::table('bookings')->updateOrInsert(
                ['public_ref' => $record['public_ref']],
                [
                    'user_id' => $user->id,
                    'room_id' => $room->id,
                    'start_at' => $startAt,
                    'end_at' => $endAt,
                    'attendees' => $record['attendees'],
                    'purpose' => $record['purpose'],
                    'activity' => null,
                    'status' => $record['status'],
                    'approved_by' => $adminId,
                    'rejection_reason' => $record['rejection_reason'],
                    'created_at' => $submittedAt,
                    'updated_at' => $submittedAt,
                ]
            );

            $bookingId = (int) DB::table('bookings')
                ->where('public_ref', $record['public_ref'])
                ->value('id');
            $historyActorId = $adminId ?? (int) $user->id;

            DB::table('booking_status_history')->updateOrInsert(
                [
                    'booking_id' => $bookingId,
                    'note' => self::STATUS_HISTORY_NOTE,
                ],
                [
                    'actor_id' => $historyActorId,
                    'from_status' => null,
                    'to_status' => $record['status'],
                    'created_at' => $submittedAt,
                ]
            );
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $records
     * @param  array<string, User>  $users
     * @param  array<string, Room>  $rooms
     */
    private function assertExistingBookingsBelongToFixture(
        array $records,
        Collection $users,
        array $rooms,
        Collection $existingBookings
    ): void {
        foreach ($records as $record) {
            $booking = $existingBookings->get($record['public_ref']);

            if (! $booking) {
                continue;
            }

            $user = $users->get(strtolower($record['email']));

            if (! $user
                || (int) $booking->user_id !== (int) $user->id
                || (int) $booking->room_id !== (int) $rooms[$record['room_code']]->id
            ) {
                throw new RuntimeException(
                    "Booking {$record['public_ref']} is already linked to a different user or room; it was not changed."
                );
            }
        }
    }

    /**
     * @param  array<string, mixed>  $record
     */
    private function dateAtMidnightUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::TIMEZONE)->utc();
    }

    private function dateTimeUtc(string $date, string $time): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d H:i', "{$date} {$time}", self::TIMEZONE)->utc();
    }
}
