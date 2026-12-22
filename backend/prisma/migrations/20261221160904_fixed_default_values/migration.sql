/*
  Warnings:

  - Made the column `familyName` on table `Student` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE `Student` MODIFY `secondaryName` VARCHAR(191) NOT NULL DEFAULT '',
    MODIFY `familyName` VARCHAR(191) NOT NULL;
