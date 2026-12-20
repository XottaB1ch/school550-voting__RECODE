-- CreateTable
CREATE TABLE `Student` (
    `studentId` INTEGER NOT NULL AUTO_INCREMENT,
    `primaryName` VARCHAR(191) NOT NULL,
    `secondaryName` VARCHAR(191) NOT NULL,
    `familyName` VARCHAR(191) NULL,
    `studentClass` VARCHAR(191) NOT NULL,
    `is_voted` BOOLEAN NOT NULL DEFAULT false,
    `is_shown` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`studentId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Team` (
    `teamId` INTEGER NOT NULL AUTO_INCREMENT,
    `teamName` VARCHAR(191) NOT NULL,
    `teamClass` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`teamId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Log` (
    `logId` INTEGER NOT NULL AUTO_INCREMENT,
    `ipAddress` VARCHAR(191) NOT NULL,
    `fingerprint` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `votedStudentId` INTEGER NOT NULL,

    PRIMARY KEY (`logId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LogToTeam` (
    `A` INTEGER NOT NULL,
    `B` INTEGER NOT NULL,

    UNIQUE INDEX `_LogToTeam_AB_unique`(`A`, `B`),
    INDEX `_LogToTeam_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Log` ADD CONSTRAINT `Log_votedStudentId_fkey` FOREIGN KEY (`votedStudentId`) REFERENCES `Student`(`studentId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LogToTeam` ADD CONSTRAINT `_LogToTeam_A_fkey` FOREIGN KEY (`A`) REFERENCES `Log`(`logId`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LogToTeam` ADD CONSTRAINT `_LogToTeam_B_fkey` FOREIGN KEY (`B`) REFERENCES `Team`(`teamId`) ON DELETE CASCADE ON UPDATE CASCADE;
