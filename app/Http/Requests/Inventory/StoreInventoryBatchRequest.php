<?php

namespace App\Http\Requests\Inventory;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class StoreInventoryBatchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::PURCHASING_STAFF);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'batch_id' => ['required', 'string', 'size:16', 'regex:/^IBT\d{13}$/', 'unique:inventory_batches,batch_id'],
            'ingredient_id' => ['required', 'exists:ingredients,ingredient_id'],
            'jumlah_stok' => ['required', 'numeric', 'gt:0'],
            'tanggal_masuk' => ['required', 'date'],
            'tanggal_kedaluwarsa' => ['required', 'date', 'after_or_equal:tanggal_masuk'],
        ];
    }
}
