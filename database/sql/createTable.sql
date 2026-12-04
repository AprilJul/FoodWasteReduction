-- =====================================================
-- FOODWASTE REDUCTION SYSTEM
-- Database: SQL Server
-- CREATE DATABASE & CREATE TABLE
-- =====================================================

CREATE DATABASE FoodWasteReductionSystemDB; 
USE FoodWasteReductionSystemDB;
GO

-- =====================================================
-- 2. MASTER TABLES
-- =====================================================

-- TABLE: Role
CREATE TABLE Role (
    RoleID VARCHAR(10) PRIMARY KEY,
    NamaRole VARCHAR(50) NOT NULL UNIQUE
);
GO

-- TABLE: Menu
CREATE TABLE Menu (
    MenuID VARCHAR(20) PRIMARY KEY,
    NamaMenu VARCHAR(100) NOT NULL,
    HargaJual DECIMAL(18,2) NOT NULL,
    StatusAktif BIT NOT NULL DEFAULT 1,

    CONSTRAINT CK_Menu_Harga CHECK (HargaJual >= 0)
);
GO

-- TABLE: Ingredient
CREATE TABLE Ingredient (
    IngredientID VARCHAR(20) PRIMARY KEY,
    NamaBahan VARCHAR(100) NOT NULL,
    Satuan VARCHAR(30) NOT NULL,
    UmurSimpanHari INT NOT NULL,
    FaktorSusut DECIMAL(10,4) NOT NULL DEFAULT 0,
    UkuranKemasan DECIMAL(18,4) NULL,

    CONSTRAINT CK_Ingredient_Umur CHECK (UmurSimpanHari >= 0),
    CONSTRAINT CK_Ingredient_Susut CHECK (FaktorSusut >= 0),
    CONSTRAINT CK_Ingredient_Kemasan CHECK (UkuranKemasan IS NULL OR UkuranKemasan > 0)
);
GO

-- TABLE: Supplier
CREATE TABLE Supplier (
    SupplierID VARCHAR(20) PRIMARY KEY,
    NamaSupplier VARCHAR(100) NOT NULL,
    LamaPengiriman INT NOT NULL,
    Kontak VARCHAR(100) NULL,

    CONSTRAINT CK_Supplier_LeadTime CHECK (LamaPengiriman >= 0)
);
GO

-- TABLE: PurchaseSchedule
	
CREATE TABLE PurchaseSchedule (
    ScheduleID INT IDENTITY(1,1) PRIMARY KEY,
    NamaSchedule VARCHAR(100) NOT NULL,
    Aktif BIT NOT NULL DEFAULT 1
);


-- =====================================================
-- 3. TRANSACTION TABLES
-- =====================================================

-- TABLE: Order
CREATE TABLE [Order] (
    OrderID VARCHAR(20) PRIMARY KEY,
    TanggalWaktu DATETIME2 NOT NULL,
    StatusPesanan VARCHAR(20) NOT NULL,

    CONSTRAINT CK_Order_Status
        CHECK (StatusPesanan IN ('SELESAI', 'BATAL', 'DIPROSES'))
);
GO

-- TABLE: RecipeDetail
CREATE TABLE RecipeDetail (
    RecipeDetailID VARCHAR(20) PRIMARY KEY,
    MenuID VARCHAR(20) NOT NULL,
    IngredientID VARCHAR(20) NOT NULL,
    JumlahPerPorsi DECIMAL(18,4) NOT NULL,

    CONSTRAINT FK_RecipeDetail_Menu
        FOREIGN KEY (MenuID)
        REFERENCES Menu(MenuID),

    CONSTRAINT FK_RecipeDetail_Ingredient
        FOREIGN KEY (IngredientID)
        REFERENCES Ingredient(IngredientID),

    CONSTRAINT CK_RecipeDetail_Jumlah
        CHECK (JumlahPerPorsi > 0)
);
GO

-- TABLE: OrderDetail
CREATE TABLE OrderDetail (
    OrderDetailID VARCHAR(20) PRIMARY KEY,
    OrderID VARCHAR(20) NOT NULL,
    MenuID VARCHAR(20) NOT NULL,
    JumlahPorsi INT NOT NULL,

    CONSTRAINT FK_OrderDetail_Order
        FOREIGN KEY (OrderID)
        REFERENCES [Order](OrderID),

    CONSTRAINT FK_OrderDetail_Menu
        FOREIGN KEY (MenuID)
        REFERENCES Menu(MenuID),

    CONSTRAINT CK_OrderDetail_Porsi
        CHECK (JumlahPorsi > 0)
);
GO

-- TABLE: MenuPrediction
CREATE TABLE MenuPrediction (
    PredictionID VARCHAR(20) PRIMARY KEY,
    MenuID VARCHAR(20) NULL,
    TanggalPrediksi DATE NOT NULL,
    LevelPermintaan FLOAT NOT NULL,
    IndeksHari FLOAT NOT NULL,
    PrediksiPorsi FLOAT NOT NULL,

    CONSTRAINT FK_MenuPrediction_Menu
        FOREIGN KEY (MenuID)
        REFERENCES Menu(MenuID),

    CONSTRAINT CK_MenuPrediction_Porsi
        CHECK (PrediksiPorsi >= 0)
);
GO

-- TABLE: InventoryBatch
CREATE TABLE InventoryBatch (
    BatchID VARCHAR(20) PRIMARY KEY,
    IngredientID VARCHAR(20) NOT NULL,
    JumlahStok DECIMAL(18,4) NOT NULL,
    TanggalKedaluwarsa DATE NOT NULL,
    TanggalMasuk DATE NOT NULL,

    CONSTRAINT FK_InventoryBatch_Ingredient
        FOREIGN KEY (IngredientID)
        REFERENCES Ingredient(IngredientID),

    CONSTRAINT CK_InventoryBatch_Stok
        CHECK (JumlahStok >= 0)
);
GO

-- =====================================================
-- 4. PURCHASE TABLES
-- =====================================================

-- TABLE: Purchase
CREATE TABLE Purchase (
    PurchaseID VARCHAR(20) PRIMARY KEY,
    SupplierID VARCHAR(20) NOT NULL,
    TanggalPembelian DATE NOT NULL,
    HargaTotal DECIMAL(18,2) NOT NULL,

    CONSTRAINT FK_Purchase_Supplier
        FOREIGN KEY (SupplierID)
        REFERENCES Supplier(SupplierID),

    CONSTRAINT CK_Purchase_Harga
        CHECK (HargaTotal >= 0)
);
GO

-- TABLE: PurchaseDetail

CREATE TABLE PurchaseScheduleDetail (
    ScheduleDetailID INT IDENTITY(1,1) PRIMARY KEY,
    ScheduleID INT NOT NULL,
    IngredientID VARCHAR(20) NOT NULL,
    TanggalMulai DATE NOT NULL,
    PanjangSiklusHari INT NOT NULL,

    CONSTRAINT FK_PurchaseScheduleDetail_Schedule
        FOREIGN KEY (ScheduleID)
        REFERENCES PurchaseSchedule(ScheduleID),

    CONSTRAINT FK_PurchaseScheduleDetail_Ingredient
        FOREIGN KEY (IngredientID)
        REFERENCES Ingredient(IngredientID),

    CONSTRAINT CK_PurchaseScheduleDetail_Siklus
        CHECK (PanjangSiklusHari > 0)
);


-- =====================================================
-- 5. RECOMMENDATION TABLE
-- =====================================================

-- TABLE: PurchaseRecommendation
CREATE TABLE PurchaseRecommendation (
    RecommendationID VARCHAR(20) PRIMARY KEY,
    IngredientID VARCHAR(20) NOT NULL,
    ScheduleID int NOT NULL,
    TanggalEvaluasi DATE NOT NULL,
    KebutuhanSiklus DECIMAL(18,4) NOT NULL,
    SafetyStock DECIMAL(18,4) NOT NULL,
    TargetStock DECIMAL(18,4) NOT NULL,
    StokLayakPakai DECIMAL(18,4) NOT NULL,
    JumlahDisarankan DECIMAL(18,4) NOT NULL,

    CONSTRAINT FK_Recommendation_Ingredient
        FOREIGN KEY (IngredientID)
        REFERENCES Ingredient(IngredientID),

    CONSTRAINT FK_Recommendation_Schedule
        FOREIGN KEY (ScheduleID)
        REFERENCES PurchaseSchedule(ScheduleID),

    CONSTRAINT CK_Recommendation_Jumlah
        CHECK (
            KebutuhanSiklus >= 0
            AND SafetyStock >= 0
            AND TargetStock >= 0
            AND StokLayakPakai >= 0
            AND JumlahDisarankan >= 0
        )
);
GO

-- =====================================================
-- 6. FOOD WASTE TABLE
-- =====================================================

-- TABLE: WasteRecord
CREATE TABLE WasteRecord (
    WasteID VARCHAR(20) PRIMARY KEY,
    IngredientID VARCHAR(20) NOT NULL,
    Tanggal DATE NOT NULL,
    JumlahTerbuang DECIMAL(18,4) NOT NULL,
    Alasan VARCHAR(255) NOT NULL,
    BiayaWaste DECIMAL(18,2) NULL,

    CONSTRAINT FK_WasteRecord_Ingredient
        FOREIGN KEY (IngredientID)
        REFERENCES Ingredient(IngredientID),

    CONSTRAINT CK_WasteRecord_Jumlah
        CHECK (JumlahTerbuang > 0),

    CONSTRAINT CK_WasteRecord_Biaya
        CHECK (BiayaWaste IS NULL OR BiayaWaste >= 0)
);
GO