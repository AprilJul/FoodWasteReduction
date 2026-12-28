<?php

namespace App\Http\Requests\Ingredients;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class UpdateIngredientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'nama_bahan' => ['sometimes', 'required', 'string', 'max:100'],
            'satuan' => ['sometimes', 'required', 'string', 'max:30'],
            'umur_simpan_hari' => ['sometimes', 'required', 'integer', 'min:1'],
            'faktor_susut' => ['sometimes', 'required', 'numeric', 'min:0'],
            'ukuran_kemasan' => ['sometimes', 'nullable', 'numeric', 'gt:0'],
        ];
    }
}
