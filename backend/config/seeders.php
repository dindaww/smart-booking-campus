<?php

return [
    'allow_demo_booking_in_production' => env('ALLOW_DEMO_BOOKING_SEED', false),
    'demo_booking_dry_run' => env('DEMO_BOOKING_DRY_RUN', true),
    'admin' => [
        'email' => env('SEED_ADMIN_EMAIL'),
        'password' => env('SEED_ADMIN_PASSWORD'),
        'name' => env('SEED_ADMIN_NAME', 'Admin Sarpras Undiksha'),
        'campus_id' => env('SEED_ADMIN_CAMPUS_ID', 'ADM-001'),
    ],
    'demo_student' => [
        'email' => env('SEED_DEMO_STUDENT_EMAIL', 'demo.mahasiswa@student.undiksha.ac.id'),
        'password' => env('SEED_DEMO_STUDENT_PASSWORD'),
        'name' => env('SEED_DEMO_STUDENT_NAME', '[DEMO] Mahasiswa Uji Coba'),
        'campus_id' => env('SEED_DEMO_STUDENT_CAMPUS_ID', 'DEMO-001'),
    ],
];
