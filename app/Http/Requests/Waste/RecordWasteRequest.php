<?php

namespace App\Http\Requests\Waste;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class RecordWasteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::KITCHEN_STAFF);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'waste_id' => ['required', 'string', 'size:16', 'regex:/^WST\d{13}$/', 'unique:waste_records,waste_id'],
            'batch_id' => ['required', 'exists:inventory_batches,batch_id'],
            'tanggal' => ['required', 'date'],
            'jumlah_terbuang' => ['required', 'numeric', 'gt:0'],
            'alasan' => ['required', 'string', 'max:255'],
        ];
    }
}
