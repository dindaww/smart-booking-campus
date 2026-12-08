<?php
namespace App\Notifications;
use Illuminate\Notifications\Messages\MailMessage;
class BookingSubmitted extends BookingEmailNotification
{
    public function toMail(object $notifiable): MailMessage { return $this->mail('Pengajuan pemesanan diterima', 'Menunggu persetujuan'); }
}
