
-- Create gallery images table
CREATE TABLE "gallery" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "imageData" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gallery_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "gallery_category_idx"
ON "gallery"("category");


-- Remember deleted static gallery images
CREATE TABLE "deleted_static_gallery" (
    "id" SERIAL NOT NULL,
    "imageId" INTEGER NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deleted_static_gallery_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "deleted_static_gallery_imageId_key"
ON "deleted_static_gallery"("imageId");


-- Admin gallery categories
CREATE TABLE "admin_gallery_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_gallery_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "admin_gallery_categories_name_key"
ON "admin_gallery_categories"("name");


-- Customer gallery categories
CREATE TABLE "customer_gallery_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_gallery_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "customer_gallery_categories_name_key"
ON "customer_gallery_categories"("name");


-- Link admin categories to customer categories
CREATE TABLE "gallery_category_mappings" (
    "id" SERIAL NOT NULL,
    "adminCategoryId" INTEGER NOT NULL,
    "customerCategoryId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gallery_category_mappings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "gallery_category_mappings_adminCategoryId_customerCategoryId_key"
ON "gallery_category_mappings"("adminCategoryId", "customerCategoryId");

CREATE INDEX "gallery_category_mappings_customerCategoryId_idx"
ON "gallery_category_mappings"("customerCategoryId");

ALTER TABLE "gallery_category_mappings"
ADD CONSTRAINT "gallery_category_mappings_adminCategoryId_fkey"
FOREIGN KEY ("adminCategoryId")
REFERENCES "admin_gallery_categories"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "gallery_category_mappings"
ADD CONSTRAINT "gallery_category_mappings_customerCategoryId_fkey"
FOREIGN KEY ("customerCategoryId")
REFERENCES "customer_gallery_categories"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
