<?php

namespace App\Http\Requests\Ai;

use Illuminate\Foundation\Http\FormRequest;

class RoomRecommendationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'attendees' => ['required', 'integer', 'min:1', 'max:5000'],
            // Rentang waktu harus lengkap: tidak boleh hanya salah satu.
            'start_at' => ['nullable', 'required_with:end_at', 'date'],
            'end_at' => ['nullable', 'required_with:start_at', 'date', 'after:start_at'],
            'building' => ['nullable', 'string', 'max:100'],
            'activity_type' => ['nullable', 'string', 'max:150'],
            'facility_ids' => ['nullable', 'array', 'max:20'],
            'facility_ids.*' => ['integer', 'exists:facilities,id'],
            'facilities' => ['nullable', 'array', 'max:20'],
            'facilities.*' => ['string', 'max:100'],
        ];
    }
}
