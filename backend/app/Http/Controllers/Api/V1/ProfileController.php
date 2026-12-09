<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class ProfileController extends Controller
{
    private function formatProfile(User $user): array
    {
        $user->loadMissing('roles');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'campus_id' => $user->campus_id,
            'status' => $user->status,
            'avatar_url' => $user->avatar_path ? Storage::disk('public')->url($user->avatar_path) : null,
            'roles' => $user->roles->pluck('name')->values(),
            'created_at' => $user->created_at?->toISOString(),
        ];
    }

    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->formatProfile($request->user()),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'campus_id' => ['nullable', 'string', 'max:50', Rule::unique('users', 'campus_id')->ignore($user->getKey())],
        ]);

        $user->update($validated);

        return response()->json([
            'data' => $this->formatProfile($user->fresh()),
            'meta' => ['message' => 'Profile updated successfully.'],
        ]);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'confirmed', 'different:current_password', Password::min(8)->letters()->numbers()],
        ]);

        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'remember_token' => Str::random(60),
        ])->save();

        // Rotasi ID sesi aktif & cabut sesi di perangkat lain demi keamanan
        $currentSessionId = $request->session()->getId();
        DB::table('sessions')
            ->where('user_id', $user->id)
            ->where('id', '!=', $currentSessionId)
            ->delete();
        $request->session()->regenerate();

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }

    public function uploadPhoto(Request $request): JsonResponse
    {
        $request->validate([
            'photo' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048', // Maksimal 2 MB
                'dimensions:min_width=50,min_height=50,max_width=4096,max_height=4096',
            ],
        ]);

        $user = $request->user();
        $file = $request->file('photo');
        $rawContent = file_get_contents($file->getRealPath());
        $filename = 'avatars/'.Str::uuid().'.jpg';

        if (function_exists('imagecreatefromstring')) {
            $image = @imagecreatefromstring($rawContent);
            if ($image === false) {
                return response()->json([
                    'message' => 'Invalid or corrupted image file.',
                    'code' => 'INVALID_IMAGE',
                ], 422);
            }

            // Kanvas putih mencegah PNG/WebP transparan berlatar hitam saat dikonversi ke JPEG
            $width = imagesx($image);
            $height = imagesy($image);
            $canvas = imagecreatetruecolor($width, $height);
            $white = imagecolorallocate($canvas, 255, 255, 255);
            imagefill($canvas, 0, 0, $white);
            imagecopy($canvas, $image, 0, 0, 0, 0, $width, $height);

            ob_start();
            imagejpeg($canvas, null, 85);
            $cleanBinary = ob_get_clean();
            unset($image, $canvas);

            Storage::disk('public')->put($filename, $cleanBinary);
        } else {
            $filename = $file->store('avatars', 'public');
        }

        // Hapus foto lama jika ada
        if ($user->avatar_path && Storage::disk('public')->exists($user->avatar_path)) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $user->update(['avatar_path' => $filename]);

        return response()->json([
            'data' => [
                'photo_url' => Storage::disk('public')->url($filename),
            ],
        ]);
    }

    public function deletePhoto(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->avatar_path && Storage::disk('public')->exists($user->avatar_path)) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $user->update(['avatar_path' => null]);

        return response()->json([
            'message' => 'Profile photo removed.',
        ]);
    }
}
