<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new \RuntimeException(
                'DatabaseSeeder is disabled in production. Run ProductionSeeder, RoomSeeder, and AccountSeeder explicitly.'
            );
        }

        $this->call([
            AccountSeeder::class,
            ProductionSeeder::class,
            RoomSeeder::class,
        ]);
    }
}
