<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class ActivityLog extends Model
{
    use HasFactory;

    public const UPDATED_AT = null;

    protected $guarded = [];

    protected $casts = [
        'metadata' => 'array',
        'created_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (ActivityLog $log): void {
            $columns = Schema::getColumnListing($log->getTable());
            $actorId = $log->attributes['actor_id']
                ?? $log->attributes['actor_user_id']
                ?? $log->attributes['user_id']
                ?? $log->attributes['causer_id']
                ?? null;

            if ($actorId !== null) {
                foreach (['actor_id', 'actor_user_id', 'user_id', 'causer_id'] as $col) {
                    if (in_array($col, $columns, true)) {
                        $log->attributes[$col] = $actorId;
                        break;
                    }
                }
            }

            if (in_array('subject_type', $columns, true)) {
                $log->attributes['subject_type'] ??= 'system';
            }

            foreach (array_keys($log->attributes) as $attr) {
                if (! in_array($attr, $columns, true)) {
                    unset($log->attributes[$attr]);
                }
            }
        });
    }
}