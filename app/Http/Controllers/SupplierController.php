<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SupplierController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('suppliers')->orderBy('nama_supplier')->paginate(20));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $data = $request->validate([
            'supplier_id' => ['required', 'string', 'size:6', 'regex:/^SUP\d{3}$/', 'unique:suppliers,supplier_id'],
            'nama_supplier' => ['required', 'string', 'max:100'], 'lama_pengiriman' => ['required', 'integer', 'min:0'],
            'kontak' => ['nullable', 'string', 'max:100'],
        ]);
        DB::table('suppliers')->insert($data + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('suppliers')->where('supplier_id', $data['supplier_id'])->first(), 201);
    }

    public function update(Request $request, string $supplierId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $data = $request->validate([
            'nama_supplier' => ['sometimes', 'required', 'string', 'max:100'],
            'lama_pengiriman' => ['sometimes', 'required', 'integer', 'min:0'], 'kontak' => ['sometimes', 'nullable', 'string', 'max:100'],
        ]);
        $data['updated_at'] = now();
        abort_unless(DB::table('suppliers')->where('supplier_id', $supplierId)->update($data) > 0, 404);

        return response()->json(DB::table('suppliers')->where('supplier_id', $supplierId)->first());
    }
}
