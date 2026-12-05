<?php
namespace App\Notifications;
use Illuminate\Notifications\Messages\MailMessage;
class BookingRejected extends BookingEmailNotification
{
    public function toMail(object $notifiable): MailMessage { return $this->mail('Pemesanan ditolak', 'Ditolak', $this->booking->rejection_reason); }
}
