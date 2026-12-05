<?php
namespace App\Notifications;
use Illuminate\Notifications\Messages\MailMessage;
class NewBookingForAdmin extends BookingEmailNotification
{
    public function toMail(object $notifiable): MailMessage { return $this->mail('Pengajuan pemesanan baru', 'Menunggu persetujuan'); }
}
