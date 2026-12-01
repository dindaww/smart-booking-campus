<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'role' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'in:all,active,inactive'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $hasIsActive = Schema::hasColumn('users', 'is_active');
        $query = User::with('roles:id,name');

        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                    ->orWhere('email', 'like', "%{$term}%")
                    ->orWhere('campus_id', 'like', "%{$term}%");
            });
        }

        if ($request->filled('role') && $request->input('role') !== 'all') {
            $roleName = (string) $request->input('role');
            $query->whereHas('roles', fn ($q) => $q->where('name', $roleName));
        }

        if ($request->filled('status') && $request->input('status') !== 'all') {
            $wantActive = $request->input('status') === 'active';
            if ($hasIsActive) {
                $query->where('is_active', $wantActive);
            } else {
                $query->where('status', $wantActive ? 'active' : 'inactive');
            }
        }

        $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
        $paginator = $query->orderByDesc('created_at')->paginate($perPage);

        return response()->json([
            'data' => collect($paginator->items())->map(function (User $u) use ($hasIsActive): array {
                $active = $hasIsActive
                    ? (bool) $u->is_active
                    : ($u->status === 'active');

                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'campus_id' => $u->campus_id,
                    'department' => $u->department ?? null,
                    'status' => $u->status ?? ($active ? 'active' : 'inactive'),
                    'is_active' => $active,
                    'roles' => $u->roles->pluck('name')->values()->all(),
                    'created_at' => $u->created_at?->utc()->toISOString(),
                ];
            })->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function updateStatus(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'string', 'in:active,inactive,suspended'],
        ]);

        if (! array_key_exists('is_active', $validated) && ! array_key_exists('status', $validated)) {
            return response()->json([
                'message' => 'Field is_active atau status wajib diisi.',
                'code' => 'VALIDATION_ERROR',
            ], 422);
        }

        $actor = $request->user();
        $isActive = array_key_exists('is_active', $validated)
            ? (bool) $validated['is_active']
            : ($validated['status'] === 'active');

        if ((int) $actor->id === (int) $user->id && ! $isActive) {
            return response()->json([
                'message' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
                'code' => 'SELF_DEACTIVATION_FORBIDDEN',
            ], 422);
        }

        if (! $isActive && $user->hasRole('admin') && $this->countActiveAdmins() <= 1) {
            return response()->json([
                'message' => 'Tidak dapat menonaktifkan administrator aktif terakhir di sistem.',
                'code' => 'LAST_ADMIN_PROTECTED',
            ], 409);
        }

        $hasIsActive = Schema::hasColumn('users', 'is_active');
        $updatePayload = $hasIsActive
            ? ['is_active' => $isActive]
            : ['status' => $validated['status'] ?? ($isActive ? 'active' : 'inactive')];

        $user->update($updatePayload);

        ActivityLog::create([
            'actor_user_id' => $actor->id,
            'action' => $isActive ? 'user.activated' : 'user.deactivated',
            'subject_type' => User::class,
            'subject_id' => $user->id,
        ]);

        return response()->json([
            'data' => [
                'id' => $user->id,
                'status' => $user->status ?? ($isActive ? 'active' : 'inactive'),
                'is_active' => $isActive,
            ],
            'meta' => ['message' => 'Status akun pengguna berhasil diperbarui.'],
        ]);
    }

    public function updateRoles(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['string', 'exists:roles,name'],
        ]);

        $actor = $request->user();
        $newRoles = array_values(array_unique($validated['roles']));
        $keepsAdmin = in_array('admin', $newRoles, true);

        if ((int) $actor->id === (int) $user->id && ! $keepsAdmin) {
            return response()->json([
                'message' => 'Anda tidak dapat mencabut peran admin dari akun Anda sendiri.',
                'code' => 'SELF_DEMOTION_FORBIDDEN',
            ], 422);
        }

        if ($user->hasRole('admin') && ! $keepsAdmin && $this->countActiveAdmins() <= 1) {
            return response()->json([
                'message' => 'Tidak dapat mencabut peran admin dari administrator aktif terakhir.',
                'code' => 'LAST_ADMIN_PROTECTED',
            ], 409);
        }

        $roleIds = Role::whereIn('name', $newRoles)->pluck('id')->all();
        $user->roles()->sync($roleIds);

        ActivityLog::create([
            'actor_user_id' => $actor->id,
            'action' => 'user.roles_updated',
            'subject_type' => User::class,
            'subject_id' => $user->id,
            'metadata' => ['roles' => $newRoles],
        ]);

        return response()->json([
            'data' => [
                'id' => $user->id,
                'roles' => $user->roles()->pluck('name')->values()->all(),
            ],
            'meta' => ['message' => 'Peran pengguna berhasil diperbarui.'],
        ]);
    }

    private function countActiveAdmins(): int
    {
        $query = User::whereHas('roles', fn ($q) => $q->where('name', 'admin'));

        if (Schema::hasColumn('users', 'is_active')) {
            $query->where('is_active', true);
        } elseif (Schema::hasColumn('users', 'status')) {
            $query->where('status', 'active');
        }

        return $query->count();
    }
}