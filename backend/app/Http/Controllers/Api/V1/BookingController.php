<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Booking\StoreBookingRequest;
use App\Models\ActivityLog;
use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\BookingStatusHistory;
use App\Models\Notification;
use App\Models\Room;
use App\Models\User;
use App\Notifications\BookingCancelled;
use App\Notifications\BookingSubmitted;
use App\Notifications\NewBookingForAdmin;
use App\Services\BookingLockService;
use App\Services\BookingPolicyService;
use Carbon\CarbonImmutable;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class BookingController extends Controller
{
    public function __construct(
        private readonly BookingPolicyService $policyService,
        private readonly BookingLockService $lockService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', 'string', 'in:all,pending,approved,rejected,cancelled'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Booking::with([
            'room:id,code,name,building,floor,capacity,image_path',
            'documents',
        ])->where('user_id', $request->user()->id);

        $status = (string) $request->input('status', '');
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
        $paginator = $query->orderByDesc('created_at')->paginate($perPage);

        return response()->json([
            'data' => collect($paginator->items())
                ->map(fn (Booking $booking) => $this->formatBooking($booking))
                ->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function store(StoreBookingRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $startUtc = CarbonImmutable::parse((string) $validated['start_at'])->utc();
        $endUtc = CarbonImmutable::parse((string) $validated['end_at'])->utc();

        $this->policyService->validateBookingInterval($startUtc, $endUtc);

        $uploadedFiles = $this->collectUploadedFiles($request);
        $storedPaths = [];

        try {
            $booking = $this->lockService->executeRoomScopedMutation(
                (int) $validated['room_id'],
                function (Room $room) use ($validated, $user, $startUtc, $endUtc, $uploadedFiles, &$storedPaths): Booking {
                    if ($room->status !== 'active') {
                        throw ValidationException::withMessages([
                            'room_id' => ['Ruangan sedang tidak aktif dan tidak dapat dipesan.'],
                        ]);
                    }

                    if ((int) $validated['attendees'] > (int) $room->capacity) {
                        throw ValidationException::withMessages([
                            'attendees' => ["Jumlah peserta ({$validated['attendees']}) melebihi kapasitas ruangan ({$room->capacity})."],
                        ]);
                    }

                    $blockingStatuses = $this->policyService->getBlockingStatuses();

                    if ($this->lockService->hasOverlappingBooking($room->id, $startUtc, $endUtc, $blockingStatuses)) {
                        abort(response()->json([
                            'message' => 'Slot waktu ruangan sudah terisi pada rentang tersebut.',
                            'code' => 'ROOM_UNAVAILABLE',
                        ], 409));
                    }

                    $booking = Booking::create([
                        'public_ref' => $this->generatePublicRef(),
                        'user_id' => $user->id,
                        'room_id' => $room->id,
                        'start_at' => $startUtc,
                        'end_at' => $endUtc,
                        'attendees' => (int) $validated['attendees'],
                        'purpose' => trim((string) $validated['purpose']),
                        'activity' => isset($validated['activity']) && trim((string) $validated['activity']) !== ''
                            ? trim((string) $validated['activity'])
                            : null,
                        'status' => 'pending',
                    ]);

                    BookingStatusHistory::create([
                        'booking_id' => $booking->id,
                        'from_status' => null,
                        'to_status' => 'pending',
                        'changed_by' => $user->id,
                        'note' => 'Pengajuan pemesanan dibuat oleh pengguna.',
                    ]);

                    foreach ($uploadedFiles as $file) {
                        $docMeta = $this->storePrivateDocument($file, $booking->id);
                        $storedPaths[] = $docMeta['storage_path'];

                        BookingDocument::create([
                            'booking_id' => $booking->id,
                            'uploaded_by' => $user->id,
                            'disk' => 'local',
                            'storage_path' => $docMeta['storage_path'],
                            'original_name' => $docMeta['original_name'],
                            'mime_type' => $docMeta['mime_type'],
                            'size_bytes' => $docMeta['size_bytes'],
                        ]);
                    }

                    ActivityLog::create([
                        'user_id' => $user->id,
                        'action' => 'booking.created',
                        'subject_type' => Booking::class,
                        'subject_id' => $booking->id,
                        'metadata' => [
                            'public_ref' => $booking->public_ref,
                            'room_id' => $room->id,
                            'documents_count' => count($uploadedFiles),
                        ],
                    ]);

                    $adminIds = User::where('status', 'active')
                        ->whereHas('roles', fn ($q) => $q->where('name', 'admin'))
                        ->pluck('id');

                    foreach ($adminIds as $adminId) {
                        Notification::create([
                            'user_id' => $adminId,
                            'type' => 'booking_submitted',
                            'title' => 'Pengajuan Pemesanan Baru',
                            'body' => "{$user->name} mengajukan {$room->name} ({$booking->public_ref}).",
                            'data' => [
                                'booking_id' => $booking->id,
                                'public_ref' => $booking->public_ref,
                            ],
                        ]);
                    }

                    return $booking->load([
                        'room:id,code,name,building,floor,capacity,image_path',
                        'documents',
                        'statusHistories',
                    ]);
                }
            );
        } catch (Throwable $e) {
            foreach ($storedPaths as $path) {
                if (Storage::disk('local')->exists($path)) {
                    Storage::disk('local')->delete($path);
                }
            }

            throw $e;
        }

        // Email dijadwalkan setelah transaksi booking berhasil commit.
        try {
            $booking->user->notify(new BookingSubmitted($booking, $this->policyService->getTimezone()));
            $admins = User::where('status', 'active')->whereHas('roles', fn ($q) => $q->where('name', 'admin'))->get();
            NotificationFacade::send($admins, new NewBookingForAdmin($booking, $this->policyService->getTimezone()));
        } catch (Throwable) {
            Log::warning('Booking notification dispatch failed.');
        }

        return response()->json([
            'data' => $this->formatBooking($booking),
            'meta' => [
                'message' => 'Pengajuan pemesanan ruangan berhasil dikirim.',
            ],
        ], 201);
    }

    public function show(Booking $booking): JsonResponse
    {
        Gate::authorize('view', $booking);

        $booking->load([
            'room:id,code,name,building,floor,capacity,image_path',
            'documents',
            'statusHistories.changedBy:id,name',
        ]);

        return response()->json([
            'data' => $this->formatBooking($booking),
        ]);
    }

    public function cancel(Request $request, Booking $booking): JsonResponse
    {
        Gate::authorize('cancel', $booking);

        $user = $request->user();

        $updatedBooking = $this->lockService->executeRoomScopedMutation(
            (int) $booking->room_id,
            function () use ($booking, $user): Booking {
                $lockedBooking = Booking::whereKey($booking->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if (! in_array($lockedBooking->status, ['pending', 'approved'], true)) {
                    abort(response()->json([
                        'message' => 'Pemesanan tidak dapat dibatalkan pada status saat ini.',
                        'code' => 'INVALID_STATUS_TRANSITION',
                    ], 409));
                }

                if ($lockedBooking->start_at->lte(now())) {
                    abort(response()->json([
                        'message' => 'Pemesanan yang sudah dimulai tidak dapat dibatalkan.',
                        'code' => 'BOOKING_ALREADY_STARTED',
                    ], 409));
                }

                $previousStatus = $lockedBooking->status;

                $lockedBooking->update([
                    'status' => 'cancelled',
                ]);

                BookingStatusHistory::create([
                    'booking_id' => $lockedBooking->id,
                    'from_status' => $previousStatus,
                    'to_status' => 'cancelled',
                    'changed_by' => $user->id,
                    'note' => 'Dibatalkan oleh pengguna.',
                ]);

                ActivityLog::create([
                    'actor_user_id' => $user->id,
                    'action' => 'booking.cancelled',
                    'subject_type' => Booking::class,
                    'subject_id' => $lockedBooking->id,
                    'metadata' => ['public_ref' => $lockedBooking->public_ref],
                ]);

                return $lockedBooking->fresh([
                    'room:id,code,name,building,floor,capacity,image_path',
                    'documents',
                    'statusHistories',
                ]);
            }
        );

        try {
            $updatedBooking->user->notify(new BookingCancelled($updatedBooking, $this->policyService->getTimezone()));
        } catch (Throwable) {
            Log::warning('Booking notification dispatch failed.');
        }

        return response()->json([
            'data' => $this->formatBooking($updatedBooking),
            'meta' => ['message' => 'Pemesanan berhasil dibatalkan.'],
        ]);
    }

    public function previewDocument(Booking $booking, BookingDocument $document): StreamedResponse
    {
        $this->authorizeDocumentAccess($booking, $document);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk($document->disk ?: 'local');
        if (! $disk->exists($document->storage_path)) {
            abort(404, 'Berkas dokumen tidak ditemukan.');
        }

        return $disk->response($document->storage_path, $document->original_name, [
            'Content-Type' => $document->mime_type,
            'Content-Disposition' => 'inline; filename="' . addslashes($document->original_name) . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function downloadDocument(Booking $booking, BookingDocument $document): StreamedResponse
    {
        $this->authorizeDocumentAccess($booking, $document);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk($document->disk ?: 'local');
        if (! $disk->exists($document->storage_path)) {
            abort(404, 'Berkas dokumen tidak ditemukan.');
        }

        return $disk->download($document->storage_path, $document->original_name, [
            'Content-Type' => $document->mime_type,
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function formatBooking(Booking $booking, bool $forAdmin = false): array
    {
        $documents = $booking->relationLoaded('documents')
            ? $booking->documents->map(fn (BookingDocument $doc) => $doc->toApiArray($forAdmin))->values()->all()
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
            'updated_at' => $booking->updated_at?->utc()->toISOString(),
            'room' => $booking->relationLoaded('room') && $booking->room ? [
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
            'status_histories' => $booking->relationLoaded('statusHistories')
                ? $booking->statusHistories->map(fn ($h) => [
                    'id' => $h->id,
                    'from_status' => $h->from_status,
                    'to_status' => $h->to_status,
                    'note' => $h->note,
                    'created_at' => $h->created_at?->utc()->toISOString(),
                ])->values()->all()
                : [],
        ];
    }

    private function authorizeDocumentAccess(Booking $booking, BookingDocument $document): void
    {
        if ((int) $document->booking_id !== (int) $booking->id) {
            abort(404, 'Dokumen tidak terkait dengan pemesanan ini.');
        }

        Gate::authorize('viewDocuments', $booking);
    }

    /**
     * @return array<int, UploadedFile>
     */
    private function collectUploadedFiles(StoreBookingRequest $request): array
    {
        $files = [];

        if ($request->hasFile('requirement_file')) {
            $files[] = $request->file('requirement_file');
        }

        if ($request->hasFile('requirement_files')) {
            foreach ((array) $request->file('requirement_files') as $file) {
                if ($file instanceof UploadedFile) {
                    $files[] = $file;
                }
            }
        }

        return $files;
    }

    private function storePrivateDocument(UploadedFile $file, int $bookingId): array
    {
        $mime = (string) $file->getMimeType();
        $extension = match ($mime) {
            'application/pdf' => 'pdf',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };

        $filename = Str::uuid() . ".{$extension}";
        $storagePath = Storage::disk('local')->putFileAs("booking-documents/{$bookingId}", $file, $filename);

        $rawOriginal = basename((string) $file->getClientOriginalName());
        $cleanOriginal = preg_replace('/[^\w\.\-\s\(\)]+/u', '_', $rawOriginal) ?: "document.{$extension}";

        return [
            'storage_path' => (string) $storagePath,
            'original_name' => mb_substr($cleanOriginal, 0, 200),
            'mime_type' => $mime,
            'size_bytes' => (int) $file->getSize(),
        ];
    }

    private function generatePublicRef(): string
    {
        do {
            $ref = 'BK-' . now('Asia/Makassar')->format('Ymd') . '-' . strtoupper(Str::random(6));
        } while (Booking::where('public_ref', $ref)->exists());

        return $ref;
    }
}
