<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class BookingDocument extends Model
{
    use HasFactory;

    protected $fillable = [
        'booking_id',
        'uploaded_by',
        'disk',
        'storage_path',
        'original_name',
        'mime_type',
        'size_bytes',
    ];

    protected $casts = [
        'size_bytes' => 'integer',
    ];

    protected static function booted(): void
    {
        static::deleting(function (BookingDocument $document): void {
            $disk = $document->disk ?: 'local';

            if ($document->storage_path && Storage::disk($disk)->exists($document->storage_path)) {
                Storage::disk($disk)->delete($document->storage_path);
            }
        });
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function toApiArray(bool $forAdmin = false): array
    {
        $prefix = $forAdmin
            ? "/api/v1/admin/bookings/{$this->booking_id}/documents/{$this->id}"
            : "/api/v1/bookings/{$this->booking_id}/documents/{$this->id}";

        return [
            'id' => $this->id,
            'original_name' => $this->original_name,
            'mime_type' => $this->mime_type,
            'size_bytes' => (int) $this->size_bytes,
            'preview_url' => "{$prefix}/preview",
            'download_url' => "{$prefix}/download",
            'created_at' => $this->created_at?->utc()->toISOString(),
        ];
    }
}