<?php

namespace App\Http\Requests\Suppliers;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class StoreSupplierRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::PURCHASING_STAFF);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'supplier_id' => ['required', 'string', 'size:6', 'regex:/^SUP\d{3}$/', 'unique:suppliers,supplier_id'],
            'nama_supplier' => ['required', 'string', 'max:100'],
            'lama_pengiriman' => ['required', 'integer', 'min:0'],
            'kontak' => ['nullable', 'string', 'max:100'],
        ];
    }
}
