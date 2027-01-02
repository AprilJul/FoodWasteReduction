<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\SpecialDays\StoreSpecialDayRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class SpecialDayController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);

        return response()->json(DB::table('special_days')->orderBy('tanggal')->paginate(30));
    }

    public function store(StoreSpecialDayRequest $request): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $data = $request->validated();
        $id = DB::table('special_days')->insertGetId($data + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(DB::table('special_days')->where('id', $id)->first(), 201);
    }

    public function isSpecialDay(Request $request, string $date): JsonResponse
    {
        $this->authorizeRoles($request, Role::MANAGER);
        $validator = Validator::make(['date' => $date], [
            'date' => ['required', 'date_format:Y-m-d'],
        ]);
        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        $specialDay = DB::table('special_days')->whereDate('tanggal', $date)->first();

        return response()->json(['tanggal' => $date, 'is_special_day' => $specialDay !== null, 'keterangan' => $specialDay?->keterangan]);
    }
}
