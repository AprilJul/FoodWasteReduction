<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\IngredientController;
use App\Http\Controllers\InventoryBatchController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\MenuPredictionController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PasswordResetRequestController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\PurchasePlanController;
use App\Http\Controllers\PurchaseRecommendationController;
use App\Http\Controllers\PurchaseScheduleController;
use App\Http\Controllers\SpecialDayController;
use App\Http\Controllers\SupplierController;
use App\Http\Controllers\UserRoleController;
use App\Http\Controllers\WasteRecordController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware('guest')->group(function () {
    Route::get('forgot-password', [PasswordResetRequestController::class, 'create'])->name('password.request');
    Route::post('forgot-password/request', [PasswordResetRequestController::class, 'store'])
        ->middleware('throttle:5,1')
        ->name('password.reset-request.store');
    Route::post('forgot-password/verify-email', [PasswordResetRequestController::class, 'sendEmailOtp'])
        ->middleware('throttle:5,1')
        ->name('password.reset-request.verify-email');
    Route::post('forgot-password/verify-otp', [PasswordResetRequestController::class, 'verifyEmailOtp'])
        ->middleware('throttle:5,1')
        ->name('password.reset-request.verify-otp');
    Route::post('forgot-password/complete', [PasswordResetRequestController::class, 'complete'])
        ->middleware('throttle:5,1')
        ->name('password.reset-request.complete');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::inertia('menus', 'frs/menus')->middleware('role:MANAGER')->name('menus');
    Route::inertia('orders', 'frs/orders')->middleware('role:KASIR,KITCHEN_STAFF')->name('orders');
    Route::inertia('inventory', 'frs/inventory')->middleware('role:MANAGER,KITCHEN_STAFF,PURCHASING_STAFF')->name('inventory');
    Route::inertia('purchasing', 'frs/purchasing')->middleware('role:MANAGER,PURCHASING_STAFF')->name('purchasing');
    Route::inertia('forecasts', 'frs/forecasts')->middleware('role:MANAGER')->name('forecasts');

    Route::prefix('api')->name('api.')->group(function () {
        Route::get('menus', [MenuController::class, 'index'])->name('menus.index');
        Route::post('menus', [MenuController::class, 'store'])->name('menus.store');
        Route::patch('menus/{menuId}', [MenuController::class, 'update'])->name('menus.update');
        Route::delete('menus/{menuId}', [MenuController::class, 'destroy'])->name('menus.destroy');
        Route::get('menus/{menuId}/active', [MenuController::class, 'isActive'])->name('menus.active');
        Route::get('menus/{menuId}/recipes', [MenuController::class, 'recipes'])->name('menus.recipes');
        Route::post('menus/{menuId}/recipes', [MenuController::class, 'addRecipe'])->name('menus.recipes.store');
        Route::patch('menus/{menuId}/recipes/{recipeDetailId}', [MenuController::class, 'updateRecipe'])->name('menus.recipes.update');
        Route::delete('menus/{menuId}/recipes/{recipeDetailId}', [MenuController::class, 'deleteRecipe'])->name('menus.recipes.destroy');
        Route::post('menus/{menuId}/predictions', [MenuPredictionController::class, 'run'])
            ->middleware('throttle:15,1')
            ->name('predictions.run');
        Route::post('predictions/{predictionId}/mape', [MenuPredictionController::class, 'mape'])->name('predictions.mape');
        Route::get('predictions/{predictionId}/ingredient-requirements', [MenuPredictionController::class, 'convertRequirements'])->name('predictions.ingredient-requirements');

        Route::get('ingredients', [IngredientController::class, 'index'])->name('ingredients.index');
        Route::post('ingredients', [IngredientController::class, 'store'])->name('ingredients.store');
        Route::patch('ingredients/{ingredientId}', [IngredientController::class, 'update'])->name('ingredients.update');
        Route::delete('ingredients/{ingredientId}', [IngredientController::class, 'destroy'])->name('ingredients.destroy');
        Route::get('ingredients/{ingredientId}/usable-stock', [IngredientController::class, 'usableStock'])->name('ingredients.usable-stock');
        Route::post('ingredients/{ingredientId}/reduce-fefo', [IngredientController::class, 'reduceFefo'])->name('ingredients.reduce-fefo');
        Route::get('inventory-batches', [InventoryBatchController::class, 'index'])->name('inventory-batches.index');
        Route::post('inventory-batches', [InventoryBatchController::class, 'store'])->name('inventory-batches.store');
        Route::get('inventory-batches/{batchId}/usable', [InventoryBatchController::class, 'usable'])->name('inventory-batches.usable');

        Route::get('orders', [OrderController::class, 'index'])->name('orders.index');
        Route::post('orders', [OrderController::class, 'store'])->name('orders.store');
        Route::get('orders/{orderId}', [OrderController::class, 'show'])->name('orders.show');
        Route::get('orders/{orderId}/availability', [OrderController::class, 'availability'])->name('orders.availability');
        Route::post('orders/{orderId}/process', [OrderController::class, 'process'])->name('orders.process');
        Route::post('orders/{orderId}/complete', [OrderController::class, 'complete'])->name('orders.complete');
        Route::post('orders/{orderId}/cancel', [OrderController::class, 'cancel'])->name('orders.cancel');

        Route::get('purchase-plans', [PurchasePlanController::class, 'index'])->name('purchase-plans.index');
        Route::post('purchase-plans', [PurchasePlanController::class, 'store'])->name('purchase-plans.store');
        Route::get('purchase-plans/{planId}', [PurchasePlanController::class, 'show'])->name('purchase-plans.show');
        Route::put('purchase-plans/{planId}', [PurchasePlanController::class, 'update'])->name('purchase-plans.update');
        Route::patch('purchase-plans/{planId}', [PurchasePlanController::class, 'update'])->name('purchase-plans.patch');
        Route::post('purchase-plans/{planId}/approve', [PurchasePlanController::class, 'approve'])->name('purchase-plans.approve');
        Route::post('purchase-plans/{planId}/reject', [PurchasePlanController::class, 'reject'])->name('purchase-plans.reject');
        Route::patch('purchase-plans/{planId}/purchase-date', [PurchasePlanController::class, 'changePurchaseDate'])->name('purchase-plans.purchase-date');
        Route::get('purchase-plans/{planId}/revision-check', [PurchasePlanController::class, 'withoutMajorRevision'])->name('purchase-plans.revision-check');
        Route::post('recommendations', [PurchaseRecommendationController::class, 'store'])->name('recommendations.store');
        Route::delete('recommendations/{recommendationId}', [PurchaseRecommendationController::class, 'destroy'])->name('recommendations.destroy');
        Route::patch('recommendations/{recommendationId}/approved-quantity', [PurchaseRecommendationController::class, 'updateApprovedQuantity'])->name('recommendations.approved-quantity');
        Route::get('recommendations', [PurchaseRecommendationController::class, 'index'])->name('recommendations.index');
        Route::get('recommendations/{recommendationId}/relative-difference', [PurchaseRecommendationController::class, 'relativeDifference'])->name('recommendations.relative-difference');

        Route::get('purchase-schedules', [PurchaseScheduleController::class, 'index'])->name('purchase-schedules.index');
        Route::post('purchase-schedules', [PurchaseScheduleController::class, 'store'])->name('purchase-schedules.store');
        Route::patch('purchase-schedules/{scheduleId}', [PurchaseScheduleController::class, 'update'])->whereNumber('scheduleId')->name('purchase-schedules.update');
        Route::delete('purchase-schedules/{scheduleId}', [PurchaseScheduleController::class, 'destroy'])->whereNumber('scheduleId')->name('purchase-schedules.destroy');
        Route::get('purchases', [PurchaseController::class, 'index'])->name('purchases.index');
        Route::post('purchases', [PurchaseController::class, 'store'])->name('purchases.store');
        Route::get('purchases/{purchaseId}', [PurchaseController::class, 'show'])->name('purchases.show');
        Route::get('purchases/{purchaseId}/total', [PurchaseController::class, 'total'])->name('purchases.total');
        Route::get('suppliers', [SupplierController::class, 'index'])->name('suppliers.index');
        Route::post('suppliers', [SupplierController::class, 'store'])->name('suppliers.store');
        Route::patch('suppliers/{supplierId}', [SupplierController::class, 'update'])->name('suppliers.update');
        Route::get('waste-records', [WasteRecordController::class, 'index'])->name('waste-records.index');
        Route::post('waste-records', [WasteRecordController::class, 'record'])->name('waste-records.store');
        Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
        Route::patch('notifications/{notificationId}/read', [NotificationController::class, 'markRead'])->name('notifications.read');
        Route::get('special-days', [SpecialDayController::class, 'index'])->name('special-days.index');
        Route::post('special-days', [SpecialDayController::class, 'store'])->name('special-days.store');
        Route::get('special-days/{date}', [SpecialDayController::class, 'isSpecialDay'])->name('special-days.check');
        Route::get('users', [UserRoleController::class, 'index'])->name('users.index');
        Route::patch('users/{userId}/role', [UserRoleController::class, 'update'])->name('users.role');
        Route::get('password-reset-requests', [PasswordResetRequestController::class, 'index'])->name('password-reset-requests.index');
        Route::post('password-reset-requests/{requestId}/approve', [PasswordResetRequestController::class, 'approve'])
            ->whereNumber('requestId')
            ->name('password-reset-requests.approve');
        Route::post('password-reset-requests/{requestId}/reject', [PasswordResetRequestController::class, 'reject'])
            ->whereNumber('requestId')
            ->name('password-reset-requests.reject');
    });
});

require __DIR__.'/settings.php';
