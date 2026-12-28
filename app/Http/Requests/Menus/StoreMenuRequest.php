<?php

namespace App\Http\Requests\Menus;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class StoreMenuRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'menu_id' => ['required', 'string', 'size:16', 'regex:/^MNU\d{13}$/', 'unique:menus,menu_id'],
            'nama_menu' => ['required', 'string', 'max:100'],
            'harga_jual' => ['required', 'numeric', 'min:0'],
            'status_aktif' => ['sometimes', 'boolean'],
        ];
    }
}
