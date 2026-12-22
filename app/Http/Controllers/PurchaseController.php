<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PurchaseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);

        return response()->json(DB::table('purchases')->join('suppliers', 'suppliers.supplier_id', '=', 'purchases.supplier_id')
            ->orderByDesc('tanggal_pembelian')->paginate(20, ['purchases.*', 'suppliers.nama_supplier']));
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate([
            'purchase_id' => ['required', 'string', 'size:16', 'regex:/^PUR\d{13}$/', 'unique:purchases,purchase_id'],
            'supplier_id' => ['required', 'exists:suppliers,supplier_id'], 'purchase_plan_id' => ['nullable', 'exists:purchase_plans,id'],
            'tanggal_pembelian' => ['required', 'date'],
            'details' => ['required', 'array', 'min:1'],
            'details.*.purchase_detail_id' => ['required', 'string', 'size:16', 'regex:/^PDT\d{13}$/', 'distinct', 'unique:purchase_details,purchase_detail_id'],
            'details.*.ingredient_id' => ['required', 'exists:ingredients,ingredient_id'],
            'details.*.jumlah' => ['required', 'numeric', 'gt:0'], 'details.*.harga_satuan' => ['nullable', 'numeric', 'min:0'],
        ]);

        $purchase = DB::transaction(function () use ($data, $request) {
            if (! empty($data['purchase_plan_id'])) {
                $plan = DB::table('purchase_plans')->where('id', $data['purchase_plan_id'])->lockForUpdate()->firstOrFail();
                abort_unless($plan->status === 'DISETUJUI', 422, 'Pembelian hanya dapat dicatat dari purchase plan yang disetujui.');
            }
            $total = 0.0;
            foreach ($data['details'] as $line) {
                $total += (float) ($line['harga_satuan'] ?? 0) * (float) $line['jumlah'];
            }
            DB::table('purchases')->insert([
                'purchase_id' => $data['purchase_id'], 'supplier_id' => $data['supplier_id'],
                'purchase_plan_id' => $data['purchase_plan_id'] ?? null, 'tanggal_pembelian' => $data['tanggal_pembelian'],
                'harga_total' => $total, 'recorded_by' => $request->user()->id, 'created_at' => now(), 'updated_at' => now(),
            ]);
            foreach ($data['details'] as $line) {
                DB::table('purchase_details')->insert($line + [
                    'purchase_id' => $data['purchase_id'], 'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            return DB::table('purchases')->where('purchase_id', $data['purchase_id'])->first();
        });

        return response()->json($purchase, 201);
    }

    public function show(Request $request, string $purchaseId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $purchase = DB::table('purchases')->where('purchase_id', $purchaseId)->firstOrFail();
        $purchase->details = DB::table('purchase_details')->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_details.ingredient_id')
            ->where('purchase_id', $purchaseId)->get(['purchase_details.*', 'ingredients.nama_bahan', 'ingredients.satuan']);

        return response()->json($purchase);
    }

    public function total(Request $request, string $purchaseId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::PURCHASING_STAFF) || $request->user()->hasRole(Role::MANAGER), 403);
        $purchase = DB::table('purchases')->where('purchase_id', $purchaseId)->firstOrFail();
        $total = DB::table('purchase_details')->where('purchase_id', $purchaseId)
            ->selectRaw('SUM(jumlah * COALESCE(harga_satuan, 0)) as total')->value('total');

        return response()->json(['purchase_id' => $purchase->purchase_id, 'total' => (float) $total]);
    }
}
