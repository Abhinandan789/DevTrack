using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevTrack.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddApplicationHistoryAndAssessment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SourcePlatform",
                table: "Applications",
                type: "character varying(60)",
                maxLength: 60,
                nullable: false,
                defaultValue: "Manual");

            migrationBuilder.CreateTable(
                name: "ApplicationStatusHistories",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ApplicationId = table.Column<Guid>(type: "uuid", nullable: false),
                    FromStatus = table.Column<string>(type: "text", nullable: true),
                    ToStatus = table.Column<string>(type: "text", nullable: false),
                    ChangeSource = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false, defaultValue: "Manual"),
                    Note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    ChangedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "CURRENT_TIMESTAMP")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ApplicationStatusHistories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ApplicationStatusHistories_Applications_ApplicationId",
                        column: x => x.ApplicationId,
                        principalTable: "Applications",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ApplicationStatusHistories_ApplicationId_ChangedAt",
                table: "ApplicationStatusHistories",
                columns: new[] { "ApplicationId", "ChangedAt" });

            // Backfill SourcePlatform from the linked Job record where available.
            migrationBuilder.Sql("""
                UPDATE "Applications" a
                SET "SourcePlatform" = LEFT(j."Source", 60)
                FROM "Jobs" j
                WHERE a."JobId" = j."Id"
                  AND j."Source" IS NOT NULL
                  AND j."Source" <> '';
                """);

            // Seed one initial timeline entry for each pre-existing application.
            migrationBuilder.Sql("""
                INSERT INTO "ApplicationStatusHistories" ("Id", "ApplicationId", "FromStatus", "ToStatus", "ChangeSource", "Note", "ChangedAt")
                SELECT gen_random_uuid(), a."Id", NULL, a."Status", LEFT(a."SourcePlatform", 40), 'Backfilled from existing application', a."AppliedAt"
                FROM "Applications" a
                WHERE NOT EXISTS (
                    SELECT 1 FROM "ApplicationStatusHistories" h WHERE h."ApplicationId" = a."Id"
                );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ApplicationStatusHistories");

            migrationBuilder.DropColumn(
                name: "SourcePlatform",
                table: "Applications");
        }
    }
}
