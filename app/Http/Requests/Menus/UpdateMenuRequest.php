<?php

namespace App\Http\Requests\Menus;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class UpdateMenuRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'nama_menu' => ['sometimes', 'required', 'string', 'max:100'],
            'harga_jual' => ['sometimes', 'required', 'numeric', 'min:0'],
            'status_aktif' => ['sometimes', 'boolean'],
        ];
    }
}
