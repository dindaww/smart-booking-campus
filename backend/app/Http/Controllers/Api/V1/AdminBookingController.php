<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Booking\UpdateBookingStatusRequest;
use App\Models\ActivityLog;
use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\BookingStatusHistory;
use App\Models\Notification;
use App\Models\Room;
use App\Notifications\BookingApproved;
use App\Notifications\BookingRejected;
use App\Services\BookingLockService;
use App\Services\BookingPolicyService;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminBookingController extends Controller
{
    public function __construct(
        private readonly BookingPolicyService $policyService,
        private readonly BookingLockService $lockService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', 'in:all,pending,approved,rejected,cancelled'],
            'room_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Booking::with([
            'user',
            'room:id,code,name,building,floor,capacity,image_path',
            'documents',
        ]);

        if ($request->filled('q')) {$term = trim((string) $request->input('q'));$query->where(function ($q) use ($term) {
                $q->where('public_ref', 'like', "\%{$term}%")
                    ->orWhereHas('user', function ($uq) use ($term) {
                        $uq->where('name', 'like', "\%{$term}%")
                            ->orWhere('email', 'like', "%{$term}%");
                    });
            });
        }

        $status = (string)$request->input('status', '');
        if ($status !== '' &&$status !== 'all') {
            $query->where('status',$status);
        }

        if ($request->filled('room_id')) {
            $query->where('room_id', (int)$request->input('room_id'));
        }

        if ($request->filled('from')) {$fromUtc = $this->policyService->parseFilterBoundaryToUtc((string)$request->input('from'), false);
            $query->where('end_at', '>',$fromUtc);
        }

        if ($request->filled('to')) {$toUtc = $this->policyService->parseFilterBoundaryToUtc((string)$request->input('to'), true);
            $query->where('start_at', '<=',$toUtc);
        }

        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);$paginator = $query->orderByDesc('created_at')->paginate($perPage);

        return response()->json([
            'data' => collect($paginator->items())
                ->map(fn (Booking $booking) => $this->formatAdminBooking($booking))
                ->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * PATCH /api/v1/admin/bookings/{booking}/status
     * Mengunci Room TERLEBIH DAHULU baru Booking agar identik dengan BookingController::store (bebas deadlock).
     */
    public function updateStatus(UpdateBookingStatusRequest $request, Booking$booking): JsonResponse
    {
        $validated =$request->validated();
        $admin =$request->user();
        $newStatus = (string)$validated['status'];
        $rejectionReason =$newStatus === 'rejected'
            ? trim((string) ($validated['rejection_reason'] ?? ''))
            : null;

        // Ambil room_id tanpa lock pada bookings terlebih dahulu agar urutan lock selalu: rooms -> bookings
        $roomId = (int) Booking::whereKey($booking->id)->value('room_id');

        $updatedBooking = $this->lockService->executeRoomScopedMutation($roomId,
            function (Room $room) use ($booking,$admin, $newStatus,$rejectionReason): Booking {
                $lockedBooking = Booking::whereKey($booking->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($lockedBooking->status !== 'pending') {
                    abort(response()->json([
                        'message' => "Hanya pemesanan berstatus pending yang dapat diproses (status saat ini: {$lockedBooking->status}).",
                        'code' => 'INVALID_STATUS_TRANSITION',
                    ], 409));
                }

                if ($newStatus === 'approved') {
                    if ($room->status !== 'active') {
                        abort(response()->json([
                            'message' => 'Tidak dapat menyetujui pemesanan karena ruangan sedang tidak aktif.',
                            'code' => 'ROOM_INACTIVE',
                        ], 409));
                    }

                    $hasConflict = $this->lockService->hasOverlappingBooking($room->id,
                        $lockedBooking->start_at,$lockedBooking->end_at,
                        ['approved'],
                        $lockedBooking->id
                    );

                    if ($hasConflict) {
                        abort(response()->json([
                            'message' => 'Terdapat pemesanan lain yang sudah disetujui pada rentang waktu yang beririsan.',
                            'code' => 'ROOM_UNAVAILABLE',
                        ], 409));
                    }
                }

                $updatePayload = ['status' => $newStatus];
                    if (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'approved_by')) {
                        $updatePayload['approved_by'] = \Illuminate\Support\Facades\Auth::id();
                    } elseif (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'decided_by')) {
                        $updatePayload['decided_by'] = \Illuminate\Support\Facades\Auth::id();
                    }
                    if (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'approved_at')) { $updatePayload['approved_at'] = now(); } elseif (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'decided_at')) {
                        $updatePayload['decided_at'] = now();
                    }
                    if ($newStatus === 'rejected') {
                        $reason = $validated['rejection_reason'] ?? null;
                        if (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'rejection_reason')) {
                            $updatePayload['rejection_reason'] = $reason;
                        } elseif (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'reject_reason')) {
                            $updatePayload['reject_reason'] = $reason;
                        } elseif (\Illuminate\Support\Facades\Schema::hasColumn('bookings', 'admin_note')) {
                            $updatePayload['admin_note'] = $reason;
                        }
                    }
                    $lockedBooking->update($updatePayload);

                BookingStatusHistory::create([
                    'booking_id' => $lockedBooking->id,
                    'from_status' => 'pending',
                    'to_status' => $newStatus,
                    'changed_by' => $admin->id,
                    'note' => $newStatus === 'approved'
                        ? 'Disetujui oleh administrator.'
                        : "Ditolak oleh administrator: {$rejectionReason}",
                ]);

                ActivityLog::create([
                    'actor_user_id' => $admin->id,
                    'action' => "booking.{$newStatus}",
                    'subject_type' => Booking::class,
                    'subject_id' => $lockedBooking->id,
                    'metadata' => [
                        'public_ref' => $lockedBooking->public_ref,
                        'rejection_reason' => $rejectionReason,
                    ],
                ]);

                Notification::create([
                    'user_id' => $lockedBooking->user_id,
                    'type' => "booking_{$newStatus}",
                    'title' => $newStatus === 'approved' ? 'Pemesanan Disetujui' : 'Pemesanan Ditolak',
                    'body' => $newStatus === 'approved'
                        ? "Pengajuan {$lockedBooking->public_ref} untuk {$room->name} telah disetujui."
                        : "Pengajuan {$lockedBooking->public_ref} ditolak. Alasan: {$rejectionReason}",
                    'data' => [
                        'booking_id' => $lockedBooking->id,
                        'public_ref' => $lockedBooking->public_ref,
                        'status' => $newStatus,
                    ],
                ]);

                return $lockedBooking->fresh([
                    'user',
                    'room:id,code,name,building,floor,capacity,image_path',
                    'documents',
                ]);
            }
        );

        try {
            $notification = $newStatus === 'approved'
                ? new BookingApproved($updatedBooking, $this->policyService->getTimezone())
                : new BookingRejected($updatedBooking, $this->policyService->getTimezone());
            $updatedBooking->user->notify($notification);
        } catch (\Throwable) {
            Log::warning('Booking notification dispatch failed.');
        }

        return response()->json([
            'data' => $this->formatAdminBooking($updatedBooking),
            'meta' => [
                'message' => $newStatus === 'approved'
                    ? 'Pemesanan berhasil disetujui.'
                    : 'Pemesanan berhasil ditolak.',
            ],
        ]);
    }

    public function documents(Booking $booking): JsonResponse
    {
        $documents =$booking->documents()
            ->get()
            ->map(fn (BookingDocument $doc) =>$doc->toApiArray(true))
            ->values();

        return response()->json([
            'data' => $documents,
        ]);
    }

    public function previewDocument(Booking $booking, BookingDocument$document): StreamedResponse
    {
        if ((int) $document->booking_id !== (int)$booking->id) {
            abort(404, 'Dokumen tidak terkait dengan pemesanan ini.');
        }

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk($document->disk ?: 'local');
        if (! $disk->exists($document->storage_path)) {
            abort(404, 'Berkas dokumen tidak ditemukan.');
        }

        return $disk->response($document->storage_path,$document->original_name, [
            'Content-Type' => $document->mime_type,
            'Content-Disposition' => 'inline; filename="' . addslashes($document->original_name) . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function downloadDocument(Booking $booking, BookingDocument$document): StreamedResponse
    {
        if ((int) $document->booking_id !== (int)$booking->id) {
            abort(404, 'Dokumen tidak terkait dengan pemesanan ini.');
        }

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk($document->disk ?: 'local');
        if (! $disk->exists($document->storage_path)) {
            abort(404, 'Berkas dokumen tidak ditemukan.');
        }

        return $disk->download($document->storage_path,$document->original_name, [
            'Content-Type' => $document->mime_type,
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function formatAdminBooking(Booking $booking): array
    {
        $documents =$booking->relationLoaded('documents')
            ? $booking->documents->map(fn (BookingDocument $doc) =>$doc->toApiArray(true))->values()->all()
            : [];

        return [
            'id' => $booking->id,
            'public_ref' => $booking->public_ref,
            'user_id' => $booking->user_id,
            'room_id' => $booking->room_id,
            'start_at' => $booking->start_at?->utc()->toISOString(),
            'end_at' => $booking->end_at?->utc()->toISOString(),
            'attendees' => (int) $booking->attendees,
            'purpose' => $booking->purpose,
            'activity' => $booking->activity,
            'status' => $booking->status,
            'rejection_reason' => $booking->rejection_reason,
            'decided_by' => $booking->approved_by ?? $booking->decided_by,
            'decided_at' => ($booking->approved_at ?? $booking->decided_at)?->utc()->toISOString(),
            'created_at' => $booking->created_at?->utc()->toISOString(),
            'user' => $booking->relationLoaded('user') &&$booking->user ? [
                'id' => $booking->user->id,
                'name' => $booking->user->name,
                'email' => $booking->user->email,
                'campus_id' => $booking->user->campus_id,
                'department' => $booking->user->department ?? null,
            ] : null,
            'room' => $booking->relationLoaded('room') &&$booking->room ? [
                'id' => $booking->room->id,
                'code' => $booking->room->code,
                'name' => $booking->room->name,
                'building' => $booking->room->building,
                'floor' => (string) $booking->room->floor,
                'capacity' => (int) $booking->room->capacity,
                'image_url' => $booking->room->image_url,
            ] : null,
            'requirement_documents' => $documents,
            'requirement_file' => $documents[0] ?? null,
        ];
    }
}
