<?php

namespace App\Http\Requests\Suppliers;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class UpdateSupplierRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::PURCHASING_STAFF);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'nama_supplier' => ['sometimes', 'required', 'string', 'max:100'],
            'lama_pengiriman' => ['sometimes', 'required', 'integer', 'min:0'],
            'kontak' => ['sometimes', 'nullable', 'string', 'max:100'],
        ];
    }
}
