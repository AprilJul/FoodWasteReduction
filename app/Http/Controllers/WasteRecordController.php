<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\Waste\RecordWasteRequest;
use App\Models\InventoryBatch;
use App\Models\WasteRecord;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WasteRecordController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF, Role::MANAGER, Role::PURCHASING_STAFF);

        return response()->json(DB::table('waste_records')->join('ingredients', 'ingredients.ingredient_id', '=', 'waste_records.ingredient_id')
            ->orderByDesc('tanggal')->paginate(30, ['waste_records.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function record(RecordWasteRequest $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::KITCHEN_STAFF);
        $data = $request->validated();

        $batch = InventoryBatch::query()->whereKey($data['batch_id'])->firstOrFail();
        $waste = new WasteRecord($data + [
            'ingredient_id' => $batch->ingredient_id,
            'recorded_by' => $request->user()->id,
        ]);

        try {
            $waste->catatWaste();
        } catch (DomainException) {
            throw ValidationException::withMessages(['jumlah_terbuang' => 'Jumlah limbah melebihi stok batch.']);
        }

        return response()->json($waste->fresh(), 201);
    }
}
