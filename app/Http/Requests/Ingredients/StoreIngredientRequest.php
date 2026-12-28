<?php

namespace App\Http\Requests\Ingredients;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class StoreIngredientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'ingredient_id' => ['required', 'string', 'size:6', 'regex:/^ING\d{3}$/', 'unique:ingredients,ingredient_id'],
            'nama_bahan' => ['required', 'string', 'max:100'],
            'satuan' => ['required', 'string', 'max:30'],
            'umur_simpan_hari' => ['required', 'integer', 'min:1'],
            'faktor_susut' => ['required', 'numeric', 'min:0'],
            'ukuran_kemasan' => ['nullable', 'numeric', 'gt:0'],
        ];
    }
}
