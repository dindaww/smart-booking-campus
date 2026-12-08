<?php
namespace App\Notifications;
use Illuminate\Notifications\Messages\MailMessage;
class BookingApproved extends BookingEmailNotification
{
    public function toMail(object $notifiable): MailMessage { return $this->mail('Pemesanan disetujui', 'Disetujui'); }
}
