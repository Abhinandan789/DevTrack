using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DevTrack.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddInboundEmailImports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "InboundEmailToken",
                table: "Users",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "InboundEmailImports",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ResendEmailId = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    MessageId = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    Sender = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: false),
                    Subject = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    Company = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Location = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    SourcePlatform = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false, defaultValue: "Email"),
                    Url = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    EmailDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    InterviewDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    ConfidenceScore = table.Column<int>(type: "integer", nullable: false),
                    ConfidenceLevel = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "Low"),
                    MatchedSignalsJson = table.Column<string>(type: "text", nullable: false, defaultValue: "[]"),
                    ReviewState = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "Pending"),
                    ResultApplicationId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "CURRENT_TIMESTAMP"),
                    ReviewedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InboundEmailImports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InboundEmailImports_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Users_InboundEmailToken",
                table: "Users",
                column: "InboundEmailToken",
                unique: true,
                filter: "\"InboundEmailToken\" <> ''");

            migrationBuilder.CreateIndex(
                name: "IX_InboundEmailImports_UserId_MessageId",
                table: "InboundEmailImports",
                columns: new[] { "UserId", "MessageId" },
                unique: true,
                filter: "\"MessageId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_InboundEmailImports_UserId_ReviewState_EmailDate",
                table: "InboundEmailImports",
                columns: new[] { "UserId", "ReviewState", "EmailDate" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "InboundEmailImports");

            migrationBuilder.DropIndex(
                name: "IX_Users_InboundEmailToken",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "InboundEmailToken",
                table: "Users");
        }
    }
}
