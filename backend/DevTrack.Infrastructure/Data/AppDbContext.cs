using DevTrack.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Infrastructure.Data;

/// <summary>
/// EF Core database context for DevTrack (users, jobs, applications, profiles).
/// </summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<SavedJob> SavedJobs => Set<SavedJob>();
    public DbSet<SavedSearch> SavedSearches => Set<SavedSearch>();
    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<ApplicationEntity> Applications => Set<ApplicationEntity>();
    public DbSet<ApplicationStatusHistory> ApplicationStatusHistories => Set<ApplicationStatusHistory>();
    public DbSet<InboundEmailImport> InboundEmailImports => Set<InboundEmailImport>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Email).IsRequired();
            entity.HasIndex(x => x.Email).IsUnique();
            entity.Property(x => x.PasswordHash).IsRequired();
            entity.Property(x => x.InboundEmailToken).HasMaxLength(32).HasDefaultValue(string.Empty).IsRequired();
            entity.HasIndex(x => x.InboundEmailToken).IsUnique().HasFilter("\"InboundEmailToken\" <> ''");
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        });

        modelBuilder.Entity<Job>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.ExternalId).IsRequired();
            entity.Property(x => x.Source).IsRequired();
            entity.Property(x => x.Title).IsRequired();
            entity.Property(x => x.Company).IsRequired();
            entity.Property(x => x.Location).IsRequired();
            entity.Property(x => x.Url).IsRequired();
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        });

        modelBuilder.Entity<SavedJob>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.SavedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
            entity.HasIndex(x => new { x.UserId, x.JobId }).IsUnique();

            entity.HasOne(x => x.User)
                .WithMany(x => x.SavedJobs)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(x => x.Job)
                .WithMany(x => x.SavedByUsers)
                .HasForeignKey(x => x.JobId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserProfile>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.FullName).HasMaxLength(200).HasDefaultValue(string.Empty).IsRequired();
            entity.Property(x => x.ContactEmail).HasMaxLength(320).HasDefaultValue(string.Empty).IsRequired();
            entity.Property(x => x.Phone).HasMaxLength(50).HasDefaultValue(string.Empty).IsRequired();
            entity.Property(x => x.ResumeSummary).HasMaxLength(4000).HasDefaultValue(string.Empty).IsRequired();
            entity.Property(x => x.CoverLetter).HasMaxLength(10000).HasDefaultValue(string.Empty).IsRequired();
            entity.Property(x => x.ResumeFileName).IsRequired();
            entity.Property(x => x.ResumeContentType).IsRequired();
            entity.Property(x => x.ResumeData).IsRequired();
            entity.Property(x => x.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");

            entity.HasOne(x => x.User)
                .WithOne(x => x.Profile)
                .HasForeignKey<UserProfile>(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<SavedSearch>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Keyword).HasMaxLength(200);
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");

            entity.HasOne(x => x.User)
                .WithMany(x => x.SavedSearches)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ApplicationEntity>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasConversion<string>().IsRequired();
            entity.Property(x => x.SourcePlatform).HasMaxLength(60).HasDefaultValue("Manual").IsRequired();
            entity.Property(x => x.AppliedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
            entity.Property(x => x.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
            entity.HasIndex(x => new { x.UserId, x.JobId }).IsUnique();

            entity.HasOne(x => x.User)
                .WithMany(x => x.Applications)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(x => x.Job)
                .WithMany(x => x.Applications)
                .HasForeignKey(x => x.JobId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ApplicationStatusHistory>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.FromStatus).HasConversion<string>();
            entity.Property(x => x.ToStatus).HasConversion<string>().IsRequired();
            entity.Property(x => x.ChangeSource).HasMaxLength(40).HasDefaultValue("Manual").IsRequired();
            entity.Property(x => x.Note).HasMaxLength(1000);
            entity.Property(x => x.ChangedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
            entity.HasIndex(x => new { x.ApplicationId, x.ChangedAt });

            entity.HasOne(x => x.Application)
                .WithMany(x => x.StatusHistory)
                .HasForeignKey(x => x.ApplicationId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<InboundEmailImport>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.ResendEmailId).HasMaxLength(120);
            entity.Property(x => x.MessageId).HasMaxLength(255);
            entity.Property(x => x.Sender).HasMaxLength(320).IsRequired();
            entity.Property(x => x.Subject).HasMaxLength(500).IsRequired();
            entity.Property(x => x.Company).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Title).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Location).HasMaxLength(200).IsRequired();
            entity.Property(x => x.SourcePlatform).HasMaxLength(60).HasDefaultValue("Email").IsRequired();
            entity.Property(x => x.Url).HasMaxLength(1000).IsRequired();
            entity.Property(x => x.Status).HasConversion<string>().IsRequired();
            entity.Property(x => x.Notes).HasMaxLength(2000);
            entity.Property(x => x.ConfidenceLevel).HasMaxLength(20).HasDefaultValue("Low").IsRequired();
            entity.Property(x => x.MatchedSignalsJson).HasDefaultValue("[]").IsRequired();
            entity.Property(x => x.ReviewState).HasMaxLength(20).HasDefaultValue("Pending").IsRequired();
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
            entity.HasIndex(x => new { x.UserId, x.ReviewState, x.EmailDate });
            entity.HasIndex(x => new { x.UserId, x.MessageId }).IsUnique().HasFilter("\"MessageId\" IS NOT NULL");

            entity.HasOne(x => x.User)
                .WithMany(x => x.InboundEmailImports)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
