<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\Suppliers\StoreSupplierRequest;
use App\Http\Requests\Suppliers\UpdateSupplierRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SupplierController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF);

        return response()->json(DB::table('suppliers')->orderBy('nama_supplier')->paginate(20));
    }

    public function store(StoreSupplierRequest $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF);
        $data = $request->validated();
        DB::table('suppliers')->insert($data + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('suppliers')->where('supplier_id', $data['supplier_id'])->first(), 201);
    }

    public function update(UpdateSupplierRequest $request, string $supplierId): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF);
        $data = $request->validated();
        $data['updated_at'] = now();
        abort_unless(DB::table('suppliers')->where('supplier_id', $supplierId)->update($data) > 0, 404);

        return response()->json(DB::table('suppliers')->where('supplier_id', $supplierId)->first());
    }
}
