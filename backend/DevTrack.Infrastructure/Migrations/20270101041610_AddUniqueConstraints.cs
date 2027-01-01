using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevTrack.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUniqueConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Remove pre-existing duplicate join rows before creating unique indexes
            // (duplicate Users.Email rows are intentionally left to fail loudly so
            // accounts with associated data are never silently deleted).
            migrationBuilder.Sql("""
                DELETE FROM "SavedJobs" a
                USING "SavedJobs" b
                WHERE a."UserId" = b."UserId"
                  AND a."JobId" = b."JobId"
                  AND (a."SavedAt" > b."SavedAt" OR (a."SavedAt" = b."SavedAt" AND a."Id" > b."Id"));
                """);

            migrationBuilder.Sql("""
                DELETE FROM "Applications" a
                USING "Applications" b
                WHERE a."UserId" = b."UserId"
                  AND a."JobId" = b."JobId"
                  AND (a."AppliedAt" > b."AppliedAt" OR (a."AppliedAt" = b."AppliedAt" AND a."Id" > b."Id"));
                """);

            migrationBuilder.DropIndex(
                name: "IX_SavedJobs_UserId",
                table: "SavedJobs");

            migrationBuilder.DropIndex(
                name: "IX_Applications_UserId",
                table: "Applications");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SavedJobs_UserId_JobId",
                table: "SavedJobs",
                columns: new[] { "UserId", "JobId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Applications_UserId_JobId",
                table: "Applications",
                columns: new[] { "UserId", "JobId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_Email",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_SavedJobs_UserId_JobId",
                table: "SavedJobs");

            migrationBuilder.DropIndex(
                name: "IX_Applications_UserId_JobId",
                table: "Applications");

            migrationBuilder.CreateIndex(
                name: "IX_SavedJobs_UserId",
                table: "SavedJobs",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Applications_UserId",
                table: "Applications",
                column: "UserId");
        }
    }
}
