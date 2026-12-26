CREATE TABLE [AppUser] (
    [Id] TEXT NOT NULL,
    [IdentityIssuer] TEXT,
    [IdentitySubject] TEXT,
    [DisplayName] TEXT NOT NULL,
    [Email] TEXT NOT NULL,
    [Phone] TEXT,
    [AvatarUrl] TEXT,
    [CustomerPersona] TEXT,
    [ShopName] TEXT,
    [DisabledAt] TEXT,
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    [Address] TEXT,
    [CustomerGroup] TEXT,
    [UserName] TEXT,
    [NormalizedUserName] TEXT,
    [NormalizedEmail] TEXT,
    [EmailConfirmed] INTEGER NOT NULL DEFAULT 0 CHECK ([EmailConfirmed] IN (0,1)),
    [PasswordHash] TEXT,
    [SecurityStamp] TEXT,
    [ConcurrencyStamp] TEXT,
    [PhoneNumberConfirmed] INTEGER NOT NULL DEFAULT 0 CHECK ([PhoneNumberConfirmed] IN (0,1)),
    [TwoFactorEnabled] INTEGER NOT NULL DEFAULT 0 CHECK ([TwoFactorEnabled] IN (0,1)),
    [LockoutEnd] TEXT,
    [LockoutEnabled] INTEGER NOT NULL DEFAULT 0 CHECK ([LockoutEnabled] IN (0,1)),
    [AccessFailedCount] INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY ([Id]),
    CHECK ([CustomerPersona] IS NULL OR [CustomerPersona] IN ('owner','barista','guest')),
    CHECK (length(LTRIM(RTRIM([DisplayName]))) > 0),
    CHECK (length(LTRIM(RTRIM([Email]))) > 0),
    CHECK (length(LTRIM(RTRIM([IdentityIssuer]))) > 0),
    CHECK (length(LTRIM(RTRIM([IdentitySubject]))) > 0)
);

CREATE TABLE [Brand] (
    [Id] TEXT NOT NULL,
    [Code] TEXT NOT NULL,
    [Name] TEXT NOT NULL,
    [IsActive] INTEGER NOT NULL DEFAULT 1 CHECK ([IsActive] IN (0,1)),
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK (length(LTRIM(RTRIM([Code]))) > 0),
    CHECK (length(LTRIM(RTRIM([Name]))) > 0)
);

CREATE TABLE [Category] (
    [Id] TEXT NOT NULL,
    [Code] TEXT NOT NULL,
    [Name] TEXT NOT NULL,
    [Domain] TEXT NOT NULL,
    [DisplayOrder] INTEGER NOT NULL DEFAULT 0,
    [IsActive] INTEGER NOT NULL DEFAULT 1 CHECK ([IsActive] IN (0,1)),
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    UNIQUE ([Id], [Domain]),
    CHECK (length(LTRIM(RTRIM([Code]))) > 0),
    CHECK ([Domain] IN ('equipment','ingredients')),
    CHECK (length(LTRIM(RTRIM([Name]))) > 0)
);

CREATE TABLE [NewsArticle] (
    [Id] TEXT NOT NULL,
    [Slug] TEXT NOT NULL,
    [Title] TEXT NOT NULL,
    [Excerpt] TEXT NOT NULL,
    [CategoryCode] TEXT NOT NULL,
    [PublishedAt] TEXT,
    [CoverImageUrl] TEXT NOT NULL,
    [AuthorName] TEXT NOT NULL,
    [AuthorRole] TEXT NOT NULL,
    [AuthorAvatarUrl] TEXT,
    [ReadTimeMinutes] INTEGER NOT NULL,
    [TagsJson] TEXT NOT NULL DEFAULT '[]',
    [LeadParagraph] TEXT NOT NULL,
    [SectionsJson] TEXT NOT NULL,
    [IsFeatured] INTEGER NOT NULL DEFAULT 0 CHECK ([IsFeatured] IN (0,1)),
    [ArchivedAt] TEXT,
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([CategoryCode] IN ('new-products','market-trends','barista-tech')),
    CHECK ([ReadTimeMinutes] > 0),
    CHECK ([SectionsJson] IS NULL OR json_valid([SectionsJson]) AND json_type([SectionsJson]) = 'array'),
    CHECK (length(LTRIM(RTRIM([Slug]))) > 0),
    CHECK ([TagsJson] IS NULL OR json_valid([TagsJson]) AND json_type([TagsJson]) = 'array'),
    CHECK (length(LTRIM(RTRIM([Title]))) > 0)
);

CREATE TABLE [UseCase] (
    [Id] TEXT NOT NULL,
    [Code] TEXT NOT NULL,
    [Name] TEXT NOT NULL,
    [Description] TEXT,
    [DisplayOrder] INTEGER NOT NULL DEFAULT 0,
    [IsActive] INTEGER NOT NULL DEFAULT 1 CHECK ([IsActive] IN (0,1)),
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK (length(LTRIM(RTRIM([Code]))) > 0),
    CHECK (length(LTRIM(RTRIM([Name]))) > 0)
);

CREATE TABLE [ContactInquiry] (
    [Id] TEXT NOT NULL,
    [CustomerId] TEXT,
    [FullName] TEXT NOT NULL,
    [Phone] TEXT NOT NULL,
    [Email] TEXT NOT NULL,
    [BusinessName] TEXT,
    [ServiceType] TEXT NOT NULL,
    [BudgetRange] TEXT,
    [Message] TEXT,
    [Source] TEXT NOT NULL,
    [LegacyPackageCode] TEXT,
    [ConfigurationJson] TEXT,
    [Status] TEXT NOT NULL DEFAULT 'new',
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([ConfigurationJson] IS NULL OR json_valid([ConfigurationJson]) AND json_type([ConfigurationJson]) = 'object'),
    CHECK (length(LTRIM(RTRIM([Email]))) > 0),
    CHECK (length(LTRIM(RTRIM([FullName]))) > 0),
    CHECK (length(LTRIM(RTRIM([Phone]))) > 0),
    CHECK ([ServiceType] IN ('full-setup','equipment','coffee-beans','bar-training')),
    CHECK ([Source] IN ('contact','solution-package','project-builder','product-quote')),
    CHECK ([Status] IN ('new','contacted','closed')),
    FOREIGN KEY ([CustomerId]) REFERENCES [AppUser] ([Id])
);

CREATE TABLE [Order] (
    [Id] TEXT NOT NULL,
    [OrderCode] TEXT NOT NULL,
    [CustomerId] TEXT NOT NULL,
    [IdempotencyKey] TEXT NOT NULL,
    [RequestHash] TEXT NOT NULL,
    [Currency] TEXT NOT NULL,
    [PreferredPaymentMethod] TEXT NOT NULL,
    [RecipientName] TEXT NOT NULL,
    [Phone] TEXT NOT NULL,
    [Email] TEXT,
    [AddressLine] TEXT NOT NULL,
    [Province] TEXT NOT NULL,
    [District] TEXT,
    [DeliveryNote] TEXT,
    [Subtotal] INTEGER NOT NULL,
    [DiscountTotal] INTEGER NOT NULL,
    [ShippingFee] INTEGER NOT NULL,
    [Total] INTEGER NOT NULL,
    [TaxIncludedAmount] INTEGER,
    [SubmittedAt] TEXT,
    [Version] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK (length(LTRIM(RTRIM([AddressLine]))) > 0),
    CHECK ([Subtotal] >= 0 AND [DiscountTotal] BETWEEN 0 AND [Subtotal] AND [ShippingFee] >= 0 AND [Total] = [Subtotal] - [DiscountTotal] + [ShippingFee] AND ([TaxIncludedAmount] IS NULL OR [TaxIncludedAmount] BETWEEN 0 AND [Total])),
    CHECK ([Currency] = 'VND'),
    CHECK (length(LTRIM(RTRIM([OrderCode]))) > 0),
    CHECK (length(LTRIM(RTRIM([Phone]))) > 0),
    CHECK ([PreferredPaymentMethod] IN ('vietqr','cod')),
    CHECK (length(LTRIM(RTRIM([Province]))) > 0),
    CHECK (length(LTRIM(RTRIM([RecipientName]))) > 0),
    CHECK (length([RequestHash]) = 64),
    FOREIGN KEY ([CustomerId]) REFERENCES [AppUser] ([Id])
);

CREATE TABLE [Product] (
    [Id] TEXT NOT NULL,
    [LegacyId] TEXT,
    [Slug] TEXT NOT NULL,
    [Sku] TEXT,
    [Name] TEXT NOT NULL,
    [CategoryId] TEXT NOT NULL,
    [Domain] TEXT NOT NULL,
    [BrandId] TEXT NOT NULL,
    [ShortDescription] TEXT NOT NULL,
    [PriceMode] TEXT NOT NULL,
    [Price] INTEGER,
    [IsAvailableForOrder] INTEGER NOT NULL CHECK ([IsAvailableForOrder] IN (0,1)),
    [IsPublished] INTEGER NOT NULL DEFAULT 0 CHECK ([IsPublished] IN (0,1)),
    [IsFeatured] INTEGER NOT NULL DEFAULT 0 CHECK ([IsFeatured] IN (0,1)),
    [LeadTimeNotice] TEXT,
    [ArchivedAt] TEXT,
    [UpdatedAt] TEXT,
    [Version] TEXT NOT NULL,
    [GroupsCount] INTEGER,
    [Boiler] TEXT,
    [BoilerCapacity] TEXT,
    [Pump] TEXT,
    [PowerLabel] TEXT,
    [Voltage] TEXT,
    [Dimensions] TEXT,
    [WeightLabel] TEXT,
    [Warranty] TEXT,
    [DailyCapacityLabel] TEXT,
    [Origin] TEXT,
    [SubRegion] TEXT,
    [Altitude] TEXT,
    [Process] TEXT,
    [RoastProfile] TEXT,
    [CuppingScore] REAL,
    [FlavorNotesJson] TEXT,
    [UnitSize] TEXT,
    [CaseSize] TEXT,
    [ShelfLife] TEXT,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    [ContentJson] TEXT,
    PRIMARY KEY ([Id]),
    CHECK ([CuppingScore] IS NULL OR [CuppingScore] BETWEEN 0 AND 100),
    CHECK ([Domain] IN ('equipment','ingredients')),
    CHECK ([FlavorNotesJson] IS NULL OR json_valid([FlavorNotesJson]) AND json_type([FlavorNotesJson]) = 'array'),
    CHECK ([GroupsCount] IS NULL OR [GroupsCount] > 0),
    CHECK (length(LTRIM(RTRIM([Name]))) > 0),
    CHECK ([PriceMode] IN ('fixed','from','contact')),
    CHECK (([PriceMode] = 'contact' AND [Price] IS NULL) OR ([PriceMode] IN ('fixed','from') AND [Price] IS NOT NULL AND [Price] BETWEEN 0 AND 999999999999)),
    CHECK ([IsPublished] = 0 OR ([Domain] = 'equipment' AND [Warranty] IS NOT NULL AND length(LTRIM(RTRIM([Warranty]))) > 0) OR ([Domain] = 'ingredients' AND [UnitSize] IS NOT NULL AND length(LTRIM(RTRIM([UnitSize]))) > 0)),
    CHECK ([RoastProfile] IS NULL OR [RoastProfile] IN ('Light','Medium','Medium-Dark','Dark')),
    CHECK (length(LTRIM(RTRIM([Slug]))) > 0),
    CHECK (([Domain] = 'equipment' AND [Origin] IS NULL AND [SubRegion] IS NULL AND [Altitude] IS NULL AND [Process] IS NULL AND [RoastProfile] IS NULL AND [CuppingScore] IS NULL AND [FlavorNotesJson] IS NULL AND [UnitSize] IS NULL AND [CaseSize] IS NULL AND [ShelfLife] IS NULL) OR ([Domain] = 'ingredients' AND [GroupsCount] IS NULL AND [Boiler] IS NULL AND [BoilerCapacity] IS NULL AND [Pump] IS NULL AND [PowerLabel] IS NULL AND [Voltage] IS NULL AND [Dimensions] IS NULL AND [WeightLabel] IS NULL AND [Warranty] IS NULL AND [DailyCapacityLabel] IS NULL)),
    CHECK ([Voltage] IS NULL OR [Voltage] IN ('220V','380V','220V/380V')),
    FOREIGN KEY ([BrandId]) REFERENCES [Brand] ([Id]),
    FOREIGN KEY ([CategoryId], [Domain]) REFERENCES [Category] ([Id], [Domain])
);

CREATE TABLE [OrderEvent] (
    [Id] TEXT NOT NULL,
    [OrderId] TEXT NOT NULL,
    [Sequence] INTEGER NOT NULL,
    [Status] TEXT NOT NULL,
    [ActorId] TEXT NOT NULL,
    [Note] TEXT,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([Sequence] > 0),
    CHECK ([Status] IN ('submitted','confirmed','processing','dispatched','completed','cancelled')),
    FOREIGN KEY ([ActorId]) REFERENCES [AppUser] ([Id]),
    FOREIGN KEY ([OrderId]) REFERENCES [Order] ([Id])
);

CREATE TABLE [PaymentAttempt] (
    [Id] TEXT NOT NULL,
    [OrderId] TEXT NOT NULL,
    [RequestedById] TEXT NOT NULL,
    [IdempotencyKey] TEXT NOT NULL,
    [Method] TEXT NOT NULL,
    [RequestedAmount] INTEGER NOT NULL,
    [TransferReference] TEXT,
    [DestinationSnapshot] TEXT,
    [ExpiresAt] TEXT,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    UNIQUE ([Id], [OrderId]),
    CHECK ([ExpiresAt] IS NULL OR [ExpiresAt] > [CreatedAt]),
    CHECK ([Method] IN ('vietqr','cod')),
    CHECK ([RequestedAmount] > 0),
    CHECK (([Method] = 'cod' AND [TransferReference] IS NULL AND [DestinationSnapshot] IS NULL) OR ([Method] = 'vietqr' AND [TransferReference] IS NOT NULL AND length(LTRIM(RTRIM([TransferReference]))) > 0 AND [DestinationSnapshot] IS NOT NULL AND length(LTRIM(RTRIM([DestinationSnapshot]))) > 0)),
    FOREIGN KEY ([RequestedById]) REFERENCES [AppUser] ([Id]),
    FOREIGN KEY ([OrderId]) REFERENCES [Order] ([Id])
);

CREATE TABLE [OrderItem] (
    [Id] TEXT NOT NULL,
    [OrderId] TEXT NOT NULL,
    [ProductId] TEXT NOT NULL,
    [LineNumber] INTEGER NOT NULL,
    [ProductName] TEXT NOT NULL,
    [Sku] TEXT,
    [Specification] TEXT,
    [UnitLabel] TEXT,
    [UnitPrice] INTEGER NOT NULL,
    [Quantity] INTEGER NOT NULL,
    [DiscountAmount] INTEGER NOT NULL,
    LineTotal INTEGER,
    [TaxIncludedAmount] INTEGER,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([UnitPrice] BETWEEN 0 AND 999999999999 AND [Quantity] BETWEEN 1 AND 10000 AND [DiscountAmount] BETWEEN 0 AND [UnitPrice] * [Quantity] AND ([TaxIncludedAmount] IS NULL OR [TaxIncludedAmount] BETWEEN 0 AND [UnitPrice] * [Quantity] - [DiscountAmount])),
    CHECK ([LineNumber] > 0),
    CHECK (length(LTRIM(RTRIM([ProductName]))) > 0),
    FOREIGN KEY ([OrderId]) REFERENCES [Order] ([Id]),
    FOREIGN KEY ([ProductId]) REFERENCES [Product] ([Id])
);

CREATE TABLE [ProductMedia] (
    [Id] TEXT NOT NULL,
    [ProductId] TEXT NOT NULL,
    [Url] TEXT NOT NULL,
    [AltText] TEXT,
    [Position] INTEGER NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([Position] >= 0),
    CHECK (length(LTRIM(RTRIM([Url]))) > 0),
    FOREIGN KEY ([ProductId]) REFERENCES [Product] ([Id])
);

CREATE TABLE [ProductUseCase] (
    [Id] TEXT NOT NULL,
    [ProductId] TEXT NOT NULL,
    [UseCaseId] TEXT NOT NULL,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    FOREIGN KEY ([ProductId]) REFERENCES [Product] ([Id]),
    FOREIGN KEY ([UseCaseId]) REFERENCES [UseCase] ([Id])
);

CREATE TABLE [PaymentAttemptEvent] (
    [Id] TEXT NOT NULL,
    [PaymentAttemptId] TEXT NOT NULL,
    [ActorId] TEXT NOT NULL,
    [EventType] TEXT NOT NULL,
    [Note] TEXT,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([EventType] IN ('customer_reported','failed','expired','cancelled')),
    FOREIGN KEY ([ActorId]) REFERENCES [AppUser] ([Id]),
    FOREIGN KEY ([PaymentAttemptId]) REFERENCES [PaymentAttempt] ([Id])
);

CREATE TABLE [PaymentEntry] (
    [Id] TEXT NOT NULL,
    [OrderId] TEXT NOT NULL,
    [PaymentAttemptId] TEXT NOT NULL,
    [RecordedById] TEXT NOT NULL,
    [IdempotencyKey] TEXT NOT NULL,
    [Kind] TEXT NOT NULL,
    [Amount] INTEGER NOT NULL,
    [ExternalSource] TEXT NOT NULL,
    [ExternalReference] TEXT NOT NULL,
    [OccurredAt] TEXT NOT NULL,
    [ReversesEntryId] TEXT,
    [Reason] TEXT,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    PRIMARY KEY ([Id]),
    CHECK ([Amount] > 0),
    CHECK (length(LTRIM(RTRIM([ExternalReference]))) > 0),
    CHECK (length(LTRIM(RTRIM([ExternalSource]))) > 0),
    CHECK ([Kind] IN ('receipt','refund')),
    CHECK (([Kind] = 'receipt' AND [ReversesEntryId] IS NULL) OR ([Kind] = 'refund' AND [ReversesEntryId] IS NOT NULL AND [Reason] IS NOT NULL AND length(LTRIM(RTRIM([Reason]))) > 0)),
    FOREIGN KEY ([RecordedById]) REFERENCES [AppUser] ([Id]),
    FOREIGN KEY ([OrderId]) REFERENCES [Order] ([Id]),
    FOREIGN KEY ([PaymentAttemptId], [OrderId]) REFERENCES [PaymentAttempt] ([Id], [OrderId]),
    FOREIGN KEY ([ReversesEntryId]) REFERENCES [PaymentEntry] ([Id])
);

CREATE TABLE [AspNetRoles] (
    [Id] TEXT NOT NULL,
    [Name] TEXT,
    [NormalizedName] TEXT,
    [ConcurrencyStamp] TEXT,
    PRIMARY KEY ([Id])
);

CREATE TABLE [AspNetUserClaims] (
    [Id] INTEGER NOT NULL,
    [UserId] TEXT NOT NULL,
    [ClaimType] TEXT,
    [ClaimValue] TEXT,
    PRIMARY KEY ([Id]),
    FOREIGN KEY ([UserId]) REFERENCES [AppUser] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [AspNetUserLogins] (
    [LoginProvider] TEXT NOT NULL,
    [ProviderKey] TEXT NOT NULL,
    [ProviderDisplayName] TEXT,
    [UserId] TEXT NOT NULL,
    PRIMARY KEY ([LoginProvider], [ProviderKey]),
    FOREIGN KEY ([UserId]) REFERENCES [AppUser] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [AspNetUserTokens] (
    [UserId] TEXT NOT NULL,
    [LoginProvider] TEXT NOT NULL,
    [Name] TEXT NOT NULL,
    [Value] TEXT,
    PRIMARY KEY ([UserId], [LoginProvider], [Name]),
    FOREIGN KEY ([UserId]) REFERENCES [AppUser] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [AspNetRoleClaims] (
    [Id] INTEGER NOT NULL,
    [RoleId] TEXT NOT NULL,
    [ClaimType] TEXT,
    [ClaimValue] TEXT,
    PRIMARY KEY ([Id]),
    FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [AspNetUserRoles] (
    [UserId] TEXT NOT NULL,
    [RoleId] TEXT NOT NULL,
    PRIMARY KEY ([UserId], [RoleId]),
    FOREIGN KEY ([UserId]) REFERENCES [AppUser] ([Id]) ON DELETE CASCADE,
    FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [AuditLog] (
    [Id] TEXT NOT NULL PRIMARY KEY,
    [UserId] TEXT,
    [UserEmail] TEXT,
    [Action] TEXT NOT NULL,
    [EntityType] TEXT NOT NULL,
    [EntityId] TEXT NOT NULL,
    [OldValuesJson] TEXT,
    [NewValuesJson] TEXT,
    [IpAddress] TEXT,
    [CreatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE [CacheInvalidation] (
    [Id] TEXT NOT NULL PRIMARY KEY,
    [CreatedAt] TEXT NOT NULL,
    [CompletedAt] TEXT,
    [Attempts] INTEGER NOT NULL,
    [NextAttemptAt] TEXT NOT NULL
);

CREATE TABLE [CheckoutQuoteUse] (
    [QuoteId] TEXT NOT NULL PRIMARY KEY,
    [OrderId] TEXT NOT NULL REFERENCES [Order](Id)
);

CREATE TABLE [Banners] (
    [Id] TEXT NOT NULL PRIMARY KEY,
    [Title] TEXT NOT NULL,
    [ImageUrl] TEXT NOT NULL,
    [LinkUrl] TEXT,
    [AltText] TEXT NOT NULL,
    [DisplayOrder] INTEGER NOT NULL,
    [CreatedAt] TEXT NOT NULL,
    [PublishedAt] TEXT,
    [ArchivedAt] TEXT,
    [Version] TEXT NOT NULL
);

CREATE TABLE [EmailNotification] (
    [Id] TEXT NOT NULL PRIMARY KEY,
    [EventKey] TEXT NOT NULL,
    [Recipient] TEXT,
    [Subject] TEXT NOT NULL,
    [Html] TEXT NOT NULL,
    [Payload] TEXT,
    [CreatedAt] TEXT NOT NULL,
    [NextAttemptAt] TEXT NOT NULL,
    [FirstAttemptAt] TEXT,
    [AcceptedAt] TEXT,
    [FailedAt] TEXT,
    [Attempts] INTEGER NOT NULL,
    [LastError] TEXT,
    [ProviderId] TEXT
);

CREATE TABLE [AuthSession] (
    [Id] TEXT NOT NULL PRIMARY KEY,
    [UserId] TEXT NOT NULL REFERENCES AppUser(Id),
    [CreatedAt] TEXT NOT NULL,
    [ExpiresAt] TEXT NOT NULL,
    [RevokedAt] TEXT,
    [MfaVerified] INTEGER NOT NULL CHECK ([MfaVerified] IN (0,1))
);

CREATE TABLE [AuthMfaState] (
    [UserId] TEXT NOT NULL PRIMARY KEY REFERENCES AppUser(Id),
    [LastTimeStep] INTEGER NOT NULL
);

CREATE TABLE [ProductReview] (
    [Id] TEXT NOT NULL PRIMARY KEY,
    [ProductId] TEXT NOT NULL REFERENCES Product(Id),
    [CustomerId] TEXT NOT NULL REFERENCES AppUser(Id),
    [OrderId] TEXT REFERENCES [Order](Id),
    [DisplayName] TEXT NOT NULL,
    [Rating] INTEGER NOT NULL CHECK (Rating BETWEEN 1 AND 5),
    [Comment] TEXT NOT NULL,
    [ImagesJson] TEXT NOT NULL DEFAULT '[]' CHECK (json_valid([ImagesJson]) AND json_type([ImagesJson]) = 'array'),
    [Status] TEXT NOT NULL CHECK (Status IN ('pending','published','rejected')),
    [CreatedAt] TEXT NOT NULL,
    [ModeratedBy] TEXT REFERENCES AppUser(Id),
    [ModeratedAt] TEXT,
    [Version] TEXT NOT NULL
);

CREATE TABLE [PageSeo] (
    [Path] TEXT NOT NULL PRIMARY KEY,
    [Title] TEXT NOT NULL DEFAULT '',
    [Description] TEXT NOT NULL DEFAULT '',
    [Keywords] TEXT NOT NULL DEFAULT '',
    [MediaJson] TEXT NOT NULL DEFAULT '[]',
    [UpdatedAt] TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    [Version] TEXT NOT NULL,
    CHECK (json_valid(MediaJson) = 1)
);

CREATE UNIQUE INDEX [IX_Brand_Code] ON [Brand] ([Code]);
CREATE UNIQUE INDEX [IX_Brand_Name] ON [Brand] ([Name]);
CREATE UNIQUE INDEX [IX_Category_Code] ON [Category] ([Code]);
CREATE INDEX [IX_Category_Domain_DisplayOrder] ON [Category] ([Domain], [DisplayOrder]);
CREATE INDEX [IX_ContactInquiry_CustomerId] ON [ContactInquiry] ([CustomerId]);
CREATE INDEX [IX_ContactInquiry_Status_CreatedAt] ON [ContactInquiry] ([Status], [CreatedAt]);
CREATE INDEX [IX_NewsArticle_CategoryCode_PublishedAt_Id] ON [NewsArticle] ([CategoryCode], [PublishedAt] DESC, [Id]) WHERE [ArchivedAt] IS NULL AND [PublishedAt] IS NOT NULL;
CREATE UNIQUE INDEX [IX_NewsArticle_Slug] ON [NewsArticle] ([Slug]);
CREATE INDEX [IX_Order_CustomerId_CreatedAt_Id] ON [Order] ([CustomerId], [CreatedAt] DESC, [Id]);
CREATE UNIQUE INDEX [IX_Order_CustomerId_IdempotencyKey] ON [Order] ([CustomerId], [IdempotencyKey]);
CREATE UNIQUE INDEX [IX_Order_OrderCode] ON [Order] ([OrderCode]);
CREATE INDEX [IX_OrderEvent_ActorId] ON [OrderEvent] ([ActorId]);
CREATE UNIQUE INDEX [IX_OrderEvent_OrderId_Sequence] ON [OrderEvent] ([OrderId], [Sequence]);
CREATE INDEX [IX_OrderEvent_Status_CreatedAt] ON [OrderEvent] ([Status], [CreatedAt]);
CREATE UNIQUE INDEX [IX_OrderItem_OrderId_LineNumber] ON [OrderItem] ([OrderId], [LineNumber]);
CREATE INDEX [IX_OrderItem_ProductId] ON [OrderItem] ([ProductId]);
CREATE UNIQUE INDEX [IX_PaymentAttempt_OrderId_IdempotencyKey] ON [PaymentAttempt] ([OrderId], [IdempotencyKey]);
CREATE INDEX [IX_PaymentAttempt_RequestedById] ON [PaymentAttempt] ([RequestedById]);
CREATE UNIQUE INDEX [IX_PaymentAttempt_TransferReference] ON [PaymentAttempt] ([TransferReference]) WHERE [TransferReference] IS NOT NULL;
CREATE INDEX [IX_PaymentAttemptEvent_ActorId] ON [PaymentAttemptEvent] ([ActorId]);
CREATE INDEX [IX_PaymentAttemptEvent_PaymentAttemptId_CreatedAt_Id] ON [PaymentAttemptEvent] ([PaymentAttemptId], [CreatedAt], [Id]);
CREATE UNIQUE INDEX [IX_PaymentEntry_ExternalSource_ExternalReference] ON [PaymentEntry] ([ExternalSource], [ExternalReference]);
CREATE UNIQUE INDEX [IX_PaymentEntry_IdempotencyKey] ON [PaymentEntry] ([IdempotencyKey]);
CREATE INDEX [IX_PaymentEntry_OrderId_CreatedAt_Id] ON [PaymentEntry] ([OrderId], [CreatedAt], [Id]);
CREATE INDEX [IX_PaymentEntry_PaymentAttemptId_OrderId] ON [PaymentEntry] ([PaymentAttemptId], [OrderId]);
CREATE INDEX [IX_PaymentEntry_RecordedById] ON [PaymentEntry] ([RecordedById]);
CREATE INDEX [IX_PaymentEntry_ReversesEntryId] ON [PaymentEntry] ([ReversesEntryId]) WHERE [ReversesEntryId] IS NOT NULL;
CREATE INDEX [IX_Product_BrandId_CategoryId] ON [Product] ([BrandId], [CategoryId]);
CREATE INDEX [IX_Product_CategoryId_Domain] ON [Product] ([CategoryId], [Domain]);
CREATE INDEX [IX_Product_CategoryId_Price_Id] ON [Product] ([CategoryId], [Price], [Id]) WHERE [ArchivedAt] IS NULL AND [IsPublished] = 1;
CREATE INDEX [IX_Product_Domain_IsFeatured_CreatedAt_Id] ON [Product] ([Domain], [IsFeatured] DESC, [CreatedAt] DESC, [Id]) WHERE [ArchivedAt] IS NULL AND [IsPublished] = 1;
CREATE UNIQUE INDEX [IX_Product_LegacyId] ON [Product] ([LegacyId]) WHERE [LegacyId] IS NOT NULL;
CREATE UNIQUE INDEX [IX_Product_Sku] ON [Product] ([Sku]) WHERE [Sku] IS NOT NULL;
CREATE UNIQUE INDEX [IX_Product_Slug] ON [Product] ([Slug]);
CREATE UNIQUE INDEX [IX_ProductMedia_ProductId_Position] ON [ProductMedia] ([ProductId], [Position]);
CREATE UNIQUE INDEX [IX_ProductUseCase_ProductId_UseCaseId] ON [ProductUseCase] ([ProductId], [UseCaseId]);
CREATE INDEX [IX_ProductUseCase_UseCaseId_ProductId] ON [ProductUseCase] ([UseCaseId], [ProductId]);
CREATE UNIQUE INDEX [IX_UseCase_Code] ON [UseCase] ([Code]);
CREATE INDEX [EmailIndex] ON [AppUser] ([NormalizedEmail]);
CREATE UNIQUE INDEX [IX_AppUser_IdentityIssuer_IdentitySubject] ON [AppUser] ([IdentityIssuer], [IdentitySubject]) WHERE [IdentityIssuer] IS NOT NULL AND [IdentitySubject] IS NOT NULL;
CREATE UNIQUE INDEX [UserNameIndex] ON [AppUser] ([NormalizedUserName]) WHERE [NormalizedUserName] IS NOT NULL;
CREATE INDEX [IX_AspNetRoleClaims_RoleId] ON [AspNetRoleClaims] ([RoleId]);
CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([NormalizedName]) WHERE [NormalizedName] IS NOT NULL;
CREATE INDEX [IX_AspNetUserClaims_UserId] ON [AspNetUserClaims] ([UserId]);
CREATE INDEX [IX_AspNetUserLogins_UserId] ON [AspNetUserLogins] ([UserId]);
CREATE INDEX [IX_AspNetUserRoles_RoleId] ON [AspNetUserRoles] ([RoleId]);
CREATE INDEX IX_AuditLog_CreatedAt ON AuditLog (CreatedAt DESC);
CREATE INDEX IX_AuditLog_Entity ON AuditLog (EntityType, EntityId);
CREATE INDEX IX_CacheInvalidation_CompletedAt_NextAttemptAt ON CacheInvalidation (CompletedAt, NextAttemptAt);
CREATE INDEX IX_Banners_ArchivedAt_PublishedAt_DisplayOrder ON Banners (ArchivedAt, PublishedAt, DisplayOrder);
CREATE UNIQUE INDEX IX_EmailNotification_EventKey ON EmailNotification (EventKey);
CREATE INDEX IX_EmailNotification_Pending ON EmailNotification (AcceptedAt, FailedAt, NextAttemptAt);
CREATE INDEX IX_AuthSession_UserId ON AuthSession (UserId);
CREATE INDEX IX_AuthSession_ExpiresAt ON AuthSession (ExpiresAt);
CREATE UNIQUE INDEX IX_ProductReview_ProductId_CustomerId ON ProductReview (ProductId, CustomerId);
CREATE INDEX IX_ProductReview_ProductId_Status_CreatedAt ON ProductReview (ProductId, Status, CreatedAt);
CREATE TABLE SessionToken (digest TEXT PRIMARY KEY, sessionId TEXT NOT NULL REFERENCES AuthSession(Id), stamp TEXT, scope TEXT NOT NULL);
CREATE TABLE AuthChallenge (digest TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES AppUser(Id), purpose TEXT NOT NULL, secret TEXT, stamp TEXT, expires INTEGER NOT NULL);
CREATE INDEX IX_AuthChallenge_expires ON AuthChallenge(expires);
CREATE TABLE RateWindow (scope TEXT PRIMARY KEY, minute INTEGER NOT NULL, count INTEGER NOT NULL);
CREATE TABLE NewsletterSubscription (Email TEXT PRIMARY KEY COLLATE NOCASE, CreatedAt TEXT NOT NULL);
CREATE TABLE SigningKey (Id INTEGER PRIMARY KEY CHECK(Id=1), Secret TEXT NOT NULL);
PRAGMA user_version=1;
