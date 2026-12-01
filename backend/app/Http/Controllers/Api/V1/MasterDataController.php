<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Facility;
use App\Models\RoomCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MasterDataController extends Controller
{
    public function categories(): JsonResponse
    {
        return response()->json([
            'data' => RoomCategory::orderBy('name')->get(),
        ]);
    }

    public function facilities(): JsonResponse
    {
        return response()->json([
            'data' => Facility::orderBy('name')->get(),
        ]);
    }

    public function storeFacility(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:facilities,name'],
        ]);

        $facility = Facility::create($validated);

        ActivityLog::create([
            'actor_id' => $request->user()->id,
            'action' => 'facility.created',
            'subject_type' => Facility::class,
            'subject_id' => $facility->id,
            'metadata' => ['name' => $facility->name],
        ]);

        return response()->json(['data' => $facility], 201);
    }

    public function updateFacility(Request $request, Facility $facility): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:facilities,name,' . $facility->id],
        ]);

        $facility->update($validated);

        ActivityLog::create([
            'actor_id' => $request->user()->id,
            'action' => 'facility.updated',
            'subject_type' => Facility::class,
            'subject_id' => $facility->id,
            'metadata' => ['name' => $facility->name],
        ]);

        return response()->json(['data' => $facility]);
    }

    public function destroyFacility(Request $request, Facility $facility): JsonResponse
    {
        if ($facility->rooms()->exists()) {
            return response()->json([
                'message' => 'Cannot delete facility because it is still assigned to one or more rooms.',
                'code' => 'FACILITY_IN_USE',
            ], 409);
        }

        $id = $facility->id;
        $name = $facility->name;
        $facility->delete();

        ActivityLog::create([
            'actor_id' => $request->user()->id,
            'action' => 'facility.deleted',
            'subject_type' => Facility::class,
            'subject_id' => $id,
            'metadata' => ['name' => $name],
        ]);

        return response()->json(['message' => 'Facility deleted successfully.']);
    }
}