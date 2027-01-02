<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\PurchaseRecommendation;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchaseRecommendationController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate([
            'recommendation_id' => ['required', 'string', 'size:16', 'regex:/^PRC\d{13}$/', 'unique:purchase_recommendations,recommendation_id'],
            'ingredient_id' => ['required', 'exists:ingredients,ingredient_id'],
            'schedule_id' => ['required', 'integer', 'exists:purchase_schedules,schedule_id'],
            'tanggal_evaluasi' => ['required', 'date'], 'kebutuhan_siklus' => ['required', 'numeric', 'min:0'],
            'safety_stock' => ['required', 'numeric', 'min:0'], 'stok_layak_pakai' => ['required', 'numeric', 'min:0'],
            'jumlah_disarankan' => ['required', 'numeric', 'min:0'],
        ]);
        try {
            $recommendation = PurchaseRecommendation::buatRekomendasi($data);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['schedule_id' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchase_recommendations')->where('recommendation_id', $recommendation->recommendation_id)->first(), 201);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER, Role::PURCHASING_STAFF);

        return response()->json(DB::table('purchase_recommendations')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
            ->whereNull('purchase_plan_id')->orderByDesc('tanggal_evaluasi')
            ->paginate(30, ['purchase_recommendations.*', 'ingredients.nama_bahan', 'ingredients.satuan']));
    }

    public function updateApprovedQuantity(Request $request, string $recommendationId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validate(['jumlah_disetujui' => ['required', 'numeric', 'min:0']]);
        $recommendation = PurchaseRecommendation::query()->findOrFail($recommendationId);
        try {
            $recommendation->ubahJumlahDisetujui((float) $data['jumlah_disetujui']);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['status' => $exception->getMessage()]);
        }

        return response()->json(DB::table('purchase_recommendations')->where('recommendation_id', $recommendationId)->first());
    }

    public function relativeDifference(Request $request, string $recommendationId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $item = DB::table('purchase_recommendations')->where('recommendation_id', $recommendationId)->firstOrFail();
        $recommended = (float) $item->jumlah_disarankan;
        $approved = $item->jumlah_disetujui === null ? null : (float) $item->jumlah_disetujui;
        $difference = PurchaseRecommendation::calculateRelativeDifference($recommended, $approved);

        return response()->json(['recommendation_id' => $recommendationId, 'selisih_relatif_persen' => $difference]);
    }

    public function destroy(Request $request, string $recommendationId): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $recommendation = PurchaseRecommendation::query()->findOrFail($recommendationId);
        if ($recommendation->purchase_plan_id !== null) {
            throw ValidationException::withMessages([
                'recommendation_id' => 'Rekomendasi yang sudah terikat pada purchase plan tidak dapat dihapus melalui endpoint ini.',
            ]);
        }

        $recommendation->delete();

        return response()->json(['deleted' => true, 'recommendation_id' => $recommendationId]);
    }
}
