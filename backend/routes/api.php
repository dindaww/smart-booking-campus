<?php

use App\Http\Controllers\Api\V1\AdminAnalyticsController;
use App\Http\Controllers\Api\V1\AdminBookingController;
use App\Http\Controllers\Api\V1\AdminUserController;
use App\Http\Controllers\Api\V1\AiController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BookingController;
use App\Http\Controllers\Api\V1\BookingPolicyController;
use App\Http\Controllers\Api\V1\MasterDataController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\RoomController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public catalog & policy routes
    Route::get('/booking-policy', [BookingPolicyController::class, 'show']);
    Route::get('/room-categories', [MasterDataController::class, 'categories']);
    Route::get('/facilities', [MasterDataController::class, 'facilities']);

    // PENTING: /rooms/schedule harus didaftarkan SEBELUM /rooms/{room}
    Route::get('/rooms/schedule', [RoomController::class, 'schedule']);
    Route::get('/rooms', [RoomController::class, 'index']);
    Route::get('/rooms/{room}', [RoomController::class, 'show']);
    Route::get('/rooms/{room}/availability', [RoomController::class, 'availability']);

    // Authentication routes
    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth-attempt');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth-attempt');
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:auth-attempt');
        Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:auth-attempt');

        Route::middleware(['auth:sanctum', 'active'])->group(function () {
            Route::get('/me', [AuthController::class, 'me']);
            Route::post('/logout', [AuthController::class, 'logout']);
        });
    });

    // Authenticated user routes
    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        // Profile
        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);
        Route::put('/profile/password', [ProfileController::class, 'updatePassword']);
        Route::post('/profile/photo', [ProfileController::class, 'uploadPhoto']);

        // User Bookings & Authorized Documents
        Route::get('/bookings', [BookingController::class, 'index']);
        Route::post('/bookings', [BookingController::class, 'store']);
        Route::get('/bookings/{booking}', [BookingController::class, 'show']);
        Route::match(['post', 'patch'], '/bookings/{booking}/cancel', [BookingController::class, 'cancel']);
        Route::get('/bookings/{booking}/documents/{document}/preview', [BookingController::class, 'previewDocument']);
        Route::get('/bookings/{booking}/documents/{document}/download', [BookingController::class, 'downloadDocument']);

        // Notifications
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::match(['post', 'patch'], '/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
        Route::match(['post', 'patch'], '/notifications/{notification}/read', [NotificationController::class, 'markAsRead']);

        // AI Features
        Route::prefix('ai')->middleware('throttle:ai-request')->group(function () {
            Route::post('/room-recommendations', [AiController::class, 'recommendations']);
            Route::post('/search', [AiController::class, 'search']);
            Route::post('/assistant', [AiController::class, 'assistant']);
        });

        // Admin-only routes
        Route::prefix('admin')->middleware('role:admin')->group(function () {
            // Policy
            Route::put('/booking-policy', [BookingPolicyController::class, 'update']);

            // Rooms inventory (all statuses) & mutations
            Route::get('/rooms', [RoomController::class, 'adminIndex']);
            Route::post('/rooms', [RoomController::class, 'store']);
            Route::put('/rooms/{room}', [RoomController::class, 'update']);
            Route::delete('/rooms/{room}', [RoomController::class, 'destroy']);
            Route::post('/rooms/{room}/photo', [RoomController::class, 'uploadPhoto']);

            // Facilities mutations
            Route::post('/facilities', [MasterDataController::class, 'storeFacility']);
            Route::put('/facilities/{facility}', [MasterDataController::class, 'updateFacility']);
            Route::delete('/facilities/{facility}', [MasterDataController::class, 'destroyFacility']);

            // Bookings approval & document review
            Route::get('/bookings', [AdminBookingController::class, 'index']);
            Route::patch('/bookings/{booking}/status', [AdminBookingController::class, 'updateStatus']);
            Route::get('/bookings/{booking}/documents', [AdminBookingController::class, 'documents']);
            Route::get('/bookings/{booking}/documents/{document}/preview', [AdminBookingController::class, 'previewDocument']);
            Route::get('/bookings/{booking}/documents/{document}/download', [AdminBookingController::class, 'downloadDocument']);

            // Users management
            Route::get('/users', [AdminUserController::class, 'index']);
            Route::patch('/users/{user}/status', [AdminUserController::class, 'updateStatus']);
            Route::patch('/users/{user}/roles', [AdminUserController::class, 'updateRoles']);

            // Analytics
            Route::get('/analytics/summary', [AdminAnalyticsController::class, 'summary']);
            Route::get('/analytics/rooms', [AdminAnalyticsController::class, 'rooms']);
        });
    });
});