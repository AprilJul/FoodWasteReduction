<?php

namespace App\Http\Requests\Orders;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class StoreOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::KASIR);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'order_id' => ['required', 'string', 'size:16', 'unique:orders,order_id', 'regex:/^ORD\d{13}$/'],
            'tanggal_waktu' => ['required', 'date'],
            'details' => ['required', 'array', 'min:1'],
            'details.*.order_detail_id' => ['required', 'string', 'size:16', 'distinct', 'unique:order_details,order_detail_id', 'regex:/^ODT\d{13}$/'],
            'details.*.menu_id' => ['required', 'exists:menus,menu_id'],
            'details.*.jumlah_porsi' => ['required', 'integer', 'min:1'],
        ];
    }
}
