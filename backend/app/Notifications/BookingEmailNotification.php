<?php

namespace App\Notifications;

use App\Models\Booking;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

abstract class BookingEmailNotification extends Notification implements \Illuminate\Contracts\Queue\ShouldQueue
{
    use Queueable;

    public function __construct(public Booking $booking, protected string $timezone) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    protected function mail(string $subject, string $status, ?string $reason = null): MailMessage
    {
        $booking = $this->booking->loadMissing(['user', 'room']);
        $start = $booking->start_at?->setTimezone($this->timezone)->format('Y-m-d H:i');
        $end = $booking->end_at?->setTimezone($this->timezone)->format('H:i');

        $message = (new MailMessage)
            ->subject($subject)
            ->greeting('Halo '.($booking->user?->name ?? 'pengguna'))
            ->line('Ruangan: '.($booking->room?->name ?? '-'))
            ->line("Tanggal dan waktu: {$start} - {$end} ({$this->timezone})")
            ->line('Status: '.$status);

        if ($reason) {
            $message->line('Alasan: '.$reason);
        }

        return $message;
    }
}
