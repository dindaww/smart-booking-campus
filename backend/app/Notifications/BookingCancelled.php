<?php
namespace App\Notifications;
use Illuminate\Notifications\Messages\MailMessage;
class BookingCancelled extends BookingEmailNotification
{
    public function toMail(object $notifiable): MailMessage { return $this->mail('Pemesanan dibatalkan', 'Dibatalkan'); }
}
