<?php

namespace App\Http\Requests\Menus;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class AddMenuRecipeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $menuId = (string) $this->route('menuId');

        return [
            'recipe_detail_id' => ['required', 'string', 'size:6', 'regex:/^RCD\d{3}$/', 'unique:recipe_details,recipe_detail_id'],
            'ingredient_id' => ['required', 'exists:ingredients,ingredient_id', 'unique:recipe_details,ingredient_id,NULL,recipe_detail_id,menu_id,'.$menuId],
            'jumlah_per_porsi' => ['required', 'numeric', 'gt:0'],
        ];
    }
}
