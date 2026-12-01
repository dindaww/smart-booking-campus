<?php

namespace App\Policies;

use App\Models\Booking;
use App\Models\User;

class BookingPolicy
{
    public function view(User $user, Booking $booking): bool
    {
        return $user->hasRole('admin') || (int) $booking->user_id === (int) $user->id;
    }

    public function cancel(User $user, Booking $booking): bool
    {
        if (! $user->hasRole('admin') && (int) $booking->user_id !== (int) $user->id) {
            return false;
        }

        return in_array($booking->status, ['pending', 'approved'], true);
    }

    public function viewDocuments(User $user, Booking $booking): bool
    {
        return $this->view($user, $booking);
    }
}