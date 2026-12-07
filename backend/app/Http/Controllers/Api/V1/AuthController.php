<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password as PasswordBroker;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    private function formatUser(User $user): array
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

    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'campus_id' => $validated['campus_id'] ?? null,
            'password' => $validated['password'], // otomatis di-hash oleh cast 'hashed'
        ]);

        $user->status = 'active';
        $user->save();

        $userRole = Role::firstOrCreate(['name' => 'user']);
        $user->roles()->sync([$userRole->id]);

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return response()->json([
            'data' => [
                'user' => $this->formatUser($user),
            ],
            'meta' => [
                'message' => 'Registration successful.',
            ],
        ], 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = [
            'email' => strtolower($request->validated('email')),
            'password' => $request->validated('password'),
        ];

        // Pesan generik agar tidak membocorkan apakah email terdaftar atau tidak
        if (! Auth::guard('web')->attempt($credentials)) {
            return response()->json([
                'message' => 'Invalid email or password.',
                'code' => 'INVALID_CREDENTIALS',
            ], 401);
        }

        /** @var User $user */
        $user = Auth::guard('web')->user();

        if ($user->status !== 'active') {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return response()->json([
                'message' => 'Your account is currently '.$user->status.'.',
                'code' => 'ACCOUNT_INACTIVE',
            ], 403);
        }

        // Rotasi session ID untuk mencegah Session Fixation
        $request->session()->regenerate();

        return response()->json([
            'data' => [
                'user' => $this->formatUser($user),
            ],
            'meta' => [
                'message' => 'Login successful.',
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'data' => [
                'user' => $this->formatUser($request->user()),
            ],
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Logged out',
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'email'],
        ]);

        // Gunakan MAIL_MAILER=log di .env saat development untuk melihat link/token reset
        PasswordBroker::sendResetLink($request->only('email'));

        // Selalu kembalikan pesan generik demi keamanan
        return response()->json([
            'message' => 'If your email is registered, a password reset link has been sent.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        $status = PasswordBroker::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();
            }
        );

        if ($status !== PasswordBroker::PASSWORD_RESET) {
            return response()->json([
                'message' => __($status),
                'code' => 'INVALID_RESET_TOKEN',
            ], 422);
        }

        return response()->json([
            'message' => 'Password has been reset successfully.',
        ]);
    }
}
