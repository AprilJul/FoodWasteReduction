<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchaseRecommendationController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $data = $request->validate([
            'recommendation_id' => ['required', 'string', 'size:16', 'regex:/^PRC\d{13}$/', 'unique:purchase_recommendations,recommendation_id'],
            'ingredient_id' => ['required', 'exists:ingredients,ingredient_id'],
            'schedule_id' => ['required', 'integer', 'exists:purchase_schedules,schedule_id'],
            'tanggal_evaluasi' => ['required', 'date'], 'kebutuhan_siklus' => ['required', 'numeric', 'min:0'],
            'safety_stock' => ['required', 'numeric', 'min:0'], 'stok_layak_pakai' => ['required', 'numeric', 'min:0'],
            'jumlah_disarankan' => ['required', 'numeric', 'min:0'],
        ]);
        abort_unless(DB::table('purchase_schedules')->where('schedule_id', $data['schedule_id'])->where('aktif', true)->exists(), 422, 'Jadwal pembelian tidak aktif.');
        $targetStock = (float) $data['kebutuhan_siklus'] + (float) $data['safety_stock'];
        DB::table('purchase_recommendations')->insert($data + [
            'target_stock' => $targetStock, 'created_at' => now(), 'updated_at' => now(),
        ]);

        return response()->json(DB::table('purchase_recommendations')->where('recommendation_id', $data['recommendation_id'])->first(), 201);
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);

        return response()->json(DB::table('purchase_recommendations')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
            ->whereNull('purchase_plan_id')->orderByDesc('tanggal_evaluasi')
            ->paginate(30, ['purchase_recommendations.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function updateApprovedQuantity(Request $request, string $recommendationId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER), 403);
        $data = $request->validate(['jumlah_disetujui' => ['required', 'numeric', 'min:0']]);
        $recommendation = DB::table('purchase_recommendations')->where('recommendation_id', $recommendationId)->firstOrFail();
        $plan = $recommendation->purchase_plan_id
            ? DB::table('purchase_plans')->where('id', $recommendation->purchase_plan_id)->first()
            : null;
        if (! $plan || $plan->status !== 'MENUNGGU') {
            throw ValidationException::withMessages(['status' => 'Jumlah hanya dapat diubah selama purchase plan menunggu persetujuan.']);
        }
        DB::table('purchase_recommendations')->where('recommendation_id', $recommendationId)
            ->update(['jumlah_disetujui' => $data['jumlah_disetujui'], 'updated_at' => now()]);

        return response()->json(DB::table('purchase_recommendations')->where('recommendation_id', $recommendationId)->first());
    }

    public function relativeDifference(Request $request, string $recommendationId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $item = DB::table('purchase_recommendations')->where('recommendation_id', $recommendationId)->firstOrFail();
        $recommended = (float) $item->jumlah_disarankan;
        $approved = $item->jumlah_disetujui === null ? null : (float) $item->jumlah_disetujui;
        $difference = $approved === null ? null : ($recommended == 0.0 ? ($approved == 0.0 ? 0.0 : null) : abs($approved - $recommended) / $recommended * 100);

        return response()->json(['recommendation_id' => $recommendationId, 'selisih_relatif_persen' => $difference]);
    }
}
