<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\Purchase;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchaseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF, Role::MANAGER);

        return response()->json(DB::table('purchases')->join('suppliers', 'suppliers.supplier_id', '=', 'purchases.supplier_id')
            ->orderByDesc('tanggal_pembelian')->paginate(20, ['purchases.*', 'suppliers.nama_supplier']));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF);
        $data = $request->validate([
            'purchase_id' => ['required', 'string', 'size:16', 'regex:/^PUR\d{13}$/', 'unique:purchases,purchase_id'],
            'supplier_id' => ['required', 'exists:suppliers,supplier_id'], 'purchase_plan_id' => ['required', 'exists:purchase_plans,id'],
            'tanggal_pembelian' => ['required', 'date'],
            'details' => ['required', 'array', 'min:1'],
            'details.*.purchase_detail_id' => ['required', 'string', 'size:16', 'regex:/^PDT\d{13}$/', 'distinct', 'unique:purchase_details,purchase_detail_id'],
            'details.*.ingredient_id' => ['required', 'exists:ingredients,ingredient_id'],
            'details.*.jumlah' => ['required', 'numeric', 'gt:0'], 'details.*.harga_satuan' => ['nullable', 'numeric', 'min:0'],
        ]);

        try {
            $purchase = Purchase::catatPembelian(
                Arr::except($data, 'details'),
                $data['details'],
                $request->user(),
            );
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['purchase_plan_id' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchases')->where('purchase_id', $purchase->purchase_id)->first(), 201);
    }

    public function show(Request $request, string $purchaseId): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF, Role::MANAGER);
        $purchase = DB::table('purchases')->where('purchase_id', $purchaseId)->firstOrFail();
        $purchase->details = DB::table('purchase_details')->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_details.ingredient_id')
            ->where('purchase_id', $purchaseId)->get(['purchase_details.*', 'ingredients.nama_bahan', 'ingredients.satuan']);

        return response()->json($purchase);
    }

    public function total(Request $request, string $purchaseId): JsonResponse
    {
        $this->authorizeRoles($request, Role::PURCHASING_STAFF, Role::MANAGER);
        $purchase = DB::table('purchases')->where('purchase_id', $purchaseId)->firstOrFail();
        $total = DB::table('purchase_details')->where('purchase_id', $purchaseId)
            ->selectRaw('SUM(jumlah * COALESCE(harga_satuan, 0)) as total')->value('total');

        return response()->json(['purchase_id' => $purchase->purchase_id, 'total' => (float) $total]);
    }
}
